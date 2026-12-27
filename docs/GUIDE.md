# Guide

A live war for DCS World. Two sides plan, fly, drive, shoot, repair and reinforce in real time for 30 days.
You watch it on a map, give orders, or pick a flight from the mission board and fly it in DCS. What you do in DCS comes back into the war.

## In the browser (Chrome or Edge)

1. Open the page, pick a map, press "Start the war", then a speed button at the top.
2. On the mission board open a briefing and press "Make the DCS mission".
3. The first time press "Connect my DCS folder" and pick `Saved Games\DCS`. If you pick `Saved Games`, the DCS folder you used last is taken.
4. In DCS: Mission, Open, pick the newest file that starts with "DCG", fly.
5. Leave the page open. When you leave the mission it reads the result from the DCS log and shows the debriefing.

The page writes into `Missions` and reads `Logs`. You can disconnect the folder in the window "Your wars". It also works without the internet: open `app/index.html` with a double click.
Firefox and Safari cannot do step 3. Save the mission file there by hand, and after the flight open `dcs.log` or type in the result.

## With the Windows program (optional)

1. Unpack the folder anywhere, for example on the desktop.
2. Double click `DCS Dynamic Campaign Engine.exe`. Windows may warn because the program is not signed: "More info", then "Run anyway".
3. It opens in your browser and finds the DCS folder by itself. It can also start DCS, and every war is a file in Saved Games.

You do not need anything else: no Python, no install, no change to DCS files.

## When something looks wrong

Settings, War log, "Download the war log". It is a text file with every flight, shot, bomb, order, company and DCS mission of the war, with day and time, and why units were left out of a mission. An AI or a human can find most mistakes with it.

## You need in DCS

The map you play, the Supercarrier module, and at least one of the player aircraft. If you do not own the planned jet, the briefing offers the same mission in another one.

## What is where

| Folder or file | What it is |
|---|---|
| `DCS Dynamic Campaign Engine.exe` | The program for Windows. It holds a copy of `app` inside |
| `app/` | The campaign itself: plain JavaScript, no build step |
| `app/js/` | War engine: front, ground, air, pilots, headquarters, economy, news |
| `app/js/ui/` | Map, panels, briefing, windows |
| `app/js/dcs/` | Writes the `.miz`, holds the Lua script that runs in DCS, reads the log |
| `app/data/` | The seven maps: roads, ground cover, height, towns, pictures |
| `main.go`, `system_*.go` | Source of the Windows program (a small local web server) |
| `test/` | Checks and balance runs, see `AGENTS.md` |
| `tools/` | Scripts that made the map and aircraft data |
| `docs/` | Credits, licenses and the outline page (`docs/outline/index.html`) |

If a folder `app` stands next to the exe, the program uses that one instead of the copy inside. So you can change a file, reload the page and see it at once.

## Change something with an AI later

Give the AI this folder. `AGENTS.md` (the same text is in `CLAUDE.md`) explains how the code is built, where every number is, how to test, and which rules must not be broken.

## Saved wars

Ten places in the "Your wars" window, plus an autosave every minute and a half and an older copy. The Windows program also writes them to `Saved Games\DCS Dynamic Campaign Engine\Wars`.
