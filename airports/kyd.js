/* ==========================================================
 * 蘭嶼機場 Lanyu Airport (KYD)
 * 航線：臺東 (TTT) — 德安航空 (DA)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    D("DA7502", "TTT", -1, 15, "1", "1", { explicitStatus: "departed" }),
    D("DA7504", "TTT",  0, 10, "1", "1", { explicitStatus: "boarding" }),
    D("DA7506", "TTT",  1,  5, "1", "1", { explicitStatus: "scheduled" }),
    D("DA7508", "TTT",  1, 55, "1", "1", { explicitStatus: "scheduled" }),
    D("DA7510", "TTT",  2, 50, "1", "1", { explicitStatus: "scheduled" }),
    D("DA7512", "TTT",  3, 45, "1", "1", { explicitStatus: "scheduled" }),

    A("DA7501", "TTT", -1, 40, "1", "1", { explicitStatus: "arrived" }),
    A("DA7503", "TTT", -0, 10, "1", "1", { explicitStatus: "arrived" }),
    A("DA7505", "TTT",  0, 40, "1", "1", { explicitStatus: "expected" }),
    A("DA7507", "TTT",  1, 30, "1", "1", { explicitStatus: "expected" }),
    A("DA7509", "TTT",  2, 25, "1", "1", { explicitStatus: "expected" }),
    A("DA7511", "TTT",  3, 20, "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "KYD",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 60, closeBeforeMin: 20, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("KYD", templates),
  });
})();
