/* ==========================================================
 * 臺南機場 Tainan Airport (TNN)
 * 航線：澎湖 (MZG)、金門 (KNH)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 ---------- */
    D("B78675", "MZG", -1, 30, "2", "1", { explicitStatus: "departed" }),
    D("B78981", "KNH",  0, 15, "1", "1", { explicitStatus: "boarding" }),
    D("B78679", "MZG",  1, 10, "2", "1", { explicitStatus: "scheduled" }),
    D("B78983", "KNH",  2, 20, "1", "1", { explicitStatus: "scheduled" }),
    D("B78683", "MZG",  3, 30, "2", "1", { explicitStatus: "scheduled" }),
    D("B78987", "KNH",  4, 40, "1", "1", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 ---------- */
    A("B78676", "MZG", -1, 10, "2", "1", { explicitStatus: "arrived" }),
    A("B78982", "KNH",  0, 40, "1", "1", { explicitStatus: "expected" }),
    A("B78680", "MZG",  1, 50, "2", "1", { explicitStatus: "expected" }),
    A("B78984", "KNH",  3,  5, "1", "1", { explicitStatus: "expected" }),
    A("B78684", "MZG",  4, 15, "2", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "TNN",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 90, closeBeforeMin: 30, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("TNN", templates),
  });
})();
