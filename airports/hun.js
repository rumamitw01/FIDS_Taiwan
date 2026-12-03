/* ==========================================================
 * 花蓮機場 Hualien Airport (HUN)
 * 航線：臺北松山 (TSA)、高雄 (KHH)、臺中 (RMQ)、香港 (HKG)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    D("B78972", "TSA", -1, 10, "2", "1", { explicitStatus: "departed" }),
    D("AE7932", "KHH",  0, 20, "3", "2", { explicitStatus: "boarding" }),
    D("UO153",  "HKG",  1, 15, "1", "3", { explicitStatus: "scheduled" }),
    D("AE732",  "RMQ",  2, 10, "3", "2", { explicitStatus: "scheduled" }),
    D("B78978", "TSA",  3, 30, "2", "1", { explicitStatus: "scheduled" }),

    A("B78971", "TSA", -1, 45, "2", "1", { explicitStatus: "arrived" }),
    A("AE7931", "KHH", -0, 15, "3", "1", { explicitStatus: "arrived" }),
    A("UO152",  "HKG",  0, 35, "1", "2", { explicitStatus: "expected" }),
    A("AE731",  "RMQ",  1, 35, "3", "1", { explicitStatus: "expected" }),
    A("B78977", "TSA",  2, 55, "2", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "HUN",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 120, closeBeforeMin: 30, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("HUN", templates),
  });
})();
