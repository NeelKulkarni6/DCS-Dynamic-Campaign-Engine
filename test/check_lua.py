# Runs the Lua files of the missions with a small fake of the DCS scripting engine.
import sys,glob,zipfile,lupa.lua51 as L
STUB='''
log={}; env={info=function(s) log[#log+1]=s end}
sched={}; now=0
timer={getTime=function() return now end,getAbsTime=function() return 40000+now end,scheduleFunction=function(f,a,t) sched[#sched+1]={f=f,a=a,t=t} return #sched end}
coalition={side={BLUE=2,RED=1,NEUTRAL=0},getGroups=function(s,c) return GR[s][c] or {} end,getPlayers=function() return {} end}
Group={Category={AIRPLANE=0,HELICOPTER=1,GROUND=2,SHIP=3},getByName=function(n) return GN[n] end}
Unit={getByName=function(n) return UN[n] end}
Spot={createLaser=function(u,o,p,c) laser=c return {setPoint=function() end,destroy=function() end} end,createInfraRed=function() return {setPoint=function() end,destroy=function() end} end}
smokes=0; texts={}
lines=0; removed=0; routes=0
life={ex=0,fl=0,fire=0,stop=0,ill=0,faf=0}
trigger={flareColor={Green=0,Red=1,White=2,Yellow=3},smokeColor={Red=1},action={explosion=function(p,w) assert(p.x and p.y and p.z and w<20) life.ex=life.ex+1 end,signalFlare=function(p,c,a) assert(p.z and c and a) life.fl=life.fl+1 end,illuminationBomb=function(p,w) assert(p.z and w) life.ill=life.ill+1 end,effectSmokeStop=function(n) assert(n) life.stop=life.stop+1 end,groupStopMoving=function(g) assert(g.n) stopped=(stopped or 0)+1 end,lineToAll=function(c,i,a,b,col,t,ro) assert(c==-1 and i and a.x and a.y and a.z and b.x and b.z and #col==4) lines=lines+1 end,removeMark=function(i) removed=removed+1 end,activateGroup=function(g) act=(act or 0)+1 end,effectSmokeBig=function(p,a,b) assert(p.x and p.y and p.z and a and b) smokes=smokes+1 end,outTextForCoalition=function(c,t,s) texts[#texts+1]=t end,smoke=function() end},smokeColor={Red=1}}
Object={Category={UNIT=1,STATIC=3}}
land={SurfaceType={LAND=1},getSurfaceType=function() return 1 end,getHeight=function() return 100 end,isVisible=function() return true end}
coord={LOtoLL=function(p) return 36.2,-35.5 end,LLtoMGRS=function() return {UTMZone="37S",MGRSDigraph="BA",Easting=12345,Northing=543} end}
menu={}; missionCommands={addSubMenuForCoalition=function(c,n) return n end,addCommandForCoalition=function(c,n,m,f) menu[#menu+1]={n,f} end}
AI={Option={Ground={id={ALARM_STATE=9},val={ALARM_STATE={RED=2,GREEN=1}}}}}
world={VolumeType={SPHERE=2},searchObjects=function(c,v,f) assert(v.params.point.x and v.params.radius) end,getMarkPanels=function() return {{idx=5,pos={x=1000,y=0,z=2000},coalition=2}} end,event={S_EVENT_SHOT=1,S_EVENT_TAKEOFF=3,S_EVENT_LAND=4,S_EVENT_CRASH=5,S_EVENT_EJECTION=6,S_EVENT_DEAD=8,S_EVENT_PILOT_DEAD=9,S_EVENT_MISSION_END=12,S_EVENT_KILL=28,S_EVENT_UNIT_LOST=30},addEventHandler=function(h) H=h end}
GR={[1]={},[2]={}}; GN={}; UN={}
function mku(n,x,z,g) local u={n=n,x=x,z=z,g=g,life=5}; function u:getName() return self.n end function u:getPoint() return {x=self.x,y=50,z=self.z} end function u:isExist() return true end function u:isActive() return true end function u:getLife() return self.life end function u:getDesc() return {displayName="T-72"} end function u:hasAttribute() return false end function u:getController() return g:getController() end function u:inAir() return true end function u:getGroup() return self.g end function u:getPlayerName() return "Viper" end UN[n]=u return u end
function mkg(n,s,c,us) local g={n=n}; g.u={} for i,q in ipairs(us) do g.u[i]=mku(q[1],q[2],q[3],g) end function g:getName() return self.n end function g:isExist() return true end function g:getUnits() return self.u end function g:enableEmission(b) self.em=b end function g:getController() return {pushTask=function(_,t) assert(t.id=='FireAtPoint' and t.params.point.x and t.params.point.y) life.faf=life.faf+1 end,setOption=function() end,setCommand=function(_,c) assert(c.id) cmds=(cmds or 0)+1 end,setTask=function(_,t) assert(t.params.route.points[2].x) routes=routes+1 end} end GN[n]=g GR[s][c]=GR[s][c] or {} table.insert(GR[s][c],g) return g end
'''
bad=0
for f in sorted(glob.glob(sys.argv[1]+"/*.miz")):
    z=zipfile.ZipFile(f); R=L.LuaRuntime(unpack_returned_tuples=True)
    for n in("mission","options","warehouses","l10n/DEFAULT/dictionary","l10n/DEFAULT/mapResource"): R.execute(z.read(n).decode())
    R.execute(STUB); R.execute(z.read("l10n/DEFAULT/DCG_config.lua").decode())
    R.execute('''
      local C=DCGCFG; for i,g in ipairs(C.groups) do mkg(g[1],g[5],2,{{g[1]..".0",C.smoke[1] and C.smoke[1][1]+i*50 or i,C.smoke[1] and C.smoke[1][2] or 0},{g[1]..".1",0,0}}) end
      for i,s in ipairs(C.sams) do mkg(s[1],1,2,{{s[1]..".0",100000,0}}) end
      for _,q in ipairs(C.queue) do mkg(q.n,2,0,{{q.n..'.0',q.x+90000,q.y}}) end; mkg(C.cvg,2,3,{{C.cv,5,5}}); for _,q in ipairs(C.pack or {}) do if not GN[q[1]] then mkg(q[1],2,0,{{q[1]..'.0',5000,9000}}) end end; if C.me then local v=C.front and C.front[1] and C.front[1][1] or {100,100}; mkg('MEG',2,0,{{C.me,v[1]+500,v[2]+500},{C.me..'w',v[1],v[2]}}) end
      if C.uav then mkg("uavg",2,0,{{C.uav,C.smoke[1] and C.smoke[1][1] or 0,C.smoke[1] and C.smoke[1][2] or 0}}) end
    ''')
    R.execute(z.read("l10n/DEFAULT/DCG_live.lua").decode())
    R.execute('''
      local C=DCGCFG
      for step=1,1500 do now=now+1; if step==200 then for i,g in ipairs(C.groups) do local q=GN[g[1]]; if q and g[4]==1 and g[5]==1 then for _,u in ipairs(q.u) do u.x=u.x+3000 end end end end local S=sched; sched={}; for _,q in ipairs(S) do if q.t<=now then local r=q.f(q.a,now); if type(r)=="number" then sched[#sched+1]={f=q.f,a=q.a,t=r} end else sched[#sched+1]=q end end end
      for _,m in ipairs(menu) do m[2]() end
      local C=DCGCFG; local g=GN[C.groups[1] and C.groups[1][1] or "uavg"]; H:onEvent({id=28,initiator=UN[C.uav],target=g.u[1],weapon_name="GBU-12"}); H:onEvent({id=8,initiator=g.u[1]}); if C.sams[1] then H:onEvent({id=1,initiator=UN[C.uav],weapon={getDesc=function() return {guidance=5} end,getTarget=function() return GN[C.sams[1][1]].u[1] end}}) end H:onEvent({id=12})
    ''')
    lg=[R.globals().log[i+1] for i in range(len(R.globals().log))]; err=[l for l in lg if "ERR" in l]
    print(f.split("/")[-1],"log lines",len(lg),"smoke",R.globals().smokes,"laser",R.globals().laser,"texts",len(R.globals().texts),"started",R.globals().act,"of",len(R.eval("DCGCFG.queue")),"lines",R.globals().lines,"redrawn",R.globals().removed,"routes",R.globals().routes,"life",dict(R.globals().life),"stopped",R.globals().stopped,"errors",err[:2]); bad+=len(err)
print(lg[0],"|",[l for l in lg if "KILL" in l or "DEAD" in l][:3],"|",lg[-1],"|",[l for l in lg if "STATE" in l][0][:160]); print(R.globals().texts[1],"//",R.globals().texts[2] if len(R.globals().texts)>1 else ""); print("problems:",bad)
