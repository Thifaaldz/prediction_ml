import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from xml.etree import ElementTree

import numpy as np
from openpyxl import load_workbook
from streamlit.testing.v1 import AppTest

import analysis
from app import dashboard_html, prepare_dashboard
from analysis import EXCEL, ROOT, adjusted_rand, dashboard, evaluate, read_cases, silhouette


class DashboardTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = dashboard()

    def test_coverage(self):
        records = self.data["records"]
        self.assertEqual(self.data["year"], 2025)
        self.assertEqual(len(records), 44)
        self.assertEqual(len({r["code"] for r in records}), 44)
        self.assertEqual(len(self.data["lines"]), 114)  # 113 fitur, satu berisi dua garis.
        points = [r["name"] for r in records if r["geometry"]["type"] == "Point"]
        self.assertEqual(points, ["Kepulauan Seribu Selatan", "Kepulauan Seribu Utara"])
        sums = np.sum([r["cases"] for r in records], axis=0)
        self.assertEqual(sums.tolist(), [6930, 10170, 46205, 225, 17655, 78602, 68])
        self.assertEqual(sum(r["total"] for r in records), 159855)

    def test_nearest_centroid(self):
        cases = np.array([r["cases"] for r in self.data["records"]])
        x = (cases - cases.mean(axis=0)) / cases.std(axis=0)
        for k in range(2, 7):
            model = self.data["models"][str(k)]
            labels = np.array(model["labels"])
            self.assertEqual(set(labels), set(range(k)))
            centers = np.array([x[labels == j].mean(axis=0) for j in range(k)])
            expected = np.linalg.norm(centers[:, None] - centers, axis=2)
            np.testing.assert_allclose(model["distances"], expected, atol=0.00005)
            distances = np.linalg.norm(x[:, None] - centers, axis=2)
            np.testing.assert_array_equal(distances.argmin(axis=1), labels)
            self.assertTrue((np.diff(centers.mean(axis=1)) >= 0).all())
        model = self.data["models"]["3"]
        self.assertEqual([c["count"] for c in model["clusters"]], [28, 15, 1])
        self.assertEqual(model["silhouette"], 0.358)

    def test_silhouette_singleton(self):
        x = np.array([[0.0], [1.0], [4.0]])
        expected = round((3/4 + 2/3 + 0) / 3, 3)
        self.assertEqual(silhouette(x, np.array([0, 0, 1])), expected)

    def test_evaluation_known_distances(self):
        # Pusat di 1 dan 7, rata-rata jarak tiap kelompok ke pusatnya adalah 1.
        x = np.array([[0.], [2.], [6.], [8.]])
        labels = np.array([0, 0, 1, 1])
        result = evaluate(x, [labels, 1-labels])
        self.assertEqual(result["inertia"], 4)
        self.assertEqual(result["dbi"], 0.333)
        self.assertEqual(result["ari"], 1)
        self.assertAlmostEqual(adjusted_rand(labels, np.array([1, 0, 1, 0])), -0.5)

    def test_evaluation_all_models(self):
        models = self.data["models"]
        self.assertEqual(list(models), ["2", "3", "4", "5", "6"])
        for model in models.values():
            self.assertEqual(model["runs"], 10)
            self.assertTrue(-1 <= model["ari"] <= 1)
            self.assertGreater(model["dbi"], 0)
            self.assertTrue(np.isfinite(model["inertia"]))
        self.assertEqual(models["3"]["inertia"], 129.892)
        self.assertEqual(models["3"]["dbi"], 0.918)
        self.assertLess(models["6"]["ari"], 1)

    def test_agreement_matrix(self):
        for model in self.data["models"].values():
            agreement = np.asarray(model["agreement"])
            self.assertEqual(agreement.shape, (10, 10))
            np.testing.assert_array_equal(agreement, agreement.T)
            np.testing.assert_array_equal(agreement.diagonal(), np.ones(10))
            self.assertTrue(np.all(np.abs(agreement) <= 1))
            pair_mean = agreement[np.triu_indices(10, 1)].mean()
            self.assertAlmostEqual(model["ari"], pair_mean, delta=0.00051)

    def test_invalid_workbook(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "test.xlsx"
            for issue in ("empty", "duplicate", "missing"):
                book = load_workbook(EXCEL)
                sheet = book["Data"]
                if issue == "empty":
                    sheet["E2"].value = None
                elif issue == "duplicate":
                    sheet.append([c.value for c in sheet[2]])
                else:
                    sheet.delete_rows(2)
                book.save(path)
                book.close()
                with self.assertRaises(ValueError):
                    read_cases(path)

    def test_streamlit(self):
        page = AppTest.from_file(str(ROOT / "app.py"), default_timeout=15).run()
        self.assertFalse(page.exception)
        self.assertFalse(page.error)
        component = page.get("bidi_component")[0].proto
        self.assertEqual(json.loads(component.json), self.data)
        self.assertIn('id="evaluation"', component.html_content)
        self.assertIn("Hasil Pengujian", component.html_content)
        self.assertIn('id="matrixType"', component.html_content)
        self.assertLess(component.html_content.index('</main>'),
                        component.html_content.index('id="evaluation"'))

    def test_reload_legacy_model_before_chart_rendering(self):
        digest = analysis.SOURCE_DIGEST
        legacy = {"models": {"3": {"silhouette": 0.358}}}
        with patch.object(analysis, "SOURCE_DIGEST", "old"), \
                patch.object(analysis, "dashboard", return_value=legacy):
            data = prepare_dashboard(digest)
            self.assertEqual(data["models"]["3"]["runs"], 10)
            self.assertIn('id="matrix-distances-3"', dashboard_html(data, testing=True))

    def test_report_contains_rendered_diagrams(self):
        page = AppTest.from_file(str(ROOT / "app.py"), default_timeout=15)
        page.query_params["view"] = "pengujian"
        page.run()
        self.assertFalse(page.exception)
        markup = page.get("bidi_component")[0].proto.html_content
        self.assertIn('<main id="mapPage" hidden>', markup)
        self.assertNotIn('id="evaluation" hidden', markup)
        charts = re.findall(r'<div id="((?:matrix-|elbow-)[^"]+)"([^>]*)>(<svg .*?</svg>)', markup)
        self.assertEqual(len(charts), 20)
        self.assertEqual([name for name, attrs, _ in charts if 'hidden' not in attrs],
                         ["matrix-distances-3", "elbow-3"])
        for name, _, svg in charts:
            k = int(name.split("-")[-1])
            graph = ElementTree.fromstring(svg)
            if name.startswith("elbow"):
                line = graph.find("{*}polyline")
                self.assertEqual(len(line.get("points").split()), 5)
            else:
                cells = {"distances": k*k, "agreement": 100, "profile": 7*k}
                self.assertEqual(len(graph.findall(".//{*}rect")), cells[name.split("-")[1]])


if __name__ == "__main__":
    unittest.main()
