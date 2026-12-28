"Build the sculta demos: four specs with mesh bodies, their counts from sculta, saved as JSON in rupaka/demos/sculta/. Needs sculta (see rupaka.sculpt)."
import argparse, json
from pathlib import Path
from rupaka.spec import *
from rupaka.sculpt import facts

OUT = Path(__file__).parent.parent/'rupaka'/'demos'/'sculta'
M = 0.1   # the gear module: the size of a tooth

def gear_train():
    "Three gears in a row: predict how fast the small gear turns."
    z1, z2, z3 = 36, 12, 24
    x2, x3 = M * (z1 + z2) / 2, M * (z1 + z2) / 2 + M * (z2 + z3) / 2
    g = lambda z: [f'g = gear({z}, module={M}, h=0.25, bore=0.12)']
    dot = lambda i, r: body(f'dot{i}', 'sphere', [0.07], at=[r, 0.16, 0], inside=f'g{i}', color='acc')
    return demo('gear-train', 'How fast the small gear turns', concept='gear-ratio',
        ask='Three gears touch in a row. You turn the big gear. The teeth push the next gear, one tooth at a time.',
        state=dict(a=0, z1=z1, z2=z2, z3=z3),
        derive=[expr('z1 / z2', 'ratio'), expr('-a * z1 / z2', 'a2'), expr('a * z1 / z3', 'a3'), expr('a2 + 180 / z2', 'r2')],
        blocks=[gate('g', 'The big gear has {z1} teeth and the small gear has {z2}. The big gear turns one time. How many times does the small gear turn?',
                     [1, 2, 3, 12], 'ratio', why='Say why, in one line.'),
                scene(body('g1', 'mesh', sculta=g(z1), rot=[0, 'a', 0], turn=0, color='body'),
                      body('g2', 'mesh', sculta=g(z2), at=[x2, 0, 0], rot=[0, 'r2', 0], turn=0, color='acc'),
                      body('g3', 'mesh', sculta=g(z3), at=[x3, 0, 0], rot=[0, 'a3', 0], turn=0, color='glass'),
                      dot(1, 1.45), dot(2, 0.45), dot(3, 1.0),
                      label3d('{z1} teeth', on='g1', at=[-1.2, 0.2, 1.2]), label3d('{z2} teeth', on='g2', at=[0, 0.2, 0.8]),
                      label3d('{z3} teeth', on='g3', at=[0.6, 0.2, 1.0]), shot('high'),
                      label='Three gears in a row, made with sculta', height=420),
                slider('a', 'Turn of the big gear (degrees)', 0, 720, 5, lock='g'),
                readout('big {a}°, small {a2:0}°, far {a3:0}°', after='g'),
                caption('Each tooth of the big gear pushes one tooth of the small gear. One turn of the big gear moves {z1} teeth past the contact. '
                        'So the small gear turns {ratio} times, the other way. The far gear has {z3} teeth. It turns {z1} / {z3} times as fast as the big gear, the same way. '
                        'The small gear only passes the teeth on.', after='g')])

def holes():
    "A plate with 0 to 4 holes: predict V - E + F from sculta's own counts."
    xs = lambda n: [round(-1 + 2 * i / (n - 1), 3) if n > 1 else 0 for i in range(n)]
    src = lambda n: 'p = box(3, 1.2, 0.3)' + (f' | cut(cyl(0.2, 1), at=[{", ".join(f"({x}, 0, 0)" for x in xs(n))}])' if n else '')
    rows = [dict(n=n, V=f['verts'], E=f['edges'], F=f['faces'], chi=f['euler'], g=f['genus']) for n in range(5) for f in [facts(src(n))]]
    return demo('holes-euler', 'Corners, edges, faces and holes', concept='euler-characteristic', tables=dict(counts=rows),
        ask='sculta cuts holes through a plate. Then it counts the corners (V), the edges (E) and the faces (F) of the surface.',
        state=dict(n=3), derive=[lookup('counts', 'n', 'c')],
        blocks=[gate('g', 'The plate has {n} holes. What is V − E + F for its surface?', [2, 0, -2, -4], 'c.chi', why='Say why, in one line.',
                     context='For a plate with {n} holes:'),
                scene(body('plate', 'mesh', sculta=[src(n) for n in range(5)], frame='n', color='body'), shot('high'),
                      label='A plate with holes, made with sculta', height=340),
                slider('n', 'Holes', 0, 4, 1, lock='g'),
                readout('V = {c.V}, E = {c.E}, F = {c.F}', label='sculta counts', after='g'),
                readout('V − E + F = {c.chi}, and 2 − 2 × {n} = {c.chi}', after='g'),
                caption('Each hole through a solid takes 2 away from V − E + F. A ball or a plate with no holes gives 2. This number stays the same however you cut the faces, so it counts the holes.', after='g')])

