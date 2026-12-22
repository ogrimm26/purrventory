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
LASH={'midnight':'#85859a','tuxedo':'#85859a'}  # closed-eye and mouth lines on the black coats (flat drawings)
G_L=_L([hexc(h) for h in GINGER])
# Base fur (Lab) of the first sheet, and of each of the second sheets (sprites 100+). The second sheets' orange is
# lighter and yellower, just at the step of the ramps where a tuxedo turns white, so its paper grain came out as
# grey blotches; and the ginger cat changed colour between sheets.
BASE_1 = (70.5, 34.3, 68.7)
BASE_2 = {range(100, 120): (74.0, 25.4, 70.8), range(120, 131): (71.6, 31.2, 70.0), range(131, 132): (71.8, 31.0, 70.0),
          range(140, 150): (73.1, 27.8, 69.8)}

# how far each second sheet's scarf is from the turn sheet's (= the first sheet's) purple, Lab
SCARF_SHIFT = {range(120, 132): (8.5, -4.0, 6.0), range(140, 150): (3.8, -7.0, -1.0)}


def match_sheet(src, i, where=None):
    """Bring a second-sheet sprite's fur and scarf to the first sheet's colours (BGRA → BGRA). Of the fur, only the base tone moves, by a
    smooth curve over lightness: outlines and stripes (darker) and inner ears and irises (paler) stay as drawn, and
    the grain around the base tone is flattened. `where`: mask to stay inside (the cat in a picture with a box)."""
    base = next((b for r, b in BASE_2.items() if i in r), None)
    if base is None:
        return src
    hsv = cv2.cvtColor(src[..., :3], cv2.COLOR_BGR2HSV).astype(int)
    m = (src[..., 3] > 0) & (hsv[..., 0] >= 3) & (hsv[..., 0] <= 28) & (hsv[..., 1] >= 60)
    if where is not None:
        m &= where
    lab = cv2.cvtColor(src[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2Lab)
    L = lab[..., 0]
    g, k = 1.6, 0.4  # grain within ±g of the base shrinks to ±g·k
    w = np.interp(L, [60, base[0] - g, base[0] + g, 81], [0, 1, 1, 0])
    new = np.dstack([np.interp(L, [0, 60, base[0] - g, base[0] + g, 81, 100], [0, 60, BASE_1[0] - g * k, BASE_1[0] + g * k, 81, 100]),
                     lab[..., 1] + w * (BASE_1[1] - base[1]), lab[..., 2] + w * (BASE_1[2] - base[2])]).astype(np.float32)
    out = src.copy()
    out[m, :3] = np.clip(cv2.cvtColor(new, cv2.COLOR_Lab2BGR)[m] * 255 + 0.5, 0, 255).astype(np.uint8)
    d = next((v for r, v in SCARF_SHIFT.items() if i in r), None)
    if d is not None:
        sc = (src[..., 3] > 0) & (hsv[..., 0] >= 138) & (hsv[..., 0] <= 179) & (hsv[..., 1] >= 55)
        out[sc, :3] = np.clip(cv2.cvtColor(lab + np.float32(d), cv2.COLOR_Lab2BGR)[sc] * 255 + 0.5, 0, 255).astype(np.uint8)
    return out


def recolour(rgba, coat, window=None, scale=1.0, pale_below=None, margin=0, flat=False):
    """rgba: uint8 BGRA. Fur (orange family) is remapped by lightness onto the coat's ramp; pale yellow fur
    (inner ears, muzzle) joins the ramp's top, but irises (pale yellow beside a black pupil) are kept.
    The purple scarf and props are hue-rotated per coat. Flower, eyes, mouth and other props stay.
    `flat`: a second-sheet drawing, whose eyes are wider and stand clear of any other pale fur."""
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
        h,w=a.shape; h-=2*margin; w-=2*margin; x0,y0,x1,y1=window; win=np.zeros_like(vis)
        win[margin+int(y0*h):margin+int(y1*h),margin+int(x0*w):margin+int(x1*w)]=True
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
        if flat:  # only eyes touch the dark of a pupil (or of a half-closed lid); the other pale fur is the ear's
            if (near&comp).any() and max(np.ptp(xs),np.ptp(ys))<=24*scale: iris|=comp
            continue
        box=dark[ys.min():ys.max()+1,xs.min():xs.max()+1]
        kk=int(round(5*scale)) | 1
        ring=(cv2.dilate(comp.astype(np.uint8),np.ones((kk,kk),np.uint8))>0)&~comp
        if (box.sum()>=6*scale*scale and (near&comp).any()) or (dpup[comp]<=1.5*scale).sum()>=4*scale:          # an eye: pale around a pupil, no further
            iris|=comp&(dpup<=8*scale)
        elif ring.sum() and white[ring].mean()>0.6: iris|=comp     # the flower's centre: ringed by petals
    pale=pale&~iris
    if pale_below is not None: pale[margin+int(pale_below*(pale.shape[0]-2*margin)):]=False
    # pale fur must touch orange fur; the flower's centre (ringed by white petals) and the lightbulb do not
    n2,lab2=cv2.connectedComponents(pale.astype(np.uint8),connectivity=8)
    if n2>1:
        fz=cv2.dilate(fur.astype(np.uint8),np.ones((5,5),np.uint8))>0
        ok=np.unique(lab2[fz&pale]); ok=ok[ok>0]; pale=np.isin(lab2,ok)
    # edge and blended pixels next to fur: orange-ish hue, weaker saturation (anti-aliasing, soft alpha)
    near_fur=cv2.dilate((fur|pale).astype(np.uint8),np.ones((5,5),np.uint8))>0
    ext=vis&win&near_fur&~iris&(H>=2)&(H<=24)&(S>=45)&~(V<70)
    if pale_below is not None: ext[margin+int(pale_below*(ext.shape[0]-2*margin)):]=False
    fur=fur|ext
    body=cv2.morphologyEx((a>128).astype(np.uint8),cv2.MORPH_OPEN,np.ones((13,13),np.uint8))>0  # without the whiskers
    if flat: fur|=vis&win&(H<=24)&(S>=90)&(V>=70)&~iris&~pale&body  # flat drawings: whatever else is orange is fur too
    out=bgr.astype(np.float32).copy()
    m=(fur|pale)&~(flower>0)  # nothing inside the flower changes (a faint centre can read as fur)
    if flat:
        whisker=vis_all&~(cv2.dilate(body.astype(np.uint8),np.ones((5,5),np.uint8))>0)&~(flower>0)
        m&=~whisker; vis_all=vis_all&~whisker
    if m.any():
        L=cv2.cvtColor(bgr.astype(np.float32)/255,cv2.COLOR_BGR2Lab)[...,0][m]
        L=np.where(pale[m],np.maximum(L,G_L[-1]),L)
        if flat:
            # the inner ear is the one large pale patch; other light specks (beside lines and pupils) are not pale
            # fur, and the base fur is one tone: its grain would straddle two ramp colours (blotches)
            light=((fur|pale)&~iris&(cv2.cvtColor(bgr.astype(np.float32)/255,cv2.COLOR_BGR2Lab)[...,0]>75.5)).astype(np.uint8)
            n3,lab3,st3,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(light,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)),connectivity=8)
            ear=np.isin(lab3,[j for j in range(1,n3) if st3[j,4]>=9*scale*scale])
            by_ear=cv2.dilate(ear.astype(np.uint8),np.ones((9,9),np.uint8))>0
            L=np.interp(L,[0,62,68.8,72,81,100],[0,62,G_L[2],G_L[2],81,100])
            L=np.where(ear[m],np.maximum(L,G_L[4]),np.where(by_ear[m],L,np.minimum(L,G_L[2])))
        ramp=np.array([hexc(h) for h in c['ramp']])  # RGB
        cols=np.stack([np.interp(L,G_L,ramp[:,k]) for k in range(3)],-1)
        out[m]=cols[:,::-1]
    sc=vis_all&(H>=138)&(H<=178)&(S>=55)
    if sc.any() and c['scarf'] is not None:
        h2=hsv.copy(); h2[...,0]=np.where(sc,(c['scarf']+(0 if flat else H-163))%180,H)  # flat drawings: one hue
        rot=cv2.cvtColor(h2.astype(np.uint8),cv2.COLOR_HSV2BGR).astype(np.float32)
        out[sc]=rot[sc]
    if flat:
        # whiskers: one neutral grey (some were drawn brownish, or tinted by the cheek they start from)
        out[whisker]=np.clip(V[whisker],150,200)[:,None]*np.array([.93,.96,1.0],np.float32)
        if coat in LASH:  # closed eyes and the mouth, black on black otherwise
            lines=[j for j in range(1,nd) if max(std[j,2],std[j,3])>=5*scale]  # not the nose, a dot
            thin=dark&~pup&body&np.isin(labd,lines)&~(cv2.dilate(pup.astype(np.uint8),np.ones((7,7),np.uint8))>0)
            out[thin]=hexc(LASH[coat])[::-1]
    cls=np.zeros(a.shape,np.uint8); cls[m]=1; cls[sc&(c['scarf'] is not None)]=2
    drawn=out
    out=_soften(bgr.astype(np.float32),out,cls,a,scale,0.0 if flat else 0.5)
    if flat: out[whisker]=drawn[whisker]
    return np.dstack([np.clip(out,0,255).astype(np.uint8),a])


