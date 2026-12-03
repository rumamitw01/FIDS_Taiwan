/* ==========================================================
 * 臺中國際機場（清泉崗機場）Taichung International Airport (RMQ)
 * 國際航廈 I｜國內航廈 D
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, terminal, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal, gate, counter, ...x });
  const A = (no, city, hOffset, min, terminal, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal, gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 ---------- */
    D("B78635", "MZG", -1, 20, "D", "1", "A", { explicitStatus: "departed" }),
    D("AE781",  "MZG",  0,  5, "D", "2", "B", { explicitStatus: "closed" }),
    D("JX331",  "MFM",  0, 20, "I", "5", "1", { explicitStatus: "final" }),
    D("UO183",  "HKG",  0, 35, "I", "6", "2", { explicitStatus: "boarding" }),
    D("B78955", "KNH",  0, 50, "D", "3", "A", { explicitStatus: "scheduled" }),
    D("JX325",  "DAD",  1, 10, "I", "7", "1", { explicitStatus: "scheduled" }),
    D("AE763",  "KNH",  1, 25, "D", "2", "B", { explicitStatus: "scheduled" }),
    D("IT790",  "NGO",  1, 45, "I", "5", "3", { explicitStatus: "scheduled" }),
    D("B78731", "LZN",  2,  5, "D", "1", "A", { explicitStatus: "scheduled" }),
    D("NX685",  "MFM",  2, 20, "I", "6", "4", { explicitStatus: "scheduled" }),
    D("B78639", "MZG",  2, 40, "D", "3", "A", { explicitStatus: "scheduled" }),
    D("VJ853",  "SGN",  3,  5, "I", "7", "3", { delay: 20, explicitStatus: "delayed" }),
    D("AE731",  "HUN",  3, 25, "D", "2", "B", { explicitStatus: "scheduled" }),
    D("JX315",  "PQC",  3, 45, "I", "5", "1", { explicitStatus: "scheduled" }),
    D("AE785",  "MZG",  4, 10, "D", "2", "B", { explicitStatus: "scheduled" }),
    D("TW664",  "ICN",  4, 35, "I", "6", "4", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 ---------- */
    A("B78632", "MZG", -1, 10, "D", "1", "1", { explicitStatus: "arrived" }),
    A("UO182",  "HKG",  0, 10, "I", "6", "2", { explicitStatus: "arrived" }),
    A("AE782",  "MZG",  0, 40, "D", "2", "1", { explicitStatus: "expected" }),
    A("JX332",  "MFM",  1, 15, "I", "5", "3", { explicitStatus: "expected" }),
    A("B78956", "KNH",  1, 35, "D", "3", "1", { explicitStatus: "expected" }),
    A("NX686",  "MFM",  2,  0, "I", "6", "2", { explicitStatus: "expected" }),
    A("AE764",  "KNH",  2, 25, "D", "2", "1", { explicitStatus: "expected" }),
    A("VJ852",  "SGN",  2, 50, "I", "7", "3", { explicitStatus: "expected" }),
    A("B78732", "LZN",  3, 15, "D", "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "RMQ",
    terminals: {
      I: { zh: "國際航廈", en: "Int'l" },
      D: { zh: "國內航廈", en: "Domestic" },
    },
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 150, closeBeforeMin: 40, closingSoonMin: 15 },
    provider: makeTdxOrSampleProvider("RMQ", templates),
  });
})();
