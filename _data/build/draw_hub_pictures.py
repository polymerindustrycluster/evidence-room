"""Draw the three second-story pictures on the hub, from those stories' own data.

    python3 _data/build/draw_hub_pictures.py          # write index/img/<slug>.svg and index/img/pictures.json
    python3 _data/build/draw_hub_pictures.py --check  # list pictures older than their data; exit 1 if any

Each picture holds marks only: no text, so no word on the hub can disagree with a story. A picture's
inputs are the data files it reads plus this script, hashed like thumb_inputs in render_static.py;
pictures.json records the hash and the picture's own hash, and render_static.py fails the build when
either differs. The asserts below hold each picture to the arithmetic in its story's headline.
"""
import hashlib
import json
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[2]
OUT = WEB / "index" / "img"
MANIFEST = OUT / "pictures.json"
INK, C1, C2, LINE, AXIS = "#0C6473", "#008BA8", "#C85F0C", "#141A1C", "#BDB7AC"
W, H = 600, 400
INPUTS = {
    "laborshed": ["laborshed/data/laborshed.json"],
    "wages": ["wages/data/mfg.json"],
    "federal-money": ["federal-money/data/federal.json", "federal-money/data/techhub.json"],
}


def _json(rel):
    return json.loads((WEB / rel).read_text(encoding="utf-8"))


def _svg(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
            f'aria-hidden="true" focusable="false">{body}</svg>\n')


def laborshed():
    """Eighteen by eighteen: share of each work county's jobs held by each home county."""
    data = _json("laborshed/data/laborshed.json")
    names = [o["name"] for o in data["order"]]
    rows = sorted(data["matrix"], key=lambda r: names.index(r["work_name"]))
    n = len(names)
    assert n == 18 and len(rows) == n
    cw, ch, out = (W - 32) / n, (H - 24) / n, []
    for i, row in enumerate(rows):
        share = {c["home_name"]: c["share"] for c in row["cells"]}
        for j, name in enumerate(names):
            v = share.get(name, 0)
            fill, op = (INK, .35 + v * .65) if i == j else (C1, min(1, v ** .5 * 1.5))
            out.append(f'<rect x="{16 + j * cw + 1:.1f}" y="{12 + i * ch + 1:.1f}" width="{cw - 2:.1f}" '
                       f'height="{ch - 2:.1f}" fill="{fill}" fill-opacity="{op:.2f}"/>')
    return _svg("".join(out))


def wages():
    """One row per county: chemicals as a circle, plastics and rubber as a diamond, against 1.0."""
    counties = _json("wages/data/mfg.json")["counties"]
    rows = []
    for c in counties.values():  # the arithmetic of wages/app.js, as the Cost Scissors build copied it
        p = c["payroll_and_jobs"]
        if not all(k in p for k in ("31-33", "325", "326")):
            continue
        other = (p["31-33"][0] - p["325"][0] - p["326"][0]) / (p["31-33"][1] - p["325"][1] - p["326"][1])
        rows.append((p["325"][0] / p["325"][1] / other, p["326"][0] / p["326"][1] / other))
    assert len(rows) == 15 and sum(r[0] > 1 for r in rows) == 14 and sum(r[1] > 1 for r in rows) == 3, \
        "the wages picture no longer matches the story's headline"
    rows.sort(key=lambda r: -r[0])
    x = lambda v: 20 + (v - .6) / 1.1 * (W - 40)
    step = (H - 24) / len(rows)
    out = [f'<line x1="{x(1):.1f}" x2="{x(1):.1f}" y1="8" y2="{H - 8}" stroke="{LINE}"/>']
    for i, (chem, prod) in enumerate(rows):
        y = 12 + step * (i + .5)
        out.append(f'<line x1="{x(prod):.1f}" x2="{x(chem):.1f}" y1="{y:.1f}" y2="{y:.1f}" stroke="{AXIS}" stroke-width="2"/>'
                   f'<circle cx="{x(chem):.1f}" cy="{y:.1f}" r="5" fill="{INK}"/>'
                   f'<rect x="{x(prod) - 4.5:.1f}" y="{y - 4.5:.1f}" width="9" height="9" fill="{C2}" '
                   f'transform="rotate(45 {x(prod):.1f} {y:.1f})"/>')
    return _svg("".join(out))


def federal_money():
    """Yearly routine federal contracts, their average, and the one-time Tech Hub award."""
    contracts = _json("federal-money/data/federal.json")["contracts"]["naics"]
    award = _json("federal-money/data/techhub.json")["award_2025_dollars"]
    closed = [(r["fy"], r["real"]) for r in contracts if r["fy"] <= 2025]
    avg = sum(v for _, v in closed) / len(closed)
    assert 41.6e6 < avg < 41.8e6, "the federal picture no longer matches the story's $41.7 million"
    n = len(closed) + 1.6
    top = max(award, *(v for _, v in closed))
    bw = (W - 40) / n
    y = lambda v: H - 16 - v / top * (H - 36)
    out = [f'<rect x="{20 + i * bw + 3:.1f}" y="{y(v):.1f}" width="{bw - 6:.1f}" height="{H - 16 - y(v):.1f}" '
           f'fill="{INK}" fill-opacity=".3"/>' for i, (_, v) in enumerate(closed)]
    out.append(f'<line x1="20" x2="{20 + len(closed) * bw:.1f}" y1="{y(avg):.1f}" y2="{y(avg):.1f}" '
               f'stroke="{LINE}" stroke-dasharray="5 4"/>')
    out.append(f'<rect x="{20 + (len(closed) + .6) * bw + 3:.1f}" y="{y(award):.1f}" width="{bw - 6:.1f}" '
               f'height="{H - 16 - y(award):.1f}" fill="{INK}"/>')
    return _svg("".join(out))


DRAW = {"laborshed": laborshed, "wages": wages, "federal-money": federal_money}


def picture_inputs(slug: str) -> str:
    pairs = [(rel, hashlib.sha256((WEB / rel).read_bytes()).hexdigest()) for rel in sorted(INPUTS[slug])]
    pairs.append(("_data/build/draw_hub_pictures.py", hashlib.sha256(Path(__file__).read_bytes()).hexdigest()))
    return hashlib.sha256(json.dumps(pairs).encode()).hexdigest()


def problems() -> list[tuple[str, str]]:
    """(slug, message) for every picture that is missing, edited by hand, or older than its data."""
    try:
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return [(s, "index/img/pictures.json is missing; run _data/build/draw_hub_pictures.py") for s in DRAW]
    out = []
    for slug in DRAW:
        record, path = manifest.get(slug), OUT / f"{slug}.svg"
        if not record or record.get("inputs") != picture_inputs(slug):
            out.append((slug, "picture inputs changed; run _data/build/draw_hub_pictures.py"))
        elif not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != record.get("image"):
            out.append((slug, f"{path.name} is missing or changed; run _data/build/draw_hub_pictures.py"))
    return out


def write() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for slug, draw in DRAW.items():
        svg = draw()
        (OUT / f"{slug}.svg").write_text(svg, encoding="utf-8")
        manifest[slug] = {"inputs": picture_inputs(slug), "image": hashlib.sha256(svg.encode()).hexdigest()}
    MANIFEST.write_text(json.dumps(manifest, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if "--check" in sys.argv:
        found = problems()
        for slug, message in found:
            print(f"{slug}: {message}")
        sys.exit(1 if found else 0)
    write()
    print(f"wrote {len(DRAW)} hub pictures")
