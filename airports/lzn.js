/* ==========================================================
 * 馬祖南竿機場 Matsu Nangan Airport (LZN)
 * 航線：臺北松山 (TSA)、臺中 (RMQ) — 立榮航空 (B7)、華信航空 (AE)
 * ========================================================== */
(() => {
  const D = (no, city, hOffset, min, gate, counter, x = {}) =>
    ({ dir: "D", no, city, hOffset, min, terminal: "D", gate, counter, ...x });
  const A = (no, city, hOffset, min, gate, belt, x = {}) =>
    ({ dir: "A", no, city, hOffset, min, terminal: "D", gate, belt, ...x });

  const templates = [
    D("B78752", "TSA", -1, 20, "1", "1", { explicitStatus: "departed" }),
    D("B78756", "TSA",  0, 15, "1", "1", { explicitStatus: "boarding" }),
    D("AE7902", "TSA",  0, 50, "2", "2", { explicitStatus: "scheduled" }),
    D("B78760", "TSA",  1, 40, "1", "1", { explicitStatus: "scheduled" }),
    D("B78732", "RMQ",  2, 30, "2", "1", { explicitStatus: "scheduled" }),
    D("B78766", "TSA",  3, 35, "1", "1", { explicitStatus: "scheduled" }),

    A("B78751", "TSA", -1, 50, "1", "1", { explicitStatus: "arrived" }),
    A("B78755", "TSA", -0, 15, "1", "1", { explicitStatus: "arrived" }),
    A("AE7901", "TSA",  0, 20, "2", "1", { explicitStatus: "expected" }),
    A("B78759", "TSA",  1, 10, "1", "1", { explicitStatus: "expected" }),
    A("B78731", "RMQ",  2,  0, "2", "1", { explicitStatus: "expected" }),
    A("B78765", "TSA",  3,  5, "1", "1", { explicitStatus: "expected" }),
  ];

  registerAirport({
    code: "LZN",
    terminals: {},
    rowsPerPage: 20,
    pageSeconds: 10,
    pastWindowMin: 180,
    futureWindowMin: 480,
    counter: { openBeforeMin: 60, closeBeforeMin: 20, closingSoonMin: 10 },
    provider: makeTdxOrSampleProvider("LZN", templates),
  });
})();
