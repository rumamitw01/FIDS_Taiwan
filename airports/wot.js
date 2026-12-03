/* ==========================================================
 * 望安機場 Wang-an Airport (WOT)
 * 航線：高雄 (KHH) — 德安航空 (DA)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    D("DA7006", "KHH",  1, 10, "1", "1", { explicitStatus: "scheduled" }),
    D("DA7008", "KHH",  3, 40, "1", "1", { explicitStatus: "scheduled" }),

    A("DA7005", "KHH",  0, 45, "1", "1", { explicitStatus: "expected" }),
    A("DA7007", "KHH",  3, 15, "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "WOT",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 60, closeBeforeMin: 20, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("WOT", templates),
  });
})();
