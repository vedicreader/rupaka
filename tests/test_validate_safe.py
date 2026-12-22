"validate gives a list of errors for a spec with a prop of the wrong type. It never raises, because a model writes the spec."
import copy, pytest
from rupaka.spec import demo, expr, gate, readout, slider, validate

D = demo('sum', 'Add', state=dict(a=2, b=3), derive=[expr('a + b', 'sum')],
         blocks=[gate('s', 'What is {a} + {b}?', [4, 5, 6], 'sum', context='For a = {a}:'), readout('{a} + {b} = {sum}', after='s'),
                 slider('a', 'a', 0, 9, 1, lock='s')])
BAD = {'after is a list': lambda x: x['blocks'][1].update(after=['s']), 'options is a dict': lambda x: x['blocks'][0].update(options={'x': 1}),
       'context is a number': lambda x: x['blocks'][0].update(context=5), 'lock is a list': lambda x: x['blocks'][2].update(lock=['s']),
       'over is too long': lambda x: x['derive'].append(expr('x', 'big', over={'x': [0, 1, 2_000_000]})),
       'timeline min is text': lambda x: x['blocks'].append(dict(type='timeline', bind='a', min='a'))}

def test_the_good_spec_passes(): assert validate(D) == []

@pytest.mark.parametrize('case', BAD)
def test_a_bad_prop_gives_one_clear_error(case):
    x = copy.deepcopy(D); BAD[case](x); errs = list(validate(x))
    assert len(errs) == 1 and 'is not a gate' not in errs[0], errs
