"""Builds public/fonts/LikhDengeHand.ttf: a single-stroke, slightly slanted school handwriting
(modelled on the notebook sample). Run: pip install fonttools shapely && python tools/make_font.py
Each glyph is a list of pen strokes. Edit the points below to change a letter."""
import math, os, random
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from shapely.geometry.polygon import orient
from shapely import affinity
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

PEN = 36          # half pen width (font units, 1000 per em): a real pen, not a hairline
SX = 1.18         # make every letter wider
SLANT = math.tan(math.radians(9))
SHIFT = 30        # left side bearing; entry and exit points of joined letters line up through it

def arc(cx, cy, rx, ry, a0, a1):
    n = max(8, int(abs(a1 - a0) / 10))
    return [(cx + rx*math.cos(math.radians(a0 + (a1-a0)*i/n)), cy + ry*math.sin(math.radians(a0 + (a1-a0)*i/n))) for i in range(n+1)]

def smooth(p, it=2):
    for _ in range(it):
        if len(p) < 3: return p
        q = [p[0]]
        for a, b in zip(p, p[1:]):
            q += [(.75*a[0]+.25*b[0], .75*a[1]+.25*b[1]), (.25*a[0]+.75*b[0], .25*a[1]+.75*b[1])]
        p = q + [p[-1]]
    return p

BOWL = arc(190, 215, 150, 215, 70, 400)
EXIT = [(305, 77), (390, 40)]
D = lambda x, y: [(x, y), (x+6, y+14)]            # a dot
G = {}  # char -> (width, strokes, joined)
def lo(c, w, *s): G[c] = (w, list(s), True)
def up(c, w, *s): G[c] = (w, list(s), False)

lo('a',420,[(0,40),(45,150)],BOWL,[(340,430),(340,110),(355,52),(420,40)])
lo('b',400,[(0,40),(40,50)],[(35,760),(40,40)],arc(190,215,150,215,180,-180),EXIT)
lo('c',380,[(0,40),(48,150)],arc(195,215,150,215,50,320),[(310,77),(380,40)])
lo('d',420,[(0,40),(45,150)],BOWL,[(340,760),(340,110),(355,52),(420,40)])
lo('e',390,[(0,40),(45,200)],[(45,205),(190,222),(340,238)],arc(195,215,150,215,12,320),EXIT)
lo('f',210,[(0,40),(70,44)],[(205,730),(150,792),(90,778),(72,700),(70,44),(120,41),(210,40)],[(0,430),(190,430)])
lo('g',420,[(0,40),(45,150)],BOWL,[(340,430),(340,-110),(300,-200),(200,-225),(100,-190)],[(340,40),(420,40)])
lo('h',390,[(0,40),(40,45)],[(35,760),(40,0)],[(40,300),(100,405),(195,425),(265,350),(280,200),(285,60),(320,45),(390,40)])
lo('i',165,[(0,40),(60,60)],[(70,430),(70,100),(95,48),(165,40)],D(75,610))
lo('j',200,[(0,40),(110,40)],[(105,430),(105,-110),(65,-200),(-10,-220)],[(105,40),(200,40)],D(110,610))
lo('k',380,[(0,40),(40,45)],[(35,760),(40,0)],[(285,430),(55,200),(310,45),(380,40)])
lo('l',165,[(0,40),(50,55)],[(55,760),(55,90),(95,45),(165,40)])
lo('m',490,[(0,40),(40,60)],[(40,430),(40,60)],[(40,300),(95,410),(170,425),(215,330),(215,60)],[(215,300),(270,410),(345,425),(385,330),(385,60),(420,45),(490,40)])
lo('n',370,[(0,40),(40,60)],[(40,430),(40,60)],[(40,300),(100,410),(190,425),(262,345),(272,60),(305,45),(370,40)])
lo('o',390,[(0,40),(48,150)],arc(190,215,150,215,180,540),EXIT)
lo('p',390,[(0,40),(40,60)],[(40,430),(40,-230)],arc(190,215,150,215,180,-180),EXIT)
lo('q',420,[(0,40),(45,150)],BOWL,[(340,430),(340,-230),(400,-195)],[(340,40),(420,40)])
lo('r',200,[(0,40),(40,60)],[(40,430),(40,60),(75,43),(200,40)],[(40,300),(90,410),(165,432),(235,405)])
lo('s',345,[(0,40),(50,100)],[(280,390),(215,435),(125,430),(80,370),(125,300),(220,255),(285,190),(275,100),(200,50),(110,52),(55,110)],[(200,48),(345,40)])
lo('t',235,[(0,40),(85,50)],[(105,620),(90,100),(125,45),(235,40)],[(20,430),(220,430)])
lo('u',385,[(40,430),(40,140),(95,52),(185,48),(270,110)],[(285,430),(285,60),(320,45),(385,40)])
lo('v',310,[(20,430),(140,40),(260,430),(310,440)])
lo('w',400,[(20,430),(100,40),(185,340),(270,40),(350,430),(400,440)])
lo('x',350,[(30,430),(290,40),(350,40)],[(290,430),(30,40)])
lo('y',380,[(40,430),(40,150),(95,55),(185,50),(290,130)],[(300,430),(300,-110),(260,-200),(160,-225),(80,-190)],[(300,40),(380,40)])
lo('z',360,[(30,430),(290,430),(40,40),(300,40),(360,40)])