def _nearest(mask):
    """Distance to, and coordinates of, the nearest True pixel of mask."""
    d,lab=cv2.distanceTransformWithLabels((~mask).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.nonzero(mask)
    ly=np.zeros(lab.max()+1,np.int32); lx=np.zeros(lab.max()+1,np.int32)
    ly[1:len(ys)+1]=ys; lx[1:len(xs)+1]=xs
    return d,ly[lab],lx[lab]


def _soften(orig,hard,cls,a,scale,keep=0.5):
    """Blend at class borders instead of switching per pixel. A border pixel is a mix of two neighbouring
    pure colours (say orange fur and the purple scarf, or fur and the dark outline); find the mix and rebuild
    it from the same two colours after recolouring. Edge pixels against transparency take their nearest
    pure colour, so no orange fringe is left around a recoloured cat. `keep`: how much of what the mix does not
    explain is kept (texture in the painted sheet; only odd tints in the flat drawings)."""
    if not (cls>0).any(): return hard
    vis=a>0
    k=np.ones((3,3),np.uint8)
    pure=[]
    for c in range(3):
        pc=(cls==c)&(a>200)
        pc=cv2.erode(pc.astype(np.uint8),k)>0
        pure.append(pc)
    anyp=pure[0]|pure[1]|pure[2]
    border=vis&~anyp
    if not border.any(): return hard
    R=4.0*scale+1
    cand=[]
    for c in range(3):
        if not pure[c].any(): cand.append(None); continue
        d,ny,nx=_nearest(pure[c]); cand.append((d,ny,nx))
    by,bx=np.nonzero(border)
    P=orig[by,bx]
    best_err=np.full(len(by),1e18,np.float32); best=hard[by,bx].copy()
    opts=[c for c in range(3) if cand[c] is not None]
    # pairs (and singles) of nearby classes
    for i,c1 in enumerate(opts):
        d1,y1,x1=cand[c1]; ok1=d1[by,bx]<=R
        O1=orig[y1[by,bx],x1[by,bx]]; R1=hard[y1[by,bx],x1[by,bx]]
        # single: only for pixels against transparency
        e=np.where(ok1&(a[by,bx]<230),((P-O1)**2).sum(1)*0.25,1e18)
        upd=e<best_err; best_err[upd]=e[upd]; best[upd]=R1[upd]+0*(P-O1)[upd]
        for c2 in opts[i+1:]:
            d2,y2,x2=cand[c2]; ok=ok1&(d2[by,bx]<=R)
            O2=orig[y2[by,bx],x2[by,bx]]; R2=hard[y2[by,bx],x2[by,bx]]
            v=O1-O2; vv=np.maximum((v*v).sum(1),1.0)
            al=np.clip(((P-O2)*v).sum(1)/vv,0,1)[:,None]
            res=P-(al*O1+(1-al)*O2)
            e=np.where(ok,(res**2).sum(1),1e18)
            upd=e<best_err; best_err[upd]=e[upd]
            best[upd]=(al*R1+(1-al)*R2)[upd]+keep*res[upd]
    # pixels with no nearby pure colours keep the hard result
    out=hard.copy(); out[by,bx]=best
    return out

# fur windows for sprites where a prop shares the fur's colours (sheet sprite index → fractions)
WINDOWS={70:(8/101,14/74,78/101,38/74), 71:(0,0,80/97,74/97)}
PALE_BELOW={71:0.5}


# ---- definition: an ink line and a light rim around every cat ------------------------------------------
# The drawings' own edges are soft and close in colour to the fur (orange on a peach card disappears), so
# each cat gets a crisp ink outline in a deep shade of its coat and, outside that, a thin cream rim. The ink
# defines the shape on light backgrounds; the rim keeps dark coats readable on dark ones (night mode).
INK = {
    'ginger': '#9a3f0c', 'grey': '#3a3e52', 'midnight': '#09090d', 'tuxedo': '#09090d', 'calico': '#6e4a35',
    'siamese': '#4a3427', 'cream': '#8c6236', 'lilac': '#54417f', 'peach': '#a24c34',
}
RIM = '#fffaf1'


def define(rgba, coat, scale=3.0, ink_w=1.45, rim_w=1.0, sharpen=0.55):
    """Ink line `ink_w` and rim `rim_w` wide (sheet pixels; × `scale` here), plus a light unsharp mask.
    Distances are measured on a 4× supersampled, smoothed silhouette, so the lines come out round and
    anti-aliased instead of stepped."""
    a = rgba[..., 3].astype(np.float32) / 255
    S = 4
    a4 = cv2.resize(a, None, fx=S, fy=S, interpolation=cv2.INTER_CUBIC)
    a4 = cv2.GaussianBlur(a4, (0, 0), 0.6 * S)
    # the outline follows the body, not hairline details (whiskers stay plain, drawn over it)
    k = int(round(2.2 * scale * S)) | 1
    body4 = cv2.morphologyEx((a4 > 0.5).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0
    d_out4 = cv2.distanceTransform((~body4).astype(np.uint8), cv2.DIST_L2, cv2.DIST_MASK_PRECISE) / S
    d_in4 = cv2.distanceTransform(body4.astype(np.uint8), cv2.DIST_L2, cv2.DIST_MASK_PRECISE) / S
    wi, wr = ink_w * scale, rim_w * scale
    # coverage per supersample, then averaged down: smooth edges
    ink4 = ((d_out4 > 0) & (d_out4 <= wi)).astype(np.float32)
    rim4 = ((d_out4 > 0) & (d_out4 <= wi + wr)).astype(np.float32)
    # the drawing's outermost pixels are pale (white paper bleeding into its anti-aliasing): the ink covers them
    edge4 = (body4 & (d_in4 <= 0.75 * scale)).astype(np.float32) + 0.45 * (body4 & (d_in4 > 0.75 * scale) & (d_in4 <= 1.15 * scale)).astype(np.float32)
    body4f = body4.astype(np.float32)
    down = lambda m: cv2.resize(m, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_AREA)
    ink_a, rim_a, edge, body_f = down(ink4), down(rim4) * 0.9, down(edge4), down(body4f)
    hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32)  # BGR
    ink, rim = hexc(INK.get(coat, '#3a2a20')), hexc(RIM)
    col = rgba[..., :3].astype(np.float32)
    if sharpen:
        blur = cv2.GaussianBlur(col, (0, 0), 0.45 * scale)
        col = np.clip(col + sharpen * (col - blur), 0, 255)
    # the drawing, its edge band darkened towards the ink
    # edge is a fraction of the whole pixel; within the body's share of it, it's edge/body
    e = np.clip(edge / np.maximum(body_f, 1e-3), 0, 1)[..., None]
    col = ink * e + col * (1 - e)
    # under it: the ink band, and the rim band beyond it (coverages of disjoint rings, so they add)
    rim_only = np.clip(rim_a - 0.9 * ink_a, 0, 1)  # rim_a already carries the rim's 0.9 opacity
    out_a = np.clip(ink_a + rim_only, 0, 1)
    out_c = (ink * ink_a[..., None] + rim * rim_only[..., None]) / np.maximum(out_a, 1e-4)[..., None]
    # the drawing's own alpha, filled solid inside the (smoothed) body so no background shows at the seam
    # the drawing shows inside the smoothed body; outside it only hairline details (whiskers) — its own soft,
    # light-tinged fringe would otherwise show as a broken pale line inside the ink
    m = (a > 0.25).astype(np.uint8)
    kk = int(round(2.2 * scale)) | 1
    thin = (m > 0) & ~(cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kk, kk))) > 0)
    hair = a * thin
    A = np.maximum(body_f, hair)[..., None]
    # body, ink and rim cover disjoint parts of each pixel, so their coverages add (an "over" would leave a
    # see-through seam along the edge)
    o = np.minimum(out_a[..., None], 1 - np.minimum(body_f[..., None], 1))
    o = np.maximum(o, out_a[..., None] * (1 - A))
    fa = np.clip(A + o, 0, 1)
    fc = (col * A + out_c * o) / np.maximum(A + o, 1e-4)
    return np.dstack([np.clip(fc, 0, 255), np.clip(fa[..., 0] * 255, 0, 255)]).astype(np.uint8)


