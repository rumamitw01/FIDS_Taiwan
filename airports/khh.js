/* ==========================================================
 * 高雄國際機場（小港機場）Kaohsiung International Airport (KHH)
 * 國際航廈 I｜國內航廈 D
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, terminal, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal, gate, counter, ...x });
  const A = (no, city, hOffset, min, terminal, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal, gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 ---------- */
    D("CI102",  "NRT", -1, 40, "I", "22", "A", { explicitStatus: "departed" }),
    D("B78691", "MZG", -1, 15, "D", "12", "1", { explicitStatus: "departed" }),
    D("BR108",  "NRT",  0,  5, "I", "25", "D", { explicitStatus: "closed" }),
    D("CX431",  "HKG",  0, 20, "I", "28", "C", { explicitStatus: "final" }),
    D("AE331",  "MZG",  0, 30, "D", "14", "2", { explicitStatus: "boarding" }),
    D("IT280",  "NRT",  0, 45, "I", "21", "E", { explicitStatus: "boarding" }),
    D("B78911", "KNH",  1,  5, "D", "11", "1", { explicitStatus: "scheduled" }),
    D("CI166",  "KIX",  1, 15, "I", "24", "A", { explicitStatus: "scheduled" }),
    D("DA7009", "CMJ",  1, 25, "D", "15", "3", { explicitStatus: "scheduled" }),
    D("VN587",  "HAN",  1, 40, "I", "26", "F", { explicitStatus: "scheduled" }),
    D("AE301",  "KNH",  1, 55, "D", "13", "2", { explicitStatus: "scheduled" }),
    D("JX302",  "MFM",  2, 10, "I", "23", "B", { explicitStatus: "scheduled" }),
    D("IT288",  "OKA",  2, 25, "I", "29", "E", { delay: 25, explicitStatus: "delayed" }),
    D("B78695", "MZG",  2, 40, "D", "12", "1", { explicitStatus: "scheduled" }),
    D("BR849",  "HKG",  3,  0, "I", "25", "D", { explicitStatus: "scheduled" }),
    D("VJ885",  "SGN",  3, 15, "I", "30", "F", { explicitStatus: "scheduled" }),
    D("DA7005", "WOT",  3, 30, "D", "16", "3", { explicitStatus: "scheduled" }),
    D("CI935",  "HKG",  3, 45, "I", "22", "A", { explicitStatus: "scheduled" }),
    D("AE7931", "HUN",  4,  5, "D", "14", "2", { explicitStatus: "scheduled" }),
    D("MM036",  "KIX",  4, 20, "I", "27", "E", { explicitStatus: "scheduled" }),
    D("TW672",  "ICN",  4, 40, "I", "31", "C", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 ---------- */
    A("B78690", "MZG", -1, 10, "D", "12", "1", { explicitStatus: "arrived" }),
    A("CX432",  "HKG",  0, 15, "I", "28", "3", { explicitStatus: "arrived" }),
    A("AE332",  "MZG",  0, 40, "D", "14", "2", { explicitStatus: "arrived" }),
    A("CI167",  "KIX",  1,  5, "I", "24", "4", { explicitStatus: "expected" }),
    A("B78912", "KNH",  1, 20, "D", "11", "1", { explicitStatus: "expected" }),
    A("BR107",  "NRT",  1, 45, "I", "25", "5", { explicitStatus: "expected" }),
    A("DA7010", "CMJ",  2,  0, "D", "15", "2", { explicitStatus: "expected" }),
    A("VN586",  "HAN",  2, 20, "I", "26", "3", { delay: 30, explicitStatus: "delayed" }),
    A("IT281",  "NRT",  2, 50, "I", "21", "4", { explicitStatus: "expected" }),
    A("AE302",  "KNH",  3, 15, "D", "13", "2", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "KHH",
    terminals: {
      I: { zh: "國際航廈", en: "Int'l" },
      D: { zh: "國內航廈", en: "Domestic" },
    },
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 150, closeBeforeMin: 40, closingSoonMin: 15 },
    provider: makeTdxOrSampleProvider("KHH", templates),
  });
})();
