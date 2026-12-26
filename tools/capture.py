"Film a demo: one page with the demo in several looks side by side, a frame for each URL hash, and a GIF and an MP4 from the frames."
import argparse, html, json, shutil, subprocess, tempfile
from copy import deepcopy
from pathlib import Path
from urllib.parse import quote
from rupaka.render import assets, bundle, font_css, host, needs

_ABH = ('bg', 'fg', 'ink2', 'mute', 'line', 'acc', 'ok', 'no')
_unset = lambda: ' '.join(f'--{k}: initial;' for k in _ABH)   # an initial var is invalid, so rupaka.css falls through to the next palette
LOOKS = dict(   # the name, the theme and the vars of each look; the abhyasa vars of page.css are the light and the dark look
    light=(None, '--bg: hsl(44 43% 93%); --fg: hsl(28 22% 17%); --ink2: hsl(30 18% 28%); --mute: hsl(32 20% 34%); --line: hsl(40 30% 80%); '
                 '--acc: hsl(22 42% 33%); --ok: hsl(88 32% 25%); --no: hsl(14 58% 34%); color-scheme: light;'),
    dark=(None, '--bg: hsl(25 15% 15%); --fg: hsl(39 34% 88%); --ink2: hsl(38 24% 80%); --mute: hsl(38 20% 70%); --line: hsl(25 14% 27%); '
                '--acc: hsl(32 52% 72%); --ok: hsl(88 30% 70%); --no: hsl(18 62% 74%); color-scheme: dark;'),
    paper=('paper', ''), chalk=('chalk', ''), studio=('studio', ''),
    leela=(None, _unset() + ' --lee-bg: #0d1117; --lee-fg: #c9d1d9; --lee-fg2: #b1bac4; --lee-border: #30363d; --lee-accent: #58a6ff; '
                 '--lee-red: #ff7b72; --lee-green: #7ee787; --lee-mono: ui-monospace, monospace; color-scheme: dark;'))

# The host script: the hash is JSON, {"state": {...}, "settle": {gate: pick}}. Each demo on the page takes it, so one URL is one frame.
HASH_JS = """addEventListener('load', () => {
  const go = () => {
    let h; try { h = JSON.parse(decodeURIComponent(location.hash.slice(1)) || '{}'); } catch { return; }
    document.querySelectorAll('[data-rupaka]').forEach(el => {
      if (h.state) Rupaka.set(el, h.state);   // the inputs first, so a gate that predicts again gets its verdict for them
      for (const [g, p] of Object.entries(h.settle || {})) Rupaka.settle(el, g, p);
    });
    document.body.dataset.frame = location.hash;
  };
  addEventListener('hashchange', go); go();
  let i = FRAMES.indexOf(location.hash);   // N plays the next frame of window.FRAMES, so a tool that can only press keys can film the demo
  addEventListener('keydown', e => { if (e.key === 'n' && window.FRAMES?.length) location.hash = FRAMES[i = (i + 1) % FRAMES.length]; });
});"""

def still(spec):
    "A copy of `spec` that holds still: no timeline plays by itself, so the hash alone sets each frame."
    s = deepcopy(spec)
    def walk(bs):
        for b in bs or []:
            if b.get('type') == 'timeline': b.pop('autoplay', None)
            walk(b.get('blocks'))
    walk(s.get('blocks')); return s

def harness(spec, looks=('light', 'dark', 'paper', 'chalk', 'studio', 'leela'), cols:int=3, width:int=420, frames=()) -> str:
    "One page that draws `spec` once in each of `looks`, in a grid of `cols` columns, with fonts inside the page; the key N plays `frames`."
    s = still(spec)
    def pane(n):
        theme, vars_ = LOOKS[n]
        return (f'<section class="cap{" bare" if theme else ""}" style="{html.escape(vars_)}"><p class="cap-name">{n}</p>{host(s, theme)}</section>')
    css = '\n'.join([font_css('embed'), assets().page.read_text(), bundle('css'),
                     f'body {{ margin: 0; background: hsl(0 0% 50%); }} .caps {{ display: grid; grid-template-columns: repeat({cols}, {width}px); gap: 12px; padding: 12px; }}',
                     '.cap { background: var(--bg, var(--lee-bg, Canvas)); color: var(--fg, var(--lee-fg, CanvasText)); padding: 10px 14px; border-radius: 10px; }',
                     '.cap.bare { background: none; padding: 0; } .cap.bare .cap-name { color: hsl(0 0% 96%); } .cap-name { font: 600 11px/1 ui-monospace, monospace; letter-spacing: .1em; text-transform: uppercase; opacity: .6; margin: 0 0 6px; }'])
    libs = ''.join(f'<script>{bundle(k)}</script>' for k in sorted(needs(s)))
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{html.escape(spec.get("title", "rupaka"))}</title><style>{css}</style></head>'
            f'<body><main class="caps">{"".join(pane(n) for n in looks)}</main>{libs}<script>{bundle()}</script><script>window.FRAMES = {json.dumps(list(frames))};\n{HASH_JS}</script></body></html>')

