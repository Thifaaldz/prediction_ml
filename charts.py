"""Diagram SVG untuk laporan Streamlit dan HTML mandiri."""
from html import escape


def number(value, digits=2):
    return f"{value:.{digits}f}".replace(".", ",")


def color(value):
    end = (170, 69, 28) if value < 0 else (0, 105, 95)
    amount = min(abs(value), 1)
    rgb = [round(a + (b-a)*amount) for a, b in zip((239, 245, 246), end)]
    return "#" + "".join(f"{v:02x}" for v in rgb)


def heatmap(rows, columns, values, *, label, limit, profile=False):
    dense = len(columns) > 6
    left = 132 if profile else 55
    width = 600
    step = (width-left) / len(columns)
    height = 29 if len(rows) >= 7 else min(82, 192 / len(rows))
    font = 12 if dense else 14
    size = round(39 + height * len(rows))
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="{escape(label)}" '
        f'viewBox="0 0 {width} {size}" width="{width}" height="{size}" '
        f'font-family="Arial,sans-serif" font-size="{font}" text-anchor="middle" fill="#274353">',
        f'<title>{escape(label)}</title>',
    ]
    for j, name in enumerate(columns):
        parts.append(f'<text x="{left+(j+0.5)*step}" y="22" font-weight="bold">{escape(name)}</text>')
    for i, (name, row) in enumerate(zip(rows, values, strict=True)):
        y = 33 + i*height
        baseline = y + height/2 + font*0.34
        parts.append(f'<text x="4" y="{baseline}" text-anchor="start">{escape(name)}</text>')
        for j, value in enumerate(row):
            x = left + j*step
            ratio = value / (limit or 1)
            ink = "#ffffff" if abs(ratio) > 0.6 else "#112f39"
            desc = f"{name} × {columns[j]} · {number(value, 4)}"
            parts.append(
                f'<g><title>{escape(desc)}</title><rect x="{x+2}" y="{y+2}" width="{step-4}" '
                f'height="{height-4}" rx="5" fill="{color(ratio)}"/>'
                f'<text x="{x+step/2}" y="{baseline}" fill="{ink}" font-weight="bold">'
                f'{number(value)}</text></g>'
            )
    return "".join(parts) + "</svg>"


def elbow(models, selected):
    ceiling = max(1, max(m["inertia"] for m in models.values()))
    ceiling = (int(ceiling / 20)+1) * 20
    points = [(n, 52 + i*378/(len(models)-1), 126-102*m["inertia"]/ceiling)
              for i, (n, m) in enumerate(models.items())]
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="465" height="152" viewBox="0 0 465 152" '
        'role="img" aria-label="Grafik Elbow, SSE menurut jumlah klaster" font-family="Arial,sans-serif" '
        'font-size="12" fill="#425e6b" text-anchor="middle">'
    ]
    for t in (0, 0.5, 1):
        y = 126 - t*102
        parts.append(f'<path stroke="#dfe7ea" d="M34 {y}h420"/>'
                     f'<text x="28" y="{y+4}" text-anchor="end">{int(t*ceiling)}</text>')
    coordinates = " ".join(f"{x},{y}" for _, x, y in points)
    parts.append(f'<polyline stroke="#00796c" stroke-width="2.5" fill="none" points="{coordinates}"/>')
    for n, x, y in points:
        active = n == selected
        if active:
            parts.append(f'<circle cx="{x}" cy="{y}" r="10" fill="#00796c" opacity=".15"/>')
        parts.append(
            f'<circle cx="{x}" cy="{y}" r="{5 if active else 3.5}" stroke="#00796c" '
            f'stroke-width="2" fill="{"#00796c" if active else "white"}"/>'
            f'<text x="{x}" y="{y-13}">{number(models[n]["inertia"], 1)}</text>'
            f'<text x="{x}" y="146" font-weight="{"bold" if active else "normal"}">K={n}</text>'
        )
    return "".join(parts) + "</svg>"


def diagrams(data, *, initial="3"):
    matrices, curves = [], []
    for key, model in data["models"].items():
        clusters = model["clusters"]
        names = [f"C{i+1}" for i in range(len(clusters))]
        seeds = [str(i+42) for i in range(model["runs"])]
        distances = model["distances"]
        profiles = list(zip(*(c["profile"] for c in clusters)))
        graphs = {
            "distances": heatmap(names, names, distances, label="Jarak antarklaster",
                                 limit=max(map(max, distances))),
            "agreement": heatmap(seeds, seeds, model["agreement"], label="Stabilitas antar-seed", limit=1),
            "profile": heatmap(data["diseases"], names, profiles, label="Profil penyakit", limit=2, profile=True),
        }
        for kind, graph in graphs.items():
            hidden = "" if key == initial and kind == "distances" else " hidden"
            matrices.append(f'<div id="matrix-{kind}-{key}" class="{kind}"{hidden}>{graph}</div>')
        hidden = "" if key == initial else " hidden"
        curves.append(f'<div id="elbow-{key}"{hidden}>{elbow(data["models"], key)}</div>')
    return "".join(matrices), "".join(curves)