def vase():
    "Cut a vase at a height: predict how the area of the cut grows with its radius."
    prof = '[(0, 0), (0.6, 0), (0.9, 0.6), (0.5, 1.4), (0.35, 2), (0, 2)]'
    v = f'v = revolve({prof}, segs=48)'
    hs = [round(0.1 + 0.1 * k, 2) for k in range(19)]
    cut = lambda h: f'{v}\nc = v | intersect(box(3, 3, {h}) | move(0, 0, {h / 2}))'
    area = lambda h: facts(f'{v}\nsection(v, {h})')['sections'][0]['area']
    rows = [dict(h=h, area=round(area(h), 4), vol=round(facts(cut(h))['volume'], 4)) for h in hs]
    a06, a14 = area(0.6), area(1.4)
    return demo('vase-slices', 'How big a slice of a vase is', concept='area-scale', tables=dict(cuts=rows),
        ask='sculta turns a profile round an axis to make a vase. A flat cut across the vase gives a circle. The radius changes with the height.',
        state=dict(k=5, a06=round(a06, 4), a14=round(a14, 4), curve=[dict(x=r['h'], y=r['area']) for r in rows]),
        derive=[lookup('cuts', 'k', 'c'), expr('round(a06 / a14 * 10) / 10', 'ratio')],
        blocks=[gate('g', 'The cut at a height of 0.6 is a circle of radius 0.9. The cut at 1.4 has radius 0.5. How many times bigger is the area at 0.6?',
                     [1.8, 2.5, 3.2, 4], 'ratio', why='Say why, in one line.'),
                row(scene(body('ghost', 'mesh', sculta=[v], opacity=0.18, color='glass'),
                          body('part', 'mesh', sculta=[cut(h) for h in hs], frame='k', color='acc'), shot('wide'),
                          label='A vase and the part below a cut, made with sculta', height=360),
                    axis([0, 2], point(x='c.h', y='c.area', label='this cut', after='g'), plot('curve', label='area of the cut', after='g'),
                         y=[0, 2.8], xstep=0.5, ystep=0.5, xlabel='height of the cut', ylabel='area', height=300)),
                slider('k', 'Height of the cut (step)', 0, len(hs) - 1, 1, lock='g'),
                readout('height {c.h:1}: area {c.area:2}, volume below {c.vol:2}', after='g'),
                caption('The area of a circle is π r². 0.9 / 0.5 = 1.8, and 1.8² = 3.24, so the area is about {ratio} times bigger. The volume below the cut is the sum of thin slices, so it grows fastest where the cut is widest.', after='g')])

def screw():
    "Turn a screw into a nut: predict how far it goes for a pitch."
    ps = [0.1, 0.2, 0.3]
    s = lambda p: f's = thread(0.3, 0.4, {p}, {round(1.2 / p)}) | add(cyl(0.6, 0.2, z0=1.2))'
    return demo('screw-pitch', 'How far a screw goes in', concept='screw-pitch',
        ask='The pitch of a screw is the distance from one ridge of its thread to the next. sculta makes the thread as a helix.',
        state=dict(t=0, j=1, ps=ps),
        derive=[expr('0.1 * (j + 1)', 'p'), expr('5 * p', 'd5'), expr('t * p', 'd'), expr('0.4 - d', 'y'), expr('-360 * t', 'r')],
        blocks=[gate('g', 'The pitch of this screw is 0.2. You turn it 5 times. How far does it go in?', [0.2, 0.5, 1, 5], is_(1), why='Say why, in one line.'),
                scene(body('nut', 'mesh', sculta=['n = box(1.6, 1.6, 0.5) | cut(cyl(0.42, 1))'], opacity=0.35, color='glass'),
                      body('screw', 'mesh', sculta=[s(p) for p in ps], frame='j', at=[0, 'y', 0], rot=[0, 'r', 0], turn=0, color='body'),
                      label3d('nut', on='nut', at=[0.8, 0.3, 0.8]), shot('side'),
                      label='A screw in a nut, made with sculta', height=420),
                slider('t', 'Turns', 0, 6, 0.25, lock='g'),
                slider('j', 'Pitch (0 is 0.1, 1 is 0.2, 2 is 0.3)', 0, 2, 1, lock='g'),
                readout('pitch {p:1}, {t} turns: in by {t} × {p:1} = {d:2}', after='g'),
                caption('One turn moves the screw along by one pitch, so 5 turns move it 5 × {p:1} = {d5:1}. A small pitch moves slowly with a strong push. A big pitch moves fast with a weaker push.', after='g')])

DEMOS = [gear_train, holes, vase, screw]

if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__); a.add_argument('--out', default=str(OUT)); o = a.parse_args()
    out = Path(o.out); out.mkdir(parents=True, exist_ok=True)
    for f in DEMOS:
        d = f()
        if errs := validate(d): raise SystemExit(f'{d["id"]}: ' + '; '.join(errs))
        (out/f'{d["id"]}.json').write_text(json.dumps(d, indent=1, ensure_ascii=False) + '\n'); print(out/f'{d["id"]}.json')
