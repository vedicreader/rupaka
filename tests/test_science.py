"The science demos teach the right thing: their Python twins give the facts that the captions claim. These run with no browser."
import math
from rupaka.spec import gallery, run, validate, plain_errors

G = gallery()
at = lambda name, **st: run(G[name], {**G[name]['state'], **st})

def test_science_demos_are_clean():
    for k in ('central-dogma', 'dna-helix', 'protein-dna-binding', 'attention-weights', 'kepler-orbit', 'mars-retrograde'):
        assert validate(G[k]) == [] and plain_errors(G[k]) == [], k

def test_codon_gives_amino_acid():
    r = at('central-dogma', c='TTC')
    assert (r['r']['rna'], r['aa']['out']) == ('UUC', 'Phe (phenylalanine)')
    assert at('central-dogma', c='TAA')['aa']['out'].startswith('Stop')

def test_half_bound_at_kd():
    for kd, n in ((0.5, 1), (2, 3)): assert math.isclose(at('protein-dna-binding', lp=math.log10(kd), kd=kd, n=n)['th'], 0.5)
    lo, hi = (at('protein-dna-binding', lp=x, n=4)['th'] for x in (-0.25, 0.25))
    assert lo < 0.1 and hi > 0.9   # n = 4 switches from 10% to 90% in under a factor of 3

def test_scaling_spreads_attention():
    peak = lambda t: max(w['value'] for w in at('attention-weights', t=t)['w'])
    assert peak(0.5) > peak(1) > peak(4) > 1 / 6
    assert math.isclose(sum(w['value'] for w in at('attention-weights')['w']), 1)

def test_planet_fastest_near_sun():
    near, far = at('kepler-orbit', m=0, ecc=0.6), at('kepler-orbit', m=math.pi, ecc=0.6)
    assert math.isclose(near['r'], 0.4) and math.isclose(far['r'], 1.6) and near['v'] > 3 * far['v']
    e = at('kepler-orbit', m=2.0, ecc=0.8)['ea']
    assert math.isclose(e - 0.8 * math.sin(e), 2.0, abs_tol=1e-9)   # Kepler's equation is solved

def test_mars_goes_back_at_the_pass():
    lam = lambda t: at('mars-retrograde', t=t)['lam']
    assert lam(-0.3) < lam(-0.15) and lam(-0.05) > lam(0) > lam(0.05) and lam(0.15) < lam(0.3)
