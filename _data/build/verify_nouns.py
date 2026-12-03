"""Bind a printed figure to the noun it counts — the check verify_claims.py cannot do.

WHY THIS EXISTS
  verify_claims.py guards a claim's ASSERTION against the data that produced it, and
  METHODS-SOP §8 names the blind spot in writing: "if the sentence and the assertion say
  different things, the gate reports the assertion, and green means nothing about the
  sentence." The defect that motivated this file is exactly that shape and it shipped:
  on 2026-09-28, atlas/index.html's headline read "147 teaching records since 1991; 41
  recorded polymer awards in 2023", guarded by atlas-counts, whose own assertion is
  D['totals']['active'] == 41 — a count of INSTITUTIONS with a programme still conferring
  in 2023, not of awards. The number was right; the sentence let a reader take it as a
  count of awards. 558 claims passed, because none of them reads English —
  verify_claims.py checks a number, never the word standing next to it.

WHAT THIS CHECKS
  A claim binds figures with `"counts": [{"figure": "41", "noun": "institution"}]`
  (`noun` may also be a list of acceptable stems, or a short phrase). `figure` is the
  string exactly as printed on the page. For every claim that carries `counts`, this reads
  the claim's own page's STATIC prose, because claim-carrying text on this site is static
  HTML by convention (see the comment beside the hero in churn/index.html: "one copy of
  every sentence, checked by claims.json against the data"). It does not parse HTML
  itself. tools/pagetext.mjs loads the page's bundle, dist/<page>.html, in Chromium with
  scripting off and dumps the text of every <body> text node, joined with spaces, to
  dist/.pagetext.json; this reads that dump. A regex reader lasted seven review rounds on
  PR #25 and each round found another tokenizer state it misread (an SVG <script>, a
  <textarea> or <title> body, an unclosed "<!--", a ">" inside a quoted attribute), so
  the browser's own parser now decides what is text. Scripting is off so the gate keeps
  its scope: sentences a page's JavaScript writes, and chart and table labels, are not
  bound. The dump records the sha256 of the bundle it read; a page whose dump is missing,
  or was read from a different bundle, FAILS as uninspectable. It then finds every occurrence of
  `figure` as a WHOLE TOKEN — a bare "41" search will not match the "41" inside "1,410" or
  "41.5" — and requires one of the declared noun stems within 8 words on either side,
  case-insensitively, matched as a prefix so "institution" matches "institutions". The
  window stops at the figure's own clause (a word ending in ; . : ? or !), so a noun in
  the sentence before cannot vouch for the figure: the atlas relapse "147 institution
  records since 1991; 41 recorded polymer awards" fails, though "institution" is four
  words back. One crossing is allowed, for a back-reference: "41 of them" reaches into
  the clause before for its noun. Only "them": "those" and "these" can open a noun
  phrase of their own, and "41 of these awards" must not borrow "institution".

  A figure that does not appear on the page at all is a FAILURE, never a silent pass:
  "cannot inspect: figure not on page". A check that stays quiet when it cannot see
  anything is worse than no check. The default run walks the page folders and the
  source registry, independently of claims and bundles. A page needs a claims file
  if the hero contains a numeral that needs binding. Each also needs inspectable
  headline text. An empty headline or standfirst element fails.

  A numeral in a page's headline or standfirst cannot be added or changed unless a
  claim on that page prints the same figure in its text and checks its value in its
  assertion, and that assertion passes against the page's data. Only <time> is skipped.
  Body figures are counted in a table. Changed units and swapped roles can pass unless
  an opt-in noun binding catches them. Figures written as words are outside the check.

WHAT THIS CANNOT CATCH
  It does not know whether the declared noun is the RIGHT noun for the number, only that
  it sits nearby. "41 institutions closed their doors in 2023" would pass this gate exactly
  as cleanly as a true sentence, because "institution" is right there — the surrounding
  verb, tense or comparison can still mislead. A noun that also doubles as a verb or
  appears for an unrelated reason nearby satisfies the gate too: the word "record" sitting
  near "41" (as in "41 recorded...") would pass a claim whose declared noun was "record",
  whether or not that is the noun the sentence actually needs. A passing assertion
  must read page data. Reviewers still check that the assertion tests the bound figure.
  Figures outside the headline and standfirst still opt into the gate. A full stop in
  an abbreviation ("U.S.") ends a clause early; that can cause a failure.

USAGE
  node tools/bundle.mjs && node tools/pagetext.mjs    first; tools/all.mjs does both
  python3 verify_nouns.py            all registered pages
  python3 verify_nouns.py atlas      one
"""
import ast
import hashlib
import json
import os
import re
import sys
import unicodedata
from decimal import Decimal

