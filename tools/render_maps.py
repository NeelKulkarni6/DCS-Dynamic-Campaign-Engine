# Draws the three pictures of a map: f10 (height colors, roads), base (the same without roads, for zooming in) and sat (satellite look).
# python tools/render_maps.py Kola [f10] [sat]     needs the terrain data of dcs-docs (elevation.tif, landcover.tif, features.gpkg)
# Every map has its own colors: tan only where there is desert, green for Caucasus and Germany, cold green with snow for Kola.
import sys; sys.path.insert(0,"/home/claude/v2")
from helper import fill_nodata
import json,math,numpy as np,cv2,rasterio,pyproj,fiona,warnings; warnings.filterwarnings("ignore")
from rasterio.windows import Window
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
t=sys.argv[1]; what=sys.argv[2:] or ["f10","sat"]; W=1800; H=W*2//3; OUT="/home/claude/live/tools/map_pictures/"
LOOK={"GermanyCW":"green","Caucasus":"caucasus","Kola":"cold","Syria":"mild"}.get(t,"desert")
B="/home/claude/refs/dcs-docs/repo/docs/data/terrains/"; D=json.load(open(f"/home/claude/v2/data_{t}.json")); e0,n0,e1,n1=D["view"]; m=(e1-e0)/W
rng=np.random.default_rng(7)
def crop(path,scale=None,interp=cv2.INTER_AREA,fill=0,classes=None):
    with rasterio.open(path) as r:
        res=r.transform[0]; c0,r0=(e0-r.transform[2])/res,(r.transform[5]-n1)/res; w,h=(e1-e0)/res,(n1-n0)/res
        C0,R0=int(math.floor(c0)),int(math.floor(r0)); a=r.read(1,window=Window(C0,R0,int(w)+2,int(h)+2),boundless=True,fill_value=fill)
        return a,res,C0*res+r.transform[2],r.transform[5]-R0*res
def warp(a,res,x0,y1,interp,border=0):
    M=np.array([[m/res,0,(e0-x0)/res+.5*m/res-.5],[0,m/res,(y1-n1)/res+.5*m/res-.5]],np.float64)
    return cv2.warpAffine(a,M,(W,H),flags=interp|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_CONSTANT,borderValue=border)
if t=="Iraq":
    a=np.load("/home/claude/v2/iraq_pts.npy"); res=1000.; X0,Y1=a[:,1].min()-500,a[:,0].max()+500
    r=((Y1-a[:,0])/res).astype(int); c=((a[:,1]-X0)/res).astype(int); HH,WW=r.max()+1,c.max()+1
    z=np.zeros((HH,WW),np.float32); k=np.zeros((HH,WW),np.uint8); z[r,c]=a[:,2]; k[r,c]=1
    gap=(k==0).astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(gap,connectivity=8); ar=st[:,4].copy(); ar[0]=0; long=np.maximum(st[:,2],st[:,3]); keep=(ar>=14)&(long>=9); riv=(keep[lab]&(gap>0)).astype(np.uint8)
    zz=fill_nodata(z,k==0); rel=cv2.dilate(zz,np.ones((5,5),np.uint8))-cv2.erode(zz,np.ones((5,5),np.uint8)); riv=(riv&((rel<38)&(zz<330)).astype(np.uint8)); n,lab,st,_=cv2.connectedComponentsWithStats(riv,connectivity=8); ok2=(st[:,4]>=16); ok2[0]=False; riv=ok2[lab].astype(np.uint8); k3=(cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((2,2),np.uint8))==0).astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(k3,connectivity=8); ok3=st[:,4]>=14; ok3[0]=False; bigw=ok3[lab].astype(np.uint8); thin=((riv>0)&(cv2.dilate(bigw,np.ones((3,3),np.uint8))==0)).astype(np.float32)
    el=warp(zz,res,X0,Y1,cv2.INTER_CUBIC); wt=warp(cv2.GaussianBlur(bigw.astype(np.float32),(0,0),.6),res,X0,Y1,cv2.INTER_CUBIC); sea=np.clip((wt-.42)*6,0,1)
    thinw=np.clip(warp(cv2.GaussianBlur(thin,(0,0),.55),res,X0,Y1,cv2.INTER_CUBIC)*2.2,0,1); print("river cells",int(thin.sum()))
    g=warp(cv2.GaussianBlur(np.maximum(thin,0),(0,0),7),res,X0,Y1,cv2.INTER_LINEAR); veg=np.clip((g-.012)*13,0,1)*np.clip(1-(el-15)/330,0,1)*(1-np.clip((sea-.2)*2,0,1)); veg=cv2.GaussianBlur(veg.astype(np.float32),(0,0),3)
    north=np.linspace(1,0,H,dtype=np.float32)[:,None]; veg=np.clip(veg*.85+np.clip((el-350)/900,0,.3)*north,0,1); forest=veg*.35; field=veg*.85; town=np.zeros_like(el); valid=np.ones_like(el)
