/* ==========================================================
 * 金門機場（尚義機場）Kinmen Airport (KNH)
 * 航線：臺北松山 (TSA)、高雄 (KHH)、臺中 (RMQ)、臺南 (TNN)、嘉義 (CYI)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 ---------- */
    D("B78802", "TSA", -1, 25, "1", "1", { explicitStatus: "departed" }),
    D("AE1262", "TSA", -1,  5, "5", "2", { explicitStatus: "departed" }),
    D("B78912", "KHH",  0,  5, "2", "1", { explicitStatus: "closed" }),
    D("AE762",  "RMQ",  0, 15, "6", "2", { explicitStatus: "final" }),
    D("B78810", "TSA",  0, 30, "1", "1", { explicitStatus: "boarding" }),
    D("AE302",  "KHH",  0, 45, "5", "2", { explicitStatus: "boarding" }),
    D("B78956", "RMQ",  1,  5, "3", "1", { explicitStatus: "scheduled" }),
    D("B78982", "TNN",  1, 20, "4", "1", { explicitStatus: "scheduled" }),
    D("AE1264", "TSA",  1, 40, "6", "2", { explicitStatus: "scheduled" }),
    D("B78902", "CYI",  1, 55, "3", "1", { explicitStatus: "scheduled" }),
    D("B78816", "TSA",  2, 15, "1", "1", { explicitStatus: "scheduled" }),
    D("B78918", "KHH",  2, 35, "2", "1", { explicitStatus: "scheduled" }),
    D("AE766",  "RMQ",  2, 50, "5", "2", { explicitStatus: "scheduled" }),
    D("AE1268", "TSA",  3, 15, "6", "2", { explicitStatus: "scheduled" }),
    D("B78984", "TNN",  3, 35, "4", "1", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 ---------- */
    A("B78801", "TSA", -1, 15, "1", "1", { explicitStatus: "arrived" }),
    A("AE1261", "TSA",  0, 10, "5", "2", { explicitStatus: "arrived" }),
    A("B78911", "KHH",  0, 35, "2", "1", { explicitStatus: "expected" }),
    A("B78955", "RMQ",  0, 55, "3", "1", { explicitStatus: "expected" }),
    A("AE301",  "KHH",  1, 15, "5", "2", { explicitStatus: "expected" }),
    A("B78981", "TNN",  1, 40, "4", "1", { explicitStatus: "expected" }),
    A("AE763",  "RMQ",  2,  5, "6", "2", { explicitStatus: "expected" }),
    A("B78901", "CYI",  2, 25, "3", "1", { explicitStatus: "expected" }),
    A("B78815", "TSA",  2, 50, "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "KNH",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 90, closeBeforeMin: 30, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("KNH", templates),
  });
})();
