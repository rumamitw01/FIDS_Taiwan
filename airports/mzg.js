/* ==========================================================
 * 澎湖機場 Penghu Airport (MZG)
 * 航線：臺北松山 (TSA)、高雄 (KHH)、臺中 (RMQ)、臺南 (TNN)、嘉義 (CYI)、七美 (CMJ)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 ---------- */
    D("B78602", "TSA", -1, 30, "2", "1", { explicitStatus: "departed" }),
    D("AE332",  "KHH", -1, 10, "5", "2", { explicitStatus: "departed" }),
    D("B78636", "RMQ",  0,  5, "3", "1", { explicitStatus: "closed" }),
    D("AE364",  "TSA",  0, 15, "6", "2", { explicitStatus: "final" }),
    D("B78692", "KHH",  0, 30, "2", "1", { explicitStatus: "boarding" }),
    D("DA7015", "CMJ",  0, 45, "8", "3", { explicitStatus: "boarding" }),
    D("AE782",  "RMQ",  1,  5, "5", "2", { explicitStatus: "scheduled" }),
    D("B78676", "TNN",  1, 20, "4", "1", { explicitStatus: "scheduled" }),
    D("B78606", "TSA",  1, 35, "2", "1", { explicitStatus: "scheduled" }),
    D("B78662", "CYI",  1, 50, "3", "1", { explicitStatus: "scheduled" }),
    D("AE336",  "KHH",  2, 10, "6", "2", { explicitStatus: "scheduled" }),
    D("B78640", "RMQ",  2, 25, "3", "1", { explicitStatus: "scheduled" }),
    D("AE368",  "TSA",  2, 45, "5", "2", { explicitStatus: "scheduled" }),
    D("B78696", "KHH",  3,  5, "2", "1", { explicitStatus: "scheduled" }),
    D("B78680", "TNN",  3, 25, "4", "1", { explicitStatus: "scheduled" }),
    D("AE786",  "RMQ",  4, 10, "5", "2", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 ---------- */
    A("B78601", "TSA", -1, 15, "2", "1", { explicitStatus: "arrived" }),
    A("AE331",  "KHH",  0, 10, "5", "2", { explicitStatus: "arrived" }),
    A("B78635", "RMQ",  0, 35, "3", "1", { explicitStatus: "expected" }),
    A("AE363",  "TSA",  0, 50, "6", "2", { explicitStatus: "expected" }),
    A("B78691", "KHH",  1, 15, "2", "1", { explicitStatus: "expected" }),
    A("DA7016", "CMJ",  1, 30, "8", "1", { explicitStatus: "expected" }),
    A("AE781",  "RMQ",  1, 50, "5", "2", { explicitStatus: "expected" }),
    A("B78675", "TNN",  2, 10, "4", "1", { explicitStatus: "expected" }),
    A("B78661", "CYI",  2, 35, "3", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "MZG",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 90, closeBeforeMin: 30, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("MZG", templates),
  });
})();