import verify_claims
import verify_consistency

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.path.join(HERE, "..", ".."))

GREEN, RED, OFF = "\033[32m", "\033[31m", "\033[0m"
# A token ends after clause punctuation even when no space follows it, so "1991;41" is two
# tokens and the ";" still closes the clause. A full stop does the same when any letter or
# digit follows it, past any closing or opening quote or bracket: "records.41",
# "1991.Only", "1991.only", "U.S.Only" and "records.“41" all split. Two shapes stay whole:
# a decimal ("41.5", ".5") and the inner stops of a single-letter abbreviation ("U.S.",
# "e.g."). A domain ("us.edu"), a URL's "https:" or "?id=", or an abbreviation like
# "No.41" closing a clause early can only make a binding fail, never pass one.
# Punctuation between the stop and what follows does not hide the boundary: "1991.—Only",
# "1991.--Only" and "1991.—“Only" split after the stop, and so does any trailing run of it
# other than a comma or closing quotes alone ("1991.—“", "1991.*", "1991.—”"), so the token
# still ends in the stop. The trailing shapes are what markup leaves behind:
# "1991.—“<em>Only</em>" reads as "1991.—“ Only", and "1991</em>.—“" as "1991 .—“", a
# token that starts with its stop. A comma keeps "e.g.," and "Inc.," whole. A dash with no stop before it ("41—the most—") stays whole.
OPEN, CLOSE = "\"'\u2018\u201c(\\[", "\"'\u2019\u201d)\\]"
DASH = "\u2013\u2014\u2015"
CLAUSE_CUT = re.compile(rf"[;:?!]+[{CLOSE}]*(?=\S)")
STOP_CUT = re.compile(rf"\.+[{CLOSE}]*(?=[^\w\s,]*[^\W_]|(?![{CLOSE}]*$)[^\w\s,]+$)")
STRIP_EDGES = re.compile(r"^\W+|\W+$", re.UNICODE)
NUMERIC_FIGURE = re.compile(r"^[\d,.]+$")
NUMCHARS = set("0123456789,.")
CLAUSE_END = re.compile(r"[;.:?!][\"'\u2019\u201d)\]]*$")
BACK_REFERENCE = {"them"}


# Signs and units stay with the numeral. An en dash separates the ends of a range.
FRACTIONS = "¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞"
NUMBER = rf"(?:\d{{1,3}}(?:,\d{{3}})+|\d+)(?:\.\d+)?|\.\d+|[{FRACTIONS}]"
NUMERAL = re.compile(r"(?:[+−]|(?<!\d)-)?[$£€]?(?P<number>" + NUMBER + r")"
                     r"(?:%|×|st\b|nd\b|rd\b|th\b|[MB]\b|\s+(?:thousand|million|billion|trillion)\b)?")
REFERENCE = {"sources", "unanswered", "corrections", "scorecard", "accountability"}


