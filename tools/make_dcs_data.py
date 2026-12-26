# Collects what a DCS mission file needs (aircraft defaults, loadouts, statics, empty mission) with pydcs and the DCS Retribution loadout files.
# Writes app/js/dcs/templates.js and app/js/dcs/loadouts.js.  Run: python -I make_dcs_data.py
import json,re,sys,zipfile,os,tempfile
import dcs, dcs.lua
from dcs import mission,planes,helicopters,vehicles,ships,statics,countries
from dcs.mapping import Point
import dcs.terrain as DT
from dcs.weapons_data import weapon_ids
OUT="/home/claude/live/app/js/dcs/"; PAY="/home/claude/refs/retribution/repo/resources/customized_payloads/"
AI="F-16C_50 FA-18C_hornet F-14B F-15C F-15ESE A-10C_2 AV8BNA F-4E-45MC B-1B B-52H AH-64D_BLK_II UH-60A C-17A E-3A KC-135 KC135MPRS|MQ-9 Reaper|Su-27 Su-30 MiG-29S MiG-29A MiG-31 MiG-25PD MiG-23MLD MiG-21Bis Su-34 Su-24M Su-25 Su-17M4 F-14A-135-GR F-5E-3 Mirage-F1EQ J-11A JF-17 Tu-22M3 Tu-95MS Tu-160 Mi-24P Ka-50_3 IL-76MD A-50 IL-78M"
AI=[x for p in AI.split("|") for x in ([p] if "Reaper" in p else p.split())]
# modules a player may own and fly instead of the planned jet
EX="M-2000C Mirage-F1EE AJS37 F-100D F-86F_FC MB-339A C-101CC SA342L UH-1H OH58D A-10A F-14A-135-GR Su-25T CH-47Fbl1".split()
PLAYER="F-16C_50 FA-18C_hornet F-14B F-14A-135-GR F-15C F-15ESE A-10C_2 A-10A AV8BNA F-4E-45MC F-5E-3 AH-64D_BLK_II OH58D UH-1H M-2000C Mirage-F1EE AJS37 F-100D F-86F_FC MB-339A C-101CC JF-17 MiG-21Bis MiG-29A Ka-50_3 Mi-24P SA342L CH-47Fbl1".split()
allp={**planes.plane_map,**helicopters.helicopter_map}
miss=[t for t in AI+EX+PLAYER if t not in allp]; print("not in pydcs:",miss)
types=[t for t in dict.fromkeys(AI+EX+PLAYER) if t in allp]
m=mission.Mission(DT.Syria()); usa=m.country("USA"); f=tempfile.mktemp(suffix=".miz"); U={}
for t in types:
    c=allp[t]; g=(m.flight_group_inflight(usa,t,c,Point(200000,0,m.terrain),5000,group_size=1)); u=g.units[0]; d=u.dict()
    for k in ("x","y","unitId","name","alt","alt_type","heading","psi","speed","skill","onboard_num","callsign","livery_id"): d.pop(k,None)
    d["payload"].pop("pylons",None); dl=d.pop("datalinks",None)
    info=dict(u=d,heli=int(c.helicopter),fuel=c.fuel_max,freq=g.frequency,len=round(c.length,1),wid=round(c.width,1),tanker=int(getattr(c,"tacan",False) and "KC" in t))
    pr=getattr(c,"panel_radio",None)
    if t in PLAYER and pr: info["radio"]=pr
    ch=getattr(c,"Liveries",None)
    U[t]=info
def lua(o):
    if isinstance(o,dict): return {str(k):lua(v) for k,v in o.items()}
    if isinstance(o,(list,tuple)): return [lua(x) for x in o]
    return o
# loadouts for every kind of mission
WANT=dict(CAP=["Retribution BARCAP","Retribution TARCAP","CAP"],SWEEP=["Retribution Fighter Sweep","Retribution BARCAP","CAP"],ESC=["Retribution Escort","Retribution BARCAP","CAP"],INT=["Retribution BARCAP","CAP"],SEAD=["Retribution SEAD","SEAD"],DEAD=["Retribution DEAD","SEAD","STRIKE"],STR=["Retribution Strike","STRIKE"],OCA=["Retribution OCA/Runway","RUNWAY_ATTACK","Retribution Strike","STRIKE"],CAS=["Retribution CAS","CAS"],BAI=["Retribution BAI","Retribution CAS","CAS"],SHIP=["Retribution Anti-ship","ANTISHIP"])
FILE={"MiG-21Bis":"MiG-21bis","UH-60A":None,"C-17A":None,"MiG-29A":"MiG-29A","A-10A":"A-10A"}
L={}; W={}; bad=set()
def wid(c):
    if c not in weapon_ids: bad.add(c); return None
    if c not in W: W[c]=len(W)
    return W[c]