else:
    lc,res,X0,Y1=crop(B+t+"/landcover.tif"); q=m/res; ks=max(1,int(round(q)))|1
    def frac(cl):
        a=(np.isin(lc,cl)).astype(np.uint8)*255; a=cv2.blur(a,(ks,ks)) if ks>1 else a; return warp(a,res,X0,Y1,cv2.INTER_LINEAR).astype(np.float32)/255
    sea=frac((8,7,6)) if t not in("Kola",) else frac((8,7,6)); forest=frac((3,)); field=frac((2,)); town=frac((4,)); valid=(warp(((lc>0)*255).astype(np.uint8),res,X0,Y1,cv2.INTER_LINEAR)>120).astype(np.float32); del lc
    ev,er,ex,ey=crop(B+t+"/elevation.tif",fill=-32768); el=warp(fill_nodata(ev,ev<-9000),er,ex,ey,cv2.INTER_CUBIC)
el=np.maximum(el,0)
def soft(n,seed):
    q=np.random.default_rng(seed).normal(0,1,(H,W)).astype(np.float32); q=cv2.GaussianBlur(q,(0,0),n); return q/q.std()
if t=="Caucasus": # the height data ends before the picture does: mirror the last mountains
    x0=int(W*.9515); mk=np.zeros((H,W),np.float32); mk[int(H*.37):int(H*.76),x0:]=1; mk=np.maximum(cv2.GaussianBlur(mk,(0,0),5),0); mk[:,:x0-6]=0; mir=el.copy(); mir[:,x0:]=el[:,x0-1:x0-1-(W-x0):-1]; el=el*(1-mk)+mir*mk
if t in("GermanyCW","Kola"): # parts of these maps have no cover data at all: invent quiet woods and fields there
    d=cv2.GaussianBlur(forest+field+town,(0,0),16 if t=="GermanyCW" else 9); hole=np.clip((.09-d)/.06,0,1)*(1-np.clip(sea*2,0,1))
    if t=="Kola": z=np.zeros((H,W),np.float32); z[:int(H*.452),:int(W*.306)]=1; hole=cv2.GaussianBlur(z,(0,0),5)*(1-np.clip(sea*2,0,1))
    g1=soft(.8,3)*.62+soft(2.2,4)*.5+soft(7,9)*.35+soft(24,5)*.45; fringe=0
    if t=="Kola": # woods thin out slowly from the edge of the known area
        dy,dx=int(H*.452)-np.arange(H,dtype=np.float32)[:,None],int(W*.306)-np.arange(W,dtype=np.float32)[None,:]; fringe=2.6*np.clip(1-np.minimum(np.broadcast_to(dy,(H,W)),np.broadcast_to(dx,(H,W)))/150,0,1)
    wood=np.clip((g1-(.55 if t=="GermanyCW" else .3)+np.clip((el-220)/330,0,1.1)*(1 if t=="GermanyCW" else -1.7)+fringe)*2.2,0,1)*(1 if t=="GermanyCW" else np.clip(1-(el-430)/200,0,1)); field=field*(1-hole)+(np.clip(1-wood*1.3,0,1)*np.clip(.6+.4*soft(3,6),0,1)*hole*.85 if t=="GermanyCW" else 0); forest=forest*(1-hole)+wood*hole*.93
def shade(k,az=315):
    g=cv2.GaussianBlur(el,(0,0),1.1); gx=cv2.Sobel(g,cv2.CV_32F,1,0,ksize=3)/(8*m); gy=cv2.Sobel(g,cv2.CV_32F,0,1,ksize=3)/(8*m)
    nz=1/np.sqrt((gx*k)**2+(gy*k)**2+1); lx,ly,lz=-.55,-.55,.63; return (( -gx*k*lx - gy*k*ly + lz)*nz)
def ramp(x,stops):
    xs=[s[0] for s in stops]; return np.stack([np.interp(x,xs,[s[1][i] for s in stops]) for i in range(3)],-1).astype(np.float32)