def whisker_mask(src, scale=3.0):
    """Thin grey whisker strokes in a source frame (BGRA, before recolouring), as a 0..1 weight.
    `define` darkens the drawing's edge band and lays the ink line over it, which cuts whiskers that cross the
    cheek's outline into dashes and leaves grey specks on the line; laying these strokes back on top keeps them
    whole, as drawn."""
    hsv = cv2.cvtColor(src[..., :3], cv2.COLOR_BGR2HSV).astype(int)
    g = ((src[..., 3] > 40) & (hsv[..., 1] < 60) & (hsv[..., 2] > 110) & (hsv[..., 2] < 215)).astype(np.uint8)
    kk = int(round(2.6 * scale)) | 1
    g = g & (1 - cv2.morphologyEx(g, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kk, kk))))
    n, lab, st, _ = cv2.connectedComponentsWithStats(g, connectivity=8)
    keep = np.zeros(n, bool)
    for j in range(1, n):
        area, L = st[j, 4], max(st[j, 2], st[j, 3])
        # a stroke: long and thin, and grey on average (a pale edge of the scarf or the box is not)
        keep[j] = area >= 4 * scale and L >= 4 * scale and area <= 2.6 * scale * L and hsv[..., 1][lab == j].mean() < 40
    m = keep[lab].astype(np.float32)
    return np.clip(cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)), (0, 0), 0.7), 0, 1)


