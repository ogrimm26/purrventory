"""Coat recolouring for the cat sprites (used by build_cats.py).

The sheet's cat is ginger. Each coat maps the orange fur, by lightness, onto its own ramp of six tones
(outline, stripes, base, two lighter tones, pale inner ears and muzzle). Irises and the flower's centre are
pale yellow too and are kept; so are the flower, eyes, mouth and props. The purple scarf (and the purple
props: hat, hood, bowl, cushion, yarn, book) is turned to the coat's own colour.

Tuxedo is the midnight coat with white for the lightest tones (chest, muzzle). Calico and siamese are
approximations: the sheet has no patches or darker points, so calico is white with orange stripes and
siamese is cream with cocoa stripes and outline.
"""
import cv2, numpy as np
hexc=lambda h: np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)  # RGB
# ginger anchors, darkest → lightest
GINGER=['#f16416','#f9781b','#fd9328','#fba33f','#f9b45e','#fdda70']
COATS={
 'ginger':  dict(ramp=None, scarf=None),
 'grey':    dict(ramp=['#626781','#868ca6','#aab0c8','#b9bdd2','#cdd0e0','#e6e7f0'], scarf=88),
 'midnight':dict(ramp=['#101016','#1f1f27','#2f2f39','#383843','#464652','#5a5a66'], scarf=176),
 'tuxedo':  dict(ramp=['#101016','#1f1f27','#2f2f39','#383843','#f2f2f5','#fafafc'], scarf=176),
 'calico':  dict(ramp=['#b58c72','#f59a3c','#fbf6ef','#fcf8f2','#fdfaf6','#fffdf9'], scarf=114),
 'siamese': dict(ramp=['#6e5546','#a8907d','#f3e6d3','#f6ecdd','#f9f2e7','#fdf8f0'], scarf=104),
 'cream':   dict(ramp=['#d5a467','#e9c18c','#f5d9b0','#f7e0be','#faead0','#fff5e5'], scarf=168),
 'lilac':   dict(ramp=['#9278cc','#ab96de','#c3b2ea','#ccbdee','#d9cff4','#ebe5fa'], scarf=52),
 'peach':   dict(ramp=['#e08469','#ee9d84','#f7b8a2','#f9c3b0','#fbd2c3','#fee4da'], scarf=78),
}
def _L(rgb): return cv2.cvtColor(np.array(rgb,np.float32).reshape(-1,1,3)/255,cv2.COLOR_RGB2Lab)[:,0,0]
G_L=_L([hexc(h) for h in GINGER])
def recolour(rgba, coat, window=None, scale=1.0, pale_below=None):
    """rgba: uint8 BGRA. Fur (orange family) is remapped by lightness onto the coat's ramp; pale yellow fur
    (inner ears, muzzle) joins the ramp's top, but irises (pale yellow beside a black pupil) are kept.
    The purple scarf and props are hue-rotated per coat. Flower, eyes, mouth and other props stay."""
    c=COATS[coat]
    if c['ramp'] is None: return rgba.copy()
    bgr=rgba[...,:3]; a=rgba[...,3]
    hsv=cv2.cvtColor(bgr,cv2.COLOR_BGR2HSV).astype(np.int32); H,S,V=hsv[...,0],hsv[...,1],hsv[...,2]
    vis=a>0
    # only the cat itself: the largest opaque piece (a lightbulb or a ball beside it is not fur)
    nA,labA,stA,_=cv2.connectedComponentsWithStats((a>40).astype(np.uint8),8)
    if nA>2:
        big=1+int(np.argmax(stA[1:,cv2.CC_STAT_AREA])); main=cv2.dilate((labA==big).astype(np.uint8),np.ones((3,3),np.uint8))>0
        vis=vis&main
    vis_all=a>0
    if window is not None:  # fractions (x0,y0,x1,y1): fur only inside, e.g. the face in a box's opening
        h,w=a.shape; x0,y0,x1,y1=window; win=np.zeros_like(vis); win[int(y0*h):int(y1*h),int(x0*w):int(x1*w)]=True
    else: win=np.ones_like(vis)
    fur=vis&win&(H>=5)&(H<=21)&(S>=135)&(V>=170)
    pale=vis&win&(H>=21)&(H<=31)&(S>=100)&(V>=215)
    dark=(V<70)&vis
    # irises: pale components touching a pupil
    n,lab=cv2.connectedComponents(pale.astype(np.uint8),connectivity=8)
    near=cv2.dilate(dark.astype(np.uint8),np.ones((5,5),np.uint8))>0
    iris=np.zeros_like(pale)
    white=vis&(S<45)&(V>215)
    # pupils: solid dark blobs (not thin mouth or brow lines)
    nd,labd,std,_=cv2.connectedComponentsWithStats(dark.astype(np.uint8),8)
    pup=np.zeros_like(dark)
    for j in range(1,nd):
        x,y,w,h,ar=std[j]
        if ar>=14*scale*scale and ar/(w*h)>0.45 and min(w,h)>=3*scale: pup|=labd==j
    dpup=cv2.distanceTransform((~pup).astype(np.uint8),cv2.DIST_L2,3) if pup.any() else np.full(dark.shape,1e9,np.float32)
    # the flower: white petals filled in (holes closed), so its centre lies inside
    nw,labw,stw,_=cv2.connectedComponentsWithStats(white.astype(np.uint8),8)
    flower=np.zeros(white.shape,np.uint8)
    for j in range(1,nw):
        if stw[j,cv2.CC_STAT_AREA]>=30*scale*scale: flower|=(labw==j).astype(np.uint8)
    if flower.any():
        cnts,_=cv2.findContours(flower,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(flower,cnts,-1,1,thickness=cv2.FILLED)
    for j in range(1,n):
        comp=lab==j; ys,xs=np.nonzero(comp)
        if flower[int(ys.mean()),int(xs.mean())]: iris|=comp; continue  # the flower's centre
        box=dark[ys.min():ys.max()+1,xs.min():xs.max()+1]
        kk=int(round(5*scale)) | 1
        ring=(cv2.dilate(comp.astype(np.uint8),np.ones((kk,kk),np.uint8))>0)&~comp
        if box.sum()>=6*scale*scale and (near&comp).any():          # an eye: pale around a pupil, no further
            iris|=comp&(dpup<=4.5*scale)
        elif ring.sum() and white[ring].mean()>0.6: iris|=comp     # the flower's centre: ringed by petals
    pale=pale&~iris
    if pale_below is not None: pale[int(pale_below*pale.shape[0]):]=False
    # pale fur must touch orange fur; the flower's centre (ringed by white petals) and the lightbulb do not
    n2,lab2=cv2.connectedComponents(pale.astype(np.uint8),connectivity=8)
    if n2>1:
        fz=cv2.dilate(fur.astype(np.uint8),np.ones((5,5),np.uint8))>0
        ok=np.unique(lab2[fz&pale]); ok=ok[ok>0]; pale=np.isin(lab2,ok)
    # edge and blended pixels next to fur: orange-ish hue, weaker saturation (anti-aliasing, soft alpha)
    near_fur=cv2.dilate((fur|pale).astype(np.uint8),np.ones((5,5),np.uint8))>0
    ext=vis&win&near_fur&~iris&(H>=2)&(H<=24)&(S>=45)&~(V<70)
    if pale_below is not None: ext[int(pale_below*ext.shape[0]):]=False
    fur=fur|ext
    out=bgr.astype(np.float32).copy()
    m=(fur|pale)&~(flower>0)  # nothing inside the flower changes (a faint centre can read as fur)
    if m.any():
        L=cv2.cvtColor(bgr.astype(np.float32)/255,cv2.COLOR_BGR2Lab)[...,0][m]
        L=np.where(pale[m],np.maximum(L,G_L[-1]),L)
        ramp=np.array([hexc(h) for h in c['ramp']])  # RGB
        cols=np.stack([np.interp(L,G_L,ramp[:,k]) for k in range(3)],-1)
        out[m]=cols[:,::-1]
    sc=vis_all&(H>=138)&(H<=178)&(S>=55)
    if sc.any() and c['scarf'] is not None:
        h2=hsv.copy(); h2[...,0]=np.where(sc,(c['scarf']+(H-163))%180,H)
        rot=cv2.cvtColor(h2.astype(np.uint8),cv2.COLOR_HSV2BGR).astype(np.float32)
        out[sc]=rot[sc]
    return np.dstack([np.clip(out,0,255).astype(np.uint8),a])

# fur windows for sprites where a prop shares the fur's colours (sheet sprite index → fractions)
WINDOWS={70:(8/101,14/74,78/101,38/74), 71:(0,0,80/97,74/97)}
PALE_BELOW={71:0.5}
