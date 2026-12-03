/* ==========================================================
 * 桃園國際機場 Taoyuan International Airport (TPE)
 *
 * 1. 介面與欄位 100% 還原桃園機場實景雙螢幕 FIDS：
 *    - 左板中文「出發航班」、右板英文「Departure」
 *    - 跨整點自動插入藍光漸層分隔列 (19:00, 21:00, 22:00, 23:00...)
 *    - 貫穿式深寶藍「登機門 Gate」直欄、航空公司尾翼標誌、同行共掛班號
 * 2. 資料來源支援：
 *    - TDX 基礎會員（免費 0 元）極限省點即時串接（點擊右下角「⚡ TDX 資料源」設定）
 *    - 預設內建桃機實景模擬航班（共 3 頁，第 1/3 頁完全對應實拍照片）
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, terminal, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal, gate, counter, ...x });

  const A = (no, city, hOffset, min, terminal, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal, gate, belt, ...x });

  const templates = [
    /* ---------- 出發航班 第 1/3 頁（完全還原桃機現場實拍 16 班 + 4 條整點橫條 = 20 列） ---------- */
    D("JX205", "MFM", -3, 45, "T1", "D1",  "B", { explicitStatus: "closed" }),
    // --- (H-1):00 整點分隔列 ---
    D("CX451", "HKG", -1, 30, "T1", "B7",  "E", { delay: 60, explicitStatus: "delayed" }),
    // --- (H+1):00 整點分隔列 ---
    D("CX479", "HKG",  1,  5, "T1", "B6",  "E", { cancelled: true }),
    D("CI24",  "ONT",  1, 10, "T2", "D3",  "H", { cancelled: true }),
    D("BR52",  "IAH",  1, 20, "T2", "C5",  "A", { cs: ["TG6264"], cancelled: true }),
    D("HB705", "HKG",  1, 20, "T1", "B1",  "D", { explicitStatus: "final" }),
    D("SL395", "DMK",  1, 20, "T1", "A2",  "C", { explicitStatus: "departed" }),
    D("UO117", "HKG",  1, 25, "T1", "B2",  "C", { cs: ["CX5117"], explicitStatus: "boarding" }),
    D("HX283", "HKG",  1, 45, "T2", "C10", "G", { cs: ["BR2891"], explicitStatus: "scheduled" }),
    D("TK25",  "IST",  1, 45, "T2", "D5",  "L", { cs: ["BR3503"], explicitStatus: "closed" }),
    D("PR895", "MNL",  1, 50, "T1", "A2",  "L", { cs: ["CI9801"], explicitStatus: "scheduled" }),
    // --- (H+2):00 整點分隔列 ---
    D("NX621", "MFM",  2,  0, "T1", "B4",  "D", { cs: ["BR2907"], cancelled: true }),
    D("CX469", "HKG",  2, 20, "T1", "B7",  "E", { cancelled: true }),
    D("CI837", "BKK",  2, 40, "T1", "A7",  "H", { cs: ["PG4906"], cancelled: true }),
    D("CI61",  "FRA",  2, 50, "T1", "A9",  "H", { cs: ["UX3003"], cancelled: true }),
    // --- (H+3):00 整點分隔列 ---
    D("CI73",  "AMS",  3, 10, "T1", "A8",  "H", { cs: ["KL 210"], cancelled: true }),

    /* ---------- 出發航班 第 2/3 頁 ---------- */
    D("BR012", "LAX",  3, 20, "T2", "C2",  "A", { explicitStatus: "boarding" }),
    D("JX002", "LAX",  3, 40, "T1", "A5",  "B", { explicitStatus: "scheduled" }),
    D("BR067", "LHR",  3, 45, "T2", "C1",  "A", { cs: ["TG6281"], explicitStatus: "scheduled" }),
    D("CI006", "LAX",  3, 50, "T2", "D4",  "H", { explicitStatus: "scheduled" }),
    D("BR018", "YVR",  3, 55, "T2", "C6",  "A", { cs: ["UA7912"], explicitStatus: "scheduled" }),
    D("SQ879", "SIN",  4,  5, "T2", "D2",  "E", { explicitStatus: "scheduled" }),
    D("TR899", "SIN",  4, 15, "T1", "B3",  "C", { explicitStatus: "scheduled" }),
    D("JX800", "NRT",  4, 25, "T1", "A3",  "B", { explicitStatus: "scheduled" }),
    D("BR198", "NRT",  4, 30, "T2", "C8",  "A", { explicitStatus: "scheduled" }),
    D("CI100", "NRT",  4, 40, "T2", "D6",  "H", { explicitStatus: "scheduled" }),
    D("JL810", "HND",  4, 50, "T2", "D7",  "J", { explicitStatus: "scheduled" }),
    D("NH852", "HND",  4, 55, "T2", "C9",  "J", { explicitStatus: "scheduled" }),
    D("IT200", "KIX",  5,  5, "T1", "B5",  "C", { delay: 25, explicitStatus: "delayed" }),
    D("BR132", "KIX",  5, 15, "T2", "C3",  "A", { explicitStatus: "scheduled" }),
    D("CI156", "KIX",  5, 25, "T2", "D1",  "H", { explicitStatus: "scheduled" }),
    D("MM628", "KIX",  5, 35, "T1", "A1",  "C", { explicitStatus: "scheduled" }),
    D("JX820", "FUK",  5, 45, "T1", "A6",  "B", { explicitStatus: "scheduled" }),

    /* ---------- 出發航班 第 3/3 頁 ---------- */
    D("KE692", "ICN",  6,  0, "T1", "A4",  "D", { cs: ["CI9692"], explicitStatus: "scheduled" }),
    D("OZ712", "ICN",  6, 15, "T2", "C4",  "D", { explicitStatus: "scheduled" }),
    D("CI160", "ICN",  6, 25, "T2", "D8",  "G", { explicitStatus: "scheduled" }),
    D("7C6152","CJU",  6, 35, "T1", "B8",  "D", { explicitStatus: "scheduled" }),
    D("VN569", "SGN",  6, 45, "T1", "B9",  "K", { explicitStatus: "scheduled" }),
    D("CI761", "SGN",  6, 55, "T2", "D3",  "K", { explicitStatus: "scheduled" }),
    D("TG635", "BKK",  7, 10, "T1", "B5",  "L", { explicitStatus: "scheduled" }),
    D("JX741", "BKK",  7, 20, "T1", "A8",  "B", { explicitStatus: "scheduled" }),
    D("BR225", "KUL",  7, 30, "T2", "C7",  "A", { explicitStatus: "scheduled" }),
    D("CI681", "KUL",  7, 45, "T1", "A9",  "G", { explicitStatus: "scheduled" }),
    D("UA872", "SFO",  7, 55, "T2", "C10", "M", { explicitStatus: "scheduled" }),

    /* ---------- 抵達航班 (Arrival) ---------- */
    A("JX206", "MFM", -1, 40, "T1", "D1",  "2",  { explicitStatus: "arrived" }),
    A("CX450", "HKG", -1, 15, "T1", "B7",  "3",  { explicitStatus: "arrived" }),
    A("BR197", "NRT",  0, 10, "T2", "C3",  "7",  { explicitStatus: "arrived" }),
    A("CI101", "NRT",  0, 25, "T2", "D5",  "9",  { explicitStatus: "arrived" }),
    A("JX801", "NRT",  0, 45, "T1", "A5",  "1",  { explicitStatus: "arrived" }),
    A("JL809", "HND",  1,  5, "T2", "D6",  "10", { explicitStatus: "expected" }),
    A("NH851", "HND",  1, 15, "T2", "C8",  "11", { delay: 30, explicitStatus: "delayed" }),
    A("BR131", "KIX",  1, 25, "T2", "C2",  "8",  { explicitStatus: "expected" }),
    A("CI157", "KIX",  1, 35, "T2", "D2",  "9",  { explicitStatus: "expected" }),
    A("IT201", "KIX",  1, 50, "T1", "B4",  "5",  { explicitStatus: "expected" }),
    A("KE691", "ICN",  2,  5, "T1", "A4",  "6",  { cs: ["CI9691"], explicitStatus: "expected" }),
    A("SQ878", "SIN",  2, 20, "T2", "D3",  "8",  { explicitStatus: "expected" }),
    A("TG634", "BKK",  2, 35, "T1", "B5",  "4",  { explicitStatus: "expected" }),
    A("VN568", "SGN",  2, 50, "T1", "B9",  "6",  { cancelled: true }),
    A("CI005", "LAX",  3, 10, "T2", "D4",  "11", { explicitStatus: "expected" }),
    A("BR011", "LAX",  3, 30, "T2", "C1",  "7",  { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "TPE",
    terminals: {
      T1: { zh: "第一航廈", en: "Terminal 1" },
      T2: { zh: "第二航廈", en: "Terminal 2" },
    },
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 240,
    futureWindowMin: 540,
    counter: { openBeforeMin: 180, closeBeforeMin: 50, closingSoonMin: 15 },
    provider: makeTdxOrSampleProvider("TPE", templates),
  });
})();
