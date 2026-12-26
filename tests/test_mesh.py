"A mesh body in a headless browser: baked shapes draw with no sculta, and a key picks the frame."
import base64, struct
from rupaka.spec import demo, scene, body, slider, validate
from test_scene import settled, drawn

def cube(s):
    "A baked cube of side `s`: 8 places and 12 triangles, as bake writes them."
    ps = [c * s / 2 for i in range(8) for c in ((-1, 1)[i & 1], (-1, 1)[i >> 1 & 1], (-1, 1)[i >> 2 & 1])]
    ix = [0,2,1, 1,2,3, 4,5,6, 5,7,6, 0,1,4, 1,5,4, 2,6,3, 3,6,7, 0,4,2, 2,4,6, 1,3,5, 3,7,5]
    b64 = lambda f, xs: base64.b64encode(struct.pack(f'<{len(xs)}{f}', *xs)).decode()
    return dict(p=b64('f', ps), i=b64('I', ix))

D = demo('cubes', 'Two cubes', mode='learn', state=dict(k=0),
         blocks=[scene(body('c', 'mesh', sculta=['box(1, 1, 1)', 'box(3, 3, 3)'], mesh=[cube(1), cube(3)], frame='k'), body('f', 'box', [6, 0.1, 6], at=[0, -2, 0]),
                       label='Two cubes', height=300), slider('k', 'Frame', 0, 1, 1)])

def test_mesh_valid(): assert validate(D) == []

def test_mesh_draws_and_flips(draw):
    d = draw(D); settled(d.pg)
    a = drawn(d.pg)['share']
    d.pg.evaluate("Rupaka.set(document.querySelector('[data-rupaka]'), {k: 1})"); settled(d.pg)
    b = drawn(d.pg)['share']
    assert d.errors == [] and a > .02 and b > a * 1.5, (a, b)   # the big cube fills more of the same view

def test_unbaked_mesh_says_so(draw):
    s = {**D, 'blocks': [scene(body('c', 'mesh'), label='A cube')]}   # no models and no shapes: bake has nothing to do
    d = draw(s); d.pg.wait_for_timeout(300)
    assert 'no baked shapes' in ' '.join(d.errors) + d.pg.inner_text('body')