def over(top, weight, bottom):
    """Lay `top` (BGRA) over `bottom` (BGRA) with extra opacity `weight` (0..1), premultiplied."""
    ta = top[..., 3:4].astype(np.float32) / 255 * weight[..., None]
    ba = bottom[..., 3:4].astype(np.float32) / 255
    oa = ta + ba * (1 - ta)
    oc = (top[..., :3].astype(np.float32) * ta + bottom[..., :3].astype(np.float32) * ba * (1 - ta)) / np.maximum(oa, 1e-4)
    return np.dstack([np.clip(oc, 0, 255), np.clip(oa[..., 0] * 255, 0, 255)]).astype(np.uint8)


# first-sheet sprites whose flower was cut out with see-through petals (white on the sheet's white paper)
SEE_THROUGH = {20, 48, 50, 59}


def fill_petals(src):
    """Paint the see-through holes enclosed by the flower white again."""
    a = src[..., 3]
    n, lab, st, _ = cv2.connectedComponentsWithStats((a < 250).astype(np.uint8), connectivity=4)
    h, w = a.shape
    hole = np.isin(lab, [j for j in range(1, n) if st[j, 0] > 0 and st[j, 1] > 0 and st[j, 0] + st[j, 2] < w and st[j, 1] + st[j, 3] < h
                         and st[j, 1] + st[j, 3] < 0.6 * h])
    A = a[..., None].astype(np.float32) / 255
    white = np.dstack([src[..., :3] * A + 254 * (1 - A), np.full(a.shape, 255.0)]).astype(np.uint8)
    return np.where(hole[..., None], white, src)


def drop_shadow(src):
    """Remove a grey ground shadow drawn under the paws: low-saturation pixels in the bottom eighth of the
    drawing that have no fur above them in their column. (The ink line is drawn afterwards, so the bottom edge
    comes out smooth.)"""
    a = src[..., 3]
    hsv = cv2.cvtColor(src[..., :3], cv2.COLOR_BGR2HSV).astype(int)
    ys = np.nonzero(a > 128)[0]
    if not len(ys):
        return src
    y0, y1 = ys.min(), ys.max()
    band = np.zeros(a.shape, bool)
    band[int(y1 - 0.12 * (y1 - y0)):, :] = True
    grey = (a > 0) & (hsv[..., 1] < 70) & (hsv[..., 2] > 100) & (hsv[..., 2] < 240)
    fur = (a > 128) & (hsv[..., 1] >= 70)
    rows = np.arange(a.shape[0])[:, None]
    lowest = np.where(fur.any(0), a.shape[0] - 1 - np.argmax(fur[::-1], 0), -1)  # lowest fur pixel per column
    below = rows >= (lowest[None, :] - 2)
    out = src.copy()
    out[grey & band & below, 3] = 0
    return out
