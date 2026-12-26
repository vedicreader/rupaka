"Each fn runs in node and in Python on the same inputs, and both give the same value. These run with no browser."
import json, math, shutil, subprocess, pytest
from rupaka.spec import FNS, PKG

NODE = shutil.which('node')
pytestmark = pytest.mark.skipif(not NODE, reason='needs node')
SRC = '\n'.join(p.read_text() for p in [PKG/'static'/'rupaka.js', *sorted((PKG/'fns').glob('*.js'))])

def js(cases):
    "The value of each (d, st, spec) case from the JS fns."
    prog = ('globalThis.window = globalThis; globalThis.document = {};\n' + SRC +
            f'\nconsole.log(JSON.stringify({json.dumps(cases)}.map(([d, st, sp]) => Rupaka.fns[d.fn](d, st, sp))))')
    return json.loads(subprocess.run([NODE, '-e', prog], capture_output=True, text=True, check=True).stdout)

def same(a, b):
    if isinstance(a, float) or isinstance(b, float): return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-12)
    if isinstance(a, list): return len(a) == len(b) and all(map(same, a, b))
    if isinstance(a, dict): return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    return a == b

T = {'t': [dict(when=dict(a=['a', 'ā']), out='ā', name='long'), dict(when=dict(a=['i']), out='e', name='guṇa'),
           dict(when=dict(a=[1]), out='one', name='num'), dict(out='x{a}', name='other'), dict(out='Zed', name='z')]}
CASES = [
    (dict(fn='rules', table='t', **{'in': ['a', 'b']}, out='o'), dict(a='a', b='i'), dict(tables=T)),
    (dict(fn='rules', table='t', **{'in': ['a', 'b']}, out='o'), dict(a='i'), dict(tables=T)),          # b is missing
    (dict(fn='rules', table='t', **{'in': ['a']}, out='o'), dict(a=True), dict(tables=T)),              # true is not 1
    (dict(fn='rules', table='t', **{'in': ['a']}, out='o'), dict(a='🙂'), dict(tables=T)),               # a code point past 0xffff
    (dict(fn='rrf', **{'in': ['p', 'q']}, k=60, out='o'), dict(p=['b', 'A', 'a'], q=['a', 'A', 'b']), {}),   # ties
    (dict(fn='rrf', **{'in': ['p']}, k=1, out='o'), dict(p=[3, 'toString', 1]), {}),                     # number ids and a prototype name
    (dict(fn='softmax', **{'in': 'x'}, labels=['b', 'A', 'a', 'B'], sort=True, out='o'), dict(x=[1, 1, 1, 1]), {}),
    (dict(fn='keyframes', **{'in': 'step'}, keys=[[1, 0], [2, 0, 'inout'], [2.7, 1.5708]], out='o'), dict(step=2.35), {}),
    (dict(fn='keyframes', **{'in': 'step'}, keys=[[1, 0], [2, 1], [3, 2]], ease='step', out='o'), dict(step=2.99), {}),
    (dict(fn='lookup', table='beats', key='beat', out='o'), dict(beat=1), dict(tables={'beats': [{'text': 'a'}, {'text': 'b'}]})),
    (dict(fn='expr', expr='sin(th) * 2 + x^2', out='o'), dict(th=0.5, x=3), {}),
    (dict(fn='expr', expr='atan2(y, x) + asin(0.5) + acos(y) + atan(x)', out='o'), dict(x=-1, y=0.25), {}),
]

@pytest.mark.parametrize('i', range(len(CASES)))
def test_twins_agree(i):
    d, st, sp = CASES[i]
    assert same(js([CASES[i]])[0], FNS[d['fn']](d, st, sp)), CASES[i]

def test_gaps_match_in_check():
    "JSON has no NaN, so a gap in a series comes back from the runtime as null. check counts null and NaN as the same value."
    from rupaka.check import _close
    d, st = dict(fn='expr', expr='sin(x) + 0 * sqrt(th - x)', over={'x': [0, 1, 5]}, out='o'), dict(th=0.5)
    assert _close(js([(d, st, {})])[0], FNS['expr'](d, st, {}))
