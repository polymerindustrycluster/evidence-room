/* Prefer the JSON the bundler inlined; fall back to fetch when the folder is served
   directly. One call site, both modes — the source tree and the published artifact never
   diverge, and a bundled page needs no network at all. */
function loadData(file) {
  var tag = document.querySelector(
    'script[type="application/json"][data-pv-file="' + file + '"]');
  if (tag) return Promise.resolve(JSON.parse(tag.textContent));
  return fetch('data/' + file, {cache: 'no-cache'}).then(function (r) {
    if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
    return r.json();
  });
}
/* =========================================================================
   PIC funding map, short shape (13 December 2026)
   Vanilla JS, no dependencies. Everything is derived from data/funding.json.
   The hero and route bar charts, the strip of recipients, the award table with
   every row shown, and two CSV downloads that carry what the page does not print.
   ========================================================================= */

(() => {
  'use strict';

  let DATA = null;
  let G = null;

  const longDate = (iso) => `${+iso.slice(8)} ${['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'][+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;

  // The rule: $1M and above gets two decimals and an M. Below $1M gets whole
  // thousands and a K. Full precision belongs in the table and the CSV.
  function fmt(n) {
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    return '$' + Math.round(n / 1000).toLocaleString('en-US') + 'K';
  }
  function fmtHero(n) { return '$' + (n / 1e6).toFixed(1) + 'M'; }
  function fmtFull(n) { return '$' + n.toLocaleString('en-US'); }
  // For screen readers, spelled out rather than abbreviated.
  function fmtSpoken(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(2) + ' million dollars';
    return Math.round(n / 1000).toLocaleString('en-US') + ' thousand dollars';
  }

  function index(data) {
    const sources = new Map(data.sources.map((s) => [s.id, s]));
    const programs = new Map(data.programs.map((p) => [p.id, p]));
    const recipients = new Map(data.recipients.map((r) => [r.id, r]));

    const progOut = new Map();   // programId -> [{recipient, award}]
    data.programs.forEach((p) => progOut.set(p.id, []));
    data.recipients.forEach((r) => {
      r.total = r.awards.reduce((a, w) => a + w.amount, 0);
      // An award may override its program's chip. Needed because `eda-direct` is genuinely ONE
      // instrument (seven awards signed straight to their project leads) carrying three kinds
      // of work: five industry-led R&D projects, one workforce, one governance. Splitting the
      // program to label them would invent a structure the award does not have.
      // See specs/NAMING-RULING-RD-2026-08-13.md.
      r.chips = [...new Set(r.awards.map((w) => w.chip || programs.get(w.programId).chip))];
      r.awards.forEach((w, i) => {
        w.key = r.id + '::' + w.programId;
        w.recipientId = r.id;
        w.index = i;
        progOut.get(w.programId).push({ recipient: r, award: w });
      });
    });

    return { sources, programs, recipients, progOut };
  }



  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function h(tag, attrs, kids) {
    const n = document.createElement(tag);
    for (const k in (attrs || {})) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach((c) => n.appendChild(c));
    return n;
  }

  const NUMWORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven',
    'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const numword = (n, cap) => {
    const w = NUMWORD[n] || String(n);
    return cap ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  };


  function renderProse() {
    /* CAVEAT INK. What stays visible beside the figure is one limitation sentence and one
       source line, about 33 words against a 45-word budget. The EDA verification note, the
       NEO-SMART note and the whole drawn-to-scale inventory ran to ~170 words of apparatus
       under the map; they are the same words, one click away, where the reader who wants
       them can still reach them without wading through them to get to the story. */
    /* PLAIN FIRST. "disbursement follows milestones" is the one term of art left in the
       sentence a reader actually meets beside the figure, and it is the sentence that
       decides whether they read these bars as money spent. The plain reading leads; the
       data string follows verbatim, so a correction to it still propagates. */
    document.getElementById('fn-disclosure').textContent =
      'Money is paid out as the work hits agreed checkpoints. ' + DATA.meta.disclosures[0];
    /* Record-level provenance — which signed document each figure came from — has no slot
       in the generated methodology box (PV.methodology's meta keys are fixed in the shared
       core). It rides with the register it documents, one click away. */
    const pl = document.getElementById('prov-list');
    DATA.meta.provenance.forEach((t) => pl.appendChild(h('li', { text: t })));
    /* Without scripts the fold holds only the rounded summary, so its title says only that. */
    pl.closest('details').querySelector('summary').textContent =
      'The full reconciliation, and which signed document each figure comes from';
  }

  /* The register's title, count and table stay hidden until the rows are in. */
  const reveal = () => document.querySelectorAll('[data-needs-js]').forEach((e) => { e.hidden = false; });

  function barRows(id, rows, key, mob) {
    const W = Math.max(300, Math.round(document.getElementById(id).parentElement.clientWidth));
    const stack = W < 640, bh = stack ? 22 : 24, gap = stack ? 8 : 10, lw = stack ? 0 : 300, lh = stack ? 19 : 0;
    const H = 12 + rows.length * (bh + lh + gap);
    const { svg } = PV.chart(id, { W, H, m: { t: 12, r: 8, b: 8, l: 8 } });
    const mx = Math.max(...rows.map((r) => r[1]));
    rows.forEach(([lab, v, c, fm], i) => {
      const y = 12 + i * (bh + lh + gap) + lh, w = v / mx * (W - lw - 80);
      PV.txt(svg, lab, { x: 0, y: stack ? y - 6 : y + bh / 2 + 5, class: 'pv-lab' });
      PV.el('rect', { x: lw, y, width: Math.max(w, 2), height: bh, fill: c }, svg);
      PV.txt(svg, (fm || fmt)(v), { x: lw + w + 8, y: y + bh / 2 + 5, class: 'pv-lab' }, svg);
    });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }
  function drawSmallCharts() {
    const mob = matchMedia('(max-width:640px)').matches;
    const S = Object.fromEntries(DATA.sources.map((x) => [x.id, x]));
    const route = [['eda', 'EDA Tech Hub'], ['ohio', 'Ohio Innovation Hub'], ['apex', 'Good Jobs Challenge']];
    const rows = route.flatMap(([id, n]) => [[n + ', awarded', S[id].award, '#188295'],
      [n + ', match', S[id].matchAmount, '#BDB7AC']]);
    barRows('routes', rows, 'routes', mob);
    const t = DATA.meta.totals, named = DATA.recipients.reduce((a, r) => a + r.total, 0);
    const bal = (id) => G.programs.get(id).amount - G.progOut.get(id).reduce((a, o) => a + o.award.amount, 0);
    const s6 = bal('oh-startup'), rd = bal('oh-rd');
    barRows('recon', [['All three signed awards', t.awards, '#585955', fmtHero],
      ['Names a recipient', named, '#188295', fmtHero],
      ['Committed to Bounce, no named awards yet', s6, '#008BA8'],
      ['Translational R&D, no sub-grant yet', rd, '#BDB7AC']], 'recon', mob);
    document.getElementById('routestable').innerHTML = PV.tableView('rt', 'Award and match by route',
      ['Route', 'Awarded', 'Match promised'], route.map(([id, n]) => [n, fmt(S[id].award), fmt(S[id].matchAmount)]));
    document.getElementById('recontable').innerHTML = PV.tableView('rc', 'Where the $85.3M stands',
      ['Part', 'Amount'], [['All three signed awards', fmtHero(t.awards)], ['Names a recipient', fmtHero(named)],
        ['Committed to Bounce, no named awards yet', fmt(s6)], ['Translational R&D, no sub-grant yet', fmt(rd)]]);
  }
  addEventListener('resize', () => { if (DATA) drawSmallCharts(); });


  /* The generated "How we did this" band, in the house position: after the last story
     band, before the closer. PV.methodology publishes only meta keys classified in
     _shared/picviz.js, so the page's five "what this doesn't show" items are handed over
     under the classified names rather than restated here — one wording, one source. */
  function renderMethods() {
    const ns = DATA.meta.notShown;
    return PV.methodology({
      page: 'funding-map',
      meta: {
        status: DATA.meta.status,
        source: 'Signed federal Notices of Award, the signed Ohio grant agreement (SBIG20251005), and signed sub-grant agreements.',
        fetched: longDate(DATA.meta.asOf),
        /* the masthead's "Newest data retrieved": the USAspending outlay check, newer than
           the register's own date above (masthead.newest_date, 5 October 2026) */
        as_of: DATA.meta.as_of,
        row: 'One row is one award line: a named recipient, the program that funds it, and the amount that program has committed to that recipient.',
        caution: ns[0], excludes: ns[1], not_the_cluster: ns[2], note: ns[3],
        award_level_note: ns[4],
        publicOnly: 'This is the public money PIC helped win, not all public money reaching polymer work in the region. A program PIC was not part of does not appear here, and its absence is not evidence it does not exist.',
        not: 'A recipient is the final organization, facility or program on an award line, never a go-between such as Bounce Innovation Hub, which runs Synthe6.',
        scope: 'No comparison with the other eleven funded EDA Tech Hubs is drawn here, because their award data is not shipped with this page. Every comparison on the page is internal to these three awards.'
      }
    });
  }

  /* WHAT STANDS BEHIND EACH LINE, carried with the amount (ER-01, 4 October 2026). A program
     states the evidence for its lines and an award may override a field, so the table and
     the CSV read one object and cannot disagree. Huntsman's notice is signed and has no
     USAspending record, so its execution is not verified. */
  function evidenceOf(award) {
    return Object.assign({}, G.programs.get(award.programId).evidence || {}, award.evidence || {});
  }
  const unverified = (award) => evidenceOf(award).execution === 'Not verified';

  function tableRows() {
    const out = [];
    DATA.programs.forEach((p) => {
      const so = G.sources.get(p.sourceId);
      G.progOut.get(p.id).forEach(({ recipient, award }) => {
        const ev = evidenceOf(award);
        out.push({ source: so.name, program: p.name, recipient: recipient.name,
          amount: award.amount, awardId: award.awardId || '', funds: award.funds || '',
          document: ev.document || '', publicRecord: ev.publicRecord || '',
          execution: ev.execution || '' });
      });
    });
    return out;
  }

  /* DISPLAY rows: the same money ranked, every row shown, the nine equal cohort awards in
     one row that names each company. The CSV keeps one line per award. */
  function displayRows() {
    const rows = [];
    DATA.programs.forEach((p) => {
      const so = G.sources.get(p.sourceId);
      const outs = G.progOut.get(p.id);
      const amts = outs.map((o) => o.award.amount);
      const even = outs.length > 3 && Math.min(...amts) === Math.max(...amts);
      if (even) {
        const names = outs.map((o) => o.recipient.name).sort((a, b) => a.localeCompare(b));
        rows.push({ source: so.short, program: p.name,
          recipient: `${numword(outs.length, true)} ` +
            `${p.chip.charAt(0) + p.chip.slice(1).toLowerCase()} cohort companies`,
          amount: amts.reduce((a, v) => a + v, 0), each: amts[0],
          note: `${fmtFull(amts[0])} each in one-time cash: ${names.join(', ')}.` });
      } else {
        outs.forEach(({ recipient, award }) => rows.push({ source: so.short, program: p.name,
          recipient: recipient.name, amount: award.amount, note: unverified(award)
            ? 'Signed notice held, but USAspending, the federal spending database, has no record of it yet, so it cannot show the award took effect.'
            : p.id === 'oh-gov' ? 'Governance here means running the hub: administration and program management.' : '' }));
      }
    });
    return rows.sort((a, b) => b.amount - a.amount);
  }

  function renderTable() {
    const rows = displayRows();
    const tb = document.getElementById('data-tbody');
    tb.textContent = '';
    rows.forEach((r) => {
      const kids = [
        h('th', { class: 't-rcp', scope: 'row', text: r.recipient }),
        h('td', { class: 'num' }, [h('span', { 'aria-hidden': 'true', text: fmt(r.amount) }),
          h('span', { class: 'sr-only', text: r.each ? `${fmtFull(r.amount)} in all, ${fmtSpoken(r.each)} each` : fmtSpoken(r.amount) })]),
        h('td', { class: 't-by' }, [
          h('span', { class: 't-prog', text: r.program }),
          h('span', { class: 't-src', text: r.source })
        ])
      ];
      if (r.note) kids.push(h('td', { class: 't-funds', text: r.note }));
      tb.appendChild(h('tr', {}, kids));
    });

    // Foot the column that is in the table; the fold below says where the rest is.
    const rowSum = rows.reduce((a, r) => a + r.amount, 0);
    const tbl = document.getElementById('data-table');
    tbl.appendChild(h('tfoot', {}, [h('tr', {}, [
      h('td', { text: 'Total to named recipients' }),
      h('td', { class: 'num', text: fmtFull(rowSum) }),
      h('td', { text: `of ${fmtFull(DATA.meta.totals.awards)} awarded` })
    ])]));

    const bal = (id) => G.programs.get(id).amount - G.progOut.get(id).reduce((a, o) => a + o.award.amount, 0);
    document.getElementById('table-note').textContent =
      `The ${fmtFull(DATA.meta.totals.awards - rowSum)} difference sits at two stages: ` +
      `${fmtFull(bal('oh-rd'))} of PIC Translational R&D is not yet written into a sub-grant; ` +
      `${fmtFull(bal('oh-startup'))} of startup support is already in Bounce Innovation Hub’s 15 May 2025 ` +
      `sub-grant to run Synthe6, beyond the ${numword(G.progOut.get('oh-startup').length)} ` +
      `cohort awards named here.`;

    /* What one row counts, worked through on the largest multi-award recipient, read off the data. */
    const multi = DATA.recipients.filter((r) => r.awards.length > 1);
    if (multi.length) {
      const ex = multi.slice().sort((a, b) => b.total - a.total)[0];
      const big = ex.awards.slice().sort((a, b) => b.amount - a.amount)[0];
      const rest = ex.awards.filter((w) => w !== big);
      document.getElementById('row-unit').textContent =
        'Twenty-seven award lines in 19 rows: the nine equal Synthe6 awards share one. ' +
        `${numword(multi.length, true)} recipients hold more than one award: ` +
        `${ex.name}’s ${fmt(ex.total)} total is its ${fmt(big.amount)} row and a ` +
        `${fmtFull(rest[0].amount)} ${rest[0].funds}.`;
    }
    const recon = document.getElementById('recon-more');
    DATA.meta.reconciliation.forEach((t) => recon.appendChild(h('p', { text: t })));
    reveal();
  }

  /* EVERY NUMBER ONE TAP AWAY. Two CSVs, each opening with "#" lines that state the basis;
     every row carries its source, period, place and unit. Nothing is computed that the page
     did not print: award lines as signed, and recipient totals as the old finder printed them. */
  function offer(id, file, notes, head, rows) {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const text = [...notes.map((n) => q('# ' + n)), head.map(q).join(','),
      ...rows.map((r) => r.map((v) => typeof v === 'number' ? v : q(v)).join(','))].join('\r\n') + '\r\n';
    const a = document.getElementById(id);
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = file;
    a.hidden = false;
  }
  /* A recipient's Basis: its own, then the evidence of any award whose execution is not verified. */
  const basisOf = (r) => [r.basis, ...r.awards.filter(unverified).map((w) => {
    const ev = evidenceOf(w);
    return `Execution: ${ev.execution}. Public record: ${ev.publicRecord}.`;
  })].filter(Boolean).join('; ');
  function buildCsvs() {
    const asOf = longDate(DATA.meta.asOf);
    const PERIOD = `signed by ${asOf}`, PLACE = 'Greater Akron polymer cluster',
      UNIT = 'US dollars signed (awarded or committed), not spent';
    const BASIS = `Signed public awards reaching the Polymer Industry Cluster (PIC): the EDA Sustainable Polymers Tech Hub, the Ohio Innovation Hub grant and the Good Jobs Challenge (APEX). Register as of ${asOf}.`;
    offer('csv-link', `pic-funding-map-${DATA.meta.asOf}.csv`,
      [BASIS, 'One row is one award line: a named recipient, the program that funds it, and the amount that program has committed to that recipient.'],
      ['Source', 'Program', 'Recipient', 'Amount (USD)', 'Amount (display)', 'Award ID', 'What it funds',
        'Document', 'Public record', 'Execution', 'Period', 'Place', 'Unit'],
      tableRows().map((r) => [r.source, r.program, r.recipient, r.amount, fmt(r.amount), r.awardId, r.funds,
        r.document, r.publicRecord, r.execution, PERIOD, PLACE, UNIT]));
    offer('csv-recipients', `pic-funding-map-recipients-${DATA.meta.asOf}.csv`,
      [BASIS, 'One row is one recipient: the total the page printed for it, the sum of its award lines in the other download, rounded. Award lines is given where there is more than one. A recipient is the final organization, facility or program on an award line.'],
      ['Recipient', 'Total', 'Award lines', 'Basis', 'Source', 'Period', 'Place', 'Unit'],
      DATA.recipients.slice().sort((a, b) => b.total - a.total).map((r) => [r.name, fmt(r.total),
        r.awards.length > 1 ? r.awards.length : '', basisOf(r),
        [...new Set(r.awards.map((w) => G.sources.get(G.programs.get(w.programId).sourceId).short))].join('; '),
        PERIOD, PLACE, UNIT]));
  }

  function drawOpen() {
    const svg = document.getElementById('open');
    if (!svg || !DATA) return;
    const W = Math.round(svg.getBoundingClientRect().width);
    if (!W) return;
    const M = W < 520;

    const rows = DATA.recipients
      .map((r) => ({ name: r.name, total: r.awards.reduce((s, a) => s + a.amount, 0) }))
      .sort((a, b) => b.total - a.total);
    const named = rows.reduce((s, r) => s + r.total, 0);
    // One stated cut, $1M, and both sides of it are counted from the data.
    const over = rows.filter((r) => r.total >= 1e6).length;
    const under = rows.length - over;
    const share = Math.round(rows.slice(0, over).reduce((s, r) => s + r.total, 0) / named * 100);
    const top = rows[0];
    // Domain anchored at 0 and running to the next whole million above the longest row.
    const DOM = Math.ceil(top.total / 1e6) * 1e6;

    const m = M ? { r: 12, b: 32, l: 12 } : { r: 16, b: 34, l: 16 };
    const rowH = M ? 5.4 : 6;
    const w = W - m.l - m.r;
    const X = (v) => m.l + (v / DOM) * w;

    /* Keep the <title> and drop the previous render. This runs again on every real width
       change, and appending would stack two strips in one box; a naive innerHTML wipe
       would take the accessible title with it. */
    [...svg.childNodes].slice(1).forEach((n) => svg.removeChild(n));
    const add = (tag, attrs, text) => { const n = el(tag, attrs, text); svg.appendChild(n); return n; };

    const MARK = '#188295', KEY = '#585955', INKC = '#141A1C';
    const LABEL = { 'font-size': 15, 'font-weight': 700 };

    const reading = M ? `${over} of ${rows.length} clear $1M, taking ${share}%`
                      : `${over} of the ${rows.length} clear $1M and take ${share}% of it`;
    const topLabel = `${M ? 'Pilot facility' : top.name}, ${fmtHero(top.total)}`;

    /* WHETHER THE READING AND THE ROW LABEL FIT ON ONE BASELINE IS A QUESTION ABOUT
       RENDERED STRINGS, NOT ABOUT THE VIEWPORT. Sharing that baseline at opposite ends is
       the house idiom and it was clean at 1440 and at 390, so the first version hard-coded
       it for every width above the narrow switch. At 560px the two overlapped by 36px:
       the reading's length is fixed and the label's right edge is pinned to the data. So
       the strings are measured and the label drops to a line of its own when it would not
       clear. getComputedTextLength reports user units, which is what the gap is in. */
    const measure = (s) => {
      const n = add('text', { ...LABEL, x: 0, y: -60 }, s);
      const len = n.getComputedTextLength();
      svg.removeChild(n);
      return len;
    };
    const oneLine = !M && m.l + measure(reading) + 24 <= X(top.total) - measure(topLabel);
    m.t = M ? 95 : (oneLine ? 54 : 74);

    const H = Math.round(m.t + rows.length * rowH + m.b);
    const rowY = (i) => m.t + i * rowH + rowH / 2;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    rows.forEach((r, i) => {
      const y = rowY(i), x = X(r.total);
      /* .8, not the .55 this shipped with first: a stem carries the value in its length,
         so it is a graphical object that has to clear 3:1 on the hero ground. At .55 the
         composite measures 2.34:1; at .8 it is 3.31:1. */
      add('line', { x1: m.l, y1: y, x2: x, y2: y, stroke: MARK,
        'stroke-width': M ? 1.6 : 1.8, 'stroke-opacity': .8 });
      add('circle', { cx: x, cy: y, r: M ? 2.4 : 2.6, fill: MARK });
    });

    const ay = m.t + rows.length * rowH + 8;
    add('line', { x1: m.l, y1: ay, x2: m.l + w, y2: ay,
      stroke: '#BDB7AC', 'stroke-width': 1 });
    (M ? [0, 10e6] : [0, 5e6, 10e6, 15e6]).forEach((v) => {
      add('text', { ...LABEL, x: X(v), y: H - 10, 'text-anchor': 'middle', fill: KEY },
        v ? '$' + v / 1e6 + 'M' : '$0');
    });

    /* The reading. The phone has no room for the whole sentence on one line, so it takes
       three of its own; the wide layout says it in two. */
    if (M) {
      add('text', { ...LABEL, x: m.l, y: 16, fill: INKC },
        `Where the ${fmtHero(named)} lands:`);
      add('text', { ...LABEL, x: m.l, y: 36, fill: INKC }, 'one row per recipient');
      add('text', { ...LABEL, x: m.l, y: 56, fill: KEY }, reading);
    } else {
      add('text', { ...LABEL, x: m.l, y: 16, fill: INKC },
        `Where the ${fmtHero(named)} lands: one row per recipient`);
      add('text', { ...LABEL, x: m.l, y: 36, fill: KEY }, reading);
    }

    // The longest row, named where it ends, with a leader down to it: a direct label is
    // the primary decoding here, and there is no legend to shuttle to.
    const tx = X(top.total), ty = oneLine ? 36 : (M ? 79 : 58);
    add('text', { ...LABEL, x: tx, y: ty, 'text-anchor': 'end', fill: INKC }, topLabel);
    add('line', { x1: tx, y1: ty + 5, x2: tx, y2: rowY(0) - 4,
      stroke: '#BDB7AC', 'stroke-width': 1 });

    /* The tail, bracketed rather than labelled row by row: twelve rows at this scale
       cannot each carry a name, and the claim is about the group, not its members. */
    const bx = M ? 30 : 52;
    add('line', { x1: bx, y1: rowY(over) - rowH / 2 - 1, x2: bx, y2: rowY(rows.length - 1) + rowH / 2 + 1,
      stroke: '#BDB7AC', 'stroke-width': 1 });
    add('text', { ...LABEL, x: bx + 8, y: (rowY(over) + rowY(rows.length - 1)) / 2 + 5, fill: KEY },
      M ? `${under} under $1M` : `${under} recipients under $1M each`);
  }

  addEventListener('resize', () => { if (DATA) drawOpen(); });

  async function boot() {
    try {
      DATA = await loadData('funding.json');
    } catch (err) {
      document.getElementById('data-tbody').textContent = 'The funding data could not be loaded (' + err.message + ').';
      reveal();
      return;
    }
    G = index(DATA);
    drawSmallCharts();
    renderProse();
    renderTable();
    buildCsvs();
    await renderMethods();
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) { /* measure anyway */ } }
    drawOpen();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