up('A',400,[(20,0),(190,700),(360,0)],[(90,250),(290,250)])
up('B',360,[(40,0),(40,700)],[(40,700)]+arc(150,550,130,150,90,-90)+[(40,400)],[(40,400)]+arc(170,200,150,200,90,-90)+[(40,0)])
up('C',400,arc(210,350,190,350,40,320))
up('D',400,[(40,0),(40,700)],[(40,700)]+arc(180,350,190,350,90,-90)+[(40,0)])
up('E',340,[(300,700),(40,700),(40,0),(300,0)],[(40,350),(240,350)])
up('F',320,[(300,700),(40,700),(40,0)],[(40,350),(240,350)])
up('G',430,arc(210,350,190,350,45,355),[(230,300),(400,300)])
up('H',340,[(40,0),(40,700)],[(300,0),(300,700)],[(40,350),(300,350)])
up('I',120,[(60,700),(60,0)],[(10,700),(110,700)],[(10,0),(110,0)])
up('J',300,[(260,700),(260,150),(220,40),(130,0),(50,50)])
up('K',330,[(40,0),(40,700)],[(300,700),(40,260)],[(110,330),(310,0)])
up('L',300,[(40,700),(40,0),(280,0)])
up('M',420,[(40,0),(40,700),(210,200),(380,700),(380,0)])
up('N',360,[(40,0),(40,700),(320,0),(320,700)])
up('O',420,arc(210,350,190,350,90,450))
up('P',330,[(40,0),(40,700)],[(40,700)]+arc(160,520,150,180,90,-90)+[(40,340)])
up('Q',420,arc(210,350,190,350,90,450),[(250,150),(400,-60)])
up('R',330,[(40,0),(40,700)],[(40,700)]+arc(160,520,150,180,90,-90)+[(40,340)],[(130,340),(310,0)])
up('S',340,[(300,640),(230,705),(130,700),(70,630),(100,540),(200,460),(280,370),(300,260),(250,120),(160,50),(70,60),(20,110)])
up('T',320,[(10,700),(310,700)],[(160,700),(160,0)])
up('U',370,[(40,700),(40,200),(100,50),(200,0),(280,50),(330,200),(330,700)])
up('V',360,[(10,700),(180,0),(350,700)])
up('W',440,[(10,700),(110,0),(220,500),(330,0),(430,700)])
up('X',340,[(20,700),(320,0)],[(320,700),(20,0)])
up('Y',340,[(10,700),(170,380)],[(330,700),(170,380),(170,0)])
up('Z',350,[(20,700),(320,700),(20,0),(330,0)])

up('0',340,arc(170,350,150,350,90,450))
up('1',220,[(60,560),(150,700),(150,0)])
up('2',320,[(30,560),(70,660),(160,700),(250,660),(280,570),(200,420),(30,0),(300,0)])
up('3',300,[(40,660),(140,705),(250,650),(250,560),(140,420),(250,330),(280,200),(230,60),(130,0),(30,50)])
up('4',340,[(240,0),(240,700),(20,200),(320,200)])
up('5',320,[(280,700),(60,700),(40,400),(150,430),(260,380),(290,230),(230,60),(130,0),(30,50)])
up('6',320,[(250,700),(120,520),(45,240)],arc(160,190,120,190,180,540))
up('7',320,[(20,700),(300,700),(120,0)])
up('8',320,arc(160,540,115,160,90,450),arc(160,180,140,180,90,450))
up('9',330,arc(155,510,120,190,0,360),[(275,510),(260,300),(190,100),(80,0)])

