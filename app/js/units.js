// What exists in the war: aircraft, vehicles, SAM systems, strategic sites, squadrons. "dcs" is the exact type name in DCS World.
(function (G) {
  "use strict";
  // v cruise and vm dash in knots, alt in feet, h hours of fuel, aam radar missiles, ir heat seekers, ag how hard it hits on the ground, harm anti radar missiles
  // sp = drawing used on the map (see sprites.js), pic = photo in img/, can = missions it may fly
  const A = (G.AIR = {
    "F-16C": { n: "F-16C Viper", v: 470, vm: 640, alt: 25000, h: 2.1, aam: 4, ir: 2, ag: 1.0, harm: 2, f: 1.0, sp: "f16", pic: "f16", dcs: "F-16C_50", rm: 28, arh: 1, can: "CAP SWEEP ESC INT SEAD DEAD STR OCA CAS BAI" },
    "F/A-18C": { n: "F/A-18C Hornet", v: 465, vm: 610, alt: 25000, h: 2.1, aam: 4, ir: 2, ag: 1.35, harm: 2, f: 1.0, sp: "f18", pic: "f18", dcs: "FA-18C_hornet", cv: 1, rm: 28, arh: 1, can: "CAP SWEEP ESC INT SEAD DEAD STR OCA CAS BAI SHIP" },
    "F-14B": { n: "F-14B Tomcat", v: 470, vm: 680, alt: 28000, h: 2.6, aam: 6, ir: 2, ag: 0.9, harm: 0, f: 1.08, sp: "f14", pic: "f14", dcs: "F-14B", cv: 1, rm: 44, arh: 1, can: "CAP SWEEP ESC INT STR OCA BAI" },
    "F-15C": { n: "F-15C Eagle", v: 480, vm: 700, alt: 30000, h: 2.8, aam: 6, ir: 2, ag: 0, harm: 0, f: 1.15, sp: "f15", pic: "f15c", dcs: "F-15C", rm: 31, arh: 1, can: "CAP SWEEP ESC INT" },
    "F-15E": { ai: 1, n: "F-15E Strike Eagle", v: 480, vm: 640, alt: 24000, h: 3.0, aam: 4, ir: 2, ag: 1.6, harm: 0, f: 0.95, sp: "f15", pic: "f15e", dcs: "F-15ESE", rm: 28, arh: 1, can: "CAP ESC INT DEAD STR OCA CAS BAI" },
    "A-10C": { n: "A-10C II Warthog", v: 290, vm: 340, alt: 14000, h: 3.2, aam: 0, ir: 2, ag: 1.7, harm: 0, f: 0.4, sp: "a10", pic: "a10", dcs: "A-10C_2", can: "CAS BAI STR" },
    "AV-8B": { n: "AV-8B Harrier", v: 430, vm: 520, alt: 18000, h: 1.7, aam: 0, ir: 2, ag: 0.9, harm: 1, f: 0.6, sp: "av8", pic: "av8", dcs: "AV8BNA", cv: 1, can: "CAS BAI STR OCA SEAD" },
    "F-4E": { n: "F-4E Phantom II", v: 460, vm: 640, alt: 22000, h: 2.0, aam: 4, ir: 2, ag: 1.0, harm: 1, f: 0.78, sp: "f4", pic: "f4", dcs: "F-4E-45MC", rm: 15, can: "CAP SWEEP ESC INT SEAD STR OCA CAS BAI" },
    "B-1B": { n: "B-1B Lancer", v: 500, vm: 600, alt: 24000, h: 6, aam: 0, ir: 0, ag: 3.4, harm: 0, f: 0.1, sp: "b1", pic: "b1", dcs: "B-1B", big: 1, bomb: 1, can: "STR OCA" },
    "B-52H": { n: "B-52H Stratofortress", v: 430, vm: 470, alt: 33000, h: 9, aam: 0, ir: 0, ag: 3.6, harm: 0, f: 0.05, sp: "b52", pic: "b52", dcs: "B-52H", big: 1, bomb: 1, can: "STR OCA" },
    "AH-64D": { n: "AH-64D Apache", v: 120, vm: 145, alt: 400, h: 2.3, aam: 0, ir: 0, ag: 1.5, harm: 0, f: 0.05, sp: "heli", pic: "ah64", dcs: "AH-64D_BLK_II", helo: 1, can: "CAS BAI" },
    "UH-60": { n: "UH-60 Black Hawk", v: 130, vm: 150, alt: 500, h: 2.4, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "heli", pic: "uh1", dcs: "UH-60A", helo: 1, can: "LIFT CSAR" },
    "C-17A": { n: "C-17A Globemaster", v: 430, vm: 450, alt: 28000, h: 8, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "lift", pic: "c130", dcs: "C-17A", big: 1, can: "LIFT" },
    "E-3A": { n: "E-3A Sentry", v: 350, vm: 400, alt: 30000, h: 9, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "awacs", pic: "e3", dcs: "E-3A", big: 1, can: "AWACS" },
    "KC-135": { n: "KC-135 Stratotanker", v: 340, vm: 400, alt: 20000, h: 8, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "tank", pic: "kc135", dcs: "KC-135", big: 1, can: "TANKB" },
    "KC-135 MPRS": { n: "KC-135 MPRS", v: 320, vm: 380, alt: 20000, h: 8, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "tank", pic: "kc135", dcs: "KC135MPRS", big: 1, can: "TANKD" },
    "MQ-9": { n: "MQ-9 Reaper", v: 170, vm: 200, alt: 16000, h: 24, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "uav", pic: "mq9", dcs: "MQ-9 Reaper", can: "UAV" },
    // RED
    "Su-27": { n: "Su-27 Flanker", v: 480, vm: 690, alt: 28000, h: 2.6, aam: 6, ir: 4, ag: 0.6, harm: 0, f: 1.06, sp: "su27", pic: "su27", dcs: "Su-27", rm: 24, can: "CAP SWEEP ESC INT" },
    "Su-30": { n: "Su-30 Flanker", v: 480, vm: 680, alt: 27000, h: 2.8, aam: 6, ir: 4, ag: 1.2, harm: 2, f: 1.04, sp: "su27", pic: "su30", dcs: "Su-30", rm: 28, arh: 1, can: "CAP SWEEP ESC INT SEAD STR OCA" },
    "MiG-29S": { n: "MiG-29S Fulcrum", v: 470, vm: 670, alt: 26000, h: 1.6, aam: 4, ir: 2, ag: 0.7, harm: 0, f: 1.0, sp: "mig29", pic: "mig29s", dcs: "MiG-29S", rm: 24, arh: 1, can: "CAP SWEEP ESC INT CAS" },
    "MiG-29A": { n: "MiG-29A Fulcrum", v: 470, vm: 670, alt: 26000, h: 1.5, aam: 2, ir: 4, ag: 0.7, harm: 0, f: 0.92, sp: "mig29", pic: "mig29a", dcs: "MiG-29A", rm: 18, can: "CAP SWEEP ESC INT CAS" },
    "MiG-31": { n: "MiG-31 Foxhound", v: 520, vm: 800, alt: 36000, h: 2.6, aam: 4, ir: 2, ag: 0, harm: 0, f: 0.98, sp: "mig31", pic: "mig31", dcs: "MiG-31", rm: 42, arh: 1, can: "CAP INT" },
    "MiG-25PD": { n: "MiG-25PD Foxbat", v: 520, vm: 820, alt: 38000, h: 2.0, aam: 2, ir: 2, ag: 0, harm: 0, f: 0.8, sp: "mig31", pic: "mig25", dcs: "MiG-25PD", rm: 20, can: "CAP INT" },
    "MiG-23MLD": { n: "MiG-23MLD Flogger", v: 460, vm: 640, alt: 24000, h: 1.7, aam: 2, ir: 4, ag: 0.6, harm: 0, f: 0.76, sp: "mig23", pic: "mig23", dcs: "MiG-23MLD", rm: 15, can: "CAP ESC INT CAS BAI" },
    "MiG-21bis": { n: "MiG-21bis Fishbed", v: 450, vm: 620, alt: 22000, h: 1.2, aam: 0, ir: 4, ag: 0.6, harm: 0, f: 0.62, sp: "mig21", pic: "mig23", dcs: "MiG-21Bis", can: "CAP INT CAS BAI" },
    "Su-34": { n: "Su-34 Fullback", v: 480, vm: 620, alt: 22000, h: 3.2, aam: 2, ir: 2, ag: 1.6, harm: 2, f: 0.7, sp: "su27", pic: "su34", dcs: "Su-34", rm: 24, arh: 1, can: "SEAD DEAD STR OCA BAI SHIP" },
    "Su-24M": { n: "Su-24M Fencer", v: 470, vm: 610, alt: 16000, h: 2.4, aam: 0, ir: 2, ag: 1.4, harm: 2, f: 0.35, sp: "su24", pic: "su24", dcs: "Su-24M", can: "SEAD DEAD STR OCA BAI SHIP" },
    "Su-25": { n: "Su-25 Frogfoot", v: 380, vm: 460, alt: 12000, h: 1.8, aam: 0, ir: 2, ag: 1.4, harm: 0, f: 0.35, sp: "su25", pic: "su25", dcs: "Su-25", can: "CAS BAI STR" },
    "Su-17M4": { n: "Su-17M4 Fitter", v: 440, vm: 580, alt: 16000, h: 1.7, aam: 0, ir: 2, ag: 1.0, harm: 1, f: 0.4, sp: "su17", pic: "su17", dcs: "Su-17M4", can: "STR OCA CAS BAI SEAD" },
    "F-14A": { n: "F-14A Tomcat", v: 460, vm: 660, alt: 27000, h: 2.4, aam: 6, ir: 2, ag: 0, harm: 0, f: 0.98, sp: "f14", pic: "f14a", dcs: "F-14A-135-GR", rm: 36, arh: 1, can: "CAP SWEEP ESC INT" },
    "F-5E": { n: "F-5E Tiger II", v: 440, vm: 600, alt: 22000, h: 1.4, aam: 0, ir: 2, ag: 0.7, harm: 0, f: 0.6, sp: "f5", pic: "f5", dcs: "F-5E-3", can: "CAP INT CAS BAI" },
    "Mirage F1EQ": { n: "Mirage F1EQ", v: 450, vm: 630, alt: 24000, h: 1.8, aam: 2, ir: 2, ag: 1.0, harm: 0, f: 0.78, sp: "mig21", pic: "mf1", dcs: "Mirage-F1EQ", rm: 14, can: "CAP ESC INT STR OCA BAI SHIP" },
    "J-11A": { n: "J-11A Flanker", v: 480, vm: 690, alt: 28000, h: 2.6, aam: 6, ir: 4, ag: 0.5, harm: 0, f: 1.08, sp: "su27", pic: "j11", dcs: "J-11A", rm: 28, arh: 1, can: "CAP SWEEP ESC INT" },
    "JF-17": { n: "JF-17 Thunder", v: 460, vm: 620, alt: 25000, h: 2.0, aam: 4, ir: 2, ag: 1.0, harm: 2, f: 0.95, sp: "f16", pic: "jf17", dcs: "JF-17", rm: 30, arh: 1, can: "CAP SWEEP ESC INT SEAD DEAD STR OCA CAS BAI SHIP" },
    "Tu-22M3": { n: "Tu-22M3 Backfire", v: 500, vm: 700, alt: 32000, h: 5, aam: 0, ir: 0, ag: 3.2, harm: 0, f: 0.1, sp: "b1", pic: "tu22", dcs: "Tu-22M3", big: 1, bomb: 1, can: "STR OCA" },
    "Tu-95MS": { n: "Tu-95MS Bear", v: 400, vm: 450, alt: 30000, h: 11, aam: 0, ir: 0, ag: 2.6, harm: 0, f: 0.05, sp: "b52", pic: "tu95", dcs: "Tu-95MS", big: 1, bomb: 1, cm: 6, can: "STR OCA" },
    "Tu-160": { n: "Tu-160 Blackjack", v: 510, vm: 760, alt: 36000, h: 8, aam: 0, ir: 0, ag: 3.0, harm: 0, f: 0.08, sp: "b1", pic: "tu160", dcs: "Tu-160", big: 1, bomb: 1, cm: 6, can: "STR OCA" },
    "Mi-24P": { n: "Mi-24P Hind", v: 140, vm: 170, alt: 400, h: 2, aam: 0, ir: 0, ag: 1.2, harm: 0, f: 0.05, sp: "heli", pic: "ah64", dcs: "Mi-24P", helo: 1, can: "CAS BAI" },
    "Ka-50": { n: "Ka-50 Black Shark", v: 135, vm: 160, alt: 400, h: 2, aam: 0, ir: 0, ag: 1.4, harm: 0, f: 0.05, sp: "heli", pic: "oh58", dcs: "Ka-50_3", helo: 1, can: "CAS BAI" },
    "IL-76": { n: "IL-76 Candid", v: 420, vm: 440, alt: 27000, h: 8, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "lift", pic: "il78", dcs: "IL-76MD", big: 1, can: "LIFT" },
    "A-50": { n: "A-50 Mainstay", v: 350, vm: 400, alt: 30000, h: 9, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "awacs", pic: "a50", dcs: "A-50", big: 1, can: "AWACS" },
    "IL-78M": { n: "IL-78M Midas", v: 330, vm: 390, alt: 20000, h: 8, aam: 0, ir: 0, ag: 0, harm: 0, f: 0, sp: "tank", pic: "il78", dcs: "IL-78M", big: 1, can: "TANKD" },
  });
  for (const k in A) { A[k].id = k; A[k].can = A[k].can.split(" "); }

  // mission types. pl = short name for the player, ag = attacks something on the ground
  G.TASK = {
    CAP: { n: "Combat air patrol", s: "CAP", d: "Hold an area and keep enemy jets out." },
    SWEEP: { n: "Fighter sweep", s: "Sweep", d: "Go in first and clear the sky." },
    INT: { n: "Intercept", s: "Intercept", d: "Meet a raid that is already on the way." },
    ESC: { n: "Escort", s: "Escort", d: "Stay with a strike group and protect it." },
    SEAD: { n: "SEAD", s: "SEAD", d: "Keep SAM radars quiet while others work.", ag: 1 },
    DEAD: { n: "DEAD", s: "DEAD", d: "Destroy the SAM site for good.", ag: 1 },
    STR: { n: "Strike", s: "Strike", d: "Hit a depot, a factory or a command post.", ag: 1 },
    RWY: { n: "Runway strike", s: "Runway", d: "Cut the runway. Nothing takes off there for days.", ag: 1 },
    OCA: { n: "Airfield attack", s: "Airfield", d: "Burn parked jets, fuel and hangars.", ag: 1 },
    CAS: { n: "Close air support", s: "CAS", d: "Help our companies that are in contact.", ag: 1 },
    BAI: { n: "Interdiction", s: "Interdiction", d: "Hit companies and convoys behind the front.", ag: 1 },
    SHIP: { n: "Anti-ship", s: "Anti-ship", d: "Sink ships before they fire.", ag: 1 },
    AWACS: { n: "AWACS", s: "AWACS", d: "Radar picture for everybody." },
    TANKB: { n: "Boom tanker", s: "Tanker, boom", d: "Fuel for F-16, F-15 and A-10." },
    TANKD: { n: "Basket tanker", s: "Tanker, basket", d: "Fuel for F/A-18, F-14 and AV-8B." },
    UAV: { n: "Drone", s: "Drone", d: "Watches the front and lases targets, code 1688." },
    LIFT: { n: "Airlift", s: "Airlift", d: "Brings supplies and replacements." },
    CSAR: { n: "Pilot rescue", s: "Rescue", d: "Picks up a pilot who had to jump." },
  };

  // vehicles. a attack, d protection, t: kind of company they form
  const V = (G.VEH = {
    M1: { n: "M1A2 Abrams", a: 1.16, d: 1.2, l: 7.9, w: 3.7, k: "tank", pic: "m1", dcs: "M-1 Abrams" },
    LEO: { n: "Leopard 2", a: 1.12, d: 1.12, l: 7.7, w: 3.7, k: "tank", pic: "m1", dcs: "Leopard-2" },
    M2: { n: "M2A2 Bradley", a: 0.74, d: 0.62, l: 6.6, w: 3.3, k: "ifv", pic: "m2", dcs: "M-2 Bradley" },
    M109: { n: "M109 Paladin", a: 0.8, d: 0.4, l: 9.1, w: 3.2, k: "arty", pic: "msta", dcs: "M-109" },
    VUL: { n: "M163 Vulcan", a: 0.25, d: 0.4, l: 4.9, w: 2.7, k: "aa", pic: "m2", dcs: "Vulcan" },
    TRKB: { n: "M818 truck", a: 0, d: 0.2, l: 7, w: 2.5, k: "sup", pic: "ural", dcs: "M 818" },
    T90: { n: "T-90", a: 1.08, d: 1.05, l: 6.9, w: 3.5, k: "tank", pic: "t90", dcs: "T-90" },
    T72: { n: "T-72B3", a: 0.98, d: 0.95, l: 6.9, w: 3.5, k: "tank", pic: "t72", dcs: "T-72B3" },
    T72B: { n: "T-72B", a: 0.92, d: 0.9, l: 6.9, w: 3.5, k: "tank", pic: "t72", dcs: "T-72B" },
    ZTZ: { n: "ZTZ-96B", a: 1.0, d: 0.98, l: 7, w: 3.5, k: "tank", pic: "ztz", dcs: "ZTZ96B" },
    BMP3: { n: "BMP-3", a: 0.76, d: 0.58, l: 7.1, w: 3.2, k: "ifv", pic: "bmp3", dcs: "BMP-3" },
    BMP2: { n: "BMP-2", a: 0.7, d: 0.55, l: 6.7, w: 3.1, k: "ifv", pic: "bmp2", dcs: "BMP-2" },
    BMP1: { n: "BMP-1", a: 0.62, d: 0.52, l: 6.7, w: 3, k: "ifv", pic: "bmp1", dcs: "BMP-1" },
    MSTA: { n: "2S19 Msta", a: 0.82, d: 0.4, l: 9, w: 3.4, k: "arty", pic: "msta", dcs: "SAU Msta" },
    GVOZ: { n: "2S1 Gvozdika", a: 0.76, d: 0.38, l: 7.3, w: 2.9, k: "arty", pic: "msta", dcs: "SAU Gvozdika" },
    TUNG: { n: "2S6 Tunguska", a: 0.25, d: 0.42, l: 7.9, w: 3.2, k: "aa", pic: "sa19", dcs: "2S6 Tunguska" },
    SHIL: { n: "ZSU-23-4 Shilka", a: 0.25, d: 0.4, l: 6.5, w: 3.1, k: "aa", pic: "sa19", dcs: "ZSU-23-4 Shilka" },
    TRKR: { n: "Ural-375 truck", a: 0, d: 0.2, l: 7.4, w: 2.7, k: "sup", pic: "ural", dcs: "Ural-375" },
  });
  for (const k in V) V[k].id = k;
  G.KIND = { tank: { n: "Tank", c: "armor" }, ifv: { n: "Mech infantry", c: "mech" }, arty: { n: "Artillery", c: "arty" }, aa: { n: "Air defense", c: "aa" }, sup: { n: "Supply", c: "sup" } };
  // which vehicles each army uses
  G.ARMY = {
    BLUE: { tank: "M1", ifv: "M2", arty: "M109", aa: "VUL", sup: "TRKB" },
    NATO: { tank: "LEO", ifv: "M2", arty: "M109", aa: "VUL", sup: "TRKB" },
    Russia: { tank: "T90", ifv: "BMP3", arty: "MSTA", aa: "TUNG", sup: "TRKR" },
    China: { tank: "ZTZ", ifv: "BMP3", arty: "MSTA", aa: "TUNG", sup: "TRKR" },
    Iran: { tank: "T72", ifv: "BMP2", arty: "GVOZ", aa: "SHIL", sup: "TRKR" },
    Iraq: { tank: "T72B", ifv: "BMP1", arty: "GVOZ", aa: "SHIL", sup: "TRKR" },
    Syria: { tank: "T72", ifv: "BMP2", arty: "GVOZ", aa: "SHIL", sup: "TRKR" },
  };

  // SAM systems: units on site, and the DCS vehicles they are made of [type, count]
  G.SAMS = {
    "SA-10": { u: 7, r: 64.8, dcs: [["S-300PS 64H6E sr", 1], ["S-300PS 40B6M tr", 1], ["S-300PS 54K6 cp", 1], ["S-300PS 5P85C ln", 4]] },
    "SA-11": { u: 6, r: 27, mob: 1, dcs: [["SA-11 Buk SR 9S18M1", 1], ["SA-11 Buk CC 9S470M1", 1], ["SA-11 Buk LN 9A310M1", 4]] },
    "SA-6": { u: 5, r: 13.5, mob: 1, dcs: [["Kub 1S91 str", 1], ["Kub 2P25 ln", 4]] },
    "SA-2": { u: 6, r: 23.2, dcs: [["p-19 s-125 sr", 1], ["SNR_75V", 1], ["S_75M_Volhov", 4]] },
    "SA-3": { u: 6, r: 9.7, dcs: [["p-19 s-125 sr", 1], ["snr s-125 tr", 1], ["5p73 s-125 ln", 4]] },
    "SA-8": { u: 2, r: 5.6, mob: 1, dcs: [["Osa 9A33 ln", 2]] },
    "SA-15": { u: 2, r: 6.5, mob: 1, dcs: [["Tor 9A331", 2]] },
    "SA-19": { u: 2, r: 4.3, mob: 1, dcs: [["2S6 Tunguska", 2]] },
    Hawk: { u: 6, r: 24.3, mob: 1, dcs: [["Hawk pcp", 1], ["Hawk sr", 1], ["Hawk tr", 1], ["Hawk ln", 3]] },
    Rapier: { u: 3, r: 3.7, dcs: [["rapier_fsa_blindfire_radar", 1], ["rapier_fsa_optical_tracker_unit", 1], ["rapier_fsa_launcher", 1]] },
    Patriot: { u: 7, r: 54, dcs: [["Patriot str", 1], ["Patriot ECS", 1], ["Patriot AMG", 1], ["Patriot ln", 4]] },
    NASAMS: { u: 4, r: 8.1, mob: 1, dcs: [["NASAMS_Radar_MPQ64F1", 1], ["NASAMS_Command_Post", 1], ["NASAMS_LN_C", 2]] },
    Roland: { u: 2, r: 4.3, mob: 1, dcs: [["Roland ADS", 2]] },
  };

  // strategic sites. eff: which part of the war they feed. b: buildings [kind, dx, dy, width, length, heading, weight], metres
  const S = (G.SITE = {
    fuel: { n: "Fuel depot", eff: "fuel", pic: "fuel", w: 1, d: "Jets, helicopters and tanks run on it.", b: [["tank", -70, -50, 30, 30, 0, 3], ["tank", 0, -58, 30, 30, 0, 3], ["tank", 68, -44, 30, 30, 0, 3], ["tank", -36, 28, 24, 24, 0, 2], ["pump", 44, 40, 14, 22, 0, 1], ["shed", 96, 34, 14, 26, 90, 1]] },
    ammo: { n: "Ammo depot", eff: "ammo", pic: "ammo", w: 1, d: "Bombs, missiles and shells come from here.", b: [["bunker", -96, -44, 18, 34, 0, 2], ["bunker", -34, -52, 18, 34, 0, 2], ["bunker", 32, -48, 18, 34, 0, 2], ["bunker", 94, -40, 18, 34, 0, 2], ["bunker", -60, 46, 18, 34, 0, 2], ["bunker", 8, 50, 18, 34, 0, 2], ["shed", 86, 48, 16, 36, 90, 1]] },
    fac: { n: "Tank factory", eff: "fac", pic: "fac", w: 1, d: "New vehicles for the front are built here.", b: [["hall", -80, -30, 44, 110, 0, 4], ["hall", -20, -30, 44, 110, 0, 4], ["hall", 54, -40, 50, 90, 0, 3], ["stack", 100, 30, 12, 12, 0, 1], ["office", 70, 60, 20, 44, 90, 1]] },
    pow: { n: "Power plant", eff: "pow", pic: "pow", w: 1, d: "Runs factories, repairs and radars.", b: [["hall", -10, -20, 46, 84, 90, 4], ["cool", -92, 44, 34, 34, 0, 2], ["cool", -40, 60, 34, 34, 0, 2], ["yard", 76, 40, 44, 50, 0, 3], ["stack", 60, -46, 12, 12, 0, 1]] },
    sup: { n: "Supply hub", eff: "sup", pic: "sup", w: 1, d: "Everything at the front rolls through it.", b: [["shed", -84, -34, 26, 62, 0, 2], ["shed", -40, -34, 26, 62, 0, 2], ["shed", 6, -34, 26, 62, 0, 2], ["shed", 52, -34, 26, 62, 0, 2], ["yard", 0, 52, 60, 120, 90, 2], ["office", 100, 30, 16, 28, 0, 1]] },
    cmd: { n: "Command bunker", eff: "net", pic: "cmd", w: 1, d: "Tells SAM sites and fighters when to act.", b: [["bunker", 0, 0, 34, 52, 20, 5], ["mast", 50, -36, 8, 8, 0, 1], ["office", -66, 34, 16, 30, 0, 1]] },
    ew: { n: "Early warning radar", eff: "net", pic: "ew", w: 1, d: "Sees jets early and wakes the network.", b: [["mast", 0, 0, 14, 14, 0, 4], ["mast", 46, 26, 10, 10, 0, 2], ["shed", -44, 30, 12, 22, 0, 1]] },
    chem: { n: "Chemical weapons plant", eff: "terror", pic: "fac", w: 1, red: 1, d: "Its shells make every RED attack harder to stop.", b: [["hall", -56, -30, 40, 86, 0, 4], ["tank", 24, -48, 20, 20, 0, 2], ["tank", 58, -40, 20, 20, 0, 2], ["bunker", 30, 44, 22, 44, 90, 3], ["stack", -96, 40, 10, 10, 0, 1]] },
    scud: { n: "Ballistic missile base", eff: "scud", pic: "smerch", w: 1, red: 1, d: "Fires missiles at our bases and depots.", b: [["bunker", -50, -30, 22, 50, 0, 3], ["bunker", 10, -34, 22, 50, 0, 3], ["yard", 70, 20, 40, 60, 0, 2], ["shed", -40, 50, 18, 40, 90, 1]] },
    drone: { n: "Drone factory", eff: "ammo", pic: "sup", w: 1, d: "Cheap attack drones add to every raid.", b: [["hall", -40, -20, 40, 90, 0, 4], ["hall", 24, -20, 40, 90, 0, 4], ["shed", 80, 40, 16, 34, 0, 1]] },
    camp: { n: "Training camp", eff: "fac", pic: "cmd", w: 1, d: "Fresh crews for new companies.", b: [["shed", -70, -30, 12, 44, 0, 1], ["shed", -44, -30, 12, 44, 0, 1], ["shed", -18, -30, 12, 44, 0, 1], ["shed", 8, -30, 12, 44, 0, 1], ["office", 60, 20, 22, 40, 90, 2], ["yard", -20, 50, 50, 90, 90, 1]] },
    sat: { n: "Satellite ground station", eff: "net", pic: "ew", w: 1, d: "Links commanders, drones and SAM sites.", b: [["dish", -40, -20, 26, 26, 0, 3], ["dish", 20, -30, 26, 26, 0, 3], ["office", 30, 44, 20, 46, 90, 2]] },
    ref: { n: "Oil refinery", eff: "fuel", pic: "fuel", w: 1, d: "Turns oil into jet fuel.", b: [["tank", -86, -50, 26, 26, 0, 2], ["tank", -48, -54, 26, 26, 0, 2], ["stack", 10, -30, 12, 12, 0, 3], ["stack", 34, -20, 12, 12, 0, 3], ["yard", 80, 10, 50, 70, 0, 3], ["pump", -20, 50, 16, 30, 90, 1]] },
    rig: { n: "Oil platform", eff: "fuel", pic: "rig", w: 1, sea: 1, d: "Oil from the sea bed. It feeds the refineries on land.", b: [["rig", -62, 10, 74, 74, 0, 4], ["rig", 64, -18, 74, 74, 0, 4]] },
  });
  for (const k in S) S[k].id = k;

  // squadrons: [aircraft, jets, base index or "CV", day of arrival]
  const BL = [["F-16C", 14, 0, 0], ["F-16C", 14, 0, 0], ["F-15C", 12, 0, 0], ["F-15E", 12, 0, 0], ["A-10C", 12, 0, 0], ["F-4E", 10, 3, 0], ["AV-8B", 8, 1, 0], ["AH-64D", 8, 1, 0], ["F/A-18C", 12, "CV", 0], ["F/A-18C", 12, "CV", 0], ["F-14B", 10, "CV", 0], ["E-3A", 3, 0, 0], ["KC-135", 4, 0, 0], ["KC-135 MPRS", 4, 0, 0], ["MQ-9", 4, 0, 0], ["C-17A", 4, 0, 0], ["UH-60", 6, 1, 0], ["B-52H", 4, 0, 0], ["B-1B", 4, 0, 0],
    ["F-16C", 14, 4, 3], ["F-15E", 12, 0, 5], ["F-4E", 10, 3, 7], ["F-15C", 12, 0, 9], ["A-10C", 12, 0, 12], ["F-16C", 14, 2, 15], ["F/A-18C", 12, 0, 18], ["F-15E", 12, 0, 21]];
  const SUPR = [["A-50", 3, 0, 0], ["IL-78M", 4, 0, 0], ["KC-135", 3, 0, 0], ["IL-76", 4, 0, 0]];
  G.OOB = {
    BLUE: BL,
    Russia: [["Tu-95MS", 4, 0, 0], ["Tu-22M3", 6, 0, 0], ["Su-27", 14, 0, 0], ["MiG-29S", 14, 0, 0], ["Su-34", 12, 0, 0], ["Su-24M", 12, 0, 0], ["MiG-29S", 12, 2, 0], ["Su-25", 14, 1, 0], ["Su-25", 12, 2, 0], ["MiG-31", 8, 0, 0], ["Su-30", 10, 3, 0], ["Ka-50", 8, 1, 0], ...SUPR, ["Su-27", 14, 4, 3], ["Su-34", 12, 0, 5], ["Tu-160", 3, 0, 7], ["Su-30", 12, 0, 9], ["Su-25", 12, 0, 12], ["MiG-29S", 14, 3, 15], ["Su-24M", 10, 0, 18], ["Su-34", 12, 0, 21]],
    China: [["Tu-95MS", 4, 0, 0], ["Tu-22M3", 5, 0, 0], ["J-11A", 16, 0, 0], ["JF-17", 16, 0, 0], ["JF-17", 14, 2, 0], ["Su-30", 12, 0, 0], ["JF-17", 12, 1, 0], ["Su-24M", 12, 0, 0], ["Su-25", 12, 1, 0], ["J-11A", 12, 3, 0], ["Ka-50", 8, 1, 0], ...SUPR, ["J-11A", 14, 4, 3], ["JF-17", 14, 0, 5], ["Tu-160", 3, 0, 7], ["J-11A", 12, 0, 9], ["Su-30", 12, 0, 12], ["JF-17", 14, 3, 15], ["Su-24M", 10, 0, 18], ["Su-30", 12, 0, 21]],
    Iran: [["Tu-22M3", 4, 0, 0], ["F-14A", 12, 0, 0], ["MiG-29A", 14, 0, 0], ["F-4E", 14, 0, 0], ["Su-24M", 12, 0, 0], ["F-5E", 14, 1, 0], ["Su-25", 12, 1, 0], ["F-4E", 12, 3, 0], ["MiG-29A", 12, 4, 0], ["Mi-24P", 8, 1, 0], ...SUPR, ["F-14A", 12, 0, 3], ["Su-24M", 12, 0, 5], ["Su-34", 8, 0, 7], ["MiG-29S", 14, 0, 9], ["Su-25", 12, 0, 12], ["Su-30", 12, 3, 15], ["Tu-95MS", 3, 0, 18], ["Su-34", 12, 0, 21]],
    Iraq: [["Tu-22M3", 4, 0, 0], ["MiG-25PD", 10, 0, 0], ["MiG-29A", 14, 0, 0], ["Mirage F1EQ", 16, 0, 0], ["Su-24M", 12, 0, 0], ["MiG-23MLD", 14, 2, 0], ["Su-25", 14, 1, 0], ["MiG-21bis", 14, 3, 0], ["Su-17M4", 12, 2, 0], ["Mi-24P", 8, 1, 0], ...SUPR, ["Mirage F1EQ", 14, 4, 3], ["Su-24M", 12, 0, 5], ["MiG-29S", 14, 0, 7], ["Su-34", 8, 0, 9], ["Su-25", 12, 0, 12], ["Su-27", 12, 3, 15], ["Tu-95MS", 3, 0, 18], ["Su-34", 10, 0, 21]],
    Syria: [["Tu-22M3", 4, 0, 0], ["MiG-29A", 14, 0, 0], ["MiG-23MLD", 14, 0, 0], ["Su-24M", 14, 0, 0], ["MiG-25PD", 8, 0, 0], ["Su-17M4", 14, 2, 0], ["Su-25", 12, 1, 0], ["MiG-21bis", 14, 2, 0], ["MiG-29S", 12, 3, 0], ["Mi-24P", 8, 1, 0], ...SUPR, ["Su-30", 12, 3, 3], ["Su-34", 10, 0, 5], ["Su-27", 14, 0, 7], ["Tu-95MS", 3, 0, 9], ["Su-25", 12, 0, 12], ["MiG-29S", 14, 4, 15], ["Su-30", 12, 0, 18], ["Su-34", 12, 0, 21]],
  };
  G.SAMKIT = {
    Russia: { L: ["SA-10"], M: ["SA-11", "SA-6"], S: ["SA-15", "SA-19"] }, China: { L: ["SA-10"], M: ["SA-11", "SA-6"], S: ["SA-15", "SA-19"] },
    Syria: { L: ["SA-10"], M: ["SA-2", "SA-11", "SA-6"], S: ["SA-8", "SA-19"] }, Iran: { L: ["SA-10"], M: ["Hawk", "SA-2", "SA-6"], S: ["SA-15", "Rapier"] },
    Iraq: { L: ["SA-2"], M: ["SA-6", "SA-3"], S: ["SA-8", "Roland"] }, BLUE: { L: ["Patriot"], M: ["Hawk", "NASAMS"], S: ["Roland", "Rapier"] },
  };
  G.TIER = {}; for (const k in G.SAMS) G.TIER[k] = G.SAMS[k].r > 40 || k === "SA-2" ? "L" : G.SAMS[k].r > 7.5 ? "M" : "S"; G.TIER["SA-2"] = "M";
  G.REDS = ["Syria", "Russia", "Iran", "Iraq", "China"];
  G.FLAG = { Syria: "sy", Russia: "ru", Iran: "ir", Iraq: "iq", China: "cn", BLUE: "us", NATO: "nato" };
  // a or an, the way the name is spoken: an F-16C, a MiG-29S, an AH-64D, a Su-27
  G.aType = (n) => (/^(F-|F\/|A-\d|AH|AV|AJ|E-|IL-|Il-|MQ|M\d|MB|SA|S-|OH|H-6|L-|J-\d*x|8|11|18)/.test(n) && !/^Su/.test(n) ? "an " : "a ") + n;
  // which jets can do what. A runway strike needs the same jets as an airfield attack
  G.can = (a, tk) => a.can.includes(tk === "RWY" ? "OCA" : tk);
  // tankers, radar planes and the drone are never a target, not for the AI, not for SAM sites, not for orders
  G.SAFE = { AWACS: 1, TANKB: 1, TANKD: 1, UAV: 1 };
})(globalThis.DCG);