def page_dump(page):
    """Read the parser's dump only when its hash matches the current bundle."""
    bundle = os.path.join(WEB, "dist", f"{page}.html")
    dump = os.path.join(WEB, "dist", ".pagetext.json")
    if not os.path.exists(bundle):
        raise ValueError(f"no dist/{page}.html (run node tools/bundle.mjs)")
    entry = None
    if os.path.exists(dump):
        with open(dump, encoding="utf-8") as f:
            entry = json.load(f).get(page)
    if not entry:
        raise ValueError("no rendered text (run node tools/pagetext.mjs)")
    with open(bundle, "rb") as f:
        if entry.get("sha256") != hashlib.sha256(f.read()).hexdigest():
            raise ValueError(f"rendered text is stale against dist/{page}.html "
                             "(run node tools/pagetext.mjs)")
    for field in ("headlines", "standfirsts"):
        if not isinstance(entry.get(field), list) or not all(
                isinstance(line, str) for line in entry[field]):
            raise ValueError(f"no {field} in the dump (run node tools/pagetext.mjs)")
    if not isinstance(entry.get("text"), str) or not entry["text"].strip():
        raise ValueError("no body text in the dump")
    return entry


def _cuts(chunk):
    """Offsets inside one run of non-space characters where a clause ends unspaced."""
    cuts = {m.end() for m in CLAUSE_CUT.finditer(chunk)}
    for m in STOP_CUT.finditer(chunk):
        s = m.start()
        if s == 0 and chunk[1:2].isdecimal():
            continue                                  # ".5", but not ".\u2014\u201c" or ".\"41" left by a tag
        if s > 0 and chunk[s - 1].isdecimal() and chunk[s + 1:s + 2].isdecimal():
            continue                                  # "41.5", but not "1991.\u00b9"
        e = m.end()
        if (s > 0 and chunk[s - 1].isalpha() and (s == 1 or not chunk[s - 2].isalpha())
                and chunk[e:e + 1].isalpha() and chunk[e + 1:e + 2] == "."):
            continue                                  # "U.S.", but not "U.S.Only"
        cuts.add(m.end())
    return sorted(cuts)


def tokenize(text):
    tokens = []
    for m in re.finditer(r"\S+", text):
        chunk, edges = m.group(), [0, *_cuts(m.group()), len(m.group())]
        tokens += [(m.start() + a, m.start() + b, chunk[a:b]) for a, b in zip(edges, edges[1:])]
    return tokens


def _numeric_span_ok(text, start, end, figure):
    """True if a purely-numeric `figure` (e.g. "41", "54,846") sits at this span as the
    WHOLE number, not embedded in a longer one.

    A single boundary character is not enough to decide this: "54,846, then Texas" ends
    the real number in a comma that is sentence punctuation, not a thousands separator,
    and "17,725." ends it in a full stop — both must still match. So instead of looking at
    one character, this expands to the MAXIMAL run of digit/comma/period characters
    touching the match, trims any leading or trailing comma/period that isn't itself
    wedged between digits (that is punctuation, not part of the number), and requires what
    is left to equal `figure` exactly. That correctly rejects "41" inside "1,410" (the
    maximal run is "1,410") and inside "41.5" (the maximal run is "41.5"), while still
    accepting "54,846" immediately followed by a list comma or "17,725" immediately
    followed by a full stop.
    """
    lo, hi = start, end
    while lo > 0 and text[lo - 1] in NUMCHARS:
        lo -= 1
    while hi < len(text) and text[hi] in NUMCHARS:
        hi += 1
    while hi > lo and text[hi - 1] in ",.":
        hi -= 1
    while lo < hi and text[lo] in ",.":
        lo += 1
    return text[lo:hi] == figure


