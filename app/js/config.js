// Every balance number in one place. Change things here first.
(function (G) {
  G.CFG = {
    days: 30,
    start: 5.5 * 3600, // the war begins day 1, 05:30
    maxStep: 5, // seconds of war per simulation step, smaller is smoother, bigger is faster
    speeds: [1, 5, 20, 60, 300, 1200, 3600],

    ground: {
      vehicles: 10, // so many vehicles fight with strength 1
      size: { tank: 6, ifv: 6, arty: 4, aa: 2, sup: 5 }, // vehicles in a full company. Many small companies make a front without holes
      start: { tank: 10, ifv: 10, arty: 5, aa: 4, sup: 5 }, // companies per side on day 1
      lost: 3, gone: 5, // hours behind the enemy line until a company starts to lose vehicles, and until it is gone
      road: 26, offroad: 14, // speed in knots of advance, about 48 and 26 km/h
      contact: 1.35, // miles between two companies in a direct fight
      kill: 0.062, // vehicles one healthy vehicle destroys per hour of contact
      dig: 1.5, // hours until a company is fully dug in
      digBonus: 0.95, // fully dug in: this much harder to kill
      retreat: 34, broke: 0.38, // morale and share of vehicles where a company pulls back
      refit: 4.2, // vehicles per hour a company gets back at a supply hub, if there are any in the pool
      arty: 10.5, artyKill: 0.34, // range in miles, kills per hour of a full battery
      reach: 5.2, // how far a company colours the map, miles
      flip: 0.55, // how fast the map changes colour, per hour of clear superiority
      stretch: 60, // smaller: an army that has come far gets weaker faster, so the front swings back sooner
      push: 1.32, tired: 0.87, // strength during a big offensive and in the half day after it
      bulge: 5, // miles a strip may stick out before its companies wait for the neighbours
      lead: 2.4, // miles attacking companies run ahead of the line before they wait until the ground behind them is taken
      depth: 34, // the front can never move further than this from where it started
      noGo: 6.5, // nobody gets closer than this to an enemy base: bases are knocked out, never taken
      supplyFall: 0.021, // supply lost per mile between the front and the nearest working supply hub
    },
    eco: {
      tick: 300,
      fuelUse: 0.005, ammoUse: 0.0052, // stock used per sortie (share of the depot space)
      fuelIn: 0.13, ammoIn: 0.13, supIn: 0.12, // stock gained per hour at full capacity
      vehSide: { B: 1, R: 1.35 }, veh: 0.95, vehFac: 3.3, vehBase: 0.1, // vehicles per hour: always, all factories at full power, each working base
      even: 2.3, // the side that falls behind pulls itself together: better raids, faster repairs. The success of the player takes this away from RED
      jet: 0.36, jetFac: 0.6, // jets per hour from depots, factories
      jetGrow: 0.8, // so much more on the last day than on the first: the air war grows
      repair: 0.021, // share of a building repaired per hour at full capacity
      crater: { B: 26, R: 44 }, // hours to fill one crater in a runway. Two or three craters in the right place close it for days
      rebuildAfter: 40, // hours before a destroyed site is rebuilt
      newSite: 46, // about every this many hours a side opens a new strategic site
      maxSites: 25,
      companiesMax: 56,
    },
    air: {
      ramp: 14, // days until the air war runs at full size
      flightsStart: 7, flightsFull: 11.5, // flights a side has in the air or starting soon, with those on the way home, without tankers and AWACS
      red: 0.84, // RED has a little less in the air than BLUE
      radar: 38, awacs: 170, // how far a fighter and the radar plane see
      bvr: 0.47, wvr: 0.24, // hit chance of a radar missile and of a heat seeker at equal skill, before the crew defends. About one radar missile in seven hits
      turnaround: 1.6, // hours until a jet can fly again
      repairJet: 9, // hours for a damaged jet
      strikeHit: 0.15, casKill: 0.27, // chance to hit a building, vehicles per weapon
      cas: { B: { CAS: 2.15, BAI: 1.4 }, R: { CAS: 3.2, BAI: 2.5 } }, // so much more in close air support and against columns
      pin: 2700, pinned: 0.6, // seconds a bombed company keeps its head down, and what it is worth in that time
    },
    sam: { L: { pk: 0.24, cd: 110, min: 1500 }, M: { pk: 0.24, cd: 90, min: 300 }, S: { pk: 0.22, cd: 60, min: 30, top: 14000 }, harm: 0.2, suppress: 420 },
    skill: [0.78, 0.9, 1.0, 1.13, 1.0], // Rookie, Trained, Veteran, Ace, Random
    skillName: ["Rookie", "Trained", "Veteran", "Ace", "Random"],
    density: [{ L: 0, M: 2, S: 2 }, { L: 1, M: 3, S: 3 }, { L: 2, M: 5, S: 5 }],
    // the war without you is a draw. What you do yourself counts more: good missions lift the whole side for a day
    player: { lift: 0.1, max: 0.42, fade: 32, order: 1.25, drag: 1.22, bombs: 0.35, lead: 3, last: [0.7, 1.5], keep: 1.62, cas: { reach: 9, fear: 42, pin: 3, push: 6 } }, // last: the weaker RED is, the less your AI hits (0.7 at the end, plus 1.5 for each full point of RED strength above it), so the last stretch is yours. keep: what you destroy takes RED so much longer to rebuild. lead: flights you command yourself hit so much better. cas: miles around, morale lost, hours pinned, hours our companies push after you helped them
    // operations, calls and aces, see ops.js: hours an operation may take, hours its reward lasts, momentum it gives, hours until headquarters picks one itself,
    // kills that make a RED pilot an ace, hours between two urgent calls, hours until the first one, RED strength at which the last operation is offered
    fun: { goalHours: 60, buffHours: 48, goalLift: 0.06, goalWait: 6, ace: 4, callGap: [3.5, 7], callFirst: 2.5, weak: 0.4 },
    edge: { Syria: [1, 1.24, 1.25, 1.9], Russia: [1, 1.05, 1.15, 1.35], Iran: [1.06, 1.1, 1.3, 1.5], Iraq: [1.08, 1.06, 1.45, 1.45], China: [1, 1.05, 1.15, 1.35] }, // fine tuning per enemy: [air, ground, bombs on sites, bombs on troops]
    mapEdge: { Syria: 1.2, Caucasus: 1.22, PersianGulf: 0.98, SinaiMap: 1.42, Iraq: 1.19, Kola: 1.08, GermanyCW: 1.26 }, // the ground of a map helps one side a little: strength of RED companies
    score: { hq: 3, base: 2, site: 1, collapse: 0.1, red: 0.25, hold: 24 }, // collapse: a side with 10 percent or less left for a day (hold, hours) has lost the war. RED gives up a little earlier
  };
})(globalThis.DCG);
