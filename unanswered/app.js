(async () => {
  const data = await PV.data("questions.json");
  const registry = await PV.data("SOURCES.json");
  const groups = new Map(["The source does not hold the field or the place","Two sources cannot be joined to answer it","The records do not separately identify polymer work, openings or employers","The records lack the fields and the link the question needs","The two sources count different things","The source prints no error for the figure","Withheld data leave the direction of the gap open","Measured, and the result met neither test set in advance","The test is unfinished"].map(reason => [reason, []]));
  for (const row of data.questions) groups.get(row.reason).push(row);
  function add(parent, tag, text) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    parent.append(element);
    return element;
  }
  const chart = document.querySelector("#groups");
  const svg = chart.querySelector("svg");
  const ns = svg.namespaceURI;
  let y = 0;
  for (const [reason, rows] of groups) {
    const section = add(document.querySelector("#questions"), "section");
    section.className = "band";
    section.id = "group-" + rows[0].id;
    const group = document.createElementNS(ns, "g");
    group.setAttribute("aria-label", reason);
    svg.append(group);
    let x = 2;
    for (const q of rows) {
      const square = document.createElementNS(ns, "rect");
      for (const [key,value] of Object.entries({x,y:y+3,width:14,height:14}))
        square.setAttribute(key,value);
      square.setAttribute("fill","var(--ink)");
      group.append(square);
      x += 17;
    }
    const words = reason.split(" ");
    let line = "";
    for (const word of [...words, null]) {
      if (word === null || (line + word).length > 32) {
        const label = document.createElementNS(ns, "text");
        label.setAttribute("x",62);
        label.setAttribute("y",y+16);
        label.textContent = line.trim();
        group.append(label);
        y += 18;
        line = "";
      }
      if (word) line += word + " ";
    }
    y += 10;
    const wrap = add(section, "div");
    wrap.className = "wrap";
    add(wrap, "h2", reason);
    for (const q of rows) {
      const entry = add(wrap, "details");
      entry.id = q.anchor || q.id;
      add(entry, "summary", q.id + " · " + q.question);
      add(entry, "p", q.month + " · " + (q.lookup ? "Lookup ran." : "Set aside before running the proposed lookup.")).className = "src";
      const checked = add(entry, "p", q.checked);
      if (q.claims) checked.dataset.claims = q.claims.join(" ");
      if (q.figures) {
        const p = add(entry, "p");
        for (const f of q.figures) {
          add(p, "span", f.scope + ": " + f.value + " " + f.unit + ". ").dataset.claim = f.claim;
        }
        if (q.id === "U13") p.append("These national counts depend on how the old form recorded degrees and majors. They cannot locate graduates at work.");
        if (q.id === "U15") p.append("Both averages count all phases. Neither counts projects that moved from one phase to the next.");
      }
      if (q.limits) add(entry, "p", q.limits);
      const source = add(entry, "p");
      for (const [key, label] of Object.entries(q.sources)) {
        if (source.childNodes.length) source.append(" · ");
        const name = encodeURIComponent(registry.sources[key].name).replace(/-/g, "%2D");
        add(source, "a", label).href = "../sources/#sec-register:~:text=" + name;
      }
      if (q.page) add(add(entry, "p"), "a", q.label).href = "../" + q.page + "/";
      add(entry, "p", "What would reopen it? " + q.reopen);
    }
  }
  svg.setAttribute("viewBox", "0 0 340 " + y);
  await PV.methodology({page: "unanswered", meta: data.meta, registry,
    sourcesNote: "Each question links to the public records the desk reviewed."});
  const repro = document.querySelector(".pv-repro");
  repro.replaceChildren(repro.querySelector("summary"));
  add(repro, "p", "For the national degree counts, check the old-form fiscal year 2024 permanent labor certification workbook (PERM_Disclosure_Data_FY2024_Q4.xlsx). Count decision rows by the degree and major recorded.");
  add(repro, "p", "For the Ohio award averages, check award_data.csv. Search titles and abstracts, count award rows across all phases from 2020 through 2023, then divide by the number of years.");
  const links = add(repro, "p");
  add(links, "a", "Read the narrow and wide screening rules").href = "https://github.com/polymerindustrycluster/evidence-room/blob/main/_data/build/derive_unanswered.py";
  links.append(" or ");
  add(links, "a", "browse the source register").href = "../sources/#sec-register";
  links.append(".");
  add(repro, "p", "Count annual private-sector county and industry rows flagged N. Count missing rows separately.");
  const withheldLinks = add(repro, "p");
  add(withheldLinks, "a", "Annual data slices").href = "https://www.bls.gov/cew/additional-resources/open-data/csv-data-slices.htm";
  withheldLinks.append(" · ");
  add(withheldLinks, "a", "Recount the withheld cells").href = "https://github.com/polymerindustrycluster/evidence-room/blob/main/_data/build/derive_unanswered_withheld_cells.py";
  let fragment = location.hash.slice(1);
  try { fragment = decodeURIComponent(fragment); } catch { /* Use the literal ID. */ }
  if (fragment) document.getElementById(fragment)?.scrollIntoView();
})();