def frame(state=None, settle=None) -> str:
    "The URL hash of one frame."
    return '#' + quote(json.dumps({k: v for k, v in dict(state=state, settle=settle).items() if v}, separators=(',', ':')))

def steps(n:int, every:float=0.1, hold:int=6) -> list:
    "Frames of a film with `n` beats: the step from 1 to n + 1, and `hold` still frames at the end."
    k = round(n / every)
    return [frame({'step': round(1 + i * every, 4)}) for i in range(k + 1)] + [frame({'step': n + 1})] * hold

def stitch(pngs, out, fps:int=10, crop:str=None, hold:int=8) -> list:
    "A GIF and an MP4 at `out` (no suffix) from the frame files `pngs`, in order, the last held `hold` frames; `crop` is ffmpeg's w:h:x:y. Needs ffmpeg."
    pngs, d = [*pngs, *[pngs[-1]] * hold], Path(tempfile.mkdtemp())
    for i, p in enumerate(pngs): shutil.copy(p, d/f'{i:04}{Path(p).suffix}')
    src, out = str(d/f'%04d{Path(pngs[0]).suffix}'), Path(out)
    pre = f'crop={crop},' if crop else ''
    run = lambda *a: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(fps), '-i', src, *a], check=True)
    run('-vf', pre + 'split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', f'{out}.gif')
    run('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-vf', pre + 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-movflags', '+faststart', f'{out}.mp4')
    shutil.rmtree(d)
    return [Path(f'{out}.gif'), Path(f'{out}.mp4')]

def record(spec, hashes, out, looks=('studio',), size=(560, 620), fps:int=10, path:str=None) -> list:
    "Play `hashes` in a headless browser and write `out`.gif and `out`.mp4. Needs playwright's Chromium or $FASTCDP_CHROME."
    from rupaka.check import browser
    with tempfile.TemporaryDirectory() as t, browser(path) as b:
        d = Path(t); page = d/'cap.html'
        page.write_text(harness(spec, looks, cols=len(looks), width=size[0] - 36))
        pg = b.new_page(viewport=dict(width=size[0] * len(looks), height=size[1]))
        pg.goto(page.as_uri()); pg.wait_for_function('window.Rupaka && document.querySelector(".rk")')
        pngs = []
        for i, h in enumerate(hashes):
            pg.evaluate('h => { location.hash = h; }', h); pg.wait_for_function('h => document.body.dataset.frame === h', arg=h)
            pg.wait_for_timeout(60); pngs.append(d/f'{i:04}.png'); pg.screenshot(path=pngs[-1])
        return stitch(pngs, out, fps)

if __name__ == '__main__':
    from rupaka.spec import gallery
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument('demo', help='a gallery id or a path to a spec .json')
    a.add_argument('--out', default='media/capture'); a.add_argument('--looks', default='studio')
    a.add_argument('--page', action='store_true', help='only write the side-by-side page of all looks')
    o = a.parse_args()
    spec = json.loads(Path(o.demo).read_text()) if o.demo.endswith('.json') else gallery()[o.demo]
    out = Path(o.out)/spec['id']; out.parent.mkdir(parents=True, exist_ok=True)
    if o.page: Path(f'{out}-looks.html').write_text(harness(spec)); print(f'{out}-looks.html')
    else:
        n = len(spec.get('tables', {}).get('beats', [])) or 1
        print(*record(spec, steps(n), out, tuple(o.looks.split(','))))
