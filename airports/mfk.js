/* ==========================================================
 * 馬祖北竿機場 Matsu Beigan Airport (MFK)
 * 航線：臺北松山 (TSA) — 立榮航空 (B7)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    D("B78782", "TSA", -1, 15, "1", "1", { explicitStatus: "departed" }),
    D("B78786", "TSA",  0, 30, "1", "1", { explicitStatus: "boarding" }),
    D("B78790", "TSA",  2, 45, "1", "1", { explicitStatus: "scheduled" }),

    A("B78781", "TSA", -1, 45, "1", "1", { explicitStatus: "arrived" }),
    A("B78785", "TSA",  0,  5, "1", "1", { explicitStatus: "arrived" }),
    A("B78789", "TSA",  2, 15, "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "MFK",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 60, closeBeforeMin: 20, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("MFK", templates),
  });
})();
