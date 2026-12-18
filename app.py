"""Jalankan dengan streamlit run app.py atau buat HTML mandiri dengan python app.py."""
import json
from hashlib import sha256
from importlib import reload

import analysis
from analysis import BORDERS, EXCEL, GEOMETRIES, ROOT
from charts import diagrams


def ui(name):
    return (ROOT / "ui" / name).read_text(encoding="utf-8")


def prepare_dashboard(source_digest):
    # Streamlit dapat mempertahankan modul lama setelah berkas analisis berubah.
    if getattr(analysis, "SOURCE_DIGEST", None) != source_digest:
        reload(analysis)
    return analysis.dashboard()


def dashboard_html(data, testing=False):
    matrices, curves = diagrams(data)
    markup = ui("dashboard.html").replace("<!-- MATRICES -->", matrices).replace("<!-- ELBOW -->", curves)
    if testing:
        markup = markup.replace('<main id="mapPage">', '<main id="mapPage" hidden>')
        markup = markup.replace('id="evaluation" hidden', 'id="evaluation"')
    return markup


def streamlit_app():
    import streamlit as st

    st.set_page_config(page_title="Jakarta Health Analytics", layout="wide")

    @st.cache_data(show_spinner=False)
    def prepare(source_digest, timestamps):
        return prepare_dashboard(source_digest)

    try:
        digest = sha256((ROOT / "analysis.py").read_bytes()).hexdigest()
        files = [EXCEL, *GEOMETRIES, BORDERS]
        data = prepare(digest, tuple(f.stat().st_mtime_ns for f in files))
        testing = st.query_params.get("view") == "pengujian"
        html = dashboard_html(data, testing)
    except (OSError, ValueError, KeyError) as exc:
        st.error(f"Data tidak dapat ditampilkan. {exc}")
        return
    st.html("""<style>
        [data-testid="stHeader"] {display:none}
        [data-testid="stMainBlockContainer"] {max-width:none;padding:0}
        [data-testid="stMain"] {overflow:hidden}
    </style>""")
    @st.cache_resource
    def register(html, css, js):
        version = sha256((html + css + js).encode()).hexdigest()[:12]
        return st.components.v2.component(
            f"jakarta_health_{version}", html=html, css=css, js=js)

    atlas = register(html, ui("style.css"), ui("dashboard.js"))
    atlas(key="atlas", data=data)


def export_html():
    result = analysis.dashboard()
    data = json.dumps(result, separators=(",", ":")).replace("<", r"\u003c")
    js = ui("dashboard.js").removeprefix("export default ")
    page = f"""<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Jakarta Health Analytics</title>
<style>body{{margin:0}}{ui("style.css")}</style></head>
<body>{dashboard_html(result)}
<script>{js}
mount({{parentElement: document, data: {data}}});
</script></body></html>"""
    (ROOT / "dashboard.html").write_text(page, encoding="utf-8")


if __name__ == "__main__":
    from streamlit.runtime import exists

    if exists():
        streamlit_app()
    else:
        export_html()
