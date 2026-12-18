"""Pengelompokan beban kasus per kecamatan dari lembar surveilans."""
import json
from hashlib import sha256
from itertools import combinations
from pathlib import Path

import numpy as np
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent
SOURCE_DIGEST = sha256(Path(__file__).read_bytes()).hexdigest()
EXCEL = ROOT / "data-surveilans-penyakit-komponen-data.xlsx"
GEOMETRIES = (ROOT / "data/kecamatan.geojson", ROOT / "data/kepulauan.geojson")
BORDERS = ROOT / "jakarta.geojson"
DISEASES = {
    "CAMPAK": "Campak",
    "DEMAM BERDARAH": "Demam berdarah",
    "DIARE": "Diare",
    "HEPATITIS A": "Hepatitis A",
    "THYPOID": "Demam tifoid",
    "PNEUMONIA": "Pneumonia",
    "LEPTOSPIROSIS": "Leptospirosis",
}


def key(name):
    return "".join(name.upper().split())


def read_cases(path):
    book = load_workbook(path, read_only=True, data_only=True)
    try:
        rows = book["Data"].values
        header = list(next(rows))
        columns = [header.index(c) for c in
                   ("periode_data", "wilayah", "kecamatan", "jenis_penyakit", "jumlah")]
        districts = {}
        years = set()
        for line, cells in enumerate(rows, 2):
            year, region, name, disease, value = (cells[i] for i in columns)
            if not all((year, region, name, disease)):
                raise ValueError(f"Identitas data kosong di baris {line}.")
            disease = disease.strip().upper()
            if disease == "AFP NONPOLIO":
                continue
            if disease not in DISEASES:
                raise ValueError(f"Indikator belum dikenali di baris {line}.")
            if not isinstance(value, (float, int)) or value < 0 or not float(value).is_integer():
                raise ValueError(f"Jumlah kasus tidak valid di baris {line}.")
            years.add(year)
            city = region.strip().removeprefix("KOTA ADM. ").replace(
                "KAB. ADM. KEP. SERIBU", "KEPULAUAN SERIBU").title()
            record = districts.setdefault(key(name), {
                "name": " ".join(name.split()).title(), "city": city, "values": {}})
            if record["city"] != city or disease in record["values"]:
                raise ValueError(f"Wilayah tidak konsisten atau data ganda di baris {line}.")
            record["values"][disease] = int(value)
    finally:
        book.close()
    if len(years) != 1:
        raise ValueError("Analisis memerlukan tepat satu periode data.")
    output = []
    for code, item in sorted(districts.items()):
        values = item.pop("values")
        if values.keys() != DISEASES.keys():
            raise ValueError(f"Indikator belum lengkap untuk {item['name']}.")
        cases = [values[d] for d in DISEASES]
        output.append(dict(item, code=code, cases=cases, total=sum(cases)))
    return years.pop(), output


def fit_kmeans(x, k, starts=32, seed=42):
    """K-Means++ dan iterasi Lloyd. Pilih SSE terendah dari beberapa inisialisasi."""
    if not 2 <= k < len(x) or len(np.unique(x, axis=0)) < k:
        raise ValueError("Jumlah profil berbeda tidak cukup untuk membentuk klaster.")
    rng = np.random.default_rng(seed)
    best = np.inf
    for _ in range(starts):
        centers = [x[rng.integers(len(x))]]
        nearest = np.full(len(x), np.inf)
        while len(centers) < k:
            nearest = np.minimum(nearest, ((x - centers[-1]) ** 2).sum(axis=1))
            centers.append(x[rng.choice(len(x), p=nearest / nearest.sum())])
        centers = np.array(centers)
        for _ in range(300):
            distances = ((x[:, None] - centers) ** 2).sum(axis=2)
            labels = distances.argmin(axis=1)
            if len(np.unique(labels)) < k:
                break  # Abaikan percobaan dengan klaster kosong.
            means = np.array([x[labels == i].mean(axis=0) for i in range(k)])
            if np.array_equal(means, centers):
                score = distances.min(axis=1).sum()
                if score < best:
                    best, winner = score, labels
                break
            centers = means
    if not np.isfinite(best):
        raise ValueError("K-Means tidak konvergen.")
    return winner


def silhouette(x, labels):
    distances = np.linalg.norm(x[:, None] - x, axis=2)
    members = [labels == i for i in np.unique(labels)]
    scores = np.zeros(len(x))
    for i, own in enumerate(members):
        n = own.sum()
        if n == 1:
            continue
        a = distances[own][:, own].sum(axis=1) / (n - 1)
        b = np.min([distances[own][:, other].mean(axis=1)
                    for j, other in enumerate(members) if j != i], axis=0)
        scores[own] = (b - a) / np.maximum(a, b)
    return round(float(scores.mean()), 3)


