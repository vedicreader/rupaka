# Release notes

<!-- do not remove -->

## 0.0.25

- New body kind `mesh`: a shape that [sculta](https://github.com/wrong-nebula/sculta) made, such as a gear, a thread, a plate with holes or a vase from its profile. `sculta` holds one Sculta-Pipe model for each frame, and `frame` (a number or a key) picks the shape that shows.
- New module `rupaka.sculpt`: `bake` runs the `sculta` command and puts the shapes in the spec as data, so the page needs no sculta and no network. `facts` gives sculta's counts (corners, edges, faces, holes, volume, cut area). `host` and `page` bake a spec that needs it. sculta is a separate program under the GPL; rupaka runs it and does not ship it.
- A new prop type `codes`: lines of code, which the plain-English check does not read.
- Four sculta demos in `rupaka/demos/sculta/`: `gear-train`, `holes-euler`, `vase-slices` and `screw-pitch`. `tools/sculta_demos.py` makes them again.
- New builders `film` and `beat`: an explainer in beats, as a manim scene is. Each beat says one line and moves values to new targets. `film` makes a timeline on `step`, a `keyframes` fn for each value that moves, and a caption that says the line of the beat now. It needs a start value for each value that moves.
- New builders `timeline`, `layers`, `layer` and `block` (any block by its type).
- `timeline` takes `autoplay`: it plays one time when it first comes into view. It never plays by itself when the learner asks for reduced motion.
- A `timeline` that plays stops when its lock comes back, for example after Try another.
- `axis` takes `equal`: one unit up is as long as one unit across, so a circle is round. The height comes from x and y.
- Two new looks: `chalk` (a green board, in the hand font) and `studio` (a dark film look). Set them with `theme='chalk'` or `theme='studio'`, as for paper.
- New gallery demos `sine-from-circle` and `gradient-descent`, both films.
- Six science demos in the gallery: `central-dogma` (a DNA codon to mRNA to an amino acid), `dna-helix` (a film: the helix turns, opens and is read), `protein-dna-binding` (the binding curve, with Kd and binding together), `attention-weights` (attention scores to weights), `kepler-orbit` (a planet is fastest near the Sun) and `mars-retrograde` (Mars seems to go back when Earth passes it).
- `expr` has `asin`, `acos`, `atan` and `atan2`, in JS and in Python.
- `validate` refuses a state key or a derived key named `e` or `pi`, because a formula reads the constant and never the key.
- A `point` whose value is off its axis hides, so the dot never sits outside the plot.
- `tools/capture.py` draws a demo in six looks side by side and films it: one URL hash is one frame, and ffmpeg makes a GIF and an MP4.
- `validate` gives errors and does not crash when a prop has the wrong type, for example `after` as a list or a gate `context` as a number.
- `validate` refuses an `over` with more than 4000 points (`MAX_POINTS`), because a larger one hangs the page.
- `parse_json` refuses a reply that is not a JSON object, and `author` repairs a spec that makes `validate` fail.
- `check` makes the file name of a shot from the spec id with only letters, digits and dashes.
- The `rrf`, `softmax` and `rules` fns break ties in the same order in JS and in Python. `rules` reads a missing input as null and an emoji as one code point on both sides, and `true` does not match 1. A formula or an id such as `toString` no longer reads from the object prototype.
- One block that fails to draw no longer stops the other blocks.
- ⌘↩ in a gate locks in that gate. Before, it tried only the first open gate of the demo, so it did nothing in a second gate.
- The board link check refuses `/\host`, which a browser reads as another site.
- With reduced motion, the parts of a flow and a pair show at once.
- A spec value in a `style` attribute (`pixels` size, `scene` height, `layer` tone) is read as a number first.

## 0.0.24

- `listen` shows a level meter and a count of the strokes it hears (Heard 7 strokes) as soon as the microphone is on, before any round.
- `listen` has a box, Keep my playing (Q), which is off at first. When it is on, the block keeps the audio of the last round only, from its first beat minus the window to its last beat plus the window (at most 60 s), in page memory. After the round is judged, Play what I played (A) plays it on the page audio clock, with a soft click on each beat if Click on each beat (1) is on. A timeline shows the beats and the strokes heard. Save my playing (D) writes the round as a 16-bit PCM WAV file on the device, through a Blob. Stop listening, a tick off, the next round and leaving the page drop the audio. With the box off, the worklet sends no samples. Nothing is sent.
- `listen` takes `keep: false`, which leaves the box out.

## 0.0.23

- New block `rhythm`: a practice round. Start plays a count-in, then the `pattern` of profile techniques, one per beat, `cycles` times. With `turns`, a silent Your turn cycle follows each played cycle. The tempo slider changes the tempo from the next cycle. Stop ends the round at once.
- `rhythm` writes the times of the beats of the next silent cycle to the state key `beats`, in seconds on the shared audio clock. `validate` refuses an unknown profile, a pattern item that is not `rest` or a technique with a voice, and a `beats` key that is not in state.
- The runtime gives each block one shared audio clock, `ctx.audio()`.
- A `rhythm` recording plays from the page or from a `data-rk-media` base on the page's own origin. It never loads from another origin. The runtime helper `ctx.buffer(name)` decodes it once per page. When a recording does not load, its strokes are silent and the block says so.
- New demo `mridangam-rhythm`, with synthesised strokes only.
- New block `listen`: opt-in microphone timing on the device. Only a click of Listen on this device opens the microphone, with echo cancellation, noise suppression and gain control off. Stop listening stops each track. `beats: [key]` names the `beats` key of a rhythm block, which writes the beat times in seconds on the page audio clock. `validate` refuses a listen block without a matching rhythm block. When the key changes and its last beat has passed, the block writes `[{beat, verdict, ms}]` to `out` and shows on, early N ms, late N ms or missed for each beat. `tolerance` (default 30 ms) and `window` (default 150 ms) set the limits. Calibrate plays 8 clicks and keeps the median delay of the taps. The block keeps no audio and sends nothing.
- `listen` needs a served page: a host serves `bundle('listen-worklet')` as `listen-worklet.js` beside `rupaka.js`. In `page()`, `show()`, `md()` and `save()` the block says that the microphone is not available.

## 0.0.22

- `show(spec, assets=folder)` puts the assets of `spec` on the host element as data URIs, in `data-rk-assets`. Recorded media then plays in a notebook with no server. The runtime takes an asset from that map before it uses `data-rk-media`. A missing asset raises `FileNotFoundError`, and assets over `cap` bytes (default 4,000,000) raise `ValueError`.

## 0.0.21

- New fn `bubble`: one step of a bubble sort of the list at `from`, at step `at`. It gives the list, the bars with the compared pair marked, the compare and swap counts, the active code line and a `mark` per line. A fractional step rounds down. A step out of range goes to the nearest end.
- A `choice` takes `resets`, a dict of state keys and values. A new pick sets those keys back in the same change as the pick. `validate` refuses a `resets` key that is not a state key.
- The demo `bubble-trace` asks for the swaps on a sorted list before it shows the run. The bars, the counts, the code line and the caption read one `bubble` row, so they always show the same run at the same step.
- New block `sound`. Play starts one stroke after a click. A `strike` voice is a synthesised stroke: frequency, decay, gain and partials. `after` and `lock` name gates; Play stays disabled until those gates are locked in.
- A spec takes `profiles`: instruments with parts (a region, a string or a key), techniques that use those parts, and facts with sources. Each source needs an http(s) URL, a title and the passage it quotes. A fact can differ by school. A selected school shows only its own variant. A school with no sourced variant shows the fact as unknown.
- `sound` takes `play: {profile, technique}` and shows that technique's facts and source links. A technique with no voice is valid; Play is disabled and says the technique has no sound.
- A gate takes `hides` references to profile techniques. The facts, the sources and the audio of a hidden technique stay hidden until that gate is locked in.
- A profile takes `media`: audio, image or video records. Each record needs a credit: who made it, its licence and a source URL. A `src` is `asset:<sha256>.<ext>`, a file that the host serves, or `youtube:<id>` with `start` and `end` at most 120 seconds apart. No other URL loads. A technique lists its media, optionally per school, with the same no-fallback rule as facts.
- A voice of kind `sample` plays an audio media record.
- The host element takes `data-rk-media`, the base URL of the assets. `Demo(spec, media=...)` sets it. `save(specs, path, media=folder)` copies the assets of `specs` to `media/` beside the page.
- New module `rupaka.media`: `import_asset` stores a file by its SHA-256, `clip` and `still` cut a segment or a frame with ffmpeg, and `find_span` finds the time range of a phrase in a transcript (WebVTT, YouTube json3 or Whisper words).
- New demos `mridangam-strokes`, `mridangam-profile` and `violin-profile`. The demo `mridangam-real` and its two CC BY-NC 4.0 recordings stay in the git repository. The wheel and the source archive leave them out.

## 0.0.20

- New block `arrow` inside an `axis`: a straight arrow from `from` to `to` (numbers or state keys), for a vector, a force or a velocity. It has a filled head, a `label` that takes state values, `tone`, `width` and `dash`. With `head` false it is a plain bar, for a beam or a distance.
- `vector-sum` is a 2D demo: arrows for a, b and their sum on an axis, dashed copies that close the parallelogram after the gate, and a point that moves the end of b.
- A scene with no `look` is in the sky look when a body has `light`. The lamp alone then lights each body, so its day and night halves show, and there is no floor.
- `demo_sp` asks the model to draw a thing in the world, such as a lever, before the gate: a beam, a pivot, the forces and the distances, each distance on its own row. A force arrow has a length in proportion to its size, and the maths uses exact values.
- An `axis` with `yaxis` false has no y numbers, no y grid and no vertical axis line, for a side view. A bar (`arrow` with `head` false) has its label at its middle, and an arrow can take the tone `ink`.
- `check` does not call an arrow of zero length or a level bar an empty box.
- The docs of `tone` say that `no` (red) is only for a wrong idea, and the scene `label` must hold for every shot.
- `vector-sum` has equal units across and up, and its readout and caption say which b the prediction was for.

## 0.0.19

- A scene can now show space, circuits, networks and maps. `look: "sky"` gives a dark, lit view with no floor. `coords: "geo"` and `"globe"` read places as longitude and latitude.
- Four new blocks inside a scene: `path` (wires, roads, orbits, with `grow`), `links` (arcs as thick as the weights of a matrix), `points` (the real bright stars, or N places round a circle with names) and `drift` (dots that ride a path).
- A `body` can now follow state: `at`, `scale`, `orbit` with `angle`, `along` a path, `arc` of a ring, `spin`. It can wear the `earth` or `moon` picture, glow, light the scene, and be a `map`, `globe`, `plane`, `ring` or `disc`.
- A body with `drag` has a grip. The learner drags it, or presses A/D, and it writes a state key. The checker plays the keys of each grip.
- New shot `high`, and the keys R/F zoom a scene.
- The demo `panchangam-sky` shows the Sun and the Moon round the ring of the 27 nakshatras. `tools/live_author.py` asks a real Claude model for demos on five topics and checks them.
- The three.js bundle carries the two textures (about 120 KB).
- Six more gallery demos use the scene parts in other fields: `circuit-loop` (current), `attention-arcs` (self-attention), `sun-over-earth` (time zones on a globe), `flight-route` (a route on a map), `vector-sum` (a grip in the toon look) and `throw-angle` (the curve of a formula as a path).
- A `shot` takes `turn` and `tilt`, so the camera can face a picture from any side.
- A `path` and `points` with `of` take the `{x, y}` rows of `expr` with `over` and of `sample`. A closed path has no seam, and a corner of a path is sharp.
- A sky scene with no lamp body has a key light, so plain bodies have shade. A halo and a lamp take the colour of their body. The star figures and the ring names take the theme colours and the page font.
- `links` with a full matrix draws the arc from j to i on the other side from the arc from i to j. An arc between two bodies that stand one above the other bends to the side.
- In `globe` coords, a body, a circle and an orbit with no place are at the centre of the ball. The name of a place on the far side of the ball does not show. The names of `points` show at once.
- `validate` gives an error, not a crash, for a `uv` that is not a list and for a grip whose `at` is short. A name of `points` has at most 24 characters. The think rule follows a chain of parts, so `links` to a body that rides a path wait for the gate as the body does.
- A ring or a disc makes a new shape only when a key of its `arc` changes. With reduced motion, a `spin` and the `sun` surface stand still when the view draws again. When the host cannot save a prediction, the gate prompt shows the current state.
- Demo fixes: `vector-sum` lets the grip reach the point that its caption asks for. In `throw-angle` the ball flies to where it lands at every angle. In `flight-route` the plane is at each city when the label shows the distance to it. `sun-over-earth` gives 18 hours, not -6, for a Sun west of London. `panchangam-sky` names tithi 30 Amavasya and counts the nakshatras from 1.
- An orbit grip with no `range` writes an angle from 0 to under 360, so a slider on the same key does not stop at its end. A press anywhere on the disc of a body takes its grip. A press or a key on a locked grip shows "Lock in your prediction first." beside it.
- In the sky look a chip has a dark panel, so it reads over a bright body. `check` measures a chip over a scene against the pixels under it, in the light and the dark mode.
- `throw-angle` is a 2D demo: the flight is a `plot` on an `axis`, and the last throw stays faint. The flight stops where the ball lands. `panchangam-sky` has a days slider that moves the Sun about 1 degree and the Moon about 13 degrees a day. It no longer shows the 12 rashis or the star figures, and its intro says how tithis are numbered.
- A drag on a body with `nudge` stops on a whole number of nudges. In `sun-over-earth` a nudge is one hour (15 degrees), and in `vector-sum` it is 1. `circuit-loop` says that R is the resistor and that the lamp's small resistance is left out.
- The block manifests and `demo_sp` say when to use a scene and how to make it easy to read. The new docs page `scenes.md` collects these rules.

## 0.0.18

adding skills

## 0.0.17

- The dot on the `ohms-law` demo can be dragged now. Its y is a derived value, so it needs `along`, and the spec did not have it. A new test checks that every dot in the shipped demos that sits on a derived value has `along` (the `cut-off` dot of `rc-low-pass` is only a mark). The dot on `rc-low-pass` already dragged in 0.0.16; a test now keeps it so.
- After Lock in, a plot with a guess names its two curves: a small tag `your guess` by the dashed curve and `true` by the true curve. The tags sit where the two curves are far apart, stay inside the axis, and grow on a narrow screen so that they stay readable. Where the guess is the true curve, one tag says `your guess, true`. The tags use the theme colours, so they work in the dark theme.
- The dot on `rc-low-pass` now drags at once after Lock in. At the start state the `cut-off` mark sat on top of it and took the grab. A mark that only shows a value, and a plot line, no longer take pointer events, so the dot that drags always gets the grab. Text on a plot can no longer be selected by a missed drag. Where the guess is the true curve, the tag `your guess, true` now sits in the nearest place where it touches no label, dot or line, so it no longer covers the axis label.
- rupaka now owns the presentation stage code that came from abhyasa. The file `rupaka/static/stage.js` is the presenter window, the laser and the audience stage, with the same code as abhyasa's `core/stage.js`. It sets `window.abhyasaStage` as before, and also `window.rupakaStage`. The module `rupaka.stagekit` has `room_spec(spec)` and `is_local(url)`, with the same names and signatures, and imports only the standard library. Both files are in the wheel.
- How a consumer changes: `from abhyasa.stagekit import room_spec, is_local` becomes `from rupaka.stagekit import room_spec, is_local`. The file that was `files('abhyasa')/'core'/'stage.js'` becomes `files('rupaka')/'static'/'stage.js'`. abhyasa's `stage.css` does not move in this release.

## 0.0.16

- A picture can have layers. The `layers` block holds `layer` blocks (sky, hill, water, sun, cloud, boat). Each layer has a place, a size, a turn, a fade and a depth, and a far layer moves less than a near one. A layer with `drag` has a handle that writes a state key. The new `timeline` block moves a time `t` with a bar, Play, markers and the keys A/D, Q/E and W. While a handle or the bar changes, a layer can show a faint ghost of its earlier place.
- The new fns `ease` (linear, in, out, inout, step) and `keyframes` (a value at a time from `[t, value]` keys) have Python twins. The demo `scene-dawn-to-dusk` shows a boat on a river from dawn to dusk.
- Six new demos on circuits and signals: `ohms-law`, `rc-charging`, `rc-low-pass`, `add-sine-waves`, `sampling-aliasing` and `the-spectrum`.
- New fns `sample` and `dft` for signals. A plot takes `ghost` and `tone`, and an axis takes `xlog`.
- A plot draws the learner's guess dashed after Lock in.
- A point can ride a curve: with `along`, its y follows its x, and a drag or the keys A/D change x only.

## 0.0.15

- A 3D scene that a host takes off the page and puts back (a tab switch) draws again. The view keeps its renderer while it is away. When the browser takes its WebGL context away, the view makes a new one when it comes back. Only a demo that the host replaces frees its context.

## 0.0.14

- A demo has an "Ask about this" control. It sends the `rk-ask` event with the learner's words, the demo, the current step and the values of its declared state, clipped. It sends no DOM and no HTML. A host that takes the event calls `preventDefault`. With no listener, the demo says "No tutor is on this page." `Rupaka.ask(el, text)` sends the same event from code.
- A spec turns the control off with `askable: false`. A host page turns it off or on with `askable=` on `host`, `page` and `Demo`, or `Rupaka.mount(el, {askable})`, and the host wins over the spec. Turn it off for a room's screen.
- A row of step boxes in a flow fits each box to its words and wraps the row. In a column under 480 px it becomes a list from the top down. Arrows no longer cover a box.
- An axis labels only every k-th tick, so labels never meet. The labels start at 0 on a round step, so the zero line says 0.

## 0.0.13

- The ask, a gate prompt and a gate context showed **bold** with its stars. Now these texts and the caption show bold in a `strong` element through one helper, `Rupaka.rich`, and `validate` refuses **bold** in the other texts.
- The README is short, with examples that run as tests, screenshots and animations, and its images show on PyPI. `docs/decisions.md` keeps the decisions that a maintainer needs.

## 0.0.12

- The panel of the board has six shapes, and each panel has one shape. A table has column names over rows of cells and an answer. A list has the same rows with no names. A flow of boxes (`node`, `edge`) shows a pipeline, a loop or a branch, one box at a time. A faded example hides parts of a row as `{"blank": value}`, and a blank shows at the next step or on a click. A card of a wrong idea (`myth`) shows "You might think" next to "In fact", with one line of why. Three stages (`"stages": true`) go from a case to a picture to the symbols.
- The board repairs a panel line that is too long: it keeps the line and cuts only its bad part. A panel line that has nothing in it drops, and a panel shows with its first row, so the page never shows an empty card. Bad panel lines do not end the board.
- A follow-up builds on the board before it. `play(..., {keep: true})` keeps the old marks at 30 % and the old panel at the top, with the new part under it. A thread turn can say what its panel showed (`shown`).
- Labels on the page never cover each other: a label with no free place drops. Marks on a formula part sit on their line, and they move again when the web fonts load.
- `plain_why(text)` finds the parts of a text that are not plain English: sentences of more than 20 words, a reading grade over 9, semicolons, vague words and nicknames. `plain_errors(spec)` checks the texts of a demo. `plain(ask, x)` writes a failing text again one time, and keeps the new text only when it is better and keeps the numbers, the maths and the code. `author` repairs a demo that is not plain with its repair prompt. Each spoken line of a board keeps its problems in `hard`, with no model call.
- The demo agent writes for a human learner of any level. It starts from a concrete case and says why. `demo_prompt` and `author` take an optional `level` line. Three gallery demos start from a concrete case.
- Less code: one walk of the blocks, one closure for the keys of the think rule, one pattern for the `{path}` slots, and fastcore `Path.read_json`, `Path.mk_write` and `last` in place of hand-written code.

## 0.0.11

- The panel of the board follows the steps. A panel row moves to the step whose line names it. A row that names nothing on the page drops. `key_terms`, `named` and `page_terms` find the words and maths tokens that a line and a row share.
- A cell of the panel can hold maths. A `$` sign does not count toward the length of a cell.
- The curve from a row to its line goes around the text, and a label stays off the lines that it marks.
- A mark on a part of a formula finds the block of that part. A label tries more places above the block before it gives up.

## 0.0.10

- A new module, `rupaka.board`, has the board of the screen guide, from abhyasa 0.0.16: the board language (`OPS`, `FIELDS`, `LIMITS`), `check_line`, `parse_board`, `clean_context`, `norm_tex`, the video cues (`cue_at`, `cue_quote`, `video_id`, `video_cues`) and `stream_board`. It needs only fastcore. `parse_board` and `stream_board` take `verbatim`, the check of a quote, so an app can give its own rules for sources.
- rupaka ships the board files: `static/board.js`, `static/board.css` and `static/texparts.js`, with Rough.js 4.6.6 and perfect-freehand 1.2.2 (MIT) in `static/vendor/board/`. `rupaka.board.assets()` gives their paths, and `rupaka.board.bundle('js')` and `bundle('css')` give one script and one style sheet.
- The script sets `window.rupakaBoard` and `window.rupakaTex`. The old names `window.abhyasaBoard` and `window.abhyasaTex` are the same objects, so abhyasa and Leela can move one step at a time.
- `paper.css` holds the tokens of the paper look (`--rk-paper`, `--rk-paper-ink`, `--rk-hand` and others). The paper theme of a demo and the side panel of the board both use them, so they look the same. `bundle('css')` starts with it.

## 0.0.9

- In an explainer, any block can have `step`. It shows when the state key `step` is at that value or more, and draws in from the left. The host moves on with `Rupaka.set(el, {step: n})`. A block that has its own `step` (a slider, a scene part) keeps it; put it in a `stack` to show it by step. `validate` refuses a step in a demo that predicts, and a step with no int state key `step`.
- `Rupaka.append(el, block, {into})` adds one block to a mounted demo with no rebuild, at the end or in a `stack` or `row`. It gives the path of the new block. `append(spec, block, into)` in Python adds the block only when the grown spec passes `validate`, and gives the errors.
- A new block, `pair`, shows one row of a worked example: input cells, an arrow and the answer. It can have two `heads` and a number `n`. The cells, the arrow and the answer draw in 80 ms apart.
- A new block, `flow`, shows two to five nodes and at most eight arrows, in a `row` (left to right) or a `cycle` (a loop). With no edges, each node points to the next. A skip arrow goes over the row and an arrow back goes under it. `validate` checks the node ids, the node text (at most 32 characters) and the arrow words (at most 3 words).
- `Rupaka.anchor(el, path)` gives the element of a block or of a part. Each block has a stable `data-rk-id`: its path in the spec, for example `blocks.2`, `blocks.2.cells.0` or `blocks.3.nodes.1`.
- A paper theme: `data-rk-theme="paper"` on the demo element or a parent gives a warm paper ground, light boxes, sketch lines and a hand font. `host`, `page` and `Demo` take `theme='paper'`. The light and dark page themes do not change.
- rupaka keeps the hand font Patrick Hand (SIL Open Font License 1.1) in `rupaka/static/fonts/`, with its licence in `LICENSES.txt`. `font_css` loads it.
- A manifest prop can have `least` and `most`, the count of items that a list allows.

## 0.0.8

- A new block family draws 3D scenes. The `scene` block holds `body`, `force`, `label3d` and `shot` blocks. Each one has a manifest and an example.
- A `body` is a `box`, `cylinder`, `cone`, `sphere`, `capsule`, `torus` or `group`. `in` puts it in another body, so it moves and turns with that body. An item of `rot` can be a state key, and a change of it eases over `turn` ms.
- A `force` is an arrow on a body. Its length is `mag` times the scene `scale`, so the arrows of one scene compare. It grows when it shows and when `mag` changes.
- A `label3d` is a chip with a leader line to a point. The chips of a scene never overlap. A chip goes to a free place around its point and keeps it while it stays free. A chip with no free place does not show.
- A `shot` is a named camera: `wide`, `side`, `front`, `top` or `close:<body id>`. The scene finds the framing from the bounds of what shows. The camera moves to the newest shot with easing. With `prefers-reduced-motion`, it cuts.
- With `bind`, a scene builds one step at a time. A part with `step: n` shows from step n. `steps` gives one line for each step. A/D or the arrows go back and on, 1-9 go to a step, Q/E turn the view and W/S tilt it.
- The look is toon style: flat colours in three soft bands, ink outlines from an edge pass on depth and normals, a soft floor and a blurred contact shadow. The colours come from the `--rk-*` vars, in light and dark.
- `Rupaka.cam(el, shot)` sets the key that a bound `shot` block reads, for the `cam` operation of a board. It gives `false` for a bad name. `shots(spec)` gives the shot names that a spec knows.
- `validate` refuses an unknown body kind, a size with the wrong count of numbers, a body id that is used twice, a body `in` a body below it, a force or a label `on` a missing body, a bad shot name, and a step outside the `steps` lines. A manifest prop can have `of`, a list of the values that it allows.
- rupaka keeps three.js 0.185.0 (MIT) in `rupaka/static/vendor/three/`. It loads only for a spec with a scene. `page` puts it in the page, and a server serves `bundle('three')` as `three.js` beside `rupaka.js`. The tests check the hash of each vendored file.
- `Rupaka.rgb(node, colour)` gives the RGB of a colour or a `--rk-*` var. `pixels` uses it now.
- The headless check starts Chromium with `--enable-unsafe-swiftshader`, so WebGL draws on a machine with no GPU.
- A spec with `"mode": "learn"` is an explainer. It has no gate, so it shows a thing at once, with no prediction step. The runtime shows a small "Explainer" label above the title. `validate` refuses a gate in an explainer, a block that waits for a gate, and a `mode` that is not `predict` or `learn`. A spec with no `mode` still needs a gate. `demo` takes `mode`.
- `rupaka.css` has shared tokens for space, radius, type size and motion: `--rk-s1` to `--rk-s6`, `--rk-r`, `--rk-r-s`, `--rk-t-lbl`, `--rk-t-meta`, `--rk-t-small`, `--rk-t-big`, `--rk-dur-1` to `--rk-dur-3` and `--rk-ease`. Each token takes the abhyasa var first, if the page has it. The block CSS uses these tokens.
- A disabled button shows as an outline with readable text. A selected option has a light tint of the accent colour. The reason box has no resize grip.
- A block that shows after the reveal moves up 6 px into its place. Its colour does not fade.
- With `prefers-reduced-motion`, rupaka stops all transitions and animations.
- The `ranklist` SVG is at most 360 px wide, so its text is near the size of the body text.
- The `grid` example says "strongest colour" in place of "darkest colour". The strongest colour is correct in light and dark.
- The selected day of a `wheel` fits inside its dot.
- The floor of a scene fades into the page. The view has no ground band and no cut edge.
- The parts of a scene have softer colours. On a dark page, a light part does not glare. Round parts show three soft bands, so they look round.
- A scene chip goes first to a free place that covers no part. Among those places, a place where its leader line crosses no other leader line wins. If each free place covers a part, the chip goes to the place that covers the least. A chip searches farther from its point than before.
- The step line of a scene shows above the Back and Next buttons. The step count uses the small meta type.
- The `wide` shot looks from a lower and closer angle: 30 degrees around, 18 degrees up.

## 0.0.7

- The fn `field` computes an `expr` formula for each cell of an n x n grid. It gives a list of n rows. Row `i` and column `j` go from 0 to n - 1. The formula can read `i`, `j` and number state keys. `n` is from 1 to 64, and the default is 16.
- A `field` formula can call `noise(i, j)`. It gives a value with mean 0 and variance 1. The same `seed`, `i` and `j` always give the same value. The default `seed` is 0. The runtime and `rupaka.spec.noise` give the same bits. A plain `expr` formula cannot call `noise`. It fails with `expr: no function "noise"`.
- The block `pixels` draws a list of rows of numbers as a grey image, one square per cell. The smallest value has the page colour and the largest value has the text colour. `lo` and `hi` set the ends of the scale. The image changes when the state changes. It is read-only.
- The `label` of `pixels` can hold `{path}`. The label shows above the image. It is also the `aria-label` of the image, which has the role `img`.
- `validate` refuses a `field` with an `n` that is not an int from 1 to 64, or a `seed` that is not an int. A bad formula gives its `expr:` error. In the browser, a bad formula stops the demo with the same error, as a bad `expr` does.
- A manifest prop can have `min` and `max`. `validate` refuses a value outside them with `must be from <min> to <max>`.
- `parse_expr(src, fns)` and `Rupaka.expr(src, fns)` take more functions by name in `fns`.
- The gallery has a new demo, `diffusion-noise`. It shows the forward noise of a diffusion model with a linear schedule.

## 0.0.6

- `Rupaka.open(el, gate)` opens a closed gate again, as the Try another button of the gate does. It removes the pick, the reason and the verdict, sets `gate.<id>` to `'open'` and hides the blocks that wait for the gate. It draws one time. It does not move the focus. It sends no `rk-predict`, adds nothing to `st.log` and does not call `save`. A gate that is open does not change, and the call gives `true`. A gate that waits for the host to save a prediction does not open, and the call gives `false`. An unknown gate gives `false`. It throws the same error as `Rupaka.state` when no demo is mounted in `el`.
- The Try another button and `Rupaka.open` use the same code. The button also removes the old verdict text now. Before, the button only hid it.

## 0.0.5

- `Rupaka.options(el, gate)` gives the option values of a gate, in the order that the gate shows them. Each value is the value itself, not the text that the gate shows. Options that come from the state are read after `derive`. An unknown gate gives `null`. It throws the same error as `Rupaka.state` when no demo is mounted in `el`.
- `Rupaka.settle(el, gate, pick, {answer})` draws the verdict with `answer` when the spec of the copy has no answer for the gate. `answer` is `{is: value}` or a path in the state, as in a gate. When the spec has an answer, the gate uses the answer in the spec. Rupaka does not write `answer` into the spec or the state. The rest of the 0.0.4 contract does not change.
- `Rupaka.settle` on a gate with no answer in the spec, and with no `answer`, now closes the gate with no verdict. In 0.0.4 it showed a broken verdict ("It is .").

## 0.0.4

- `Rupaka.state(el)` gives a copy of the input keys (the keys of `spec.state`) of the demo in `el`, with their values.
- `Rupaka.set(el, state)` sets the input keys that `state` has, runs `derive` one time and draws one time. It ignores other keys. It sends no `rk-predict` and adds nothing to `st.log`.
- `Rupaka.settle(el, gate, pick)` closes a gate as if the learner picked `pick`, and draws the verdict and the blocks that wait for the gate. A null `pick` closes the gate with no verdict. An unknown gate does nothing. It sends no `rk-predict` and adds nothing to `st.log`. The `settle(saved, message)` of the `rk-predict` detail does not change.
- `Rupaka.mount(el, spec, {save})` calls `save(state)` after each change of an input key, with the value that `Rupaka.state(el)` gives. A mount with no options does the same as in 0.0.3.
- `rupaka.poll` has `of_gate(spec, gate)` and `public(p)`: a choice question for a room from a demo gate, and the part of it that the room sees. They have the contract of `abhyasa.talk.ask_from_gate` and `public_ask`.
- `of_gate` writes the values in the prompt and the options as the demo shows them in the browser, so 2.0 shows as 2 and the options are text.
- The Python copies of the runtime, `js_str` and `show_value`, give the same text as the browser. Before, they differed for tiny and large floats, for ties such as 1.03125, and for a null in a list. `validate`, the `rules` seed and the `lookup` and `softmax` ids use them, so their result can change for those values only.

## 0.0.3

- `Rupaka.version` in the bundle is the package version. In 0.0.2 it said `0.0.1`. `bundle()` now writes the version in, so a version bump cannot leave it behind.

## 0.0.2

- A host can confirm a gate's prediction. The `rk-predict` event is cancelable, and its detail has `settle(saved, message)`. A host that calls `preventDefault()` keeps the gate pending until it calls `settle`. `settle(true)` shows the result. `settle(false, message)` opens the gate again, keeps the pick and the reason, and shows the message. A host that does not cancel the event sees the same gate as before.
- The package has an icon, and the docs have one too.

## 0.0.1

- A ranklist drag keeps the pointer: the browser no longer cancels it when you grab a row by its text.

- First version. A demo is a JSON spec of blocks over a small state. Named fns compute the derived values. A spec holds no code.
- 15 blocks: gate, readout, caption, row, stack, slider, toggle, choice, wheel (items or degrees), ranklist, bars, axis, point, plot and grid.
- 9 fns: rules (with wrong options from the other rows), rrf, softmax, lookup, expr (a small safe formula grammar), ids, pick, sort and fmt. Each fn has a Python twin.
- `validate` checks a spec and enforces the think rule: a block that shows the answer must wait for the gate.
- `page`, `save`, `show`, `md`, `Demo` and `Assets` put a demo in a file, a notebook, Markdown or a FastHTML page. It works offline.
- `check` draws a demo in a headless browser (Playwright's Chromium, never your own Chrome) and plays it: no errors, no network, hidden reveals, keys on each control, and contrast in light and dark.
- `author` asks a model for a demo, then validates, checks and repairs it two times at most.
- A gallery of five demos: vowel sandhi, reciprocal rank fusion, softmax and temperature, nakṣatra and pāda, and a parabola.
