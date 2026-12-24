(async () => {
"use strict";

const CARDS = [...document.querySelectorAll(".card[data-slug]")];
const PIC12 = ["Ashtabula", "Cuyahoga", "Geauga", "Lake", "Lorain", "Mahoning",
  "Medina", "Portage", "Stark", "Summit", "Trumbull", "Wayne"];
const COUNTIES = [...PIC12, "Ashland", "Columbiana", "Erie", "Huron", "Richland", "Tuscarawas"].sort();
/* Which of the four metropolitan areas in the occupations wage file contains each county.
   OMB delineations, the same ones BLS uses for the metro wage files. The shipped
   realwage.coverage.pic12_cbsa_dispositions records the source-backed county membership.
   The 2024 Cleveland definition adds Ashtabula; Wayne and the six counties PIC-18 added
   are outside these four metros. */
const METRO = {Summit: "Akron", Portage: "Akron", Ashtabula: "Cleveland", Cuyahoga: "Cleveland", Geauga: "Cleveland",
  Lake: "Cleveland", Lorain: "Cleveland", Medina: "Cleveland", Stark: "Canton-Massillon",
  Mahoning: "Youngstown-Warren", Trumbull: "Youngstown-Warren"};

/* PIC-12+2, the chain register's footprint, is the twelve plus Columbiana and Tuscarawas. */
const covers = (geo, county) => geo === "pic18" ||
  (["pic12", "pic12plus2"].includes(geo) && PIC12.includes(county)) ||
  (geo === "pic12plus2" && ["Columbiana", "Tuscarawas"].includes(county)) ||
  (geo === "metros4" && METRO[county] !== undefined) ||
  (geo === "price-metros3" && ["Akron", "Cleveland", "Youngstown-Warren"].includes(METRO[county]));

const sel = document.getElementById("county");
const verdict = document.getElementById("verdict");
for (const county of COUNTIES) sel.add(new Option(`${county} County`, county));

function paint() {
  const county = sel.value;
  const hits = CARDS.filter(card => county && covers(card.dataset.geo, county));
  CARDS.forEach(card => {
    const hit = hits.includes(card);
    card.classList.toggle("hit", hit);
    // Colour and underline mark a match for the eye; this says it to a screen reader.
    let said = card.querySelector(".covers");
    if (!said) { said = document.createElement("span"); said.className = "pv-sr covers"; card.append(said); }
    said.textContent = hit ? ` Covers ${county} County.` : "";
  });
  document.body.classList.toggle("picked", Boolean(county));
  const prototypes = hits.filter(card => card.querySelector(".prototype")).length;
  const drafts = prototypes === 1 ? ", one of them a prototype" : prototypes ? `, ${prototypes} of them prototypes` : "";
  verdict.textContent = county
    ? `${hits.length} of ${CARDS.length} stories cover ${county} County${drafts}.`
    : "";
}
sel.addEventListener("change", paint);
paint();

const pending = CARDS.filter(card => PV.PIC18_PENDING[card.dataset.slug]);
if (pending.length) {
  const notice = document.getElementById("footprint-switch");
  notice.textContent = "PIC adopted the eighteen-county NEO-SMART region (PIC-18) on 3 November 2026. " +
    "Stories that still use the earlier twelve counties do not cover the six it added.";
  notice.hidden = false;
}

const tally = await PV.data("counts.json");
const method = await PV.methodology({
  page: "index",
  meta: {as_of: tally.as_of, status: tally.status},
});
method?.remove();
document.querySelector(".pv-corr-sum")?.remove();
})();
