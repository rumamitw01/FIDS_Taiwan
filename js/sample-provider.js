/* ==========================================================
 * 範例資料提供者 Sample provider
 * 在還沒串接真實 API 前，用「距離現在幾小時/幾分鐘」的樣板產生時刻表。
 * 其他機場可直接重用： provider: makeSampleProvider(templates)
 *
 * 標準化航班格式（所有 provider 都必須回傳這個格式）：
 * {
 *   dir: "D" | "A",             // 出境 / 入境
 *   no: "BR198",                // 主航班（含航空公司 IATA 碼）
 *   cs: ["CI9698"],             // 共用班號（可省略）
 *   city: "NRT",                // 目的地（出境）／出發地（入境）
 *   sched: Date, est: Date,     // 表定／預計時間
 *   terminal: "T1",
 *   gate: "A5", counter: "D", belt: "7",
 *   cancelled: false,
 *   explicitStatus: "closed"    // 選填：強制指定桃園機場現場狀態
 * }
 * ========================================================== */
function makeSampleProvider(templates) {
  return {
    name: "sample",
    refreshSeconds: 60,
    async load() {
      const now = new Date();
      const hourBase = new Date(now);
      hourBase.setMinutes(0, 0, 0);

      const minBase = new Date(now);
      minBase.setSeconds(0, 0);
      minBase.setMinutes(Math.floor(minBase.getMinutes() / 5) * 5);
      const round5 = (m) => Math.round(m / 5) * 5;

      return templates.map((t) => {
        let sched;
        if (typeof t.hOffset === "number") {
          sched = new Date(hourBase.getTime() + t.hOffset * 3600000 + (t.min || 0) * 60000);
        } else {
          sched = new Date(minBase.getTime() + round5(t.offset || 0) * 60000);
        }
        const est = new Date(sched.getTime() + (t.delay || 0) * 60000);
        return { ...t, sched, est, cancelled: !!t.cancelled };
      });
    },
  };
}