def lines(img,layer,color,wd,minlen=0,alpha=1.0):
    if t=="Iraq": return img
    if layer not in fiona.listlayers(B+t+"/features.gpkg"): return img
    ov=img.copy()
    with fiona.open(B+t+"/features.gpkg",layer=layer) as f:
        tf=None
        crs=f.crs_wkt or ""; geo="GEOGCS" in crs[:20] or "GEOGCRS" in crs[:20]
        pj=pyproj.Proj(json.load(open(B+t+"/terrain.json"))["crs"]["proj4"])
        for r in f:
            if (r["properties"].get("length_m") or 0)<minlen: continue
            g=r["geometry"]; L=[g["coordinates"]] if g["type"]=="LineString" else g["coordinates"]
            for l in L:
                p=np.array(l,dtype=np.float64)[:,:2]
                if geo or abs(p).max()<400: x,y=pj(p[:,0],p[:,1]); p=np.stack([x,y],1)
                X=(p[:,0]-e0)/m; Y=(n1-p[:,1])/m
                if X.max()<0 or X.min()>W or Y.max()<0 or Y.min()>H: continue
                cv2.polylines(ov,[np.round(np.stack([X,Y],1)*16).astype(np.int32)],False,color,wd,cv2.LINE_AA,4)
    return cv2.addWeighted(ov,alpha,img,1-alpha,0) if alpha<1 else ov
kz=6.0 if t in("Iraq","GermanyCW","Kola") else 4.0; hs=shade(kz); hs=hs/ .63
# ---- F10 style: colors by height, with woods, fields and towns shining through
F10={ # height stops, color of woods and how strong, color of fields and how strong, land without data
 "desert":([(0,(226,205,140)),(120,(231,210,146)),(500,(212,180,112)),(1100,(181,144,86)),(1900,(150,115,68)),(3200,(205,192,176))],(96,120,70),.13,(206,204,130),0.0,(214,190,128)),
 "mild":([(0,(216,206,142)),(120,(224,208,146)),(500,(208,184,120)),(1100,(180,150,94)),(1900,(152,122,78)),(3200,(214,206,196))],(112,140,84),.55,(196,202,128),.42,(214,196,134)),
 "caucasus":([(0,(188,206,142)),(150,(190,206,138)),(500,(170,188,116)),(1100,(150,162,98)),(1800,(152,146,104)),(2500,(176,170,152)),(3000,(222,222,220)),(4200,(244,246,248))],(110,146,86),.55,(202,210,140),.35,(186,202,140)),
 "green":([(0,(196,212,154)),(80,(190,208,146)),(250,(176,196,130)),(500,(158,178,112)),(800,(140,158,100)),(1300,(150,150,116)),(2200,(206,206,200))],(112,148,92),.6,(206,216,152),.4,(192,208,150)),
 "cold":([(0,(174,194,150)),(120,(168,188,144)),(300,(160,176,136)),(500,(166,174,146)),(750,(190,194,180)),(1000,(220,224,222)),(1500,(240,243,246))],(104,138,98),.6,(186,202,150),.3,(170,190,148))}[LOOK]
def f10_picture(roads):
    st,fc,fw,pc,pw,none=F10; c=ramp(el,st); high=np.clip(1-(el-900)/900,0,1) if LOOK!="cold" else np.clip(1-(el-450)/400,0,1)
    for w_,cc in ((field*pw,pc),(forest*fw*(.35+.65*high),fc),(town*.55,(196,140,104) if LOOK in("desert","mild") else (204,164,140))): c=c*(1-w_[...,None])+np.array(cc,np.float32)*w_[...,None]
    c*=np.clip(.52+.48*hs,.55,1.22)[...,None]; near=cv2.GaussianBlur(1-sea,(0,0),14); sc=np.array([55,131,139] if LOOK!="cold" else [58,124,146],np.float32); s3=sc[None,None]*(1+.16*near[...,None])
    o=c*(1-sea[...,None])+s3*sea[...,None]
    if LOOK in("desert","mild","caucasus"): o=np.where(valid[...,None]>.5,o,np.array(none,np.float32))
    o=np.clip(o,0,255).astype(np.uint8)
    if t!="Iraq":
        rc=(142,48,38)
        if roads: o=lines(o,"rivers",(74,128,140),1,9000,.55); o=lines(o,"railways",(70,58,48),1,0,.45)
        o=lines(o,"borders",(92,84,120),2,0,.45)
        if roads: o=lines(o,"roads",rc,1,2500,.75 if LOOK in("desert","mild") else .62)
    else: o=np.clip(o*(1-.75*thinw[...,None])+np.array([64,130,140],np.float32)*(.75*thinw[...,None]),0,255).astype(np.uint8)
    return o
def save(a,n,size=None,q=80):
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8)); im=im.resize(size,Image.LANCZOS) if size else im; im.save(OUT+n+".jpg",quality=q,optimize=True); return im
near=cv2.GaussianBlur(1-sea,(0,0),14)
if "f10" in what:
    a=save(f10_picture(True),t+"_f10",None,80); save(f10_picture(False),t+"_base",(1200,800),82); a.resize((480,320),Image.LANCZOS).save("/home/claude/live/app/img/"+t+"_t.jpg",quality=80); print(t,"f10 and base done")
