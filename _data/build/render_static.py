"""Write the W4 reader furniture into each page's HTML as static markup.

    python3 _data/build/render_static.py           # update shared regions, verify cards and rows
    python3 _data/build/render_static.py --stories # also write the cards and rows
    python3 _data/build/render_static.py --check   # list regions that differ; exit 1 if any

WHY STATIC (PR #54 review, 7 October 2026). The hub's job-count table and peers' "Words on
this page" block were first drawn by script into empty mounts. With scripting off the hub lost
all five job-count explanations it had carried as prose, and peers lost the glossary it had
carried as static text, while the hub still promised a table. Both are now written here, from
the same files the script reads, between marker comments in the page's own index.html:

    <!-- pv:static words -->  ...  <!-- /pv:static -->      any page whose claims.json
                                                           declares a glossary
    <!-- pv:static jobcounts -->  ...  <!-- /pv:static -->  index/index.html
    <!-- pv:static plant -->  ...  <!-- /pv:static -->      any page whose claims.json
                                                           declares plant (W4 content):
                                                           directly after the closer, the
                                                           box plus a <noscript> quote

The markup is exactly what PV.wordsOnPage and PV.jobCounts would render, so the script finds
it present and leaves it alone. verify_consistency.py [static] fails a page whose region is
missing, empty or differs from what this file would write now, so editing _data/glossary.json,
_data/jobcounts.json or a page's glossary declaration without re-running this fails the build.

    <!-- pv:static partner-tables -->  ...  <!-- /pv:static --> freight/index.html: the
                                                           partner tables in the chart's fold

    <!-- pv:static nojs -->  ...  <!-- /pv:static -->       every page with a claims.json:
                                                           directly after <main>
    <!-- pv:static nojs-byline -->  ...  <!-- /pv:static --> the same pages: directly after
                                                           the byline <p>

THE PAGE WITHOUT SCRIPTING (fresh-access review, 1 November 2026). With scripting off a story
lost its stat tiles, scope lines, "This finding breaks if", status sentence, revision date,
corrections count and citation, and nothing said anything was missing. The two nojs regions
are wholly inside <noscript>, so a scripted page never parses them: `nojs` says the charts
need JavaScript and, on a PROTOTYPE or INTERNAL page, prints the status sentence statusBanner
prints; `nojs-byline` prints the revision date, the corrections sentence, the headline
figures' scope lines, the hero's breaks_if and the cite line, in the words PV.madeAndChecked,
PV.correctionsSummary, PV.figures and PV.breaksIf use. The revision date is stamp_cite.py's
(git's), so a commit that touches a page folder on a new day leaves this region stale until
this file is re-run: [static] says so.

A NEW PAGE (the W4 content PR): declare `glossary` in claims.json, put the two marker lines
where the block belongs (empty between them), and run this file.
"""
from __future__ import annotations

import hashlib
import html
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path

import draw_hub_pictures
import masthead
import stamp_cite

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.path.join(HERE, "..", ".."))
REGION = re.compile(r"([ \t]*)(<!-- pv:static ([\w-]+) -->)(.*?)<!-- /pv:static -->", re.S)


def _load(*parts):
    with open(os.path.join(WEB, *parts), encoding="utf-8") as fh:
        return json.load(fh)


def words_html(spec: dict, glossary: dict) -> str:
    """The "Words on this page" block, as PV.wordsOnPage renders it."""
    g = spec.get("glossary") or {}
    by = {t["term"]: t for t in glossary.get("terms", [])}
    items = []
    for term in g.get("terms") or []:
        t = by.get(term)
        if not t:
            raise ValueError(f"glossary term {term!r} is defined nowhere in _data/glossary.json")
        short = re.sub(rf"\b({re.escape(term)}\w*)", r"<b>\1</b>", t["short"], count=1, flags=re.I)
        text = " ".join(x for x in (short, t.get("long"), (g.get("notes") or {}).get(term)) if x)
        items.append(f'<li data-term="{html.escape(term)}">{text}</li>')
    return ('<details class="pv-words"><summary>Words on this page</summary><ul>\n'
            + "\n".join(items) + "\n</ul></details>")


def jobcounts_html(jc: dict) -> str:
    """The hub's job-count table, as PV.jobCounts renders it."""
    head = "".join(f'<th scope="col">{h}</th>' for h in ("Total", "Industry", "Year", "Source", "Story"))
    n = NUMBER.get(len(jc["rows"]), str(len(jc["rows"])))
    rows = "\n".join(
        f'<tr><th scope="row">{r["total"]}</th><td>{r["industry"]}</td><td>{r["year"]}</td>'
        f'<td>{r["source"]}</td><td><a href="../{r["story"]}/">{r["label"]}</a></td></tr>'
        for r in jc["rows"])
    return (f'<div class="pv-jobcounts-mount" id="{jc["anchor"]}"><div class="pv-jobcounts-scroll">'
            '<table class="pv-jobcounts">\n'
            f'<caption>Why the job counts differ: {n} totals, for twelve counties unless the row says eighteen</caption>\n'
            f"<thead><tr>{head}</tr></thead>\n<tbody>\n{rows}\n</tbody></table></div></div>")


def plant_html(spec: dict) -> str:
    """The "If you run a plant here" box, as PV.plantBox renders it, followed by the page's
    "Quote this" sentence for readers without scripting (the how-we-checked box that carries
    it is written by script; with scripting on, <noscript> renders nothing)."""
    items = "".join(f'<li data-claims="{html.escape(" ".join(i.get("claims") or []))}">{i["text"]}</li>'
                    for i in spec.get("plant") or [])
    q = (spec.get("quote") or {}).get("text")
    quote = (f'\n<noscript><p class="pv-quote"><b>Quote this:</b> \u201c<span class="pv-quote-text">'
             f'{q}</span>\u201d</p></noscript>') if q else ""
    return ('<section class="pv-plant-band"><div class="wrap"><aside class="pv-plant" aria-labelledby="pv-plant-h">\n'
            f'<h2 id="pv-plant-h">If you run a plant here</h2>\n<ul>{items}</ul>\n</aside>{quote}</div></section>')


