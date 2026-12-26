# Loads every mission with pydcs (the library DCS Liberation uses) and checks what could go wrong in DCS.
import sys,glob,zipfile,math,collections
import dcs, dcs.lua
from dcs import mission
import dcs.task as TK
TK.wrappedactions['ActivateACLS']=TK.ActivateACLSCommand # pydcs knows it but forgot it in this list
bad=0
for f in sorted(glob.glob(sys.argv[1]+"/*.miz")):
    m=mission.Mission(); 
    try: st=m.load_file(f)
    except Exception as e: print("FAILED",f,e); bad+=1; continue
    msgs=[str(s) for s in (st or [])]
    U=collections.Counter(); ids=collections.Counter(); gids=collections.Counter(); names=collections.Counter(); park=collections.Counter(); pl=0; wet=0; pos=[]
    for cn,co in m.coalition.items():
        for c in co.countries.values():
            for cat in("plane_group","helicopter_group","vehicle_group","ship_group","static_group"):
                for g in getattr(c,cat):
                    gids[g.id]+=1; names[str(g.name)]+=1
                    for u in g.units:
                        ids[u.id]+=1; names["u:"+str(u.name)]+=1; U[cat]+=1
                        if cat in("plane_group","helicopter_group"):
                            if str(u.skill).endswith("Player") or str(u.skill).endswith("Client"): pl+=1
                            ps=getattr(u,"parking",None); ad=g.points[0].airdrome_id
                            if ps is not None and ad: park[(ad,ps)]+=1
                        if cat=="vehicle_group": pos.append((round(u.position.x,1),round(u.position.y,1)))
    d=lambda c:[k for k,v in c.items() if v>1]
    z=zipfile.ZipFile(f); assert z.testzip() is None
    print(f.split("/")[-1],dict(U),"players",pl,"| double unit ids",len(d(ids)),"group ids",len(d(gids)),"names",d(names)[:3],"parking",d(park),"same spot",len(pos)-len(set(pos)),"| messages",msgs[:3])
    if pl!=1 or d(ids) or d(gids) or d(names) or d(park): bad+=1
print("problems:",bad)
