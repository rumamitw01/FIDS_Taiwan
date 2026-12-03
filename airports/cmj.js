/* ==========================================================
 * 七美機場 Qimei Airport (CMJ)
 * 航線：高雄 (KHH)、澎湖 (MZG) — 德安航空 (DA)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    D("DA7010", "KHH", -0, 40, "1", "1", { explicitStatus: "departed" }),
    D("DA7016", "MZG",  1, 20, "1", "1", { explicitStatus: "scheduled" }),
    D("DA7012", "KHH",  3, 50, "1", "1", { explicitStatus: "scheduled" }),

    A("DA7009", "KHH", -1,  5, "1", "1", { explicitStatus: "arrived" }),
    A("DA7015", "MZG",  0, 55, "1", "1", { explicitStatus: "expected" }),
    A("DA7011", "KHH",  3, 15, "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "CMJ",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 60, closeBeforeMin: 20, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("CMJ", templates),
  });
})();