if "sat" not in what: sys.exit()
# ---- satellite style drawn from terrain data
dry=dict(Iraq=1,Kola=0,GermanyCW=0,Syria=.8,SinaiMap=1,PersianGulf=1,Caucasus=.25)[t]
base=ramp(el,[(0,(176,152,112)),(400,(163,138,101)),(1100,(142,120,91)),(2200,(122,108,90)),(3300,(196,192,190))]) if dry>.5 else ramp(el,[(0,(92,108,68)),(250,(96,108,72)),(450,(108,114,86)),(650,(134,136,118)),(850,(184,188,186)),(1200,(226,230,234)),(2000,(240,243,246))]) if t=="Kola" else ramp(el,[(0,(100,118,66)),(250,(96,112,62)),(700,(92,102,62)),(1300,(104,104,82)),(2600,(200,200,200))])
fo=np.array([44,66,42] if dry<.5 else [70,82,48],np.float32); fi=np.array([124,136,78] if dry<.5 else [112,116,66],np.float32); tw=np.array([140,132,122],np.float32)
no=cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),.8)*9+cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),5)*34
s=base; 
snow=np.clip((el-620)/300,0,1) if t=="Kola" else np.zeros_like(el)
for w,cc in ((field*.75,fi),(forest*.92*(1-.8*snow),fo),(town*.8,tw)): s=s*(1-w[...,None])+cc*w[...,None]
s=(s+no[...,None]*(1-sea[...,None])*.55)*np.clip(.45+.55*hs,.5,1.25)[...,None]
wc=np.array([34,78,96],np.float32); s=s*(1-sea[...,None])+(wc[None,None]*(1+.22*near[...,None]))*sea[...,None]; syn=np.clip(s,0,255)
if t=='Iraq': syn=syn*(1-.6*thinw[...,None])+np.array([44,82,92],np.float32)*(.6*thinw[...,None])
G=json.load(open("/home/claude/v2/sat_geo.json")).get(t)
if G:
    src={"Syria":"liberation/repo/resources/syria.gif","Caucasus":"liberation/repo/resources/caumap.gif","PersianGulf":"liberation/repo/resources/persiangulf.gif","SinaiMap":"retribution/repo/resources/sinai.gif"}[t]
    im=np.asarray(Image.open("/home/claude/refs/"+src).convert("RGB")); q=m/G["m_per_px"]
    if q>1.2: im=cv2.GaussianBlur(im,(0,0),q*.42)
    M=np.array([[q,0,(e0-G["west"])/G["m_per_px"]],[0,q,(G["north"]-n1)/G["m_per_px"]]]); M=(np.array(G["affine"])@np.vstack([M,[0,0,1]])) if G.get("affine") else M; fl=cv2.WARP_INVERSE_MAP
    r=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC|fl,borderMode=cv2.BORDER_CONSTANT,borderValue=0); mk=cv2.warpAffine(np.full(im.shape[:2],255,np.uint8),M,(W,H),flags=cv2.INTER_LINEAR|fl)
    mk=cv2.GaussianBlur(cv2.erode(cv2.copyMakeBorder(mk,60,60,60,60,cv2.BORDER_REPLICATE),np.ones((61,61),np.uint8)),(0,0),16)[60:-60,60:-60].astype(np.float32)/255; print("real picture covers",round(float(mk.mean()),3))
    R=r.astype(np.float32); land=sea<.05; psea=(R[...,2]>R[...,0]+22)&(R[...,1]>R[...,0]+10)&(mk>.9); real=land&(mk>.95)&~psea
    miss=cv2.morphologyEx((psea&(sea<.3)).astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); n,lab,st,_=cv2.connectedComponentsWithStats(miss); bigm=np.zeros(n,bool); bigm[1:]=st[1:,4]>900; miss=cv2.GaussianBlur(cv2.dilate((bigm[lab]&(miss>0)).astype(np.uint8),np.ones((7,7),np.uint8)).astype(np.float32),(0,0),1.5)
    scol=np.median(R[psea&(sea>.95)],0); a=syn.copy(); mu,sd=syn[real].mean(0),syn[real].std(0); mr,sr=R[real].mean(0),R[real].std(0); a=(syn-mu)/sd*np.minimum(sr,sd*1.05)+mr
    lk=np.clip(sea,0,1)[...,None]; a=np.clip(a,0,255)*(1-lk)+scol*lk; w=(mk*(1-miss))[...,None]; sat=R*w+a*(1-w); inl=(np.clip((sea-.35)*2,0,1)*(1-psea.astype(np.float32)))[...,None]*.8; sat=sat*(1-inl)+scol*inl; print("sea color",scol.round())
else: sat=syn
save(sat,t+"_sat",None,80)
print(t,W,H,"m per px",round(m))
