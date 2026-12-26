// The player's career: every mission he flies in DCS or reports by hand counts for his rank and his medals.
(function (G) {
  "use strict";
  const RANK = [[0, "Second Lieutenant"], [3, "First Lieutenant"], [9, "Captain"], [20, "Major"], [36, "Lieutenant Colonel"], [58, "Colonel"]];
  // one line per mission: [hour of the war, task, target, result, air kills, ground hits, jets lost in the flight, runway hours]
  const ok = (m) => m[3] === "destroyed" || m[3] === "safe" || m[3] === "good", n = (L, f) => L.filter(f).length;
  const MEDAL = [
    ["Air Medal", "Fly 5 missions", (L) => [L.length, 5], "#5f86c4,#d8a83a,#5f86c4"],
    ["Ace", "Shoot down 5 aircraft", (L, p) => [p.k, 5], "#b23a34,#f0ead8,#2f5c9c"],
    ["Double Ace", "Shoot down 10 aircraft", (L, p) => [p.k, 10], "#d8a83a,#b23a34,#d8a83a"],
    ["Tank Hunter", "Hit 25 targets on the ground", (L, p) => [p.g, 25], "#5b7a3a,#e0d2a0,#5b7a3a"],
    ["Guardian", "Bring 3 flights home as escort", (L) => [n(L, (m) => m[1] === "ESC" && m[3] === "safe"), 3], "#3f9bee,#f4f6f8,#3f9bee"],
    ["Runway Breaker", "Close 3 runways", (L) => [n(L, (m) => m[1] === "RWY" && m[7] > 0), 3], "#4a4a4e,#ffd23c,#4a4a4e"],
    ["Wild Weasel", "Destroy 3 SAM sites", (L) => [n(L, (m) => (m[1] === "DEAD" || m[1] === "SEAD") && ok(m)), 3], "#7a4a9c,#f0c04a,#7a4a9c"],
    ["Friend of the Infantry", "5 good missions over the front", (L) => [n(L, (m) => (m[1] === "CAS" || m[1] === "BAI") && ok(m)), 5], "#8a6a3a,#5b7a3a,#8a6a3a"],
    ["Distinguished Flying Cross", "10 missions with full success", (L) => [n(L, ok), 10], "#2f5c9c,#f0ead8,#b23a34"],
    ["Iron Pilot", "Fly 25 missions", (L) => [L.length, 25], "#7d8a92,#2c3a44,#7d8a92"],
  ];
  G.career = function (w) {
    const W = w.W, me = w.get(W.me) || { k: 0, g: 0, so: 0 }, L = W.mine || []; let pts = 0; for (const m of L) pts += 1 + (ok(m) ? 1.5 : m[3] === "damaged" ? 0.7 : 0) + (m[1] === "RWY" && m[7] > 0 ? 0.5 : 0) - m[6] * 0.3; pts = Math.max(0, pts + me.k * 0.6 + me.g * 0.08);
    let r = 0; while (r < RANK.length - 1 && pts >= RANK[r + 1][0]) r++; const nx = RANK[r + 1];
    return { rank: RANK[r][1], level: r, next: nx ? nx[1] : "", part: nx ? (pts - RANK[r][0]) / (nx[0] - RANK[r][0]) : 1, medals: MEDAL.map(([name, how, f, col]) => { const [a, b] = f(L, me); return { n: name, d: how, got: a >= b, have: Math.min(a, b), need: b, col }; }), log: L };
  };
  // called at the end of a mission. Tells what is new
  G.careerAdd = function (w, M, sum) { const W = w.W, a = M.had || G.career(w); (W.mine = W.mine || []).push([Math.round(w.t / 360) / 10, M.tk || "", M.tn || "", sum.target, sum.air, sum.gnd + sum.bld, sum.lost, sum.hours ? Math.round(sum.hours) : 0]); if (W.mine.length > 200) W.mine.shift(); const b = G.career(w); sum.rank = b.level > a.level ? b.rank : ""; sum.medals = b.medals.filter((m, i) => m.got && !a.medals[i].got); };
})(globalThis.DCG);
