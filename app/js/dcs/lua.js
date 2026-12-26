// Turns JavaScript data into the Lua text DCS reads, and holds the script that runs inside every mission.
(function (G) {
  "use strict";
  const str = (s) => '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "").replace(/\n/g, "\\\n") + '"';
  const val = (v, ind) => {
    if (v === null || v === undefined) return "nil"; if (typeof v === "number") return Number.isFinite(v) ? String(+v.toFixed(9)) : "0"; if (typeof v === "boolean") return v ? "true" : "false"; if (typeof v === "string") return str(v);
    const t = "\t".repeat(ind + 1), e = Array.isArray(v) ? v.map((x, i) => [i + 1, x]) : Object.keys(v).map((k) => [/^\d+$/.test(k) ? +k : k, v[k]]).sort((a, b) => (typeof a[0] === "number" && typeof b[0] === "number" ? a[0] - b[0] : 0)); let o = "\n" + "\t".repeat(ind) + "{\n"; for (const [k, x] of e) if (x !== undefined) o += t + "[" + (typeof k === "number" ? k : str(k)) + "] = " + val(x, ind + 1) + ",\n"; return o + "\t".repeat(ind) + "}";
  };
  G.lua = (name, v) => name + " = " + val(v, 0) + " -- end of " + name + "\n"; G.luaVal = (v) => val(v, 0);

  // Runs inside DCS. It only uses what every mission may use, no DCS file has to be changed.
  // Everything the war must know goes to the DCS log as lines that start with DCGLIVE.
  G.SCRIPT = `-- DCS Dynamic Campaign Engine
local C = DCGCFG
local function out(s) env.info("DCGLIVE|" .. s) end
local function id(n) return n and string.match(n, "#(%d+%.%d+)") end
local function safe(f) local ok, e = pcall(f); if not ok then env.info("DCGLIVE|ERR|" .. tostring(e)) end end
local BLUE, RED = coalition.side.BLUE, coalition.side.RED
out("START|" .. C.id .. "|" .. C.t .. "|" .. timer.getAbsTime())

-- ---------- what happened
local gone, H = {}, {}
local function nameOf(o) local n; if o then pcall(function() n = o:getName() end) end return n end
local function lost(o) local k = id(nameOf(o)); if k and not gone[k] then gone[k] = true; out("DEAD|" .. k .. "|" .. math.floor(timer.getTime())) end end
function H:onEvent(e)
  safe(function()
    local E = world.event
    if e.id == E.S_EVENT_KILL and e.target then
      local a, b = id(nameOf(e.initiator)), id(nameOf(e.target)); local p = ""
      if e.initiator and e.initiator.getPlayerName then pcall(function() p = e.initiator:getPlayerName() or "" end) end
      if b then out("KILL|" .. (a or "-") .. "|" .. b .. "|" .. (e.weapon_name or "") .. "|" .. p); lost(e.target) end
    elseif e.id == E.S_EVENT_DEAD or e.id == E.S_EVENT_CRASH or e.id == E.S_EVENT_PILOT_DEAD or (E.S_EVENT_UNIT_LOST and e.id == E.S_EVENT_UNIT_LOST) then lost(e.initiator)
    elseif e.id == E.S_EVENT_EJECTION then local k = id(nameOf(e.initiator)); if k then out("EJECT|" .. k) end
    elseif e.id == E.S_EVENT_LAND then local k = id(nameOf(e.initiator)); if k then out("LAND|" .. k .. "|" .. (nameOf(e.place) or "")) end
    elseif e.id == E.S_EVENT_SHOT and e.weapon then
      local d = e.weapon:getDesc()
      -- bombs on a runway: DCS does not report them, so follow each bomb until it lands
      if C.rwy and d and d.category == 3 then local w, k, last = e.weapon, id(nameOf(e.initiator)), nil
        timer.scheduleFunction(function(_, t) local ok, p = pcall(function() if w:isExist() then return w:getPoint() end end)
          if ok and p then last = p; return t + 0.1 end
          if last then local R = C.rwy; local dx, dz = last.x - R[2], last.z - R[3]; local a, b = dx * math.cos(R[4]) + dz * math.sin(R[4]), -dx * math.sin(R[4]) + dz * math.cos(R[4]); if math.abs(a) < R[5] and math.abs(b) < R[6] then out("RWY|" .. R[1] .. "|" .. (k or "-") .. "|" .. math.floor(a)) end end
        end, nil, timer.getTime() + 0.1) end
      if C.iads and d and d.guidance == 5 then local t = e.weapon:getTarget(); local g; if t and t.getGroup then g = t:getGroup() end
        if g and H.sam[g:getName()] and math.random() < 0.5 then local s = H.sam[g:getName()]; timer.scheduleFunction(function() safe(function() s.quiet = timer.getTime() + 70 + math.random(80); local q = Group.getByName(s.n); if q then q:enableEmission(false) end end) end, nil, timer.getTime() + 6 + math.random(12)) end
      end
    elseif e.id == E.S_EVENT_MISSION_END then H.state(); out("END|" .. math.floor(timer.getTime())) end
  end)
end
H.sam = {}
world.addEventHandler(H)

-- positions and strength of every ground unit, every two minutes and at the end
function H.state()
  local L = {}
  for _, n in ipairs(C.groups) do local g = Group.getByName(n[1]); if g and g:isExist() then local u = g:getUnits(); if u and u[1] then local p = u[1]:getPoint(); L[#L + 1] = n[2] .. "," .. #u .. "," .. math.floor(p.x) .. "," .. math.floor(p.z) end end end
  for i = 1, #L, 12 do out("STATE|" .. math.floor(timer.getTime()) .. "|" .. table.concat(L, ";", i, math.min(i + 11, #L))) end
end
timer.scheduleFunction(function(_, t) safe(H.state); return t + 120 end, nil, timer.getTime() + 60)

-- ---------- nobody goes after the carrier
safe(function()
  local g = C.cvg and Group.getByName(C.cvg); if not g then return end
  local c = g:getController(); c:setCommand({ id = "SetInvisible", params = { value = true } }); c:setCommand({ id = "SetImmortal", params = { value = true } })
end)

-- ---------- companies: some attack during the flight, broken ones pull back. The same rules as in the war engine
local function drive(g, x, y, kmh, form)
  local u = g:getUnits(); if not (u and u[1]) then return end
  local p = u[1]:getPoint(); local v = kmh / 3.6
  local function wp(a, b) return { x = a, y = b, alt = land.getHeight({ x = a, y = b }), alt_type = "BARO", type = "Turning Point", action = form, speed = v, speed_locked = true, ETA = 0, ETA_locked = false, name = "", task = { id = "ComboTask", params = { tasks = {} } } } end
  g:getController():setTask({ id = "Mission", params = { route = { points = { wp(p.x, p.z), wp(x, y) } } } })
end
local fled = {}
for _, q in ipairs(C.later or {}) do timer.scheduleFunction(function() safe(function()
  local g = Group.getByName(q[1]); if not (g and g:isExist()) or fled[q[1]] then return end
  drive(g, q[3], q[4], 18, "Rank"); out("ATT|" .. q[1]); trigger.action.outTextForCoalition(BLUE, q[5] == 2 and (q[6] .. " leaves its position and attacks.") or ("RED tanks move toward our line. " .. q[6] .. "."), 12)
end) end, nil, timer.getTime() + q[2]) end
timer.scheduleFunction(function(_, t) safe(function()
  for _, n in ipairs(C.groups) do if n[4] == 1 and not fled[n[1]] then local g = Group.getByName(n[1]); local u = g and g:isExist() and g:getUnits()
    if u and #u > 0 and #u <= n[3] * 0.4 then fled[n[1]] = true; drive(g, n[6], n[7], 40, "Off Road"); out("BACK|" .. n[2]) end end end
end) return t + 30 end, nil, timer.getTime() + 60)

-- ---------- the front line on the F10 map. It follows the tanks, like in the war engine
safe(function()
  if not (C.front and #C.front > 0 and trigger.action.lineToAll) then return end
  local L, next, marks = C.front, 7700000, {}
  local function pos(side) local o = {}; for _, n in ipairs(C.groups) do if n[4] == 1 and n[5] == side and not fled[n[1]] then local g = Group.getByName(n[1]); local u = g and g:isExist() and g:getUnits(); if u and u[1] then local p = u[1]:getPoint(); o[#o + 1] = { p.x, p.z } end end end return o end
  -- where the line belongs at this point: in the middle between the first tanks of both sides
  local function want(v, B, R)
    local b, r
    for _, p in ipairs(B) do local dx, dz = p[1] - v[1], p[2] - v[2]; local a, s = dx * v[3] + dz * v[4], dz * v[3] - dx * v[4]; if math.abs(s) < 6500 and math.abs(a) < 14000 and (not b or a > b) then b = a end end
    for _, p in ipairs(R) do local dx, dz = p[1] - v[1], p[2] - v[2]; local a, s = dx * v[3] + dz * v[4], dz * v[3] - dx * v[4]; if math.abs(s) < 6500 and math.abs(a) < 14000 and (not r or a < r) then r = a end end
    if b and r then return (b + r) / 2 end if b then return b + 2200 end if r then return r - 2200 end
  end
  local function line(a, b, k, c)
    next = next + 1; marks[#marks + 1] = next
    local function p(v) local x, z = v[1] + v[3] * (v.s + k), v[2] + v[4] * (v.s + k); return { x = x, y = land.getHeight({ x = x, y = z }), z = z } end
    trigger.action.lineToAll(-1, next, p(a), p(b), c, 1, true)
  end
  local function draw()
    for _, m in ipairs(marks) do trigger.action.removeMark(m) end marks = {}
    for _, l in ipairs(L) do for i = 2, #l do line(l[i - 1], l[i], -110, { 0.25, 0.6, 0.93, 1 }); line(l[i - 1], l[i], 110, { 0.93, 0.27, 0.2, 1 }) end for _, v in ipairs(l) do v.o = v.s end end
  end
  local B, R = pos(2), pos(1)
  for _, l in ipairs(L) do for _, v in ipairs(l) do v.w = want(v, B, R); v.d = 0; v.s = 0; v.o = 0 end end
  draw()
  timer.scheduleFunction(function(_, t) safe(function()
    local B, R, new = pos(2), pos(1), false
    for _, l in ipairs(L) do
      for _, v in ipairs(l) do local w = want(v, B, R); if w and v.w then local x = math.max(-9000, math.min(9000, w - v.w)) - v.d; v.d = v.d + math.max(-500, math.min(500, x)) end end
      for i, v in ipairs(l) do local a, b = l[i - 1] or v, l[i + 1] or v; v.s = (a.d + v.d * 2 + b.d) / 4; if math.abs(v.s - v.o) > 250 then new = true end end
    end
    if new then draw() end
  end) return t + 60 end, nil, timer.getTime() + 60)
end)

-- ---------- the front is alive: tracers in the sky, shells between the lines, flares, small fires. Only near a player, never next to a unit
local function pilotAny() local u = C.me and Unit.getByName(C.me); if u and u:isExist() then return u end for _, p in ipairs(coalition.getPlayers(BLUE) or {}) do if p and p:isExist() then return p end end end
if C.life and C.front and #C.front > 0 then
  local P, fires, nr = {}, {}, 0
  for _, l in ipairs(C.front) do for _, v in ipairs(l) do P[#P + 1] = v end end
  local function clear(x, z, r)
    local ok = true
    world.searchObjects({ Object.Category.UNIT, Object.Category.STATIC }, { id = world.VolumeType.SPHERE, params = { point = { x = x, y = land.getHeight({ x = x, y = z }), z = z }, radius = r } }, function() ok = false; return false end)
    return ok
  end
  local function tick(_, t)
    safe(function()
      local me = pilotAny(); if not me then return end
      local m, L = me:getPoint(), {}
      for _, v in ipairs(P) do local dx, dz = v[1] - m.x, v[2] - m.z; if dx * dx + dz * dz < 48000 * 48000 then L[#L + 1] = v end end
      if #L == 0 then return end
      local v = L[math.random(#L)]; local k, s = math.random(), v.s or 0
      if k < 0.5 and C.aa and #C.aa > 0 then
        -- a burst of tracers over the line
        local best, bd = nil, 26000
        for _, q in ipairs(C.aa) do local g = Group.getByName(q[1]); local u = g and g:isExist() and g:getUnits(); if u and u[1] then local p = u[1]:getPoint(); local d = math.sqrt((p.x - v[1]) ^ 2 + (p.z - v[2]) ^ 2) + math.random(9000); if d < bd then best, bd = { g, p, q[2] }, d end end end
        if best then local a, d = (best[3] == 2 and 1 or -1), 1400 + math.random(1600); local w = (math.random() - 0.5) * 1400
          local x, z = best[2].x + (v[3] * a) * d - v[4] * w, best[2].z + (v[4] * a) * d + v[3] * w
          best[1]:getController():pushTask({ id = "FireAtPoint", params = { point = { x = x, y = z }, x = x, y = z, radius = 150, zoneRadius = 150, expendQty = 40 + math.random(80), expendQtyEnabled = true, altitude = land.getHeight({ x = x, y = z }) + 500 + math.random(1400), alt_type = 0 } }) end
      elseif k < 0.74 then
        -- artillery falls between the lines
        local d, w = s + (math.random() - 0.5) * 1500, (math.random() - 0.5) * 1600
        for i = 1, math.random(3) do local x, z = v[1] + v[3] * d - v[4] * w + math.random(160), v[2] + v[4] * d + v[3] * w + math.random(160)
          timer.scheduleFunction(function() safe(function() if clear(x, z, 320) then trigger.action.explosion({ x = x, y = land.getHeight({ x = x, y = z }) + 0.5, z = z }, 4 + math.random(9)) end end) end, nil, t + i * (1.5 + math.random() * 3)) end
      elseif k < 0.86 then
        local d = s + (math.random() < 0.5 and -1 or 1) * (300 + math.random(900)); local x, z = v[1] + v[3] * d, v[2] + v[4] * d
        for i = 1, math.random(2) do timer.scheduleFunction(function() safe(function() trigger.action.signalFlare({ x = x, y = land.getHeight({ x = x, y = z }) + 2, z = z }, ({ trigger.flareColor.Green, trigger.flareColor.Red, trigger.flareColor.White, trigger.flareColor.Yellow })[math.random(4)], math.random(359)) end) end, nil, t + i * 1.7) end
      elseif C.night and k < 0.93 then
        local x, z = v[1] + v[3] * s, v[2] + v[4] * s; trigger.action.illuminationBomb({ x = x, y = land.getHeight({ x = x, y = z }) + 700, z = z }, 90000)
      else
        -- a small fire somewhere behind the line. The oldest one goes out
        local d = s + (math.random() < 0.5 and -1 or 1) * (500 + math.random(2500)); local x, z = v[1] + v[3] * d, v[2] + v[4] * d
        if clear(x, z, 120) and land.getSurfaceType({ x = x, y = z }) == land.SurfaceType.LAND then nr = nr + 1; local n = "DCGfire" .. nr; trigger.action.effectSmokeBig({ x = x, y = land.getHeight({ x = x, y = z }), z = z }, math.random() < 0.5 and 1 or 5, 0.25 + math.random() * 0.35, n); fires[#fires + 1] = n; if #fires > 6 then trigger.action.effectSmokeStop(table.remove(fires, 1)) end end
      end
    end)
    return t + 5 + math.random(8)
  end
  timer.scheduleFunction(tick, nil, timer.getTime() + 25)
end

-- ---------- smoke along the front
safe(function() for _, s in ipairs(C.smoke) do trigger.action.effectSmokeBig({ x = s[1], y = land.getHeight({ x = s[1], y = s[2] }), z = s[2] }, s[3], s[4]) end end)

-- ---------- the drone: finds targets, lases them (1688) and tells you where they are
local D = { spot = nil, tgt = nil, skip = {} }
local function mgrs(p) local la, lo = coord.LOtoLL(p); local m = coord.LLtoMGRS(la, lo); return m.UTMZone .. " " .. m.MGRSDigraph .. " " .. string.format("%05d", m.Easting) .. " " .. string.format("%05d", m.Northing) end
local function say(t, s) trigger.action.outTextForCoalition(BLUE, t, s or 15) end
local function where() if not (D.tgt and D.tgt:isExist()) then return "no target right now" end local p = D.tgt:getPoint(); local la, lo = coord.LOtoLL(p); local function f(v, a, b) local s = v < 0 and b or a; v = math.abs(v); local d = math.floor(v); return string.format("%s %d %06.3f", s, d, (v - d) * 60) end return D.tgt:getDesc().displayName .. ", " .. mgrs(p) .. ", " .. f(la, "N", "S") .. " " .. f(lo, "E", "W") .. ", " .. math.floor(p.y * 3.28084) .. " ft" end
local function pick()
  local u = Unit.getByName(C.uav); if not (u and u:isExist()) then return end
  local best, bd = nil, 14000; local up = u:getPoint()
  for _, g in ipairs(coalition.getGroups(RED, Group.Category.GROUND)) do for _, v in ipairs(g:getUnits() or {}) do
    if v:isExist() and not D.skip[v:getName()] then local p = v:getPoint(); local d = math.sqrt((p.x - up.x) ^ 2 + (p.z - up.z) ^ 2); if v:hasAttribute("SAM related") then d = d * 0.7 end
      if d < bd and land.isVisible({ x = up.x, y = up.y, z = up.z }, { x = p.x, y = p.y + 2, z = p.z }) then best, bd = v, d end end
  end end
  return u, best
end
local function lase(_, t)
  safe(function()
    if D.tgt and D.tgt:isExist() and D.tgt:getLife() > 1 then local p = D.tgt:getPoint(); if D.spot then D.spot:setPoint({ x = p.x, y = p.y + 1, z = p.z }); if D.ir then D.ir:setPoint({ x = p.x, y = p.y + 1, z = p.z }) end end return end
    if D.spot then D.spot:destroy(); D.spot = nil end if D.ir then D.ir:destroy(); D.ir = nil end D.tgt = nil
    if t < (D.wait or 0) then return end D.wait = t + 8
    local u, v = pick(); if u and v then D.tgt = v; local p = v:getPoint(); p = { x = p.x, y = p.y + 1, z = p.z }; D.spot = Spot.createLaser(u, { x = 0, y = -1, z = 0 }, p, 1688); D.ir = Spot.createInfraRed(u, { x = 0, y = -1, z = 0 }, p); if not D.told or t - D.told > 45 then D.told = t; say(C.uavn .. ": lasing " .. where() .. ". Laser code 1688.") end end
  end)
  return t + 1
end
if C.uav then
  timer.scheduleFunction(lase, nil, timer.getTime() + 20)
  local m = missionCommands.addSubMenuForCoalition(BLUE, C.uavn .. " (drone)")
  missionCommands.addCommandForCoalition(BLUE, "Where is your target?", m, function() safe(function() say(C.uavn .. ": " .. where(), 25) end) end)
  missionCommands.addCommandForCoalition(BLUE, "Next target", m, function() safe(function() if D.tgt and D.tgt:isExist() then D.skip[D.tgt:getName()] = true end D.tgt = nil; D.wait = 0; D.told = nil end) end)
  missionCommands.addCommandForCoalition(BLUE, "Smoke on the target", m, function() safe(function() if D.tgt and D.tgt:isExist() then local p = D.tgt:getPoint(); trigger.action.smoke({ x = p.x, y = p.y, z = p.z }, trigger.smokeColor.Red); say(C.uavn .. ": red smoke on the target.") end end) end)
end

-- ---------- your package: where is everybody? If you fly escort, the first line is the flight you protect
local function pilot() local u = C.me and Unit.getByName(C.me); if u and u:isExist() then return u end for _, p in ipairs(coalition.getPlayers(BLUE) or {}) do if p and p:isExist() then return p end end end
local function find(q)
  local g = Group.getByName(q[1]); local u = g and g:isExist() and g:getUnits(); if not (u and u[1]) then return q[2] .. ", " .. q[3] .. ": gone" end
  local a, me = u[1], pilot(); if not a:isActive() then return q[2] .. ", " .. q[3] .. ": still on the ground" end
  local p = a:getPoint(); local h = p.y * 3.28084; h = h > 2000 and math.floor(h / 1000 + 0.5) * 1000 or math.floor(h / 100 + 0.5) * 100; if not me then return q[2] .. ": " .. h .. " ft" end
  local m = me:getPoint(); local dx, dz = p.x - m.x, p.z - m.z; local b = math.floor(math.deg(math.atan2(dz, dx)) + 360.5) % 360
  return q[2] .. ", " .. #u .. " of " .. q[3] .. ": " .. string.format("%.0f", math.sqrt(dx * dx + dz * dz) / 1852) .. " miles, bearing " .. string.format("%03d", b) .. ", " .. h .. " ft" .. (a:inAir() and "" or ", on the ground")
end
if C.pack and #C.pack > 0 then
  local function all() local L = {}; for _, q in ipairs(C.pack) do L[#L + 1] = (q[5] == 1 and "YOU ESCORT " or "") .. find(q) .. " (" .. q[4] .. ")" end say(table.concat(L, "\\n"), 25) end
  local m = missionCommands.addSubMenuForCoalition(BLUE, "Your package")
  missionCommands.addCommandForCoalition(BLUE, "Where is everybody?", m, function() safe(all) end)
  for _, q in ipairs(C.pack) do if q[5] == 1 then local up = false
    timer.scheduleFunction(function(_, t) safe(function() local g = Group.getByName(q[1]); local u = g and g:isExist() and g:getUnits(); if not up and u and u[1] and u[1]:isActive() and u[1]:inAir() then up = true; say(q[2] .. " is in the air. " .. find(q) .. ". Stay with them.", 20) end end) if not up then return t + 10 end end, nil, timer.getTime() + 30)
  end end
end

-- ---------- ground forces: the player commands companies near him from the radio menu. Where they end up counts for the war
safe(function()
  local own = {}; for _, n in ipairs(C.groups) do if n[5] == 2 then own[#own + 1] = n end end
  if #own == 0 then return end
  local function pos(n) local g = Group.getByName(n[1]); local u = g and g:isExist() and g:getUnits(); if u and u[1] then return u[1]:getPoint(), g, #u end end
  local function mark() local b; for _, m in ipairs(world.getMarkPanels() or {}) do if m.pos and (m.coalition == nil or m.coalition == -1 or m.coalition == BLUE) and m.idx and m.idx < 7000000 and (not b or m.idx > b.idx) then b = m end end return b and b.pos end
  local function near(p, kind, r) local L = {}; for _, n in ipairs(own) do if (kind == "arty") == (n[8] == "arty") and n[8] ~= "aa" and n[8] ~= "sup" and not fled[n[1]] then local q, g = pos(n); if q then local d = math.sqrt((q.x - p.x) ^ 2 + (q.z - p.z) ^ 2); if d < (r or 1e9) then L[#L + 1] = { n = n, g = g, p = q, d = d } end end end end table.sort(L, function(a, b) return a.d < b.d end) return L end
  local function dir(p) local b, bd = nil, 1e18; for _, l in ipairs(C.front or {}) do for _, v in ipairs(l) do local d = (v[1] - p.x) ^ 2 + (v[2] - p.z) ^ 2; if d < bd then b, bd = v, d end end end return b end
  local function nm(n) return (string.match(n[1], "^(.-) #") or n[1]) end
  local function move(c, x, z, form) drive(c.g, x, z, form == "Rank" and 20 or 32, form) end
  local function ahead(c, d) local v = dir(c.p); if not v then return end move(c, c.p.x + v[3] * d, c.p.z + v[4] * d, d > 0 and "Rank" or "Off Road") end
  local function each(txt, r, n, f) return function() safe(function() local me = pilotAny(); if not me then return end local L = near(me:getPoint(), "", r); if #L == 0 then say("No company of ours is close enough to you."); return end local T = {}; for i = 1, math.min(n, #L) do f(L[i]); T[#T + 1] = nm(L[i].n) end say(table.concat(T, ", ") .. txt, 15) end) end end
  local m = missionCommands.addSubMenuForCoalition(BLUE, "Ground forces")
  missionCommands.addCommandForCoalition(BLUE, "Nearest company: attack", m, each(" attacks.", nil, 1, function(c) ahead(c, 4500) end))
  missionCommands.addCommandForCoalition(BLUE, "Nearest company: hold", m, each(" stops and holds.", nil, 1, function(c) trigger.action.groupStopMoving(c.g) end))
  missionCommands.addCommandForCoalition(BLUE, "Nearest company: fall back", m, each(" pulls back.", nil, 1, function(c) ahead(c, -4000) end))
  missionCommands.addCommandForCoalition(BLUE, "Everybody near me: attack", m, each(" attack.", 14000, 4, function(c) ahead(c, 4500) end))
  missionCommands.addCommandForCoalition(BLUE, "Nearest company: go to my F10 mark", m, function() safe(function() local p = mark(); if not p then say("Put a mark on the F10 map first."); return end local L = near(p, "", nil); if L[1] then move(L[1], p.x, p.z, L[1].d > 6000 and "On Road" or "Off Road"); say(nm(L[1].n) .. " is on the way to your mark.") end end) end)
  missionCommands.addCommandForCoalition(BLUE, "Artillery: fire at my F10 mark", m, function() safe(function() local p = mark(); if not p then say("Put a mark on the F10 map first."); return end local L = near(p, "arty", 21000); if #L == 0 then say("No battery reaches that mark."); return end for i = 1, math.min(2, #L) do L[i].g:getController():pushTask({ id = "FireAtPoint", params = { point = { x = p.x, y = p.z }, x = p.x, y = p.z, radius = 120, zoneRadius = 120, expendQty = 24, expendQtyEnabled = true } }) end say("Fire mission on your mark. First shells in about a minute.") end) end)
end)

-- ---------- AI flights: endless fuel if you want it, and home after some time
safe(function()
  if C.endless and C.me then local u = Unit.getByName(C.me); local g = u and u:getGroup(); if g then for _, w in ipairs(g:getUnits()) do if w:getName() ~= C.me and not (w.getPlayerName and w:getPlayerName()) then w:getController():setCommand({ id = "SetUnlimitedFuel", params = { value = true } }) end end end end
  if not C.home or #C.home == 0 then return end
  local up = {}
  timer.scheduleFunction(function(_, t) safe(function()
    for _, q in ipairs(C.home) do if not q.done then local g = Group.getByName(q[1]); local u = g and g:isExist() and g:getUnits()
      if u and u[1] and u[1]:isActive() and u[1]:inAir() then up[q[1]] = up[q[1]] or (t - q[8])
        if t - up[q[1]] > q[2] then q.done = true
          local p = u[1]:getPoint(); local function wp(x, y, alt, v) return { x = x, y = y, alt = alt, alt_type = "BARO", type = "Turning Point", action = "Turning Point", speed = v, speed_locked = true, ETA = 0, ETA_locked = false, name = "", task = { id = "ComboTask", params = { tasks = {} } } } end
          local a, b = wp(p.x, p.z, p.y, q[7]), wp(q[3], q[4], 0, 110); b.type = "Land"; b.action = "Landing"; if q[5] > 0 then b.airdromeId = q[5] elseif q[9] then b.helipadId = q[9]; b.linkUnit = q[9] end
          g:getController():setTask({ id = "Mission", params = { airborne = true, route = { points = { a, b } } } }); out("HOME|" .. q[1])
        end end end end
  end) return t + 20 end, nil, timer.getTime() + 40)
end)

-- ---------- RED radars: quiet until somebody comes close, and they duck when a HARM is in the air
if C.iads then
  for _, s in ipairs(C.sams) do H.sam[s[1]] = { n = s[1], r = s[2], quiet = 0 } end
  timer.scheduleFunction(function(_, t)
    safe(function()
      local P = {}; for _, cat in ipairs({ Group.Category.AIRPLANE, Group.Category.HELICOPTER }) do for _, g in ipairs(coalition.getGroups(BLUE, cat)) do for _, u in ipairs(g:getUnits() or {}) do if u:isExist() and u:inAir() then P[#P + 1] = u:getPoint() end end end end
      for _, s in pairs(H.sam) do local g = Group.getByName(s.n); local u = g and g:getUnits(); if u and u[1] then local p, near = u[1]:getPoint(), 1e9; for _, q in ipairs(P) do local d = math.sqrt((p.x - q.x) ^ 2 + (p.z - q.z) ^ 2); if d < near then near = d end end
        local on = near < s.r * 1.25 and t > s.quiet; if on ~= s.on then s.on = on; g:enableEmission(on); g:getController():setOption(AI.Option.Ground.id.ALARM_STATE, on and AI.Option.Ground.val.ALARM_STATE.RED or AI.Option.Ground.val.ALARM_STATE.GREEN) end end end
    end)
    return t + 15
  end, nil, timer.getTime() + 5)
end

-- ---------- everybody starts hot on the runway, one flight after the other. The next one appears when the runway is free
do
  local busy = {}
  local function free(q)
    for _, side in ipairs({ BLUE, RED }) do for _, cat in ipairs({ Group.Category.AIRPLANE, Group.Category.HELICOPTER }) do for _, g in ipairs(coalition.getGroups(side, cat)) do for _, u in ipairs(g:getUnits() or {}) do
      if u:isExist() and u:isActive() then local p = u:getPoint(); local x, y = q.x, q.y
        if q.cv then local s = Unit.getByName(C.cv); if s then local c = s:getPoint(); x, y = c.x, c.z end end
        local dx, dz = p.x - x, p.z - y; local a, b = dx * math.cos(q.h) + dz * math.sin(q.h), -dx * math.sin(q.h) + dz * math.cos(q.h)
        if math.abs(a) < q.l and math.abs(b) < (q.cv and 60 or 45) and p.y - land.getHeight({ x = p.x, y = p.z }) < 35 then return false end end
    end end end end
    return true
  end
  timer.scheduleFunction(function(_, t)
    safe(function()
      local now = timer.getTime()
      for i, q in ipairs(C.queue) do if not q.done and now >= q.t + 20 and now >= (busy[q.b] or 0) then
        if free(q) then q.done = true; local g = Group.getByName(q.n); if g then trigger.action.activateGroup(g) end end
        busy[q.b] = now + (q.done and 75 or 12)
      end end
    end)
    return t + 5
  end, nil, timer.getTime() + 10)
end

-- ---------- first words
timer.scheduleFunction(function() safe(function() say(C.hello, 30) end) end, nil, timer.getTime() + 8)
`;
})(globalThis.DCG);