up('.',70,D(30,0)); up(',',90,[(40,10),(10,-90)]); up('!',90,[(40,700),(40,160)],D(40,0))
up('?',280,[(20,560),(60,680),(150,710),(240,650),(240,540),(150,420),(130,280)],D(130,0))
up('-',210,[(20,230),(190,230)]); up('\u2013',250,[(20,230),(230,230)]); up('\u2014',400,[(20,230),(380,230)])
up(':',90,D(40,400),D(40,0)); up(';',90,D(40,400),[(40,10),(10,-90)])
for ch in "'\u2019\u2018": up(ch,90,[(45,710),(25,560)])
for ch in '"\u201c\u201d': up(ch,150,[(40,710),(25,570)],[(120,710),(105,570)])
up('(',170,[(130,740),(50,520),(40,250),(60,0),(130,-200)]); up(')',170,[(30,740),(110,520),(120,250),(100,0),(30,-200)])
up('/',260,[(20,-100),(240,760)]); up('+',340,[(40,350),(300,350)],[(170,220),(170,480)])
up('=',340,[(40,280),(300,280)],[(40,430),(300,430)]); up('*',340,[(170,640),(170,400)],[(60,580),(280,460)],[(280,580),(60,460)])
up('\u2022',110,[(30,300),(70,300)]); up('_',300,[(0,-60),(300,-60)])

# Different drawings of the same letter. Each font file picks one, so repeated letters really change shape.
ALT = {
 'a': [(400,[(0,40),(95,110)],[(70,330),(120,420),(220,430),(290,380),(300,280),(300,60),(330,45),(400,40)],[(300,260),(200,250),(110,200),(95,120),(150,60),(240,60),(300,120)])],
 'e': [(340,[(0,40),(50,170)],[(280,400),(200,435),(110,420),(75,350),(120,285),(220,270)],[(220,270),(120,255),(75,175),(110,90),(200,50),(290,75)],[(290,75),(340,40)])],
 't': [(235,[(0,40),(85,50)],[(100,700),(95,60),(130,45),(235,40)],[(10,460),(210,460)]),
       (240,[(0,40),(80,50)],[(120,640),(100,200),(110,80),(170,45),(240,40)],[(20,420),(230,475)])],
 'r': [(210,[(0,40),(40,60)],[(40,430),(40,60),(75,43),(210,40)],[(40,340),(70,395),(130,430),(200,425),(240,400)])],
 's': [(335,[(0,40),(50,110)],[(270,400),(190,440),(110,410),(95,340),(170,280),(250,230),(290,160),(250,80),(170,45),(90,70),(60,120)],[(200,48),(335,40)])],
 'n': [(370,[(0,40),(40,60)],[(40,430),(40,60)],[(40,210),(120,385),(200,430),(260,335),(270,60),(310,45),(370,40)])],
 'o': [(390,[(0,40),(48,150)],arc(190,215,150,215,110,490),EXIT)],
 'g': [(420,[(0,40),(45,150)],BOWL,[(340,430),(340,-100),(300,-190),(220,-225),(120,-205),(70,-140)],[(340,40),(420,40)])],
}

# ---- building: every letter is warped, pressure-shaded and joined differently in each variant ----
def resample(pts, step=14):
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        d = math.dist(a, b)
        k = max(1, math.ceil(d / step))
        for i in range(1, k + 1): out.append((a[0] + (b[0]-a[0])*i/k, a[1] + (b[1]-a[1])*i/k))
    return out

def stroke_shape(pts, rnd):
    """A pen stroke with pressure: thicker mid-stroke, lighter at the ends, slightly uneven."""
    n, ph = len(pts), rnd.uniform(0, 6.3)
    rs = [PEN*(0.78 + 0.32*math.sin(math.pi*(i/(n-1) if n > 1 else .5))**0.5 + 0.10*math.sin(ph + i*0.5)) for i in range(n)]
    cs = [Point(x, y).buffer(r, resolution=4) for (x, y), r in zip(pts, rs)]
    return unary_union(cs + [cs[i].union(cs[i+1]).convex_hull for i in range(n-1)])

