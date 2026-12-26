# Draws the program icon and packs it with the version text into rsrc_windows_amd64.syso, which Go links into the .exe by itself.
# python tools/make_icon.py
import struct, io, math
from PIL import Image, ImageDraw
S=1024; im=Image.new("RGBA",(S,S),(0,0,0,0)); d=ImageDraw.Draw(im); m=Image.new("L",(S,S),0); ImageDraw.Draw(m).rounded_rectangle((28,28,S-28,S-28),190,fill=255)
bg=Image.new("RGBA",(S,S),(23,36,46,255)); g=ImageDraw.Draw(bg)
curve=[(x, 610+120*math.sin(x/S*5.2+.5)-x*.16) for x in range(-20,S+40,8)]
g.polygon(curve+[(S+40,S+40),(-40,S+40)],fill=(112,34,30,255)); g.polygon(curve+[(S+40,-40),(-40,-40)],fill=(26,66,104,255))
for k in range(1,6): g.line((k*S/6,0,k*S/6,S),fill=(255,255,255,20),width=4); g.line((0,k*S/6,S,k*S/6),fill=(255,255,255,20),width=4)
g.line([(x,y+17) for x,y in curve],fill=(238,70,54,255),width=36); g.line([(x,y-17) for x,y in curve],fill=(63,155,238,255),width=36); g.line(curve,fill=(255,250,235,255),width=12)
# a jet from above
P=[0,-1,.07,-.8,.1,-.38,.2,-.22,.66,.2,.66,.36,.2,.3,.17,.52,.4,.74,.4,.86,.1,.78,.06,.92]; pts=[(P[i],P[i+1]) for i in range(0,len(P),2)]; pts=pts+[(-x,y) for x,y in reversed(pts)]; a=math.radians(38); R=390
q=[(S*.5+(x*math.cos(a)-y*math.sin(a))*R, S*.47+(x*math.sin(a)+y*math.cos(a))*R) for x,y in pts]; g.polygon([(x+20,y+26) for x,y in q],fill=(8,14,18,120)); g.polygon(q,fill=(244,248,250,255))
im.paste(bg,(0,0),m); ImageDraw.Draw(im).rounded_rectangle((28,28,S-28,S-28),190,outline=(120,160,185,255),width=10)
im.resize((256,256),Image.LANCZOS).save("app/img/icon.png")
def dib(n): # classic icon picture: 32 bit, bottom up, with an empty mask
    a=im.resize((n,n),Image.LANCZOS).convert("RGBA"); px=a.tobytes("raw","BGRA"); rows=b"".join(px[y*n*4:(y+1)*n*4] for y in range(n-1,-1,-1)); mask=b"\0"*(((n+31)//32*4)*n)
    return struct.pack("<IiiHHIIiiII",40,n,n*2,1,32,0,len(rows)+len(mask),0,0,0,0)+rows+mask
def png(n): b=io.BytesIO(); im.resize((n,n),Image.LANCZOS).save(b,"PNG"); return b.getvalue()
sizes=[16,20,24,32,40,48,64,256]; icons=[png(n) if n==256 else dib(n) for n in sizes]
group=struct.pack("<HHH",0,1,len(sizes))+b"".join(struct.pack("<BBBBHHIH",n%256,n%256,0,0,1,32,len(b),i+1) for i,(n,b) in enumerate(zip(sizes,icons)))
# version text, shown in the file properties
def block(key,val=b"",kids=b"",typ=1,vlen=None):
    k=key.encode("utf-16le")+b"\0\0"; h=6+len(k); pad=-h%4; body=k+b"\0"*pad+val; 
    if kids: body+=b"\0"*(-(6+len(body))%4)+kids
    return struct.pack("<HHH",6+len(body),len(val)//(2 if typ else 1) if vlen is None else vlen,typ)+body
def join(L): 
    o=b""
    for b in L: o+=b"\0"*(-len(o)%4)+b
    return o
T={"FileDescription":"DCS Dynamic Campaign Engine","ProductName":"DCS Dynamic Campaign Engine","FileVersion":"1.0.0.0","ProductVersion":"1.0","OriginalFilename":"DCS Dynamic Campaign Engine.exe","LegalCopyright":"See docs/CREDITS.md"}
fixed=struct.pack("<13I",0xFEEF04BD,0x10000,0x10000,0,0x10000,0,0x3F,0,0x40004,1,0,0,0)
ver=block("VS_VERSION_INFO",fixed,join([block("StringFileInfo",kids=block("040904B0",kids=join([block(k,v.encode("utf-16le")+b"\0\0") for k,v in T.items()]))),block("VarFileInfo",kids=block("Translation",struct.pack("<HH",0x409,0x4B0),typ=0))]),typ=0,vlen=len(fixed))
man=b'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0"><trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo><application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings><dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness></windowsSettings></application></assembly>'''
tree=[(3,[(i+1,b) for i,b in enumerate(icons)]),(14,[(1,group)]),(16,[(1,ver)]),(24,[(1,man)])]
# resource section: three levels of folders, then the entries, then the data
ndir=1+len(tree)+sum(len(t[1]) for t in tree); nent=len(tree)+2*sum(len(t[1]) for t in tree); nleaf=sum(len(t[1]) for t in tree); dirs=ndir*16+nent*8; leaf=dirs; data=dirs+nleaf*16; data+=-data%16
out=bytearray(data); rel=[]; pos=0
def folder(at,ids): struct.pack_into("<IIHHHH",out,at,0,0,0,0,0,len(ids)); return at+16
at=folder(0,tree); nxt=16+8*len(tree); L2=[]
for i,(t,items) in enumerate(tree): struct.pack_into("<II",out,at+8*i,t,0x80000000|nxt); L2.append((nxt,items)); nxt+=16+8*len(items)
L3=[]
for p,items in L2:
    a2=folder(p,items)
    for i,(n,b) in enumerate(items): struct.pack_into("<II",out,a2+8*i,n,0x80000000|nxt); L3.append((nxt,b)); nxt+=24
for p,b in L3:
    a3=folder(p,[1]); struct.pack_into("<II",out,a3,0x409,leaf); o=len(out); out+=b; out+=b"\0"*(-len(out)%8); struct.pack_into("<IIII",out,leaf,o,len(b),0,0); rel.append(leaf); leaf+=16
raw=60; relp=raw+len(out); sym=relp+10*len(rel)
coff=struct.pack("<HHIIIHH",0x8664,1,0,sym,1,0,0)+struct.pack("<8sIIIIIIHHI",b".rsrc",0,0,len(out),raw,relp,0,len(rel),0,0x40000040)+bytes(out)+b"".join(struct.pack("<IIH",r,0,3) for r in rel)+struct.pack("<8sIhHBB",b".rsrc",0,1,0,3,0)+struct.pack("<I",4)
open("rsrc_windows_amd64.syso","wb").write(coff); print("icon and resources:",len(coff),"bytes")