def _boundary_ok(text, start, end, figure):
    """True if a non-numeric `figure` sits at this span as a WHOLE token (letters only
    at whichever edge isn't a digit), not embedded in a longer word.
    """
    # "".isalpha() is False, so an edge at the start or end of the text needs no guard.
    before = text[start - 1] if start > 0 else ""
    after = text[end] if end < len(text) else ""
    if figure[-1].isalpha() and after.isalpha():
        return False
    if figure[0].isalpha() and before.isalpha():
        return False
    # A digit edge is part of a longer number when a digit touches it, directly or across
    # one separator: "41%" must not match inside "141%" or "1,41%", nor "$41" inside
    # "$41.5" or "$410". A separator followed by a non-digit is punctuation, as above.
    if figure[0].isdigit() and (before.isdigit() or
                                (before in ",." and start > 1 and text[start - 2].isdigit())):
        return False
    if figure[-1].isdigit() and (after.isdigit() or
                                 (after in ",." and end + 1 < len(text) and text[end + 1].isdigit())):
        return False
    return True


def find_figure(text, figure):
    """Every whole-token occurrence of `figure` in `text`, as (start, end) spans."""
    check = _numeric_span_ok if NUMERIC_FIGURE.match(figure) else _boundary_ok
    return [(m.start(), m.end()) for m in re.finditer(re.escape(figure), text)
            if check(text, m.start(), m.end(), figure)]


def noun_nearby(tokens, start, end, stems, window=8):
    """Is one of `stems` within `window` words of the token(s) spanning [start, end)?

    Returns (found, context) where context is ~12 words centred on the occurrence, for
    reporting a failure in place. The figure's own token(s) are excluded from the window.
    A stem is matched word by word, never as a raw substring, so "art job" cannot match
    inside "counterpart jobs". Every word of a stem must equal a window word except the
    last, which is a case-insensitive PREFIX, so "institution" matches "institutions" and
    "institution's" alike. A phrase must sit wholly on one side of the figure. The window
    is also cut at the figure's own clause; "41 of them" may reach one clause back.
    """
    hits = [i for i, (ts, te, _) in enumerate(tokens) if te > start and ts < end]
    if not hits:
        return False, "<figure matched no token — should not happen>"
    first_idx, last_idx = hits[0], hits[-1]

    def ends_clause(i):
        return bool(CLAUSE_END.search(tokens[i][2]))

    after = [STRIP_EDGES.sub("", w).lower() for _, _, w in tokens[last_idx + 1:last_idx + 3]]
    crossings = 1 if len(after) == 2 and after[0] == "of" and after[1] in BACK_REFERENCE else 0
    lo = max(0, first_idx - window)
    for i in range(first_idx - 1, lo - 1, -1):
        if ends_clause(i):
            if not crossings:
                lo = i + 1
                break
            crossings -= 1
    hi = min(len(tokens), last_idx + 1 + window)
    for i in range(last_idx, hi):
        if ends_clause(i):
            hi = i + 1
            break
    sides = [[STRIP_EDGES.sub("", w).lower() for _, _, w in part]
             for part in (tokens[lo:first_idx], tokens[last_idx + 1:hi])]

    def phrase_in(words, parts):
        n = len(parts)
        return any(words[i:i + n - 1] == parts[:-1] and words[i + n - 1].startswith(parts[-1])
                   for i in range(len(words) - n + 1))

    found = any(phrase_in(words, stem.lower().split()) for stem in stems for words in sides)

    ctx_lo = max(0, first_idx - 6)
    ctx_hi = min(len(tokens), last_idx + 1 + 6)
    context = " ".join(w for _, _, w in tokens[ctx_lo:ctx_hi])
    return found, context


def stems_of(noun):
    return [noun] if isinstance(noun, str) else list(noun)


def entry_problem(entry):
    """Why a `counts` entry cannot be checked, or None. An empty figure matches everywhere
    and an empty stem prefixes every word, so either would pass silently; both FAIL."""
    figure, noun = entry.get("figure"), entry.get("noun")
    if not isinstance(figure, str) or not figure.strip():
        return "invalid entry: figure must be a non-empty string"
    if not isinstance(noun, (str, list)) or not stems_of(noun):
        return "invalid entry: noun must be a stem or a non-empty list of stems"
    if not all(isinstance(n, str) and n.strip() for n in stems_of(noun)):
        return "invalid entry: every noun stem must be a non-empty string"
    return None


