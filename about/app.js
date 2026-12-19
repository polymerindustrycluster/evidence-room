(async () => {
  const D = await PV.data("about.json");
  await PV.methodology({
    page: "about",
    meta: D.meta,
    noClaimsNote: "This page describes the Evidence Room, its publisher, its funding disclosures, and how AI models and automated checks are used. Data claims are checked on the pages that print them.",
  });
})();