def make_glyph(ch, w, strokes, joined, seed):
    rnd = random.Random(seed*1000 + ord(ch))
    jf = rnd.choice([1, 1, .6, .25]) if joined else 1      # how far the entry/exit joins reach
    ph = [rnd.uniform(0, 6.3) for _ in range(3)]
    A, rot, sc = rnd.uniform(5, 11), rnd.gauss(0, 1.4)*math.pi/180, 1 + rnd.gauss(0, .02)
    shapes = []
    for st in strokes:
        pts = [tuple(p) for p in st]
        if joined and len(pts) > 1:
            if pts[0] == (0, 40): a, b = pts[0], pts[1]; pts[0] = (b[0]+(a[0]-b[0])*jf, b[1]+(a[1]-b[1])*jf)
            if pts[-1] == (w, 40): a, b = pts[-1], pts[-2]; pts[-1] = (b[0]+(a[0]-b[0])*jf, b[1]+(a[1]-b[1])*jf)
        pts = resample(smooth(pts) if len(pts) > 2 else pts)
        out = []
        for x, y in pts:
            f = .3 + .7*min(1, max(0, (y-40)/220))          # keep the baseline steadier so joins still meet
            x2 = x + f*A*math.sin(y/170 + ph[0]) + f*A*.35*math.sin(y/55 + ph[2])
            y2 = y + f*A*.8*math.sin(x/210 + ph[1])
            dx, dy = x2 - w/2, y2 - 215
            out.append((w/2 + sc*(dx*math.cos(rot) - dy*math.sin(rot)), 215 + sc*(dx*math.sin(rot) + dy*math.cos(rot))))
        shapes.append(stroke_shape(out, rnd))
    return unary_union(shapes)

FAMILIES = [('LikhDenge Hand', 'LikhDengeHand.ttf', 7)] + [('LikhDenge Hand %d' % i, 'LikhDengeHand%d.ttf' % i, 100 + i) for i in range(1, 5)]

def build_font(family, fname, seed):
    slant = math.tan(math.radians(7 + (seed % 5)*1.1))
    order, cmap, glyphs, metrics = ['.notdef', 'space'], {32: 'space'}, {}, {}
    empty = TTGlyphPen(None).glyph()
    glyphs['.notdef'] = glyphs['space'] = empty
    metrics['.notdef'] = (500, 0); metrics['space'] = (320, 0)
    for ch, base in G.items():
        forms = [base] + [(w2, list(st2), base[2]) for (w2, *st2) in ALT.get(ch, [])]
        w, strokes, joined = forms[seed % len(forms)]
        geom = make_glyph(ch, w, strokes, joined, seed)
        geom = affinity.affine_transform(geom, [SX, slant, 0, 1, SHIFT, 0]).simplify(1.6)
        pen = TTGlyphPen(None)
        for poly in (geom.geoms if geom.geom_type == 'MultiPolygon' else [geom]):
            poly = orient(poly, -1.0)   # TrueType: outer clockwise, holes counter-clockwise
            for ring in [poly.exterior] + list(poly.interiors):
                pts = [(round(x), round(y)) for x, y in list(ring.coords)[:-1]]
                pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
        name = 'uni%04X' % ord(ch)
        order.append(name); cmap[ord(ch)] = name; glyphs[name] = pen.glyph()
        metrics[name] = (round(w*SX) + (0 if joined else 70), int(geom.bounds[0]))
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics); fb.setupHorizontalHeader(ascent=900, descent=-300)
    fb.setupNameTable({'familyName': family, 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=900, sTypoDescender=-300, usWinAscent=1000, usWinDescent=320, sxHeight=430, sCapHeight=700)
    fb.setupPost()
    out = os.path.join(os.path.dirname(__file__), '..', 'public', 'fonts', fname)
    fb.save(out); print('wrote', os.path.normpath(out), len(order), 'glyphs')

if __name__ == '__main__':
    for fam, fn, seed in FAMILIES: build_font(fam, fn, seed)