def check_bindings(text, claims):
    """Every (claim, count-entry, occurrence) result for the page."""
    claims_with_counts = [c for c in claims if c.get("counts")]
    tokens = tokenize(text)
    out = []
    for c in claims_with_counts:
        for entry in c["counts"]:
            problem = entry_problem(entry)
            if problem:
                out.append({"claim": c["id"], "figure": str(entry.get("figure")),
                            "stems": [str(entry.get("noun"))], "ok": False,
                            "occurrences": [], "note": problem})
                continue
            figure = entry["figure"]
            stems = stems_of(entry["noun"])
            spans = find_figure(text, figure)
            occurrences = []
            for s, e in spans:
                found, context = noun_nearby(tokens, s, e, stems)
                occurrences.append({"ok": found, "context": context})
            out.append({
                "claim": c["id"], "figure": figure, "stems": stems,
                # A figure absent from the page FAILS: never let all([]) pass it vacuously.
                "ok": bool(spans) and all(o["ok"] for o in occurrences),
                "occurrences": occurrences,
                "note": None if spans else "cannot inspect: figure not on page",
            })
    return out


def checked_tokens(claim):
    tree = ast.parse(claim["assert"], mode="eval")
    if not any(isinstance(n, ast.Name) and n.id == "D" for n in ast.walk(tree)):
        return set()
    literals = {Decimal(str(n.value)) for n in ast.walk(tree) if isinstance(n, ast.Constant)
                and type(n.value) in (float, int)}
    tokens = set()
    for m in NUMERAL.finditer(claim["text"]):
        number = m["number"]
        value = (Decimal(str(unicodedata.numeric(number))) if number in FRACTIONS
                 else Decimal(number.replace(",", "")))
        if value in literals:
            tokens.add(m.group())
    return tokens


def hero_floor(prose, checked):
    missing = []
    required = 0
    for field in ("headlines", "standfirsts"):
        for line in prose[field]:
            for m in NUMERAL.finditer(line):
                required += 1
                if m.group() not in checked:
                    missing.append(f"{field}: unbound numeral {m.group()!r}")
    skipped = sum(len(NUMERAL.findall(line)) for line in prose["times"])
    return required, skipped, missing


