# Builds app/data/<Map>.js : ground cover, road network, rivers, towns, spare target sites, parking. Run: python make_map.py Syria
import sys,json,math,csv,base64,io,re,warnings; warnings.filterwarnings("ignore")
sys.path.insert(0,"/home/claude/v2")
import numpy as np, cv2, rasterio, pyproj, fiona
from rasterio.windows import Window
from PIL import Image
from shapely.geometry import LineString, Point, box, shape
from shapely.ops import unary_union, linemerge
from shapely.strtree import STRtree
from helper import fill_nodata
t=sys.argv[1]; NM=1852.0; B="/home/claude/refs/dcs-docs/repo/docs/data/terrains/"; BR="/home/claude/refs/briefingroom/repo/DatabaseJSON/Theaters/"
D=json.load(open(f"/home/claude/v2/data_{t}.json")); e0,n0,e1,n1=D["view"]; W=3600; m=(e1-e0)/W; H=int(round((n1-n0)/m))
import dcs.terrain as DT
from dcs.mapping import LatLng,Point as DP
TR={"Syria":DT.Syria,"Caucasus":DT.Caucasus,"PersianGulf":DT.PersianGulf,"SinaiMap":DT.Sinai,"Iraq":DT.Iraq,"Kola":DT.Kola,"GermanyCW":DT.GermanyColdWar}[t]()
pp=TR.projection_parameters; proj=dict(lon0=pp.central_meridian,fe=pp.false_easting,fn=pp.false_northing,k=pp.scale_factor)
def fwd(la,lo): p=DP.from_latlng(LatLng(la,lo),TR); return p.y,p.x
XY=lambda e,n:((e-e0)/NM,(n1-n)/NM)
# ---------- ground cover: 0 water 1 open 2 field 3 forest 4 town 5 steep 6 river
if t=="Iraq":
    a=np.load("/home/claude/v2/iraq_pts.npy"); res=1000.; X0,Y1=a[:,1].min()-500,a[:,0].max()+500; r=((Y1-a[:,0])/res).astype(int); c=((a[:,1]-X0)/res).astype(int); hh,ww=r.max()+1,c.max()+1
    z=np.zeros((hh,ww),np.float32); k=np.zeros((hh,ww),np.uint8); z[r,c]=a[:,2]; k[r,c]=1; el0=fill_nodata(z,k==0); k3=(cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((2,2),np.uint8))==0).astype(np.uint8)
    n,lab,st,_=cv2.connectedComponentsWithStats(k3,connectivity=8); ok=st[:,4]>=14; ok[0]=False; wat=ok[lab].astype(np.uint8)
    A=np.array([[m/res,0,(e0-X0)/res],[0,m/res,(Y1-n1)/res]]); wp=lambda q,i: cv2.warpAffine(q,A,(W,H),flags=i|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    el=wp(el0,cv2.INTER_LINEAR); w_=wp(cv2.GaussianBlur(wat.astype(np.float32),(0,0),.7),cv2.INTER_LINEAR); G=np.ones((H,W),np.uint8); G[w_>.45]=0
    ne="/home/claude/refs/ne/ne/geojson/"; bb=box(37,28,51,38.5); rv=[]
    for f in json.load(open(ne+"ne_10m_rivers_lake_centerlines.geojson"))["features"]:
        if f["geometry"] is None: continue
        g=shape(f["geometry"]).intersection(bb)
        for l in (getattr(g,"geoms",[g])):
            if l.geom_type=="LineString" and len(l.coords)>1: rv.append([fwd(y,x) for x,y in l.coords])
    rm=np.zeros((H,W),np.uint8)
    for l in rv: cv2.polylines(rm,[np.array([((e-e0)/m,(n1-n)/m) for e,n in l],np.int32)],False,1,2)
    fld=cv2.dilate(rm,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41))); G[(fld>0)&(G==1)&(el<320)]=2; G[(rm>0)&(G!=0)]=6
    pl=[]
    for f in json.load(open(ne+"ne_10m_populated_places_simple.geojson"))["features"]:
        x,y=f["geometry"]["coordinates"]
        if 37.5<x<50.5 and 28<y<38.2: e,n=fwd(y,x); pl.append((f["properties"]["name"],e,n,f["properties"]["pop_max"] or 5000))
    from scen import SC
    for sd in "BR":
        for L in SC["Iraq"][sd]["obj"].values():
            for nm,la,lo in L: e,n=fwd(la,lo); pl.append((nm,e,n,40000))
    for nm,e,n,p in pl: cv2.circle(G,(int((e-e0)/m),int((n1-n)/m)),max(3,int(min(26,(p**.5)/55))),4,-1)
    P=[(nm,e,n) for nm,e,n,p in pl]
    lines=[]
    for f in json.load(open(ne+"ne_10m_roads.geojson"))["features"]:
        if f["geometry"] is None: continue
        g=shape(f["geometry"])
        if not g.intersects(bb): continue
        for l in getattr(g,"geoms",[g]): lines.append(LineString([fwd(y,x) for x,y in l.coords]))
    rivers=rv
