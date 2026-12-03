/* ==========================================================
 * 臺東機場（豐年機場）Taitung Airport (TTT)
 * 航線：臺北松山 (TSA)、綠島 (GNI)、蘭嶼 (KYD)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 ---------- */
    D("DA7301", "GNI", -1, 30, "3", "1", { explicitStatus: "departed" }),
    D("DA7501", "KYD", -1, 10, "4", "1", { explicitStatus: "departed" }),
    D("B78722", "TSA",  0,  5, "1", "2", { explicitStatus: "closed" }),
    D("DA7503", "KYD",  0, 20, "4", "1", { explicitStatus: "final" }),
    D("AE392",  "TSA",  0, 35, "2", "3", { explicitStatus: "boarding" }),
    D("DA7303", "GNI",  0, 50, "3", "1", { explicitStatus: "scheduled" }),
    D("DA7505", "KYD",  1, 15, "4", "1", { explicitStatus: "scheduled" }),
    D("B78726", "TSA",  1, 40, "1", "2", { explicitStatus: "scheduled" }),
    D("DA7507", "KYD",  2, 10, "4", "1", { explicitStatus: "scheduled" }),
    D("DA7305", "GNI",  2, 30, "3", "1", { explicitStatus: "scheduled" }),
    D("AE394",  "TSA",  2, 55, "2", "3", { explicitStatus: "scheduled" }),
    D("DA7509", "KYD",  3, 20, "4", "1", { explicitStatus: "scheduled" }),
    D("B78728", "TSA",  3, 50, "1", "2", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 ---------- */
    A("DA7302", "GNI", -1,  5, "3", "1", { explicitStatus: "arrived" }),
    A("B78721", "TSA",  0, 15, "1", "2", { explicitStatus: "arrived" }),
    A("DA7502", "KYD",  0, 35, "4", "1", { explicitStatus: "expected" }),
    A("AE391",  "TSA",  1,  5, "2", "2", { explicitStatus: "expected" }),
    A("DA7504", "KYD",  1, 30, "4", "1", { explicitStatus: "expected" }),
    A("DA7304", "GNI",  1, 50, "3", "1", { explicitStatus: "expected" }),
    A("B78725", "TSA",  2, 20, "1", "2", { explicitStatus: "expected" }),
    A("DA7506", "KYD",  2, 45, "4", "1", { explicitStatus: "expected" }),
    A("AE393",  "TSA",  3, 15, "2", "2", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "TTT",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 90, closeBeforeMin: 30, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("TTT", templates),
  });
})();
