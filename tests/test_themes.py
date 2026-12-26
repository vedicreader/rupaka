"Each built-in look stays readable: a text colour has a contrast of 4.5:1 or more on its ground, and a border colour (in, out) 3:1 or more."
import colorsys, re, pytest
from rupaka.render import STATIC

TOKENS = dict(re.findall(r'--rk-([\w-]+):\s*(hsl\([^)]+\))', (STATIC/'paper.css').read_text()))

def rgb(h):
    h, s, l = (float(x) for x in re.findall(r'[\d.]+', h)[:3])
    return colorsys.hls_to_rgb(h / 360, l / 100, s / 100)

def lum(c):
    f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    r, g, b = map(f, c); return .2126 * r + .7152 * g + .0722 * b

def contrast(a, b):
    x, y = sorted((lum(rgb(a)), lum(rgb(b))), reverse=True); return (x + .05) / (y + .05)

@pytest.mark.parametrize('look', ['paper', 'chalk', 'studio'])
@pytest.mark.parametrize('ink', ['ink', 'ink2', 'mute', 'acc', 'ok', 'no', 'in', 'out'])
def test_each_colour_reads_on_the_ground(look, ink):
    assert contrast(TOKENS[f'{look}-{ink}'], TOKENS[look]) >= (3 if ink in ('in', 'out') else 4.5), (look, ink)

def test_each_dark_look_is_set_in_the_core_style():
    css = (STATIC/'rupaka.css').read_text()
    for look in ('chalk', 'studio'): assert f'[data-rk-theme="{look}"] .rk' in css and f'var(--rk-{look})' in css
