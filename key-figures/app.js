(async () => {
"use strict";
const {meta} = await PV.data("edition.json");
const method = await PV.methodology({page: "key-figures", meta});
method?.remove();
})();