NUMBER = {2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten"}
# The same words as STATUS in _shared/picviz.js (statusBanner) and BANNER in tools/disclosure.mjs.
STATUS = {"PROTOTYPE": ("Prototype:", "a public draft. Figures may change; check with PIC before citing."),
          "INTERNAL": ("Internal working view:", "deliberately unlisted and not for citation.")}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December"]


def long_date(iso: str) -> str:
    y, m, d = iso.split("-")
    return f"{int(d)} {MONTHS[int(m) - 1]} {y}"


def status_of(page: str) -> str | None:
    """The page's declared meta.status, read as tools/disclosure.mjs reads it."""
    if page == "index":
        return _load("index", "data", "counts.json").get("status")
    found = {_load(f)["meta"].get("status") for f in masthead.masthead_files(page)}
    return found.pop() if len(found) == 1 else None


def revised(page: str) -> str:
    """stamp_cite's date, as a ValueError (which [static] reports) rather than its sys.exit."""
    try:
        return stamp_cite.revised(page)
    except (SystemExit, OSError, subprocess.CalledProcessError) as exc:
        raise ValueError(f"{page}: no revision date from git ({exc})") from None


def nojs_html(page: str) -> str:
    """At the top of <main>: what is missing without scripting, then the status sentence."""
    word = status_of(page)
    st = STATUS.get(word or "")
    status = f'\n<p class="pv-status" data-status="{word}"><b>{st[0]}</b> {st[1]}</p>' if st else ""
    if page == "defense-awards":
        return ('<noscript><div class="wrap pv-nojs"><p>The charts need JavaScript. '
                'Read the figures below or download the <a href="../defense-awards/data/defense-awards.json">'
                f'text version</a>.</p>{status}</div></noscript>')
    if page == "unanswered":
        return ('<noscript><div class="wrap pv-nojs"><p>The chart and question list need JavaScript. '
                'Read the <a href="../unanswered/data/questions.json">text version with all questions and figures</a>.</p>'
                f"{status}</div></noscript>")
    if page in ("index", "key-figures"):
        return "<!-- All figures and links are available without JavaScript. -->"
    if page == "freight":   # its partner tables are static HTML (freight_regions), so only the charts and method box need scripting
        return ('<noscript><div class="wrap pv-nojs">'
                "<p>This page\u2019s charts and how-we-checked box need JavaScript; the figures below are the text version, and its partner tables work without it.</p>"
                f"{status}</div></noscript>")
    if page in ("value-per-worker", "forty-billion", "patents", "location-quotient", "cluster-health", "programs", "collaboration", "reach",
                "cost-scissors", "realwage", "revisions", "atlas"):
        charts = "chart" if page == "forty-billion" else "charts"
        return ('<noscript><div class="wrap pv-nojs">'
                f"<p>To see this page’s {charts} you need JavaScript; the figures below are the text version.</p>"
                f"{status}</div></noscript>")
    return ('<noscript><div class="wrap pv-nojs">'
            "<p>This page\u2019s charts and tables need JavaScript; the figures below are the text version.</p>"
            f"{status}</div></noscript>")


def nojs_byline_html(page: str, spec: dict, corr: dict, title: str, url: str) -> str:
    """After the byline: what the scripted byline, figures and how-we-checked box carry."""
    when = revised(page)
    out = [f'<p>Revised <time datetime="{when}">{long_date(when)}</time>.']
    pub = [e for e in corr.get("pages", {}).get(page, []) if not e.get("before_publication")]
    if pub and page != "index":
        moved = sorted(set(corr.get("headlines", {}).get(page) or []))
        n = len(pub)
        out[0] += (f" <span data-pv-corr-sum>{n} correction{'' if n == 1 else 's'} since publication. " + (
            f"Headline wording last changed {long_date(moved[-1])} (<a href=\"https://github.com/"
            f"polymerindustrycluster/evidence-room/commits/main/{page}/index.html\">repository history</a>)."
            if moved else "Headline unchanged.") +
            f' See them in the <a href="../corrections/?page={page}">corrections log</a>.</span>')
    out[0] += "</p>"
    def line(sc): return " \u00b7 ".join(sc[k] for k in ("industry", "place", "period", "source"))
    scoped = [c["scope"] for c in spec.get("claims") or [] if c.get("scope")]
    # A scope with `label` belongs to another figure on the page, not the headline, so it prints under its label.
    scopes = list(dict.fromkeys(line(sc) for sc in scoped if not sc.get("label")))
    others = list(dict.fromkeys(f'{sc["label"]}: {line(sc)}' for sc in scoped if sc.get("label")))
    if scopes:
        out.append("<p>What the headline figures cover:</p><ul>" +
                   "".join(f"<li>{x}</li>" for x in scopes) + "</ul>")
    if others:
        out.append("<p>Other figures on this page:</p><ul>" +
                   "".join(f"<li>{x}</li>" for x in others) + "</ul>")
    hero = next((c for c in spec.get("claims") or [] if c["id"] == spec.get("hero")), None)
    if hero and hero.get("breaks_if") and hero.get("guards"):
        out.append(f'<p><b>This finding breaks if:</b> {hero["breaks_if"]}</p>')
    status = status_of(page)
    if status == "INTERNAL":
        out.append("<p>Internal working view for the Polymer Industry Cluster (PIC); "
                   "deliberately unlisted and not for citation.</p>")
    else:
        pub_as = "Polymer Industry Cluster (PIC). Version" if page == "index" \
            else "Polymer Industry Cluster (PIC) Evidence Room, version"
        stop = "" if re.search(r"[?!.]$", title) else "."
        out.append(f'<p><b>Cite as:</b> Swanson, J., Polymer Industry Cluster ({when[:4]}). <cite>{title}</cite>{stop} '
                   f'{pub_as} <time datetime="{when}">{long_date(when)}</time>. <a href="{url}">{url}</a>. '
                   "Creative Commons Attribution 4.0 (CC BY 4.0).</p>")
    return '<noscript><div class="pv-nojs">\n' + "\n".join(out) + "\n</div></noscript>"


def story_groups() -> dict:
    groups = _load("index", "story-order.json")
    slugs = [a for stories in groups.values() for a in stories]
    want = {a for a in os.listdir(WEB) if not a.startswith(("_", "."))
            and a not in {"index", "dist", "tools", "node_modules", "shots"}
            and a not in masthead.UNCARDED and not Path(WEB, a, ".unlisted").exists()
            and Path(WEB, a, "index.html").is_file()}
    if len(slugs) != len(set(slugs)) or set(slugs) != want:
        raise ValueError(f"story order has duplicates or differs from listed stories: {sorted(set(slugs) ^ want)}")
    return groups


def next_title(slug: str) -> str:
    """The story's question, or its headline when the question carries a digit: a Read next
    link is printed on other pages, and DESIGN.md's number freeze lets no page print a number
    it did not print before (Cost Scissors asks about 2022; Funding map never printed 2022)."""
    src = Path(WEB, slug, "index.html").read_text(encoding="utf-8")
    found = re.findall(r"<p\b[^>]*\bdata-kicker\b[^>]*>(.*?)</p>", src, re.S)
    heads = re.findall(r"<h1\b[^>]*>(.*?)</h1>", src, re.S)
    if len(found) != 1 or len(heads) != 1:
        raise ValueError(f"{slug}: expected one data-kicker eyebrow and one headline")
    for text in (flat(found[0]), flat(heads[0])):
        if not re.search(r"\d", text):
            return html.escape(text)
    raise ValueError(f"{slug}: both its question and its headline carry a number, so no Read next title")


def readnext_regions(groups: dict) -> dict[str, str]:
    """READ NEXT, one rule for every story (DESIGN.md, 11 December 2026): the story after this
    one in its hub group, wrapping, and the first story of the next group, wrapping. Following
    either link reaches every story; each is the target's question, so no number is new."""
    order = [list(stories) for stories in groups.values()]
    out = {}
    for g, stories in enumerate(order):
        for i, slug in enumerate(stories):
            picks = [stories[(i + 1) % len(stories)], order[(g + 1) % len(order)][0]]
            picks = [p for j, p in enumerate(picks) if p != slug and p not in picks[:j]]
            items = "".join(f'<li><a href="../{p}/">{next_title(p)}</a></li>' for p in picks)
            out[slug] = f'<nav class="pv-next" aria-label="Read next"><h2>Read next</h2><ul>{items}</ul></nav>'
    return out


def thumb_inputs(slug: str) -> str:
    root = Path(WEB)
    inputs = [root / slug / "app.js", root / "_shared/picviz.js", root / "tools/shots.mjs"]
    for folder in ("data", "img", "assets"):
        inputs += [p for p in (root / slug / folder).rglob("*") if p.is_file() and not p.name.startswith(".")]
    inputs += list((root / slug).glob("*.css"))
    inputs += list((root / "_shared").rglob("*.css"))
    inputs += list((root / "_shared/fonts").glob("*.woff2"))
    pairs = [(str(p.relative_to(root)), hashlib.sha256(p.read_bytes()).hexdigest()) for p in sorted(inputs)]
    # a key figure kept in the data (tools/_keyfigure.mjs) is a capture input too, so a changed one goes stale
    key = data_key(slug)
    if key is not None:
        pairs.append((f"{slug}/claims.json#key_figure", hashlib.sha256(json.dumps(key, sort_keys=True).encode()).hexdigest()))
    return hashlib.sha256(json.dumps(pairs).encode()).hexdigest()


def data_key(slug: str):
    """claims.json key_figure: the key figure of a page whose standfirst states it, kept out of a tile."""
    path = Path(WEB, slug, "claims.json")
    return json.loads(path.read_text(encoding="utf-8")).get("key_figure") if path.exists() else None


SCOPE_FIELDS = ("industry", "place", "period", "source")
# These tiles predate scope chips or carry a recorded reason to omit one.
# A tile's data-claim takes precedence; a changed key must name its own claim.
KEY_CLAIMS = {
    "laborshed": ("ls-summit-under-half", "7c53a74008ffe615"),
    "wages": ("headline-median-premium", "02e5b57b1652e5ed"),
    "federal-money": ("fed-closed-average", "2db1da15d678c537"),
    "cluster-health": ("workplaces-recent-contrast", "958bdc7f00162021"),
    "churn": ("churn-totals", "8dd2013226f76836"),
    "reach": ("rch-impact-top-decile", "f26573fd545647bc"),
    "revisions": ("rev-share", "a5abb0a5380db382"),
    "sources": ("src-register-size", "6e1fbb8a6894cd49"),
    "timeline": ("tl-cadence-before-after", "d7c5e3f1f596d334"),
}
STATIC_KEY = re.compile(r'<div class="figv key">\s*<div class="n">(.*?)</div>\s*<div class="k">(.*?)</div>', re.S)


def flat(markup: str) -> str:
    markup = re.sub(r"<br\b[^>]*>", " ", markup, flags=re.I)
    return " ".join(html.unescape(re.sub(r"<[^>]*>", "", markup)).split())


def story_html(slug: str, geo: str, capture: dict) -> tuple[str, str, str]:
    src = Path(WEB, slug, "index.html").read_text(encoding="utf-8")
    headlines = re.findall(r"<h1\b[^>]*>(.*?)</h1>", src, re.S)
    eyebrows = re.findall(r"<p\b[^>]*\bdata-kicker\b[^>]*>(.*?)</p>", src, re.S)
    if len(headlines) != 1 or len(eyebrows) != 1:
        raise ValueError(f"{slug}: expected one headline and one data-kicker eyebrow")
    spec = _load(slug, "claims.json")
    title, question = map(lambda value: html.escape(flat(value)), (headlines[0], eyebrows[0]))
    figure = capture["figure"]
    static = STATIC_KEY.findall(src)
    if static:
        if len(static) != 1:
            raise ValueError(f"{slug}: expected exactly one key figure")
        if tuple(map(flat, static[0])) != (figure["value"], figure["label"]):
            raise ValueError(f"{slug}: the marked key figure changed; run node tools/shots.mjs --thumbs {slug}")
    number, label = figure["value"], figure["label"]
    if not number or not label:
        raise ValueError(f"{slug}: key figure has no value or label")
    claim_id = figure.get("claim")
    if not claim_id:
        claim_id, expected_signature = KEY_CLAIMS.get(slug, (None, None))
        signature = hashlib.sha256(f"{number}\0{label}".encode()).hexdigest()[:16]
        if signature != expected_signature:
            raise ValueError(f"{slug}: the changed key figure must name its claim")
    claim = next((c for c in spec["claims"] if c["id"] == claim_id), None)
    scope = (claim or {}).get("scope")
    if not scope or not all(scope.get(field) for field in SCOPE_FIELDS):
        raise ValueError(f"{slug}: the key figure's claim {claim_id!r} has no complete scope")
    if not capture["alt"]:
        raise ValueError(f"{slug}: the first chart has no description")
    status = status_of(slug)
    if status not in ("PUBLISHED", "PROTOTYPE"):
        raise ValueError(f"{slug}: listed story declares {status!r}")
    prototype = ' · <span class="prototype">Prototype</span>' if status == "PROTOTYPE" else ""
    where_when = html.escape(f'{scope["place"]} · {scope["period"]}')
    href = f"../{slug}/"
    link = f'<a class="card" href="{href}" data-slug="{slug}" data-geo="{html.escape(geo)}">'
    location = f'<p class="hub-scope">{where_when}{prototype}</p>'
    basis = html.escape(", ".join(scope[field] for field in SCOPE_FIELDS))
    draft = '; <span class="prototype">Prototype</span>' if prototype else ""
    row = (f'<tr class="numbers-row" data-story="{slug}" role="row">\n'
           f'  <th scope="row" role="rowheader" class="question"><a href="{href}">{question}</a></th>\n'
           f'  <td role="cell"><b class="value">{html.escape(number)}</b> <span>{html.escape(label)}</span></td>\n'
           f'  <td role="cell">{title}</td><td class="basis" role="cell">{basis}{draft}</td>\n</tr>')
    if slug == "peers":
        quote = html.escape(spec["quote"]["text"])
        lead = (f'<section class="hub-lead">\n<div>\n{link}\n'
                f'  <p class="hub-kicker">{question}</p>\n'
                f'  <h1>{title}</h1>\n'
                f'  <p class="hub-quote">{quote}</p>\n'
                f'  {location}\n</a>\n</div>\n{lead_chart_html()}\n</section>')
        return "", row, lead
    if slug in draw_hub_pictures.DRAW:
        second = (f'{link}\n  <img class="hub-picture" src="img/{slug}.svg" width="600" height="400" alt="" '
                  f'loading="lazy">\n  <p class="hub-kicker">{question}</p>\n  <h3>{title}</h3>\n  {location}\n</a>')
        return second, row, ""
    return f'<li>{link}\n  <h3>{title}</h3>\n  {location}\n</a></li>', row, ""


def lead_chart_html() -> str:
    """The lead chart: jobs in the ten largest states, drawn as static SVG so it reads with scripting off.
    The viewBox is the width of a phone column, so no label paints under 12 pixels there."""
    data = _load("index", "data", "states.json")
    states, meta = data["states"], data["meta"]
    top = _load("peers", "data", "peers.json")["states"]["326"]["top"][:10]
    if [(s["name"], s["emp"]) for s in states] != [(t["name"].split(" -- ")[0], t["emp"]) for t in top]:
        raise ValueError("index/data/states.json differs from the ten largest rows of peers/data/peers.json")
    width, row, left, right = 440, 36, 150, 80
    biggest = states[0]["emp"]
    x = lambda value: left + value / biggest * (width - left - right)
    marks = []
    for i, state in enumerate(states):
        y, lead = i * row, i == 0
        name, jobs = html.escape(state["name"]), f'{state["emp"]:,}'
        weight = ' font-weight="900"' if lead else ""
        marks.append(f'<rect x="{left}" y="{y + 3}" width="{x(state["emp"]) - left:.1f}" height="{row - 8}" '
                     f'fill="{"#0C6473" if lead else "#B5D3D9"}"/>'
                     f'<text x="{left - 10}" y="{y + row / 2 + 5}" text-anchor="end" font-size="17"{weight}>{name}</text>')
        if i < 2:
            marks.append(f'<text x="{x(state["emp"]) + 8:.1f}" y="{y + row / 2 + 6}" font-size="17" '
                         f'font-weight="{900 if lead else 700}">{jobs}</text>')
    gap = states[0]["emp"] - states[1]["emp"]
    desc = (f'Bar chart of the ten states with the most plastics and rubber manufacturing jobs in {meta["year"]}. '
            f'{states[0]["name"]} leads with {states[0]["emp"]:,}, {gap:,} ahead of {states[1]["name"]} '
            f'with {states[1]["emp"]:,}.')
    caption = (f'Plastics and rubber manufacturing jobs in the ten largest states, {meta["year"]} annual average '
               f'({meta["source"].split(",")[0].replace(" open data", "")}).')
    return (f'<figure class="hub-chart"><svg viewBox="0 0 {width} {len(states) * row}" role="img" '
            f'aria-labelledby="hub-chart-title"><title id="hub-chart-title">{html.escape(desc)}</title>'
            f'{"".join(marks)}</svg>\n<figcaption>{html.escape(caption)}</figcaption></figure>')


def story_regions(groups: dict, captures: dict) -> tuple[str, str, str, str]:
    """(list, rows, lead, seconds): the story list under its question headings, the Key figures rows,
    the lead, and the three second stories."""
    cards, rows, lead, seconds = [], [], "", []
    if set(captures) != {slug for stories in groups.values() for slug in stories}:
        raise ValueError("thumbnail manifest must contain every listed story exactly once")
    if set(draw_hub_pictures.DRAW) | {"peers"} != set(next(iter(groups.values()))):
        raise ValueError("the first story group must be the lead and the three second stories")
    for group, stories in groups.items():
        name = html.escape(group)
        listed = []
        rows.append(f'<tbody role="rowgroup"><tr class="numbers-group" role="row">'
                    f'<td colspan="4" role="rowheader"><h2>{name}</h2></td></tr>')
        for slug, geo in stories.items():
            card, row, opening = story_html(slug, geo, captures[slug])
            if opening:
                lead = opening
            elif slug in draw_hub_pictures.DRAW:
                seconds.append(card)
            else:
                listed.append(card)
            rows.append(row)
        if listed:
            cards.append(f'<section class="hub-group"><h2>{name}</h2><ul>\n' + "\n".join(listed) + "\n</ul></section>")
        rows.append("</tbody>")
    if not lead:
        raise ValueError("peers: missing the hub lead")
    headings = "".join(f'<th scope="col" role="columnheader">{name}</th>'
                       for name in ("Question", "Figure", "Finding", "Basis"))
    table = ['<table class="numbers-table" role="table" aria-label="Key figures by story">',
             f'<thead role="rowgroup"><tr role="row">{headings}</tr></thead>', *rows, "</table>"]
    start = html.escape(next(iter(groups)))
    return ("\n".join(cards), "\n".join(table), lead,
            f'<section class="hub-seconds" aria-label="{start}">\n' + "\n".join(seconds) + "\n</section>")


def check_thumbnails(groups: dict, captures: dict) -> list[tuple[str, str]]:
    """Each story's marked key figure must be current (Key figures reads it from the capture), and the
    three drawn hub pictures must be current. The hub shows no other story picture."""
    problems = []
    for slug in (slug for stories in groups.values() for slug in stories):
        if captures[slug]["inputs"] != thumb_inputs(slug):
            problems.append((slug, f"chart or key figure inputs changed; run node tools/shots.mjs --thumbs {slug}"))
        if data_key(slug) is None and not STATIC_KEY.search(Path(WEB, slug, "index.html").read_text(encoding="utf-8")):
            app = Path(WEB, slug, "app.js").read_text(encoding="utf-8")
            if not re.search(r"""\[\s*['"]key['"]\s*,""", app):
                problems.append((slug, "no marked key figure in the story"))
    return problems + draw_hub_pictures.problems()


def defense_regions(data: dict) -> dict[str, str]:
    ohio, us, trim = data["ohio"], data["us"], data["trimmed"]
    polymer, redacted = data["polymer"], data["redacted"]
    paragraphs = {
        "totals": (
            f'Defense made {ohio["defense"]:,} of {ohio["rows"]:,} Ohio awards and '
            f'{us["defense"]:,} of {us["rows"]:,} US awards. It awarded '
            f'${ohio["defense_dollars"]/1e6:.1f} million of ${ohio["dollars"]/1e6:.1f} million in Ohio '
            f'and ${us["defense_dollars"]/1e9:.2f} billion of ${us["dollars"]/1e9:.2f} billion nationwide.'),
        "trimmed": (
            f'Without Ohio’s {trim["firms_removed"]} most-awarded firms and their {trim["removed"]} awards, '
            f'Defense made {trim["share"]:.1f}% of the rest, '
            f'{trim["gap"]:.1f} points above the US share.'),
        "polymer": (
            f'Defense made {polymer["defense"]} of the {polymer["rows"]} Ohio awards matching the polymer word list '
            f'({100*polymer["defense"]/polymer["rows"]:.0f}%) and {ohio["defense"]:,} of all {ohio["rows"]:,} Ohio awards ({ohio["share"]:.0f}%).'),
        "redactions": (
            f'For {redacted["us"]} Defense awards nationwide, {redacted["ohio"]} in Ohio, '
            'the abstract was redacted, so only the title could match.'),
    }
    regions = {key: f'<p id="{key}">{value}</p>' for key, value in paragraphs.items()}
    years = " ".join(f'The award-count gap was {row["gap"]:.1f} points in {year}.'
                     for year, row in data["years"].items())
    regions["annual-text"] = f"<noscript><p>{years}</p></noscript>"
    return regions


def freight_regions(data: dict) -> dict[str, str]:
    """Freight's partner tables, so the fold under the partner chart holds its rows without scripting."""
    whole = lambda v: f"{math.floor(v + 0.5):,}"
    tables = []
    for side, label in (("arrives", "Largest domestic sources of shipments to the zone"),
                        ("leaves", "Largest domestic destinations of shipments from the zone")):
        rows = "".join(f'<tr><th scope="row">{html.escape(r["name"])}</th><td>{whole(r["value_millions"])}</td>'
                       f'<td>{whole(r["weight_thousand_short_tons"])}</td></tr>'
                       for r in data["framework"]["top_domestic_partners"][side])
        tables.append(f'<table class="freight-table"><caption>{label}</caption><thead><tr><th scope="col">Freight zone</th>'
                      f'<th scope="col">$&nbsp;million</th><th scope="col">Thousand short tons</th></tr></thead>'
                      f'<tbody>{rows}</tbody></table>')
    return {"partner-tables": "\n".join(tables)}


def realwage_regions(data: dict) -> dict[str, str]:
    """Realwage's chart tables, so each chart's table opens without scripting."""
    from decimal import Decimal, ROUND_HALF_UP
    whole = lambda v: f"{math.floor(v + 0.5):,}"
    usd = lambda v: "$" + whole(v)
    idx = lambda v: str(Decimal(str(v)).quantize(Decimal("0.1"), ROUND_HALF_UP))  # 92.55 prints 92.6, not 92.5
    name = lambda r: r["name"].replace("'", "’").split(" (")[0]

    def table(chart, caption, head, rows):
        body = "".join("<tr>" + "".join((f'<th scope="row">{html.escape(c)}</th>' if i == 0 else f"<td>{c}</td>")
                                        for i, c in enumerate(r)) + "</tr>" for r in rows)
        return (f'<details class="pv-table" data-pv-for="{chart}"><summary>Table view: {caption}</summary>'
                f'<div class="pv-tablewrap"><table><caption>{caption}</caption><thead><tr>'
                + "".join(f'<th scope="col">{h}</th>' for h in head) + f"</tr></thead><tbody>{body}</tbody></table></div></details>")

    big, metros = data["big"], data["metros"]
    ak = next(r for r in metros if r["area"] == "10420")
    flips = [r for r in big if r["nominal"] > ak["nominal"] and r["real"] < ak["real"]]
    def at_floor(floor):
        s = [r for r in metros if r["emp"] >= floor]
        return (len(s), 1 + sum(r["nominal"] > ak["nominal"] for r in s), 1 + sum(r["real"] > ak["real"] for r in s))
    fields = [("All matched metros", (len(metros), ak["rank_nominal"], ak["rank_real"]))] + [
        (f"Metros with {f:,}+ jobs", at_floor(f)) for f in (1000, 2000, 5000)]
    return {
        "open-table": table("open", "the 29 metros, ranked by what the wage buys",
            ["Metro", "Average weekly wage", "Price index", "What it buys", "Rank on wage", "Rank on what it buys"],
            [[name(r), usd(r["nominal"]), idx(r["rpp"]), usd(r["real"]), r["big_rank_nominal"], r["big_rank_real"]]
             for r in sorted(big, key=lambda r: r["big_rank_real"])]),
        "prices-table": table("strip", "price index of every matched metro, lowest first",
            ["Metro", "Price index"], [[name(r), idx(r["rpp"])] for r in sorted(metros, key=lambda r: r["rpp"])]),
        "flips-table": table("flips", "Akron and the five metros with 2,000+ jobs that pay more but buy less",
            ["Metro", "Average weekly wage", "What it buys"],
            [[name(r), usd(r["nominal"]), usd(r["real"])] for r in [ak] + sorted(flips, key=lambda r: -r["real"])]),
        "floors-table": table("floors", "Akron’s rank in four fields of metros",
            ["Field", "Metros", "Akron on wage", "Akron on what it buys"],
            [[label, n, nom, real] for label, (n, nom, real) in fields]),
    }


def programs_regions(data: dict) -> dict[str, str]:
    """Programs' chart tables, so each chart's table opens without scripting."""
    whole = lambda v: f"{math.floor(v + 0.5):,}"
    cap = lambda s: re.sub(r"\bIncorporated\b", "", re.sub(r"\b[a-z]", lambda m: m.group(0).upper(), s.lower())).strip() if s == s.upper() else s

    def table(chart, caption, head, rows, note=""):
        # note: read in the open table only, so the summary stays short
        body = "".join("<tr>" + "".join((f'<th scope="row">{html.escape(str(c))}</th>' if i == 0 else f"<td>{c}</td>")
                                        for i, c in enumerate(r)) + "</tr>" for r in rows)
        return ((f'<details class="pv-table" data-pv-for="{chart}">' if chart else '<details class="pv-table">')
                + f'<summary>Table view: {caption}</summary><div class="pv-tablewrap"><table><caption>{caption}{". " + note if note else ""}</caption><thead><tr>'
                + "".join(f'<th scope="col">{h}</th>' for h in head) + f"</tr></thead><tbody>{body}</tbody></table></div></details>")

    L, B = data["layers"], data["base"]
    MIRROR_YEARS = "Years are the federal mirror’s labels: its 2021 and 2022 hold 2020 and 2021, and 2022 is missing"
    years = lambda rows: [[y, whole(v)] for y, v in rows]
    return {
        "spine-table": table("spine", "programs past ten recorded completions that reported one in 2023",
            ["Group", "Programs", "Reported in 2023", "Share"],
            [[name, whole(L[k]["ever"]), whole(L[k]["still"]), f'{round(L[k]["survive_pct"])}%'] for name, k in
             (("Polymer technician programs", "technician"), ("Six peer trades combined", "control"), ("Polymer degree programs", "degree"))]),
        "series-table": table("series", "US polymer completions per year, 1991–2023", ["Year", "Completions"],
            years((r["year"], r["awards"]) for r in data["series"])),
        "base-table": table("base", f'all {B["ever"]} technician records since 1991, by size and span',
            ["Measure", "Records", "Share"],
            [["Ten or fewer recorded completions", B["le10_awards"], f'{B["le10_awards_pct"]}%'],
             ["Span of five years or less", B["le5_years"], f'{B["le5_years_pct"]}%'],
             ["Both at once", B["both"], f'{B["both_pct"]}%']])
            + table(None, f'Ohio’s {data["ohio"]["tech_ever"]} technician records, largest first',
            ["Institution", "Award", "Years recorded (mirror labels)", "Recorded completions", "Status in the record"],
            [[cap(r["institution"]), r["award"], f'{r["first_year"]}–{r["last_year"]}', whole(r["total_awards"]), r["status"]]
             for r in data["ohio"]["programs"]]),
        "working-table": table("working", f'all {len(data["top_tech"])} technician programs with 100+ recorded completions',
            ["Institution", "State", "Award", "Years recorded (mirror labels)", "Recorded completions", "Status in the record"],
            [[cap(r["institution"]), r["state"], r["award"], f'{r["first_year"]}–{r["last_year"]}', whole(r["total_awards"]), r["status"]]
             for r in data["top_tech"]], note=MIRROR_YEARS),
        "ua-table": table("ua", "University of Akron Main Campus polymer completions per year", ["Year", "Completions"],
            years((int(y), v) for y, v in data["ua"]["series"].items())),
    }


def reach_regions(data: dict) -> dict[str, str]:
    """Reach's chart tables, so each chart's table opens without scripting."""
    from decimal import Decimal, ROUND_HALF_UP
    whole = lambda v: f"{math.floor(v + 0.5):,}"
    pct = lambda a, b: f"{Decimal(100 * a / b).quantize(Decimal('1'), ROUND_HALF_UP)}%"
    times = lambda v: f"{Decimal(str(v)).quantize(Decimal('0.01'), ROUND_HALF_UP)}×"

    def table(chart, caption, head, rows):
        body = "".join("<tr>" + "".join((f'<th scope="row">{html.escape(str(c))}</th>' if i == 0 else f"<td>{html.escape(str(c))}</td>")
                                        for i, c in enumerate(r)) + "</tr>" for r in rows)
        return (f'<details class="pv-table" data-pv-for="{chart}"><summary>Table view: {caption}</summary>'
                f'<div class="pv-tablewrap"><table><caption>{caption}</caption><thead><tr>'
                + "".join(f'<th scope="col">{h}</th>' for h in head) + f"</tr></thead><tbody>{body}</tbody></table></div></details>")

    T, top = data["totals"], data["top"]
    return {
        "open-table": table("open", "polymer papers by where the corresponding author works", ["Papers", "Count"],
            [["Contact at Akron or Case Western", whole(T["led"])], ["No local contact", whole(T["joined"])],
             ["No contact named, left out of the 1,222", whole(T["no_corresponding"])]]),
        "map-table": table("map", "the forty largest partner institutions",
            ["Institution", "Country", "City", "Contact here", "Contact elsewhere", "Shared papers"],
            [[r["name"], r.get("country") or "—", r.get("city") or "—", r["led"], r["joined"], r["total"]] for r in top]),
        "dir-table": table("dir", "the 14 largest partners, by where the contact works",
            ["Institution", "Contact here", "Contact elsewhere", "Share with the contact here"],
            [[r["name"], r["led"], r["joined"], pct(r["led"], r["led"] + r["joined"])] for r in top[:14]]),
        "impact-table": table("impact", "citations against the world average, by place among the papers",
            ["Place among the papers", "Citations against world average"],
            [[lab, times(v)] for lab, v in zip(["10th percentile", "25th percentile", "Median", "75th percentile", "90th percentile"], data["fwci_deciles"])]),
    }


def forty_billion_regions(data: dict) -> dict[str, str]:
    """Forty-billion's opening chart as a table, so its twin holds every bar without scripting."""
    f = data["figures"]
    rows = [("Claimed contribution to GDP", "No year given", "Ohio’s polymer industry", f'{f["claim"]["value"]}+'),
            ("GDP", f["products"]["year"], "Plastics and rubber products", f["products"]["value"]),
            ("Manufacturing value added", f["three"]["year"], f["three"]["scope"], f["three"]["value"]),
            ("Manufacturing value added", f["proxy"]["year"], "Products, resins and synthetics", f["proxy"]["value"]),
            ("Revenue estimate", f["revenue"]["year"], "Ohio share of two US markets", f["revenue"]["value"])]
    body = "".join(f'<tr><th scope="row">{html.escape(m)}</th><td>{y}</td><td>{html.escape(c)}</td><td>${v}</td></tr>'
                   for m, y, c, v in rows)
    return {"amounts-table": (
        '<details class="pv-table" data-pv-for="amounts"><summary>Table view: the five figures</summary>'
        '<div class="pv-tablewrap"><table><caption>Billions of dollars</caption><thead><tr>'
        '<th scope="col">Measure</th><th scope="col">Year</th><th scope="col">Covers</th><th scope="col">Billion dollars</th>'
        f'</tr></thead><tbody>{body}</tbody></table></div></details>')}


def value_per_worker_regions(data: dict) -> dict[str, str]:
    """Value per worker's two Census charts as tables, so each twin holds its rows without scripting."""
    pct = lambda v: ("−" if v < 0 else "+") + f"{abs(v):.2f}%"
    def table(id_, summary, caption, head, rows):
        heads = "".join(f'<th scope="col">{h}</th>' for h in head)
        body = "".join("<tr>" + "".join((f'<th scope="row">{c}</th>' if i == 0 else f"<td>{c}</td>")
                                        for i, c in enumerate(r)) + "</tr>" for r in rows)
        return (f'<details class="pv-table" data-pv-for="{id_}"><summary>Table view: {summary}</summary>'
                f'<div class="pv-tablewrap"><table><caption>{caption}</caption><thead><tr>{heads}</tr></thead>'
                f'<tbody>{body}</tbody></table></div></details>')
    years = data["years"]
    rates = [(y, f'${r["ohio"]["6"]["HOURS"]["ohio"]:.2f}', f'${r["ohio"]["6"]["HOURS"]["us_at_ohio_mix"]:.2f}',
              pct(r["ohio"]["6"]["HOURS"]["gap_pct"])) for y, r in years.items()]
    gap = lambda s: pct(s["gap_low_pct"]) if s["exact"] else f'{pct(s["gap_low_pct"])} to {pct(s["gap_high_pct"])}'
    first, last = [{s["state"]: s for s in r["hourly_rank"]["6"]["included"]} for r in years.values()]
    states = [(name, gap(first[name]), gap(row)) for name, row in last.items()]
    return {
        "rates-table": table("rates", "value added per production-worker hour", "Dollars per production-worker hour, each year’s prices",
                             ["Year", "Ohio", "US at Ohio’s mix", "Ohio against the benchmark"], rates),
        "states-table": table("states", "each state against its benchmark", "Gap against each state’s benchmark; a range where Census withholds hours",
                              ["State", *years], states),
    }


def patents_regions(data: dict, grants: dict) -> dict[str, str]:
    """Patents' three chart tables and its grant table, so each holds its rows without scripting."""
    n = lambda v: f"{math.floor(v + 0.5):,}"
    def table(id_, caption, head, rows):
        label = caption.split(". ")[0]
        heads = "".join(f'<th scope="col">{h}</th>' for h in head)
        body = "".join("<tr>" + "".join((f'<th scope="row">{c}</th>' if i == 0 else f"<td>{c}</td>")
                                        for i, c in enumerate(r)) + "</tr>" for r in rows)
        return (f'<details class="pv-table" data-pv-for="{id_}"><summary>Table view: {label}</summary>'
                f'<div class="pv-tablewrap"><table><caption>{caption}</caption><thead><tr>{heads}</tr></thead>'
                f'<tbody>{body}</tbody></table></div></details>')
    rows = data["rows"]
    done = [r for r in rows if r["complete"]]
    base = done[0]
    idx = lambda r, k: f"{r[k] / base[k] * 100:.1f}"
    share = lambda c, t: f"{100 * c / t:.2f}"
    grant_head = ["Grant year", "Grants", "With a US inventor address", "All inventor addresses abroad",
                  "Unresolved", "Share with no US inventor address"]
    grant_rows = "".join(
        f'<tr><th scope="row">{r["year"]}</th><td>{n(r["grants"])}</td><td>{n(r["with_us"])}</td>'
        f'<td>{n(r["all_abroad"])}</td><td>{n(r["unresolved"])}</td>'
        f'<td>{share(r["all_abroad"], r["grants"])}–{share(r["all_abroad"] + r["unresolved"], r["grants"])}%</td></tr>'
        for r in grants["rows"])
    return {
        "idxtable": table("idxtable", "Indexed to 2015 = 100, complete years, US inventor addresses",
                          ["Year", "Ohio polymer", "US polymer", "Ohio all classes", "US all classes"],
                          [(r["year"], idx(r, "ohio"), idx(r, "us_inv"), idx(r, "ohio_all"), idx(r, "us_inv_all")) for r in done]),
        "barstable": table("barstable", "Ohio polymer applications by filing year", ["Year", "Filed", "Status"],
                           [(r["year"], n(r["ohio"]), "complete" if r["complete"] else "still filling (after cutoff)") for r in rows]),
        "citytable": table("citytable", "Anchor-city counts, complete years. Small numbers; no ranking.",
                           ["Year", "Akron", "Cleveland", "Canton", "Youngstown"],
                           [(r["year"], r["akron"], r["cleveland"], r["canton"], r["youngstown"]) for r in done]),
        "grant-year-table": ('<table><caption>US polymer patent grants by grant year</caption><thead><tr>'
                             + "".join(f'<th scope="col">{h}</th>' for h in grant_head)
                             + f'</tr></thead><tbody>{grant_rows}</tbody></table>'),
    }


def location_quotient_regions(data: dict) -> dict[str, str]:
    """Location quotient's chart tables, so each holds its rows without scripting; app.js
    redraws only the trend table, when a reader picks another industry."""
    def num(v):  # toLocaleString("en-US")
        return f"{v:,.0f}" if v == int(v) else f"{v:,.3f}".rstrip("0")
    def fx(v):  # app.js fx(): never a rounded-up digit, one decimal at 10 and above
        s = f"{v:.1f}" if v >= 10 else f"{v:.2f}" if math.floor(v * 100 + 0.5) % 10 else f"{v:.1f}"
        return s + "×"
    def table(id_, caption, head, rows):
        label = caption.split(". ")[0]
        heads = "".join(f'<th scope="col">{h}</th>' for h in head)
        body = "".join("<tr>" + "".join((f'<th scope="row">{c}</th>' if i == 0 else f"<td>{c}</td>")
                                        for i, c in enumerate(r)) + "</tr>" for r in rows)
        return (f'<details class="pv-table" data-pv-for="{id_}"><summary>Table view: {label}</summary>'
                f'<div class="pv-tablewrap"><table><caption>{caption}</caption><thead><tr>{heads}</tr></thead>'
                f'<tbody>{body}</tbody></table></div></details>')
    latest = data["meta"]["years"][1]
    cnty = [a for a in data["areas"] if a["code"] not in ("39000", "US000")]
    codes = {a["code"] for a in cnty}
    cells = data["cells"]
    comp = {(c["naics"], c["year"]): c for c in data["composite"]}
    cell = {(c["name"], c["naics"], c["year"]): c for c in cells}
    years = sorted({c["year"] for c in data["composite"]})

    trend = sorted((c for c in data["composite"] if c["naics"] == "3255" and c["lq"]), key=lambda c: c["year"])
    def nat_share(y):
        v = [(c["emp"] / c["local_total"]) / c["lq"] for c in cells if c["year"] == y and c["naics"] == "3255"
             and c["lq"] and c["emp"] and c["local_total"] and c["area"] in codes]
        return sum(v) / len(v)
    always = [a["code"] for a in cnty if all(any(c["year"] == y and c["area"] == a["code"] and c["naics"] == "3255"
                                                 and c["lq"] for c in cells) for y in years)]
    fixed = []
    for y in years:
        sel = [c for c in cells if c["year"] == y and c["naics"] == "3255" and c["area"] in always]
        emp, tot = sum(c["emp"] for c in sel), sum(c["local_total"] for c in sel)
        fixed.append((y, (emp / tot) / nat_share(y), emp))
    def heat_key(a):
        k = (cell.get((a["name"], "3255", latest)) or {}).get("lq")
        return (0, -k) if k is not None else (1, -((cell.get((a["name"], "326", latest)) or {}).get("lq") or 0))
    def missing(c):
        if not c or (c.get("emp") is None and not c.get("suppressed")):
            return "no row in the bureau’s file"
        return "withheld" if c.get("suppressed") else "location quotient unavailable"
    pts = [c for c in cells if c["year"] == latest and c["area"] in codes and c["lq"] and c["emp"]]
    top = sorted(pts, key=lambda c: -c["lq"])[:12]
    v = data["meta"]["verification"]
    return {
        "trend-table": table("trend", f'Concentration against the national share, by year · {trend[0]["label"]}',
                             ["Year", "× the national share", "Jobs", "Separate sites", "Counties withheld",
                              "Counties with no row in the bureau’s file"],
                             [(c["year"], fx(c["lq"]), num(c["emp"]), num(c["estabs"]), c["counties_suppressed"],
                               c["counties_no_row"]) for c in trend]),
        "twist-table": table("twist", "Paint concentration against two sets of jobs, by year",
                             ["Year", "Same five counties’ own jobs", "All eighteen counties’ jobs", "Counties disclosed", "Fixed-base jobs"],
                             [(y, fx(lq), fx(comp[("3255", y)]["lq"]), comp[("3255", y)]["counties_counted"], num(emp))
                              for y, lq, emp in fixed]),
        "heat-table": table("heat", f'Location quotient by county and industry, {latest} · '
                                    f'{len(pts)} of {len(cnty) * len(data["naics"])} cells disclosed',
                            ["County", *(n["label"].replace("&", "&amp;") for n in data["naics"])],
                            [(a["name"], *((f'{c["lq"]:.2f}' if c and c.get("lq") is not None else missing(c))
                                           for c in (cell.get((a["name"], n["code"], latest)) for n in data["naics"])))
                             for a in sorted(cnty, key=heat_key)]),
        "scatter-table": table("scatter", f"Concentration against employment, {latest}: the 12 highest of {len(pts)} disclosed readings",
                               ["County", "Industry", "× the national share", "Jobs", "Separate sites"],
                               [(c["name"], c["label"].replace("&", "&amp;"), fx(c["lq"]), num(c["emp"]), num(c["estabs"]))
                                for c in top]),
        "resid-table": table("resid", "Reproduction check against the bureau’s published location quotient",
                             ["Measure", "Value"],
                             [("Cells checked", num(v["cells_checked"])),
                              ("Mean absolute error", f'{v["mean_abs_residual"]:.6f}'),
                              ("Worst error", f'{v["max_abs_residual"]:.6f}'),
                              ("Cells withheld by BLS", num(sum(1 for c in cells if c.get("suppressed"))))]),
    }


def cluster_health_regions(health: dict, places: dict) -> dict[str, str]:
    """Cluster health's five chart tables, so each holds its rows without scripting."""
    def n(v):  # Math.round(v).toLocaleString("en-US")
        return f"{math.floor(v + 0.5):,}"
    def loc(v):  # toLocaleString("en-US"): at most three decimals
        return f"{v:,.3f}".rstrip("0").rstrip(".")
    def js(v):  # String(v), with a true minus
        return (str(int(v)) if v == int(v) else str(v)).replace("-", "−")
    signed = lambda v: ("−" if v < 0 else "+") + f"{abs(v):.1f}%"
    fmt = {"n": n, "x2": lambda v: f"{v:.2f}×", "x3": lambda v: f"{v:.3f}×", "usd_m2": lambda v: f"${v / 1e6:.2f}M"}
    def point(s, side):
        return f'{fmt[s["fmt"]](s[side]["value"])} in {s.get("year_prefix", "")}{s[side]["year"]}'
    def table(id_, caption, head, rows):
        label = caption.split(". ")[0]
        heads = "".join(f'<th scope="col">{h}</th>' for h in head)
        body = "".join("<tr>" + "".join((f'<th scope="row">{c}</th>' if i == 0 else f"<td>{c}</td>")
                                        for i, c in enumerate(r)) + "</tr>" for r in rows)
        return (f'<details class="pv-table" data-pv-for="{id_}"><summary>Table view: {label}</summary>'
                f'<div class="pv-tablewrap"><table><caption>{caption}</caption><thead><tr>{heads}</tr></thead>'
                f'<tbody>{body}</tbody></table></div></details>')
    tiles = health["tiles"]
    return {
        "workplaces-history": table("workplaces-history", "All eleven annual observations",
                                    ["Year", "Annual-average jobs", "Annual-average establishments"],
                                    [(r["year"], n(r["jobs"]), n(r["establishments"])) for r in places["groups"][0]["series"]]),
        "workplaces-comparisons": table("workplaces-comparisons", "Ohio, US, bordering states and manufacturing",
                                        ["Geography / industry", "Jobs change, 2022–2025", "Establishments change, 2022–2025"],
                                        [(f'{g["name"]} / {g["naics"]}', signed(g["windows"][0]["jobs_pct"]),
                                          signed(g["windows"][0]["establishments_pct"])) for g in places["groups"]]),
        "workplaces-county-rows": table("workplaces-county-rows", "All twelve county contributions",
                                        ["County", "Jobs, 2022", "Jobs, 2025", "Job change", "Establishments, 2022", "Establishments, 2025"],
                                        [(r["name"], n(r["jobs_2022"]), n(r["jobs_2025"]), js(r["jobs_change"]),
                                          n(r["establishments_2022"]), n(r["establishments_2025"])) for r in places["counties"]]),
        "stand-table": table("stand", "Each measure in its latest year, against the lowest and highest years of its own published run",
                             ["Measure", "Latest", "Its lowest year", "Its highest year", "Where it sits", "Better end"],
                             [(t["dimension"], f'{fmt[s["fmt"]](s["value"])} in {s.get("year_prefix", "")}{s["year"]}',
                               point(s, "low"), point(s, "high"), s["rank_words"][:1].upper() + s["rank_words"][1:], s["merit_short"])
                              for t in sorted(tiles, key=lambda t: t["standing"]["position"]) for s in [t["standing"]]]),
        "move-table": table("move", "This year’s change against each measure’s own record of year-to-year change",
                            ["Measure", "This year", "What it usually moves", "Furthest it has moved", "Reading"],
                            [(t["dimension"], t["direction"]["words"], loc(t["band"]["median_prior"]), loc(t["band"]["max_prior"]),
                              f'{t["band"]["typicals"]:.2f} times its usual move')
                             for t in sorted(tiles, key=lambda t: -t["band"]["typicals"])]),
    }


def collaboration_regions(data: dict) -> dict[str, str]:
    """Collaboration's three chart tables, so each fold holds its rows without scripting."""
    def table(caption, head, rows):
        body = "\n".join("<tr>" + " ".join((f'<th scope="row">{c}</th>' if i == 0 else f"<td>{c}</td>")
                                          for i, c in enumerate(r)) + "</tr>" for r in rows)
        cols = "".join(f'<th scope="col">{h}</th>' for h in head)
        return (f'<noscript><details class="pv-table"><summary>Table view: {caption}</summary><div class="pv-tablewrap"><table>'
                f"<caption>{caption}</caption><thead><tr>{cols}</tr></thead><tbody>{body}</tbody></table></div></details></noscript>")
    s, a = data["series"], data["joint_awards"]
    return {
        "joint-table": table("Papers naming both universities, per year, 2012–2025",
                             ["Year", "Naming both", "Polymers and plastics", "Biomaterials"],
                             [[r["year"], r["joint"], r["polymer"], r["bio"]] for r in s]),
        "control-table": table("Each university’s own papers and papers naming both, 2012–2025",
                               ["Year", "Akron papers", "Case Western papers", "Naming both", "Per 1,000 of Akron’s"],
                               [[r["year"], f'{r["akron"]:,}', f'{r["cwru"]:,}', r["joint"], r["per_1k_akron"]] for r in s]),
        "awards-table": table("Joint NSF projects, 2012–2025", ["Start", "Award IDs", "Title", "Amount"],
                              [[r["start"], r["id"], html.escape(" ".join(r["title"].split())), f'${r["amount"]:,}'] for r in a]),
    }


def revisions_regions(data: dict) -> dict[str, str]:
    """Revisions' table of every revised reading, so the fold under the panels holds its rows without scripting."""
    short = {"WPU06": "Chemicals and allied products", "WPU072": "Plastic products",
             "PCU326326": "Plastics and rubber plants"}
    months = "January February March April May June July August September October November December".split()
    sign = lambda v: ("+" if v > 0 else "\u2212" if v < 0 else "") + f"{abs(v):.3f}%"
    rows = sorted(data["periods"], key=lambda r: -abs(r["pct"]))
    body = "\n".join(f'<tr><th scope="row">{months[int(r["date"][5:7]) - 1]} {r["date"][:4]}</th> <td>{short[r["series"]]}</td> '
                     f'<td>{r["first"]}</td> <td>{r["latest"]}</td> <td>{sign(r["pct"])}</td> <td>{r["revisions"]}</td></tr>'
                     for r in rows)
    cap = "Every revised reading, largest move first"
    head = "".join(f'<th scope="col">{h}</th>' for h in ["Month", "Series", "First published", "Latest", "Change", "Revisions"])
    return {"rev-table": f'<noscript><details class="pv-table"><summary>Table view: {cap}</summary><div class="pv-tablewrap"><table>'
                         f"<caption>{cap}</caption><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div></details></noscript>"}


def atlas_regions(data: dict, registry: dict) -> dict[str, str]:
    """Atlas's three chart tables, so each fold holds its rows without scripting."""
    def table(caption, head, rows):
        body = "\n".join("<tr>" + " ".join((f'<th scope="row">{c}</th>' if i == 0 else f"<td>{c}</td>")
                                          for i, c in enumerate(r)) + "</tr>" for r in rows)
        cols = "".join(f'<th scope="col">{h}</th>' for h in head)
        return (f'<noscript><details class="pv-table"><summary>Table view: {caption}</summary><div class="pv-tablewrap"><table>'
                f"<caption>{caption}</caption><thead><tr>{cols}</tr></thead><tbody>{body}</tbody></table></div></details></noscript>")
    rows = data["dots"] + data["off_projection"]
    top = sorted(rows, key=lambda d: -d["total_awards"])[:12]
    years = lambda d: str(d["first_year"]) if d["first_year"] == d["last_year"] else f'{d["first_year"]}–{d["last_year"]}'
    active = sum(1 for d in rows if d["active_programs"] > 0)
    return {
        "top-table": table("The twelve largest institution records",
                           ["Institution", "State", "Lifetime completions", "Years", "Polymer-coded award 2023"],
                           [[html.escape(d["name"]), d["state"], f'{d["total_awards"]:,}', years(d),
                             "yes" if d["active_programs"] > 0 else "no"] for d in top]),
        "status-table": table("Institution records by 2023 reporting status", ["Status in 2023", "Institution records"],
                              [["Reported a polymer-coded award", active], ["No polymer-coded award", len(rows) - active]]),
        "states-table": table("Institution records by state, DC and Puerto Rico, 1991–2023",
                              ["State, DC or Puerto Rico", "Records ever", "Reported in 2023"],
                              [[s["state"], s["ever"], s["active"]] for s in data["states_list"]]),
        # The licence credit picviz prints in the methodology, for readers without scripting.
        "attrib": "<noscript><div class=\"pv-src pv-attrib\"><h4>Required attribution</h4>" + "".join(dict.fromkeys(
            f'<p class="pv-method-note">{html.escape(src["attribution"])}'
            + (f' <a href="{src["licence_url"]}" rel="license">Licence</a>.' if src.get("licence_url") else "") + "</p>"
            for src in (registry["sources"][k] for k in registry["by_artifact"]["atlas"]) if src.get("attribution"))) + "</div></noscript>",
    }


def cost_scissors_regions(data: dict) -> dict[str, str]:
    """Cost Scissors' four chart tables, so each fold holds its rows without scripting."""
    def table(caption, head, rows):
        body = "\n".join("<tr>" + " ".join((f'<th scope="row">{c}</th>' if i == 0 else f"<td>{c}</td>")
                                          for i, c in enumerate(r)) + "</tr>" for r in rows)
        cols = "".join(f'<th scope="col">{h}</th>' for h in head)
        return (f'<noscript><details class="pv-table"><summary>Table view: {caption}</summary><div class="pv-tablewrap"><table>'
                f"<caption>{caption}</caption><thead><tr>{cols}</tr></thead><tbody>{body}</tbody></table></div></details></noscript>")
    short = {"Henry Hub natural gas spot": "Henry Hub natural gas", "Crude oil, WTI spot": "Crude oil (WTI)",
             "Ohio industrial electricity price": "Ohio industrial electricity",
             "PPI: plastic resins and materials": "Resin, as a commodity",
             "PPI: plastics material and resin manufacturing": "Resin, from its makers",
             "PPI: plastic products": "Products, as a commodity",
             "PPI: plastics and rubber products manufacturing": "Products, from their makers",
             "PPI: chemicals and allied products": "Chemicals and allied products"}
    stage = {"feedstock": "Feedstock", "resin": "Resin", "product": "Product", "context": "Context"}
    both = lambda s: f'{short[s["label"]]} ({s["label"]})'
    sign = lambda v: ("+" if v >= 0 else "\u2212") + f"{abs(v):.1f}"
    ser = {s["label"]: s for s in data["series"]}
    lines = [s for s in data["series"] if s["stage"] != "context"] + [ser["PPI: chemicals and allied products"]]
    jans = sorted({p["date"] for s in lines for p in s["points"] if p["date"].endswith("-01-01")})
    at = lambda s: {p["date"]: p["index"] for p in s["points"]}
    ladder = sorted((s for s in data["series"] if s["retraced"] is not None and s["stage"] != "context"),
                    key=lambda s: -s["retraced"])
    pm, rm, ch = (at(ser[k]) for k in ("PPI: plastics and rubber products manufacturing",
                                       "PPI: plastics material and resin manufacturing", "PPI: chemicals and allied products"))
    spr = [(d, pm[d] - rm[d]) for d in sorted(pm) if d in rm]
    keyed = {max(spr, key=lambda x: x[1])[0], min(spr, key=lambda x: x[1])[0], min(spr[-24:], key=lambda x: x[1])[0], spr[-1][0]}
    cpi, dfl = data["deflator"]["values"], data["deflator"]
    real = lambda s: s["now"]["index"] / (cpi[s["now"]["date"][:7]] / cpi[dfl["base"]])
    return {
        "lines-table": table("Index level by series, January of each year (January 2019 = 100), including chemicals and allied products, "
                             "the comparator subtracted on the gap chart", ["Series", "Stage", *[d[:4] for d in jans]],
                             [[both(s), stage[s["stage"]], *[f"{at(s)[d]:.0f}" if d in at(s) else "\u2014" for d in jans]] for s in lines]),
        "ladder-table": table("Peak, current level and share of the rise given back, by stage (January 2019 = 100)",
                              ["Series", "Stage", "Peak", "Peak month", "Latest", "Latest month", "Share of the rise"],
                              [[both(s), stage[s["stage"]], f'{s["peak"]["index"]:.1f}', s["peak"]["date"][:7],
                                f'{s["now"]["index"]:.1f}', s["now"]["date"][:7], f'{s["retraced"] * 100:.0f}% given back'] for s in ladder]),
        "spread-table": table("Both gaps and the three index levels behind them, every January plus the trough, the peak, "
                              "the May 2026 near-closure and the latest month (January 2019 = 100)",
                              ["Month", "Product", "Resin", "Chemicals", "Product over resin", "Resin over chemicals"],
                              [[d[:7], f"{pm[d]:.0f}", f"{rm[d]:.0f}", f"{ch[d]:.0f}" if d in ch else "\u2014", sign(v),
                                sign(rm[d] - ch[d]) if d in ch else "\u2014"] for d, v in spr if d.endswith("-01-01") or d in keyed]),
        "real-table": table("Index level in July 2026, in cash and after inflation (January 2019 = 100)",
                            ["Series", "In cash", "After inflation"],
                            [[name, f'{ser[k]["now"]["index"]:.0f}', f"{real(ser[k]):.0f}"] for k, name in
                             (("PPI: plastics and rubber products manufacturing", "Finished products, from their makers"),
                              ("PPI: plastics material and resin manufacturing", "Resin, from its makers"))]),
    }


def expected(groups: dict, captures: dict) -> dict[str, dict[str, str]]:
    """{page: {region: markup}} for every region the site must carry."""
    glossary = _load("_data", "glossary.json")
    corr = _load("_data", "corrections_by_page.json")
    root = stamp_cite.base()
    cards, rows, lead, seconds = story_regions(groups, captures)
    out = {"index": {"jobcounts": jobcounts_html(_load("_data", "jobcounts.json")),
                     "cards": cards, "lead": lead, "seconds": seconds},
           "key-figures": {"key-figures": rows}}
    out["defense-awards"] = defense_regions(_load("defense-awards", "data", "defense-awards.json"))
    out["freight"] = freight_regions(_load("freight", "data", "freight.json"))
    out["realwage"] = realwage_regions(_load("realwage", "data", "realwage.json"))
    out["programs"] = programs_regions(_load("programs", "data", "viz-data.json"))
    out["reach"] = reach_regions(_load("reach", "data", "reach.json"))
    out["forty-billion"] = forty_billion_regions(_load("forty-billion", "data", "forty-billion.json"))
    out["value-per-worker"] = value_per_worker_regions(_load("value-per-worker", "data", "value-added.json"))
    out["patents"] = patents_regions(_load("patents", "data", "patents.json"), _load("patents", "data", "patents-no-us-inventor.json"))
    out["location-quotient"] = location_quotient_regions(_load("location-quotient", "data", "lq.json"))
    out["cluster-health"] = cluster_health_regions(_load("cluster-health", "data", "health.json"), _load("cluster-health", "data", "workplaces.json"))
    out["revisions"] = revisions_regions(_load("revisions", "data", "revisions.json"))
    out["atlas"] = atlas_regions(_load("atlas", "data", "viz-data.json"), _load("_data", "SOURCES.json"))
    out["cost-scissors"] = cost_scissors_regions(_load("cost-scissors", "data", "scissors.json"))
    out["collaboration"] = collaboration_regions(_load("collaboration", "data", "collaboration.json"))
    count = len(_load("sources", "data", "registry.json")["sources"])
    out["sources"] = {"source-count": f"<h2>{count} sources, one row each</h2>"}
    for slug, markup in readnext_regions(groups).items():
        out.setdefault(slug, {})["readnext"] = markup
    for a in sorted(os.listdir(WEB)):
        cp = os.path.join(WEB, a, "claims.json")
        if a.startswith(("_", ".")) or not os.path.isfile(cp):
            continue
        spec = _load(a, "claims.json")
        if spec.get("glossary"):
            out.setdefault(a, {})["words"] = words_html(spec, glossary)
        if spec.get("plant"):
            out.setdefault(a, {})["plant"] = plant_html(spec)
        url = root if a == "index" else f"{root}{a}/"
        out.setdefault(a, {}).update(nojs=nojs_html(a),
                                     **{"nojs-byline": nojs_byline_html(a, spec, corr, stamp_cite.title(a), url)})
    return out


def problems(write: bool = False, write_stories: bool = False) -> list[tuple[str, str]]:
    """(page, message) for every region that is missing, empty or stale. With write=True,
    stale regions are rewritten first and only the unfixable (missing markers) remain."""
    groups = story_groups()
    captures = _load("index", "img", "stories.json")
    out = check_thumbnails(groups, captures)
    if out:
        return out
    regions_by_page = expected(groups, captures)
    for page, regions in regions_by_page.items():
        path = os.path.join(WEB, page, "index.html")
        with open(path, encoding="utf-8") as fh:
            src = fh.read()
        markers = list(REGION.finditer(src))
        found = {m.group(3): m for m in markers}
        if page in ("index", "key-figures") and len(markers) != len(found):
            out.append((page, "a pv:static region is repeated"))
        new = src
        for name, markup in regions.items():
            m = found.get(name)
            if not m:
                out.append((page, f"no <!-- pv:static {name} --> region in index.html; add the two marker lines"))
                continue
            if m.group(4).strip() == markup:
                continue
            if write and (name not in ("lead", "seconds", "cards", "key-figures") or write_stories):
                ind = m.group(1)
                new = new.replace(m.group(0), f"{ind}{m.group(2)}\n{markup}\n{ind}<!-- /pv:static -->", 1)
            else:
                out.append((page, f"the static {name} region is "
                            f"{'empty' if not m.group(4).strip() else 'stale'}; run _data/build/render_static.py"
                            + (" --stories" if name in ("lead", "seconds", "cards", "key-figures") else "")))
        for name in found:
            if name not in regions:
                out.append((page, f"a pv:static {name} region the page's data does not declare"))
        if write and new != src:
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(new)
            print(f"wrote {page}/index.html")
    return out


if __name__ == "__main__":
    if "--thumb-inputs" in sys.argv:
        print(json.dumps({slug: thumb_inputs(slug) for stories in story_groups().values() for slug in stories}))
        sys.exit(0)
    write = "--check" not in sys.argv
    write_stories = write and "--stories" in sys.argv
    try:
        probs = problems(write=write, write_stories=write_stories)
        if write and not probs:  # A written page can acquire today's revision date.
            probs = problems(write=True, write_stories=write_stories)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        probs = [("story inputs", str(exc))]
    for page, msg in probs:
        print(f"{page}: {msg}")
    if not probs:
        n = sum(len(stories) for stories in story_groups().values())
        print(f"{n} listed stories: 1 lead, 3 second stories, {n - 4} list rows, {n} key-figure rows and 3 current hub pictures")
    sys.exit(1 if probs else 0)