for t in types:
    fn=FILE.get(t,t)
    p=PAY+(fn or "")+".lua"
    if not fn or not os.path.exists(p): continue
    s=open(p,encoding="utf-8",errors="ignore").read()
    try: d=dcs.lua.loads(s.replace("local unitPayloads","unitPayloads",1).split("return unitPayloads")[0])["unitPayloads"]
    except Exception as e: print("cannot read",t,e); continue
    by={}
    for q in (d["payloads"].values() if isinstance(d["payloads"],dict) else d["payloads"]):
        by.setdefault(q["name"],{int(z["num"]):z["CLSID"] for z in (q["pylons"].values() if isinstance(q["pylons"],dict) else q["pylons"])})
    r={}
    for k,ns in WANT.items():
        for n in ns:
            if n in by:
                e={str(a):wid(c) for a,c in sorted(by[n].items())}; r[k]={a:b for a,b in e.items() if b is not None}; break
    L[t]=r
# what fits on each pylon of the player's aircraft
P={}
SKIP=re.compile(r"CATM|Training|CAP-9|\bTGM|Smoke ?winder|practice|BDU-33|BDU-45|Mk-82 Practice|LUU|White smoke|Red smoke|smoke pod",re.I)
for t in PLAYER:
    if t not in allp: continue
    c=allp[t]; r={}
    for k in dir(c):
        q=re.match(r"Pylon(\d+)$",k)
        if not q: continue
        cl=getattr(c,k); ids=[]
        for a in vars(cl).values():
            if isinstance(a,tuple) and len(a)==2 and isinstance(a[1],dict) and not SKIP.search(a[1]["name"]):
                i=wid(a[1]["clsid"]); 
                if i is not None and i not in ids: ids.append(i)
        r[q.group(1)]=ids
    P[t]=dict(sorted(r.items(),key=lambda x:int(x[0])))
# a laser guided bomb needs a targeting pod on the same jet, and the Hornet always carries the ATFLIR
LASER=re.compile(r"GBU-(10|12|16|24|27|28)\b|Paveway|LGB|Laser|AGM-65E|AGM-65L|KAB-500L|KAB-1500L|BGL|BLG",re.I); NOTL=re.compile(r"TGP|Targeting|LITENING|LANTIRN|pod|JDAM|AIM-|Kh-25MR|rocket|APKWS|Hydra|LAU-131|LAU-68",re.I)
POD=re.compile(r"ATFLIR|LITENING|LANTIRN|Advanced Targeting Pod|Sniper|WMD7|WMD-7|PAVE SPIKE|AVQ|Targeting Pod|ATLIS|Damocles|TGP",re.I); NOPOD=re.compile(r"HARM|HTS|TER|JAM|AAQ-13|Navigation",re.I)
BUILTIN={"AH-64D_BLK_II","OH58D","Ka-50_3","Mi-24P","SA342L","Su-25","Su-24M","Su-34","Su-30","Su-25T","Su-17M4","Tu-22M3","F-15ESE_"} # these have a laser of their own
nm=lambda i: weapon_ids[list(W)[i]]["name"]
def pods(t):
    c=allp[t]; o=[]
    for k in dir(c):
        q=re.match(r"Pylon(\d+)$",k)
        if not q: continue
        for a in vars(getattr(c,k)).values():
            if isinstance(a,tuple) and len(a)==2 and isinstance(a[1],dict) and POD.search(a[1]["name"]) and not NOPOD.search(a[1]["name"]): o.append((q.group(1),a[1]["clsid"],a[1]["name"]))
    return o
PREF={"F-16C_50":["Sniper","Advanced Targeting","LITENING"],"FA-18C_hornet":["ATFLIR"],"A-10C_2":["LITENING","Advanced Targeting"],"AV8BNA":["LITENING"],"F-14B":["LANTIRN"],"F-15ESE":["AAQ-14","LANTIRN","Advanced Targeting","Sniper"],"F-4E-45MC":["PAVE SPIKE","AVQ"],"JF-17":["WMD"]}
log=[]
for t,r in L.items():
    ps=pods(t) if t in allp else []
    for tk,e in r.items():
        names={k:nm(v) for k,v in e.items()}; las=[k for k,n in names.items() if LASER.search(n) and not NOTL.search(n)]; has=[k for k,n in names.items() if POD.search(n) and not NOPOD.search(n)]
        if t=="FA-18C_hornet":
            i=wid("{AN_ASQ_228}"); 
            for k in has: e.pop(k,None)
            e["5"]=i; log.append((t,tk,"ATFLIR on 5")); continue
        if las and not has and ps:
            best=None
            for w in PREF.get(t,[""]):
                best=next(((st,c,n) for st,c,n in ps if w.lower() in n.lower() and st not in las),None)
                if best: break
            best=best or next(((st,c,n) for st,c,n in ps if st not in las),None)
            if best: e[best[0]]=wid(best[1]); log.append((t,tk,"pod "+best[2]+" on "+best[0]))
        elif las and not has and t not in BUILTIN:
            for k in las: e.pop(k); 
            log.append((t,tk,"no pod possible, laser bombs removed"))
