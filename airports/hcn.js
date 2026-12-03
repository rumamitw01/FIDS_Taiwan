/* ==========================================================
 * 恆春機場（五里亭機場）Hengchun Airport (HCN)
 * 目前無定期民航航班，看板將如實顯示「目前無航班資訊」（若 TDX 有包機或臨時航班則自動顯示）
 * ========================================================== */
(() => {
  const templates = [];

  registerAirport({
    code: "HCN",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 60, closeBeforeMin: 20, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("HCN", templates),
  });
})();
