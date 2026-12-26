// Settings: what goes into a DCS mission, how long missions are, sound, news, picture.
(function (G) {
  "use strict";
  const X = G.UI, $ = X.$, U = G.U;
  // everything the player can set, with what it is when he never touched it
  X.opts = () => { const p = X.prefs(), d = p.dcs || {}; return { ground: d.ground ?? G.MISSION.ground, air: d.air ?? G.MISSION.air, splash: d.splash ?? true, silent: d.silent ?? true, client: !!d.client, smoke: d.smoke ?? true, front: d.front ?? true, f10: d.f10 ?? true, life: d.life ?? true, endless: d.endless ?? false, aimin: p.aimin ?? 60, len: p.len ?? 30, vol: p.vol ?? 30, pop: p.pop === "big" ? "few" : p.pop || "few", msg: p.msg || "few", slow: p.slow ?? true, sharp: p.sharp || "auto" }; };
  const SL = {
    ground: { min: 20, max: 400, step: 10, t: (v) => v, h: (v) => (v <= 80 ? "A quiet front. Easy on any PC." : v <= 180 ? "A good battle that runs smoothly on a gaming PC." : v <= 280 ? "A busy front with many companies." : "A huge battle. It can cost frames close to the ground.") },
    air: { min: 8, max: 70, step: 2, t: (v) => v, h: (v) => (v <= 20 ? "Few other flights around you." : v <= 40 ? "Packages and patrols on both sides." : "A crowded sky.") },
    len: { min: 15, max: 90, step: 5, t: (v) => v + " min", h: (v) => "From takeoff to landing. Headquarters picks targets and start bases so that most missions take about " + v + " minutes." },
    aimin: { min: 20, max: 180, step: 5, t: (v) => v + " min", h: () => "AI flights turn for home when the job is done, when their weapons are gone (guns do not count), or after this time." },
    vol: { min: 0, max: 100, step: 5, t: (v) => (v ? v + "%" : "off"), h: () => "" },
  };
  // k: "s" + name in the settings, "o" + name in the briefing
  X.slide = (k, label, v) => { const q = SL[k.slice(1)]; return `<div class="sl w"><label for="${k}">${label}</label><input type="range" id="${k}" min="${q.min}" max="${q.max}" step="${q.step}" value="${v}" data-in="${k}"><output>${q.t(+v)}</output>${q.h(+v) ? `<span class="h">${q.h(+v)}</span>` : ""}</div>`; };
  X.slid = (el) => { const q = SL[el.id.slice(1)]; el.nextElementSibling.textContent = q.t(+el.value); const h = el.parentNode.querySelector(".h"); if (h) h.textContent = q.h(+el.value); };
  const CK = [["silent", "AI pilots stay quiet on the radio"], ["splash", "Bigger explosions (Splash Damage script)"], ["smoke", "Smoke along the front line"], ["life", "Tracers, shells, flares and fires along the front"], ["front", "Front line on the F10 map, it moves with the tanks"], ["f10", "F10 map shows the units your side has seen"], ["endless", "AI aircraft never run out of fuel"], ["client", "Open seats for friends (multiplayer)"]];
  X.checks = (p, o) => CK.map(([k, t]) => `<label class="ck"><input type="checkbox" data-ch="${p}_${k}" ${o[k] ? "checked" : ""}><span>${t}</span></label>`).join("");

  X.w_set = function () {
    const o = X.opts(); return `${X.head("Settings")}<div class="bd"><div class="cols" style="align-items:start"><div><h3 class="sec" style="margin-top:0">Missions</h3>${X.slide("sground", "Most ground units", o.ground)}${X.slide("sair", "Most aircraft", o.air)}${X.slide("slen", "Mission length", o.len)}${X.slide("saimin", "AI flights go home", o.aimin)}<p class="dim" style="font-size:13px;margin-top:4px">Ground units are the vehicles of both armies and their SAM launchers. When there are too many, every company shows fewer vehicles before one is left out, far away ones first. Your target is always complete.</p></div>
      <div><h3 class="sec" style="margin-top:0">In every DCS mission</h3>${X.checks("s", o)}<h3 class="sec">This program</h3>${X.slide("svol", "Sound", o.vol)}<div class="sl w"><label for="spop">News pop ups</label><select id="spop" data-ch="spop" style="grid-column:2/-1">${[["few", "Few"], ["all", "Many"], ["none", "None"]].map(([k, t]) => `<option value="${k}" ${o.pop === k ? "selected" : ""}>${t}</option>`).join("")}</select></div><div class="sl w"><label for="smsg">Lines at the bottom left</label><select id="smsg" data-ch="smsg" style="grid-column:2/-1">${[["few", "Few"], ["all", "All"], ["none", "None"]].map(([k, t]) => `<option value="${k}" ${o.msg === k ? "selected" : ""}>${t}</option>`).join("")}</select></div><label class="ck"><input type="checkbox" data-ch="s_slow" ${o.slow ? "checked" : ""}><span>Slow the clock down when an urgent call comes in</span></label><div class="sl w"><label for="ssharp">Map picture</label><select id="ssharp" data-ch="ssharp" style="grid-column:2/-1">${[["auto", "Automatic"], ["sharp", "Always sharp"], ["fast", "Fast"]].map(([k, t]) => `<option value="${k}" ${o.sharp === k ? "selected" : ""}>${t}</option>`).join("")}</select></div></div></div></div><div class="ft"><span class="dim" style="flex:1;font-size:13.5px">Every briefing has the same sliders if one mission should be different.</span>${X.btn("close", "Done", "", "go")}</div>`;
  };
  X.setIn = function (k, el) {
    const n = k.slice(1), A = X.A; if (n === "ground" || n === "air") { X.setPref("dcs", { ...(X.prefs().dcs || {}), [n]: +el.value }); X.slid(el); } else if (n === "aimin") { X.setPref("aimin", +el.value); X.slid(el); X.engineOpts(); } else if (n === "len") { X.setPref("len", +el.value); X.slid(el); if (A.w) A.w.W.opt.mlen = +el.value; } else if (n === "vol") { X.setPref("vol", +el.value); X.slid(el); if (X.vol) X.vol(+el.value); }
    else if (n === "_slow") X.setPref("slow", el.checked); else if (n === "pop" || n === "sharp" || n === "msg") { X.setPref(n, el.value); if (n === "sharp") X.sharp(); } else if (n[0] === "_") X.setPref("dcs", { ...(X.prefs().dcs || {}), [n.slice(1)]: el.checked }); if (n === "_endless") X.engineOpts();
  };
  // the war itself uses the same rule for fuel and time
  X.engineOpts = () => { const w = X.A.w, o = X.opts(); if (w) { w.W.opt.endless = o.endless; w.W.opt.aimin = o.aimin; } };
  // sharpness of the map: device pixels up to 2, or 1 for slow computers
  X.sharp = function () { const v = X.A.v; if (!v) return; const m = X.opts().sharp; v.maxDpr = m === "fast" ? 1 : m === "sharp" ? 3 : 2; X.A.low = m === "sharp" ? 1 : 0; v.resize(); }; void $; void U;
})(globalThis.DCG);
