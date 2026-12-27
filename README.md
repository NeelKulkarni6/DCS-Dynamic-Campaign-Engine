# ThatOneGuy's DCS Dynamic Campaign Engine (Beta)

Introducing ThatOneGuy's DCS Dynamic Campaign Engine (Beta), a real time, BMS style mission generator for DCS World. It runs in your browser, so there's nothing to download: **[open it here](https://neelkulkarni6.github.io/DCS-Dynamic-Campaign-Engine/)**.

![The live map on day 10 of a war in Syria](docs/images/1-live-map.jpg)

Most DCS campaign tools work in turns. You plan, you fly, you end the turn, and the world stands still in between. I wanted what Falcon BMS has: a war that keeps going whether I show up or not. So you pick a map, hit start, and two sides fight over it for 30 days. Tanks drive up the roads and shoot at each other. SAM sites die and get rebuilt. When you see a mission you like, you fly it in DCS, and whatever you blew up stays blown up.

This is one full war in 16 seconds. Nobody flew in it, both sides just went at it:

![The front line over 30 days](docs/images/2-thirty-days.gif)

## How it works

1. Pick one of seven maps and start the war.
2. Let it run, anywhere from real time to an hour per second. You can zoom from the whole theater down to a single tank.
3. Headquarters plans flights the whole time, based on what the war needs right now, and they show up on your mission board: strikes, SEAD, CAS, sweeps, intercepts, runway attacks, even B-1 and B-52 raids you can escort.
4. Open one and read the briefing. You get the route, a picture of the target, who's flying with you and the radios. Change the loadout, weather or waypoints if you want.
5. One click puts the .miz in your DCS missions folder. Fly it.
6. When you leave the mission, the program reads the DCS log and puts your results back into the war.

No exe to trust, no install, and you don't have to touch MissionScripting.lua.

![A briefing for an airfield strike](docs/images/3-briefing.jpg)

## The war

The front line is drawn around where the companies actually are. Each side has around 45 of them with five or six vehicles each. The ones around the fight are in the DCS mission too, all of them, in the same spots, so if the map shows a tank company outside a town, it's there when you fly over.

![Companies along the front in Cold War Germany](docs/images/4-front-close-up.jpg)

Each side also has about 20 strategic targets, and hitting them matters. Burn the fuel depots and RED flies less. Hit the tank factories and its beat up companies stay small. Cut a runway and nothing takes off there for days. It all gets rebuilt eventually or pops up somewhere else, so you won't run out of things to bomb.

You also pick operations. Take out four ammo sites, for example, and RED's army fights a quarter weaker for two days. In between you get urgent calls that come from what's happening on the map, like bombers heading for your side, a company about to get overrun or a pilot who's down.

Keep RED under a quarter of its strength for a day and you win. If nobody breaks, it goes to points after day 30. Left alone it can go either way. Your missions are what tips it.

You don't even need DCS open. You can lead flights, order companies around, launch an offensive and move the carrier right on the map.

![A tank fight up close in the Caucasus](docs/images/5-tank-fight.jpg)

There's a news page that writes about what happens in your war, and yes, it will write about you:

![The news page](docs/images/6-news.jpg)

And a running count of what it all costs:

![Casualties and losses of both sides](docs/images/7-casualties.jpg)

## What's in a mission

- You start hot on the runway, and most missions take about 30 minutes
- AWACS at 30,000 ft, boom and basket tankers at 20,000 ft
- A drone over the front that lases targets on 1688 and can't be shot down
- Smoke, tracers and artillery along the front
- An F10 menu to tell the closest company to attack, hold, fall back or go to your mark
- A page in the briefing that lists every unit in the mission before you make it
- Sliders for how many ground units and aircraft your PC can take
- Switches for quiet AI radio, splash damage and AI that never runs out of fuel

## Maps and aircraft

Syria, Caucasus, Persian Gulf, Sinai, Iraq, Kola and Cold War Germany. You're BLUE (USA and NATO) with a carrier. RED can be Russia, China, Iran, Iraq or Syria.

Headquarters plans missions for the F-16C, F/A-18C, F-14B, F-15C, A-10C II, AV-8B, F-4E and AH-64D. Fly something else? Switch the aircraft in the briefing. There are 27 modules to pick from. The F-15E and the big bombers fly too, but only with AI crews.

## Try it

[Open it in your browser](https://neelkulkarni6.github.io/DCS-Dynamic-Campaign-Engine/), pick a map and start. You can play the war right there, on any computer.

To fly in it, open the page in Chrome or Edge on your DCS PC:

1. Pick a mission and make it. The first time, click "Connect my DCS folder" and pick `Saved Games\DCS`. Your browser asks if that's okay.
2. The mission is now in your DCS missions folder. Start DCS and fly it.
3. Leave the page open. When you're done, it reads the DCS log and your results show up in the war.

You pick the folder once, though the browser may ask you to allow it again later. The page only writes missions into `Missions` and reads the log in `Logs`. Nothing gets uploaded, and the code is all here if you want to check.

Firefox and Safari don't let a page do that. There you save the mission file yourself and open `dcs.log` in the page after the flight.

There's also an optional Windows program under [Releases](../../releases). It does the same thing, but it can start DCS for you, it works with any browser and it keeps your wars as files. It isn't signed, so Windows will warn you. You don't need it.

For DCS you need the map, the Supercarrier module and one of the aircraft.

## It's a beta

The war itself has run through full 30 day campaigns on all seven maps. The DCS side is newer. The mission files pass every check I can run outside the game, but the missions, the folder link and the part that reads your results back still need real flight time. There's also a switch that opens seats in your flight for friends, and that's untested.

If something breaks, download the war log in the settings and send it to me with your dcs.log. It has everything that happened in your war. I also want to hear what you'd add.

Want to mod it? It's plain JavaScript with no build step. `docs/GUIDE.md` shows what is where.