def main():
    args = sys.argv[1:]
    with open(os.path.join(WEB, "_data", "SOURCES.json"), encoding="utf-8") as f:
        registry = json.load(f)["by_artifact"]
    registered = set(verify_consistency.artifacts()) | registry.keys()
    with open(os.path.join(WEB, "_data", "budget.json"), encoding="utf-8") as f:
        ceilings = json.load(f)["ceilings"]
    pages = sorted(set(args) if args else registered)

    inspected = failed_pages = entries = failed_entries = occ_total = occ_failed = not_found = 0
    with_counts = total = 0
    for page in pages:
        prose = None
        try:
            if page not in registered:
                raise ValueError("not a registered page")
            if not os.path.isfile(os.path.join(WEB, page, "index.html")):
                raise ValueError("no page source")
            prose = page_dump(page)
            words = prose["openingWords"]
            if len(words) != len(prose["headlines"]) + len(prose["standfirsts"]):
                raise ValueError("opening word counts missing")
            stand_words = sum(words[len(prose["headlines"]):])
            if stand_words != prose["budgetStandWords"] + prose["otherStandWords"]:
                raise ValueError("standfirst word count differs from budget selector and alternate openings")
            ceiling = ceilings.get(page, {}).get("standfirst_words")
            if ceiling is not None and prose["budgetStandWords"] > ceiling:
                raise ValueError(f"budget selector reads {prose['budgetStandWords']} words, ceiling {ceiling}")
            if not prose["headlines"] or not all(words[:len(prose["headlines"])]):
                raise ValueError("no static headline text")
            if (not prose["standfirsts"] and page not in REFERENCE and page != "key-figures"
                    or not all(words[len(prose["headlines"]):])):
                raise ValueError("empty static standfirst element")
            cp = os.path.join(WEB, page, "claims.json")
            no_claims = ""
            try:
                with open(cp, encoding="utf-8") as f:
                    spec = json.load(f)
            except FileNotFoundError:
                required, _, _ = hero_floor(prose, ())
                with open(os.path.join(WEB, "sources/data/registry.json"), encoding="utf-8") as f:
                    census = json.load(f)["checks"]
                with open(os.path.join(WEB, "index/data/counts.json"), encoding="utf-8") as f:
                    by_page = json.load(f)["pages"]
                expected = {"sources": census["this_page"], "index": census["n_hub_claims"]}
                if required or expected.get(page, by_page.get(page, {}).get("claims", 0)):
                    raise ValueError("no claims.json") from None
                spec = {"claims": []}
                no_claims = " · no claims.json"
            claims = spec["claims"]
            if not isinstance(claims, list):
                raise ValueError("claims.json claims must be a list")
            results = check_bindings(prose["text"], claims)
            checked = set()
            if claims and spec.get("data"):
                _, assertions = verify_claims.run(page)
                for claim, ok, _ in assertions:
                    if ok is True:
                        checked.update(checked_tokens(claim))
            required, skipped, missing = hero_floor(prose, checked)
        except (OSError, ValueError, TypeError, KeyError, AttributeError) as err:
            failed_pages += 1
            count = ""
            if prose is not None and "times" in prose:
                required, skipped, _ = hero_floor(prose, ())
                count = f" · {required} headline/standfirst numeral(s), {skipped} <time> numeral(s) skipped"
            print(f"{page}  {RED}FAIL{OFF} cannot inspect: {err}{count}")
            continue

        inspected += 1
        total += len(claims)
        with_counts += sum(bool(c.get("counts")) for c in claims)
        entries += len(results)
        bad_results = [r for r in results if not r["ok"]]
        failed_entries += len(bad_results)
        failed = bool(missing or bad_results)
        failed_pages += failed
        status = f"{RED}FAIL{OFF}" if failed else f"{GREEN}PASS{OFF}"
        print(f"{page}  {status}  {required} headline/standfirst numeral(s), "
              f"{required - len(missing)} guarded, {skipped} <time> numeral(s) skipped · "
              f"{sum(words)} opening words, {stand_words} standfirst words "
              f"({'budget selector' if prose['budgetSelector'] else 'alternate layout'}, "
              f"budget reads {prose['budgetStandWords']}, ceiling {ceiling}) · {len(results)} figure/noun binding(s){no_claims}")
        for problem in missing:
            print(f"  {RED}FAIL{OFF} {problem}")
        for r in results:
            occ_total += len(r["occurrences"])
            if r["ok"]:
                continue
            print(f"  {RED}FAIL{OFF} {r['claim']}  figure {r['figure']!r}")
            if r["note"]:
                not_found += 1
                print(f"       {r['note']} · declared noun(s): {', '.join(r['stems'])}")
            for occurrence in r["occurrences"]:
                if not occurrence["ok"]:
                    occ_failed += 1
                    print(f"       missing {'/'.join(r['stems'])} · …{occurrence['context']}…")

    print(f"{with_counts} of {total} inspected claims carry counts")
    print(f"{entries} figure/noun binding(s) checked · {entries - failed_entries} pass · "
          f"{failed_entries} fail ({not_found} could not be inspected, {occ_failed} of "
          f"{occ_total} occurrence(s) missing their noun)")
    scope = "selected pages" if args else "registered pages"
    denominator = len(pages) if args else len(registered)
    print(f"{inspected} pages inspected / {denominator} {scope} · {failed_pages} page(s) failed")
    sys.exit(1 if failed_pages or inspected != denominator else 0)


if __name__ == "__main__":
    main()
