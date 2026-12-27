# Guide for an AI (or a person) who changes this project

Read this first. It tells you how the campaign works, where things are, how to test, and what the owner wants.

## Rules from the owner

- Name: DCS Dynamic Campaign Engine. Simple English, short sentences. **Never use em dashes or en dashes** in the program, briefings or documents.
- Real time war, 30 days, not turn based. The front swings back and forth. A war without the player is about a draw, the player decides it.
- BLUE is USA and NATO, RED is Syria, Russia, Iran, Iraq or China. Up to five bases a side, one headquarters base each where most jets start. Bases are never captured, only knocked out.
- Only BLUE has a carrier, always the Supercarrier module. **Carrier, tankers, radar planes and the drone are never a target** (`G.SAFE`, invisible and immortal in DCS).
- Seven maps only: Syria, Caucasus, Persian Gulf, Sinai, Iraq, Kola, Cold War Germany.
- In DCS everybody starts hot on the runway. No MANPADS. No wrecks from earlier missions.
- Few waypoints: ingress, target, egress and the landing, now and then one point to get around a SAM site. **An F-14 holds three points at most, landing included** (`G.wpMax`). Heights above 2,000 ft are always full thousands (`U.ft`).
- **The player's target is always in the mission and always complete**, also the target of the flight he escorts. When there are too many vehicles for the slider, companies far away show fewer vehicles first (`thin` in `miz.js`), only then a company is left out. When aircraft are cut, the ones that hunt or get hunted stay longest.
- RED radar planes and tankers never show on the campaign map, not even with the cheat that shows all of RED.
- Companies are small (about 5 or 6 vehicles) and many. A company that stands behind the enemy line for some hours is lost (`strays`).
- News are few by default. A right click removes a news card, a log line or a message.
- Close air support must be felt at the front (`relief` in `link.js`). A cut runway stays cut for days.
- It should be a little easier for the player to win, and fun: operations, urgent calls, aces (`ops.js`). RED gives up when it is below 25 percent for a day (`checkEnd`, `CFG.score`). The weaker RED is, the less the AI of BLUE hits, so the last stretch belongs to the player.
- Every mission has a radar plane at 30,000 ft, boom and basket tankers at 20,000 ft for both sides, and a drone over the front with laser code 1688.
- A jet with laser guided bombs always has a targeting pod. The F/A-18C always carries the ATFLIR.
- The front line and the units must be the same in the war and in the DCS mission. `test/t_same.cjs` checks it.
- The F-15E and the bombers are for the AI only (`ai: 1` and `bomb` in `units.js`). They are in the war but never offered to the player.
- Missions hold as many units of the war as possible (`G.MISSION` in `dcs/miz.js`). Everything within 48 miles of the fight goes in complete, only above the limit companies send fewer vehicles. The briefing page Units and the war log say what stayed out and why.
- About one radar missile in seven hits, never a sure kill. A close support jet destroys about one vehicle per sortie.
- Missions take about 30 minutes (slider in the settings). It must run smoothly and never break down.

## How it is built

Plain JavaScript files under one global `DCG` (`G` inside the files). No modules, no build step, no network. `app/index.html` works by double click, inside the Windows program, and as a web page. The engine also runs without a browser, that is how the tests work.

World units are nautical miles, **x to the east, y to the south**, from the top left corner of the map. `T.dcs(x, y)` gives DCS metres `[north, east]`, `T.fromDcs` goes back. Time is seconds since day 1, 00:00. The war starts at 05:30.

Everything that is saved lives in `w.W` (plain data). Objects have an `id`, `w.get(id)` finds them. Lists: `bases sites sams cos sqs fl pil ships ms news`.

