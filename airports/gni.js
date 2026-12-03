/* ==========================================================
 * 綠島機場 Green Island Airport (GNI)
 * 航線：臺東 (TTT) — 德安航空 (DA)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    D("DA7302", "TTT", -1,  5, "1", "1", { explicitStatus: "departed" }),
    D("DA7304", "TTT",  1, 15, "1", "1", { explicitStatus: "scheduled" }),
    D("DA7306", "TTT",  2, 55, "1", "1", { explicitStatus: "scheduled" }),

    A("DA7301", "TTT", -1, 25, "1", "1", { explicitStatus: "arrived" }),
    A("DA7303", "TTT",  0, 50, "1", "1", { explicitStatus: "expected" }),
    A("DA7305", "TTT",  2, 30, "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "GNI",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 60, closeBeforeMin: 20, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("GNI", templates),
  });
})();
