/* ==========================================================
 * 嘉義機場（水上機場）Chiayi Airport (CYI)
 * 航線：澎湖 (MZG)、金門 (KNH)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 ---------- */
    D("B78661", "MZG", -1, 20, "1", "1", { explicitStatus: "departed" }),
    D("B78901", "KNH",  0, 20, "2", "1", { explicitStatus: "boarding" }),
    D("B78663", "MZG",  1, 30, "1", "1", { explicitStatus: "scheduled" }),
    D("B78665", "MZG",  3, 50, "1", "1", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 ---------- */
    A("B78662", "MZG", -0, 45, "1", "1", { explicitStatus: "arrived" }),
    A("B78902", "KNH",  0, 50, "2", "1", { explicitStatus: "expected" }),
    A("B78664", "MZG",  2, 10, "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "CYI",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 90, closeBeforeMin: 30, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("CYI", templates),
  });
})();
