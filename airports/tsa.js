/* ==========================================================
 * 臺北松山國際機場 Taipei Songshan Airport (TSA)
 * 第一航廈 T1（國際與兩岸線）｜第二航廈 T2（國內線）
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, terminal, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal, gate, counter, ...x });
  const A = (no, city, hOffset, min, terminal, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal, gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 (T1 國際與兩岸線 / T2 國內線) ---------- */
    D("B78809", "KNH", -1, 30, "T2", "11", "3", { explicitStatus: "departed" }),
    D("AE1261", "KNH", -1, 45, "T2", "13", "2", { explicitStatus: "departed" }),
    D("JL096",  "HND",  0, 10, "T1", "5",  "6", { explicitStatus: "closed" }),
    D("B78605", "MZG",  0, 20, "T2", "10", "3", { explicitStatus: "final" }),
    D("CI220",  "HND",  0, 30, "T1", "6",  "1", { explicitStatus: "boarding" }),
    D("AE363",  "MZG",  0, 45, "T2", "12", "2", { explicitStatus: "boarding" }),
    D("B78755", "LZN",  1,  0, "T2", "9",  "3", { explicitStatus: "scheduled" }),
    D("BR192",  "HND",  1, 15, "T1", "7",  "5", { explicitStatus: "scheduled" }),
    D("B78721", "TTT",  1, 25, "T2", "14", "3", { explicitStatus: "scheduled" }),
    D("NH854",  "HND",  1, 35, "T1", "8",  "7", { explicitStatus: "scheduled" }),
    D("AE391",  "TTT",  1, 50, "T2", "15", "2", { explicitStatus: "scheduled" }),
    D("B78815", "KNH",  2,  5, "T2", "11", "3", { explicitStatus: "scheduled" }),
    D("CI260",  "GMP",  2, 15, "T1", "4",  "1", { cs: ["KE5260"], explicitStatus: "scheduled" }),
    D("B78785", "MFK",  2, 30, "T2", "9",  "3", { explicitStatus: "scheduled" }),
    D("BR156",  "GMP",  2, 45, "T1", "6",  "5", { explicitStatus: "scheduled" }),
    D("AE1267", "KNH",  3,  0, "T2", "13", "2", { explicitStatus: "scheduled" }),
    D("MU5098", "SHA",  3, 15, "T1", "3",  "8", { delay: 30, explicitStatus: "delayed" }),
    D("B78611", "MZG",  3, 30, "T2", "10", "3", { explicitStatus: "scheduled" }),
    D("B78971", "HUN",  3, 45, "T2", "14", "3", { explicitStatus: "scheduled" }),
    D("CA198",  "SHA",  4, 10, "T1", "2",  "8", { explicitStatus: "scheduled" }),
    D("MF884",  "XMN",  4, 30, "T1", "5",  "4", { explicitStatus: "scheduled" }),
    D("TW668",  "GMP",  4, 50, "T1", "7",  "6", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 ---------- */
    A("B78802", "KNH", -1, 20, "T2", "11", "A", { explicitStatus: "arrived" }),
    A("JL097",  "HND",  0,  5, "T1", "5",  "1", { explicitStatus: "arrived" }),
    A("AE1262", "KNH",  0, 25, "T2", "13", "B", { explicitStatus: "arrived" }),
    A("CI223",  "HND",  0, 50, "T1", "6",  "2", { explicitStatus: "expected" }),
    A("B78602", "MZG",  1, 10, "T2", "10", "A", { explicitStatus: "expected" }),
    A("NH851",  "HND",  1, 30, "T1", "8",  "3", { explicitStatus: "expected" }),
    A("B78752", "LZN",  1, 45, "T2", "9",  "B", { explicitStatus: "expected" }),
    A("BR191",  "HND",  2,  5, "T1", "7",  "2", { delay: 20, explicitStatus: "delayed" }),
    A("AE364",  "MZG",  2, 20, "T2", "12", "A", { explicitStatus: "expected" }),
    A("CI261",  "GMP",  2, 40, "T1", "4",  "1", { explicitStatus: "expected" }),
    A("B78722", "TTT",  3,  0, "T2", "14", "B", { explicitStatus: "expected" }),
    A("B78972", "HUN",  3, 30, "T2", "15", "A", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "TSA",
    terminals: {
      T1: { zh: "第一航廈(國際)", en: "T1 (Int'l)" },
      T2: { zh: "第二航廈(國內)", en: "T2 (Domestic)" },
    },
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 150, closeBeforeMin: 40, closingSoonMin: 15 },
    provider: makeTdxOrSampleProvider("TSA", templates),
  });
})();