def adjusted_rand(a, b):
    """Kesepakatan pasangan observasi, terlepas dari nomor klaster."""
    i, j = np.triu_indices(len(a), 1)
    same_a, same_b = a[i] == a[j], b[i] == b[j]
    expected = same_a.sum() * same_b.sum() / len(i)
    denominator = (same_a.sum() + same_b.sum()) / 2 - expected
    if denominator == 0:
        return 1.0
    return float(((same_a & same_b).sum() - expected) / denominator)


def evaluate(x, runs):
    """Nilai model yang dipetakan (seed 42) dan stabilitas antar-seed."""
    labels = runs[0]
    groups = [x[labels == i] for i in np.unique(labels)]
    centers = np.array([g.mean(axis=0) for g in groups])
    inertia = sum(np.square(g - c).sum() for g, c in zip(groups, centers))
    scatter = np.array([np.linalg.norm(g - c, axis=1).mean()
                        for g, c in zip(groups, centers)])
    separation = np.linalg.norm(centers[:, None] - centers, axis=2)
    np.fill_diagonal(separation, np.inf)
    ratios = (scatter[:, None] + scatter) / separation
    agreement = np.eye(len(runs))
    for i, j in combinations(range(len(runs)), 2):
        agreement[i, j] = agreement[j, i] = adjusted_rand(runs[i], runs[j])
    stability = agreement[np.triu_indices(len(runs), 1)].mean()
    np.fill_diagonal(separation, 0)
    return {
        "silhouette": silhouette(x, labels),
        "dbi": round(float(ratios.max(axis=1).mean()), 3),
        "inertia": round(float(inertia), 3),
        "ari": round(float(stability), 3),
        "agreement": agreement.round(5).tolist(),
        "distances": separation.round(4).tolist(),
        "runs": len(runs),
    }


def classify(records, k):
    raw = np.array([r["cases"] for r in records], dtype=float)
    scale = raw.std(axis=0)
    x = (raw - raw.mean(axis=0)) / np.where(scale > 0, scale, 1)
    runs = [fit_kmeans(x, k, seed=seed) for seed in range(42, 52)]
    labels = runs[0]
    # Nomor berurutan memudahkan pembacaan tanpa menjadikannya label risiko.
    order = sorted(range(k), key=lambda i: x[labels == i].mean())
    clusters = []
    for i in order:
        members = labels == i
        centroid = x[members].mean(axis=0)
        clusters.append({
            "count": int(members.sum()),
            "mean": raw[members].mean(axis=0).round(1).tolist(),
            "profile": centroid.round(2).tolist(),
        })
    metrics = evaluate(x, runs)
    # Gunakan urutan C1–Ck yang sama pada kedua sumbu matriks dan pada peta.
    distances = np.array(metrics["distances"])
    metrics["distances"] = distances[np.ix_(order, order)].tolist()
    return {"labels": [order.index(i) for i in labels], "clusters": clusters, **metrics}


def dashboard():
    year, records = read_cases(EXCEL)
    shapes = {}
    for path in GEOMETRIES:
        for feature in json.loads(path.read_text())["features"]:
            code = key(feature["properties"]["name"])
            if code in shapes:
                raise ValueError(f"Geometri ganda untuk {code}.")
            shapes[code] = feature["geometry"]
    missing = shapes.keys() ^ {item["code"] for item in records}
    if missing:
        raise ValueError(f"Nama kecamatan di Excel dan peta berbeda ({', '.join(sorted(missing))}).")
    for item in records:
        item["geometry"] = shapes[item["code"]]
    # Hilangkan dimensi elevasi dan metadata yang tidak diperlukan untuk overlay.
    lines = []
    for feature in json.loads(BORDERS.read_text())["features"]:
        geo = feature["geometry"]
        if geo["type"] != "MultiLineString":
            raise ValueError("Lapisan batas tambahan harus berupa MultiLineString.")
        for line in geo["coordinates"]:
            lines.append([[round(x, 6), round(y, 6)] for x, y, *_ in line])
    return {
        "year": year, "records": records, "lines": lines,
        "diseases": list(DISEASES.values()),
        "p75": np.percentile([r["cases"] for r in records], 75, axis=0).tolist(),
        "models": {str(k): classify(records, k) for k in range(2, 7)},
    }