else:
    with rasterio.open(B+t+"/landcover.tif") as r:
        res=r.transform[0]; c0,r0=(e0-r.transform[2])/res,(r.transform[5]-n1)/res; C0,R0=int(math.floor(c0)),int(math.floor(r0)); w,h=int((e1-e0)/res)+3,int((n1-n0)/res)+3; lc=r.read(1,window=Window(C0,R0,w,h),boundless=True,fill_value=1); x0=C0*res+r.transform[2]; y1=r.transform[5]-R0*res
    A=np.array([[m/res,0,(e0-x0)/res+.5*m/res-.5],[0,m/res,(y1-n1)/res+.5*m/res-.5]]); l2=cv2.warpAffine(lc,A,(W,H),flags=cv2.INTER_NEAREST|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE); lut=np.array([1,1,2,3,4,1,6,0,0,1]+[1]*246,np.uint8); G=cv2.LUT(l2,lut)
    with rasterio.open(B+t+"/elevation.tif") as r: ev=r.read(1); er=r.transform[0]; ex,ey=r.transform[2],r.transform[5]
    ev=fill_nodata(ev,ev<-9000); A=np.array([[m/er,0,(e0-ex)/er],[0,m/er,(ey-n1)/er]]); el=cv2.warpAffine(ev,A,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    P=[(r["name"].strip("%"),float(r["z"]),float(r["x"])) for r in csv.DictReader(open(B+t+"/places.csv",encoding="utf-8"))]
    pj=pyproj.Proj(json.load(open(B+t+"/terrain.json"))["crs"]["proj4"])
    def layer(n):
        if n not in fiona.listlayers(B+t+"/features.gpkg"): return []
        out=[]
        with fiona.open(B+t+"/features.gpkg",layer=n) as f:
            for r in f:
                g=r["geometry"]; L=[g["coordinates"]] if g["type"]=="LineString" else g["coordinates"]
                for l in L:
                    q=np.array(l,float)[:,:2]
                    if abs(q).max()<400: x,y=pj(q[:,0],q[:,1]); q=np.stack([x,y],1)
                    out.append(q)
        return out
    lines=[LineString(q) for q in layer("roads") if len(q)>1]; rivers=layer("rivers")
gx=cv2.Sobel(cv2.GaussianBlur(el,(0,0),2),cv2.CV_32F,1,0)/(8*m); gy=cv2.Sobel(cv2.GaussianBlur(el,(0,0),2),cv2.CV_32F,0,1)/(8*m); steep=np.hypot(gx,gy)>.20; G[steep&((G==1)|(G==2))]=5
G=cv2.medianBlur(G,3) if t in("Kola","GermanyCW") else G
im=Image.fromarray(G,"P"); im.putpalette([c for i in range(16) for c in (i*16,)*3]); bio=io.BytesIO(); im.save(bio,"PNG",bits=4,optimize=True); mask=base64.b64encode(bio.getvalue()).decode()
es=cv2.resize(el,(900,int(H/4)),interpolation=cv2.INTER_AREA); eb=np.clip(es/16,0,255).astype(np.uint8); bio=io.BytesIO(); Image.fromarray(eb).save(bio,"PNG",optimize=True); elev=base64.b64encode(bio.getvalue()).decode()
# ---------- road network
V=box(e0-2000,n0-2000,e1+2000,n1+2000); L=[]
for l in lines:
    g=l.intersection(V)
    for q in getattr(g,"geoms",[g]):
        if q.geom_type=="LineString" and q.length>120: L.append(q.simplify(20))
tree=STRtree(L); add=[]
for i,l in enumerate(L):
    for q in (Point(l.coords[0]),Point(l.coords[-1])):
        best=None
        for j in tree.query(q.buffer(450)):
            if j==i: continue
            d=L[j].distance(q)
            if d<450 and (best is None or d<best[0]): best=(d,j)
        if best and best[0]>.5: p=L[best[1]].interpolate(L[best[1]].project(q)); add.append(LineString([q,p]))
U=unary_union(L+[a for a in add if a.length>.5]); U=linemerge(U) if U.geom_type!="LineString" else U; segs=[g for g in getattr(U,"geoms",[U])]
key=lambda c:(round(c[0]),round(c[1])); nid={}; nodes=[]; edges=[]
def node(c):
    k=key(c)
    if k not in nid: nid[k]=len(nodes); nodes.append(c)
    return nid[k]
for g in segs:
    if g.length<5: continue
    a,b=node(g.coords[0]),node(g.coords[-1]); edges.append([a,b,g])
# join separate pieces so that no part of the network is cut off
import collections
def comps():
    adj=collections.defaultdict(list); [ (adj[a].append(b),adj[b].append(a)) for a,b,_ in edges ]; seen=[-1]*len(nodes); c=0
    for i in range(len(nodes)):
        if seen[i]>=0: continue
        st=[i]; seen[i]=c
        while st:
            x=st.pop()
            for y in adj[x]:
                if seen[y]<0: seen[y]=c; st.append(y)
        c+=1
    return seen,c
def landline(p,q):
    n=max(2,int(math.dist(p,q)/200)); bad=0
    for i in range(n+1):
        x=int((p[0]+(q[0]-p[0])*i/n-e0)/m); y=int((n1-(p[1]+(q[1]-p[1])*i/n))/m)
        if 0<=x<W and 0<=y<H and G[y,x]==0: bad+=1
    return bad*200
for _ in range(400):
    s,c=comps(); cnt=collections.Counter(s); big=cnt.most_common(1)[0][0]
    if c<2: break
    N=np.array(nodes); S=np.array(s); I=np.where(S==big)[0]; O=np.where(S!=big)[0]; ln=collections.Counter()
    for a,b,g in edges: ln[s[a]]+=g.length
    best=None
    for o in O[::max(1,len(O)//600)]:
        d=np.hypot(*(N[I]-N[o]).T); j=int(d.argmin())
        if (best is None or d[j]<best[0]) and landline(nodes[o],nodes[I[j]])<900: best=(d[j],o,I[j])
    if not best or best[0]>26000: break
    edges.append([int(best[1]),int(best[2]),LineString([nodes[best[1]],nodes[best[2]]])])
# forest tracks that lead nowhere only cost memory
lim={"Kola":6500}.get(t,0)
for _ in range(3 if lim else 0):
    deg=collections.Counter(x for e in edges for x in e[:2]); edges=[e for e in edges if e[2].length>lim or (deg[e[0]]>1 and deg[e[1]]>1)]
s,c=comps(); ln=collections.Counter()
for a_,b_,g_ in edges: ln[s[a_]]+=g_.length
big=ln.most_common(1)[0][0]; keep=[e for e in edges if ln[s[e[0]]]>5000]; tot=sum(e[2].length for e in edges); kk=sum(e[2].length for e in keep)
U_=200 # units per nm: 9.26 m
def enc(c):
    p=[(round((x-e0)/NM*U_),round((n1-y)/NM*U_)) for x,y in c]; o=[p[0][0],p[0][1]]
    for a,b in zip(p,p[1:]): o+=[b[0]-a[0],b[1]-a[1]]
    return o
used=sorted({i for e in keep for i in e[:2]}); re_={o:i for i,o in enumerate(used)}
RN=[[round((nodes[i][0]-e0)/NM*U_),round((n1-nodes[i][1])/NM*U_)] for i in used]; RE=[[re_[a],re_[b],enc(g.simplify(28).coords)] for a,b,g in keep]
RV=[]
for q in rivers:
    l=LineString(q).intersection(V)
    for g in getattr(l,"geoms",[l]):
        if g.geom_type=="LineString" and g.length>(2500 if t!="Iraq" else 100): RV.append(enc(g.simplify(60).coords))
# ---------- towns with a size, from the built up area around the name
tw=(G==4).astype(np.float32); area=cv2.boxFilter(tw,-1,(int(5000/m)|1,)*2,normalize=False)*(m/1000)**2; T=[]; seen=[]
for nm,e,n in P:
    if re.search(r"SAA|Brigade|Academy|Racetrack|Training|tank training|Reservoir|Headquarter|Castle|Chemical|Chevaliers|Tower|Oper|Hotel|Trade Fair|Monument|Hauptbahnhof|kirche|turm|Dam$|Lighthouse|Racetrack|Regiment|United Arab|^Iran$|^Oman$|^Iraq$|Gaza|Strip",nm): continue
    x,y=int((e-e0)/m),int((n1-n)/m)
    if not(8<x<W-8 and 8<y<H-8): continue
    if any(abs(e-q[0])<1500 and abs(n-q[1])<1500 for q in seen): continue
    seen.append((e,n)); X,Y=XY(e,n); T.append([nm,round(X,2),round(Y,2),round(float(area[y,x]),1)])
T.sort(key=lambda q:-q[3])
# ---------- spare sites on open ground for later targets, SAM sites and staging areas
ok=((G==1)|(G==2)).astype(np.uint8); openg=cv2.erode(ok,np.ones((3,3) if m>220 else (5,5),np.uint8)); BS={s:[(b["e"],b["n"]) for b in D["sides"][s]["bases"]] for s in "BR"}; OB={s:[(b["e"],b["n"]) for b in D["sides"][s]["obj"]] for s in "BR"}; F=D["front"]; rng=np.random.default_rng(5)
def own(e,n):
    f=lambda s:sum(1/(math.hypot(e-q[0],n-q[1])+4000)**3 for q in BS[s]+OB[s]); return "B" if f("B")>f("R") else "R"
def spot(e,n,r0=700,r1=4200):
    c=[]
    for _ in range(260):
        a=rng.uniform(0,6.283); d=rng.uniform(r0,r1); x,y=e+math.cos(a)*d,n+math.sin(a)*d; i,j=int((n1-y)/m),int((x-e0)/m)
        if 0<=i<H and 0<=j<W and openg[i,j]: c.append((d,x,y))
    return min(c)[1:] if c else None
SP={"B":[],"R":[]}
for nm,X,Y,a in T:
    e,n=e0+X*NM,n1-Y*NM; s_=own(e,n); df=math.hypot(e-F[0],n-F[1])/NM
    if len(SP[s_])>=46 or df<13 or df>(210 if t in("Iraq","GermanyCW","Kola") else 160): continue
    allp=BS["B"]+BS["R"]+OB["B"]+OB["R"]+[(q[3],q[4]) for q in SP["B"]+SP["R"]]
    if any(math.hypot(e-q[0],n-q[1])<4.2*NM for q in allp): continue
    p=spot(e,n)
    if p: x,y=XY(*p); SP[s_].append([nm,round(x,2),round(y,2),p[0],p[1]])
# few towns on this map: use places along the roads, named after the next town
DIRS=["north","northeast","east","southeast","south","southwest","west","northwest"]
if min(len(SP["B"]),len(SP["R"]))<44:
    pts=[]
    for a_,b_,g_ in keep:
        for q in np.arange(3000,g_.length,9000): c_=g_.interpolate(q); pts.append((c_.x,c_.y))
    rng.shuffle(pts)
    for e,n in pts:
        s_=own(e,n); df=math.hypot(e-F[0],n-F[1])/NM
        if len(SP[s_])>=46 or df<13 or df>210: continue
        allp=BS["B"]+BS["R"]+OB["B"]+OB["R"]+[(q[3],q[4]) for q in SP["B"]+SP["R"]]
        if any(math.hypot(e-q[0],n-q[1])<4.2*NM for q in allp): continue
        p=spot(e,n)
        if not p: continue
        nt=min(T,key=lambda q:math.hypot(e0+q[1]*NM-p[0],n1-q[2]*NM-p[1])); dx,dy=p[0]-(e0+nt[1]*NM),p[1]-(n1-nt[2]*NM); km=math.hypot(dx,dy)/1000
        nm=nt[0] if km<4 else f"{DIRS[int(round(math.degrees(math.atan2(dx,dy))/45))%8]} of {nt[0]}"
        if any(q[0]==nm for q in SP[s_]): continue
        x,y=XY(*p); SP[s_].append([nm,round(x,2),round(y,2),p[0],p[1]])
for s_ in SP: SP[s_]=[q[:3] for q in SP[s_]]
# ---------- airfields: DCS id and parking
ap={a.name:a for a in TR.airports.values()}; AF={}
for s_ in "BR":
    for b in D["sides"][s_]["bases"]:
        a=ap.get(b["name"]) or next(x for k,x in ap.items() if k.lower().startswith(b["name"].lower()[:9])); sl=[]
        for p in a.parking_slots: sl.append([p.crossroad_idx,p.slot_name,round(p.position.x-b["n"]),round(p.position.y-b["e"]),int(bool(p.large)),int(bool(p.helicopter)),int(bool(p.airplanes)),round(p.width or 0),round(p.length or 0)])
        AF[b["name"]]=dict(id=a.id,x=round(b["n"]),y=round(b["e"]),p=sl[:140],rw=[[r.heading,r.name if hasattr(r,"name") else ""] for r in a.runways])
o=dict(w=round((e1-e0)/NM,3),h=round((n1-n0)/NM,3),e0=round(e0,1),n1=round(n1,1),proj=proj,mw=W,mh=H,rn=RN,re=RE,rv=RV,towns=T[:420],spare=SP,af=AF)
s_=json.dumps(o,separators=(",",":"),ensure_ascii=False); open(f"/home/claude/live/app/data/{t}.js","w").write(f'(window.MAPDATA=window.MAPDATA||{{}}).{t}={s_[:-1]},"mask":"data:image/png;base64,{mask}","elev":"data:image/png;base64,{elev}"}};\n')
cl={i:round(float((G==i).mean()),2) for i in range(7)}
print(f"{t}: {W}x{H} at {m:.0f} m | mask {len(mask)//1024} KB elev {len(elev)//1024} KB | road nodes {len(RN)} edges {len(RE)} {kk/1000:.0f} km in one network of {tot/1000:.0f} km ({kk/max(tot,1):.0%}) | rivers {len(RV)} | towns {len(T)} | spare B {len(SP['B'])} R {len(SP['R'])} | json {len(s_)//1024} KB | cover {cl}",flush=True)