| File in `app/js` | Job |
|---|---|
| `config.js` | **Every balance number.** Change things here first |
| `units.js` | Aircraft, missions, vehicles, SAM systems, strategic sites, squadrons per country and day |
| `maps.js` | Bases, sites, front point per map, oil platforms |
| `terrain.js` | Ground cover, roads, height, way finding (roads and open ground first, forest and mountains cost a lot) |
| `front.js` | The front line. A grid with BLUE +1 and RED -1, eight strips, flanks, pockets, `lines()` gives the drawn curve |
| `ground.js` | Companies: drive, dig in, fight, refit, supply, offensives, orders from the player |
| `air.js` | How flights move, refuel, drop, get hit and land |
| `pilot.js` | **How pilots think.** All numbers for courage and caution are in `G.PILOT` at the top |
| `sam.js` | SAM sites, guns, missiles in flight |
| `ops.js` | What makes it a campaign for the player: operations with a goal and a reward, urgent calls that grow out of the live war, RED aces, casualty count. Numbers are in `CFG.fun` |
| `hq.js` | Air headquarters: what is needed, who flies it, packages, bomber raids, mission length, room in the sky |
| `plan.js`, `route.js` | Diamond flight plans, detours around SAM rings, changes by the player |
| `eco.js` | Fuel, ammunition, factories, repairs, craters, new sites, win rule |
| `news.js` | Turns events into log lines and stories |
| `sim.js` | The clock. `step(dt)` calls everything, `guard` keeps one mistake from stopping the war, `sane()` checks once an hour |
| `career.js`, `cheats.js` | Rank and medals, cheats |
| `warlog.js` | The war log. Listens to the engine and writes one line per thing that happens. The engine works without it. `ui/logfile.js` stores the lines in IndexedDB and makes the text file |
| `ui/` | `app.js` loop, mouse, top bar. `map.js` drawing. `ground.js` close up ground. `panels.js` side panels. `brief.js` briefing. `settings.js`, `film.js`, `sound.js`, `help.js`, `graph.js`, `newsui.js`, `setup.js`, `waypoints.js` |
| `dcs/miz.js` | Builds the mission from the live war |
| `dcs/lua.js` | The script that runs inside DCS |
| `dcs/link.js` | Reads the DCS log (lines that start with `DCGLIVE`) and applies the result. `G.LINK` is the way to the PC: the Windows program (`on`) or a folder the player picked in Chrome or Edge (`linked()`) |
| `dcs/loadouts.js`, `templates.js` | Made by `tools/make_dcs_data.py`, do not edit by hand |

Buttons use `data-do`, inputs `data-in` and `data-ch`. Windows are `X.w_<name>` (HTML) and `X.r_<name>` (after it is shown).

## Things that are easy to break

- Do not put a `//` comment inside a long line, it swallows the rest. Use `/* */`.
- New files must be added to `app/index.html` and, for the engine, to `test/node.cjs`.
- Every number in the save must be finite. In tests `G.STRICT` is on, so `sane()` throws when something is not.
- `w.imm` holds the units that are in the DCS mission right now. The war must not touch them until the result is applied.
- Unit names in DCS end with `#<id>.<number>`. The log reader needs that.

## Tests (Node 20 or newer, from the project folder)

```
node test/t_loss.cjs Syria 6 1          losses per side and day, why flights go home
SHORT=2 node test/t_grow.cjs Kola 2     30 days: front by day, jets, strength
node test/t_player.cjs Syria 0.16 2     what the player's momentum changes
node test/t_hero.cjs Syria 2 0.7 1      a made up player: 2 missions a day, 70 percent go well. When does he win?
node test/t_target.cjs                  the player's target is in every mission, points, heights, the F-14
node test/t_speed.cjs                   how long each part of the map takes to draw (needs Playwright)
node test/t_front.cjs Syria 1 out.json  shape of the front (draw it with test/draw_front.py)
node test/t_board.cjs                   mission length and mix
node test/t_same.cjs                    war and DCS mission show the same units
node test/t_result.cjs                  results come back correctly
node test/t_orders.cjs                  orders from the player
node test/t_miz.cjs <folder> Syria      writes test missions
python test/check_miz.py <folder>       opens them with pydcs
python test/check_lua.py <folder>       runs the script with a fake DCS
node test/t_server.cjs <program>        the Windows program
node test/t_log.cjs                     war log, unit page, F-15E (needs Playwright)
node test/t_folder.cjs                  the DCS folder in the browser (needs Playwright)
node test/t_monkey.cjs Syria 400 1      random clicks in a browser (needs Playwright)
```

Good values: 10 to 35 jets lost per side and day (RED loses more), 12 to 18 percent of the radar missiles hit, front between about -30 and +30 with a mean near 0, strength of both sides within 10 points after 30 days without a player, median mission length 28 to 33 minutes, `t_same` and `t_target` without problems. A made up player with two missions a day (`t_hero`) wins between day 10 and day 30, with one a day mostly on points.

## Windows program

```
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-H windowsgui -s -w" -o "DCS Dynamic Campaign Engine.exe" .
```

`main.go` serves the page on 127.0.0.1 only, writes missions, tails `dcs.log`, stores wars. It refuses requests from other web pages.

## Web page

`node tools/web_build.cjs <folder>` packs `app/` for a web page: one script, one style sheet, and the pictures and maps next to them. It empties the folder first. The Windows program does not need this step, and GitHub Pages does not either: it serves `app/` as it is (the `index.html` next to the readme only sends people there).

## What has not been tested on a real PC with DCS

The missions were checked with pydcs and with a fake of the DCS script engine, not inside DCS itself. If something looks wrong there, `Saved Games\DCS\Logs\dcs.log` tells why. Search for `DCGLIVE` and `SCRIPTING`.

`node tools/one_file.cjs <file.html>` packs everything into one HTML file that works by double click.