for x in log: print("  ",*x)
WL=[None]*len(W)
for c,i in W.items(): WL[i]=[c,weapon_ids[c]["name"],round(weapon_ids[c]["weight"] or 0)]
print("unknown weapon ids left out:",len(bad),"weapons",len(WL),"loadout types",len(L),"no loadouts:",[t for t in types if t not in L])
# buildings for strategic sites
F,WH=statics.Fortification,statics.Warehouse
ST=dict(tank=[WH.Tank,WH.Tank_2,WH.Tank_3],bunker=[WH._Ammunition_depot],hall=[F.Workshop_A,F.Tech_hangar_A,F.Tech_combine],shed=[WH.Warehouse,F.Hangar_B],office=[F.Barracks_2,F.Military_staff],stack=[F.Chemical_tank_A,F.Water_tower_A],cool=[F.Boiler_house_A],yard=[F.Container_red_1,F.Container_brown,F.Container_white],pump=[F.Pump_station],mast=[F.Comms_tower_M],dish=[F.TV_tower],rig=[F.Oil_platform],cmd=[F._Command_Center])
S={}
for k,v in ST.items(): S[k]=[dict(type=c.id,shape=c.shape_name,cat=c.category,rate=c.rate) for c in v]
print({k:[x["type"] for x in v] for k,v in S.items()})
# skeleton
m2=mission.Mission(DT.Syria()); m2.save(f); z=zipfile.ZipFile(f); M=dcs.lua.loads(z.read("mission").decode())["mission"]; O=dcs.lua.loads(z.read("options").decode())["options"]; WHS=dcs.lua.loads(z.read("warehouses").decode())["warehouses"]
sk={k:lua(v) for k,v in M.items() if k not in("coalition","usedModules")}
CO={"USA":2,"NATO":2}
names={c.name:c.id for c in countries.country_dict.values()} if hasattr(countries,"country_dict") else {}
print({n:names.get(n) for n in ("USA","Russia","Syria","Iran","Iraq","China","Combined Joint Task Forces Blue","Combined Joint Task Forces Red")})
AP={}
for n,cl in dict(Syria=DT.Syria,Caucasus=DT.Caucasus,PersianGulf=DT.PersianGulf,SinaiMap=DT.Sinai,Iraq=DT.Iraq,Kola=DT.Kola,GermanyCW=DT.GermanyColdWar).items(): te=cl(); AP[n]=dict(name=te.name,ids=sorted(a.id for a in te.airports.values()))
print({k:(v["name"],len(v["ids"])) for k,v in AP.items()})
A1=lua(list(WHS["airports"].values())[0])
json_=lambda o:json.dumps(o,separators=(",",":"),ensure_ascii=False)
open(OUT+"templates.js","w").write("// Made by tools/make_dcs_data.py from pydcs (LGPL v3). Defaults of a DCS mission file: aircraft, statics, empty mission, airports.\n(function (G) {\n  G.DCS = {\n    unit: "+json_(U).replace("},\"","},\n      \"")+",\n    stat: "+json_(S)+",\n    skel: "+json_(sk)+",\n    options: "+json_(lua(O))+",\n    airport: "+json_(A1)+",\n    maps: "+json_(AP)+",\n    country: "+json_({k:names.get(k) for k in ("USA","Russia","Syria","Iran","Iraq","China")})+",\n    player: "+json_([t for t in PLAYER if t in allp])+",\n  };\n})(globalThis.DCG);\n")
open(OUT+"loadouts.js","w").write("// Made by tools/make_dcs_data.py. Weapons: [DCS id, name, weight kg]. Ready loadouts per aircraft and mission: pylon -> weapon number.\n// Loadouts come from DCS Retribution (LGPL v3), what fits where from pydcs.\n(function (G) {\n  G.WEAPON = "+json_(WL).replace("],[","],\n    [")+";\n  G.LOAD = "+json_(L).replace("}},\"","}},\n    \"")+";\n  G.PYLON = "+json_(P).replace("]},\"","]},\n    \"")+";\n})(globalThis.DCG);\n")
print({n:os.path.getsize(OUT+n) for n in("templates.js","loadouts.js")})
