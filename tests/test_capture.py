"tools/capture.py: one page draws a demo in each look, a URL hash is one frame, and ffmpeg makes a GIF and an MP4 of the frames."
import json, shutil, subprocess, sys, pytest
from pathlib import Path
from urllib.parse import unquote
sys.path.insert(0, str(Path(__file__).parents[1]/'tools'))
from capture import LOOKS, frame, harness, steps, stitch
from rupaka.spec import gallery

def test_each_look_draws_the_demo_once():
    h = harness(gallery()['sine-from-circle'], frames=steps(4))
    assert h.count('<div data-rupaka') == len(LOOKS) and all(f'data-rk-theme="{t}"' in h for t in ('paper', 'chalk', 'studio'))
    assert '"autoplay"' not in h   # a frame comes from the hash alone, so no timeline plays by itself

def test_a_frame_is_json_in_the_hash():
    assert json.loads(unquote(frame({'step': 2.5}, {'g': 'It falls'})[1:])) == {'state': {'step': 2.5}, 'settle': {'g': 'It falls'}}
    fs = steps(2, every=.5, hold=2)
    assert len(fs) == 5 + 2 and json.loads(unquote(fs[-1][1:])) == {'state': {'step': 3}}

@pytest.mark.skipif(not shutil.which('ffmpeg'), reason='needs ffmpeg')
def test_frames_make_a_gif_and_an_mp4(tmp_path):
    for i, c in enumerate(('red', 'green', 'blue')):
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', f'color={c}:s=64x48', '-frames:v', '1', str(tmp_path/f'{i}.png')], check=True)
    gif, mp4 = stitch(sorted(tmp_path.glob('*.png')), tmp_path/'out', fps=5, hold=1)
    assert gif.stat().st_size > 0 and mp4.stat().st_size > 0
