// The board of the screen guide: marks drawn over the page, one step at a time, with one spoken line for each step.
// The server checked each mark (rupaka.board.check_line). Each mark is kept as its anchor plus an offset, and is drawn again
// when the page scrolls or changes size, so it stays on its thing. Text from the model goes in with textContent only.
// Rough.js and perfect-freehand (static/vendor/board, MIT) load on the first board.
//
// The look (numbers from Clicky, github.com/farzaa/clicky, MIT): a pointer flies to each mark on a quadratic arc (lift
// min(d * 0.2, 80) px, time clamp(d / 800, 0.6, 1.4) s, smoothstep) and grows to 1.3x as it lands, then settles on a spring
// (response 0.4, damping 0.6). A box is a soft glow that blooms and settles. A circle on a formula part or on words adds a
// marker under the glyphs (multiply on a light surface, screen on a dark one). Rings, underlines and sketches are
// perfect-freehand strokes with pressure, drawn on as a pen does. Arrows are one light Rough.js stroke with a filled head.
// Labels are pastel chips with a coloured bar and a thin leader line; a chip never covers its target, and it covers no line of the
// block that it marks when the page has a free place: above the block or in a margin. Marks of earlier steps
// fade to 45 %. A point is always weaker than a circle, so the circle stays the main mark of a step: see `point` in the API.
// The words of the spoken line light up as they are said. With prefers-reduced-motion, the pointer jumps, and
// marks and chips fade in for 150 ms. A sketch marks a part of a figure only. A picture of an idea is the side panel: a card on
// warm paper at the top right of the window, that the rows of the board fill step by step, each linked to its thing on the page.
//
// API (window.rupakaBoard, also window.abhyasaBoard: the old name, so a host that uses it works):
//   play(board, {labels, fast, quiet, auto, host, who, onVoice, point, voiceAt, notice, keep})   play a checked board; it stops the board that shows now.
//     keep    build on the board that shows now, for a follow-up question: its marks up to its step stay, at 30 %, and its side panel
//             stays at the top of the new panel, as it shows now, over a thin line. The new panel adds its title, head and rows under it.
//             An unfinished (streaming) board that `keep` replaces is not kept: what it kept stays. The marks of the board before stay,
//             and the panels of the two boards before (the first question and the last one), so the page does not fill up. Default false.
//     labels  {anchorId: {label: [x0, y0, x1, y1]}}, the label boxes of a figure, 0 to 1000 of the anchor. Default {}.
//     fast    draw each step at once, with no voice and no pointer flight. Default false.
//     quiet   no voice: the words are timed by their letters. host.speak is not called. Default false.
//     auto    go to the next step 1.2 s after the line is said. Default true (false when fast).
//     who     {model, where, who}: the model that wrote the board, shown in the strip as "Claude Sonnet · hosted · Anthropic", with the
//             words of the chip of the state line. Default none.
//     onVoice onVoice(on) when the learner turns the voice off or on in the strip. With it, the strip has a Voice button, and the
//             first board with a voice says once: "The tutor speaks each step aloud. Voice off stops the voice." Default none.
//     point   the look of a point mark (the setting guide.point), each one weaker than a circle. Default 'tick'.
//               'tick'  a short thin arrow that stops just before the target, with no ring.
//               'dot'   a small filled dot under the target, that pulses one time (no pulse with reduced motion).
//               'ring'  a short arrow and a ring on the target, thinner and smaller than a circle, at half the ink.
//             An unknown look gives the default.
//     voiceAt {model, where, who, local}: the voice that speaks the board, shown after the Voice button as "Pocket TTS · on this Mac". Default none.
//             `local: true` says that it runs on this Mac, and `local: false` that it is hosted. With no `local`, only the `where` "on this Mac" is local.
//     notice  {text, href, link}: one quiet line in the strip for this board, with a local link when `href` is a local path. Default none.
//     host    the hooks of the page that shows the board. Each one is optional:
//       resolve(id) -> Element|null   the element of anchor `id`. Default: document.querySelector('[data-guide-id="<id>"]').
//                                     A formula element names its parts in data-parts: JSON [[tex, elementId], ...]; the
//                                     board finds each part by its id inside the element, then in the document.
//                                     A token with no part element marks the whole formula element.
//       speak(text, onWord, done)     say `text`. Call onWord(k) when word k (from 0, split on white space) starts, and done()
//                                     at the end. It can return a function that stops the speech. The board ignores calls
//                                     after the step changes. Default: speechSynthesis, timed by letters when it has no voice.
//       demo(set)                     move the demo to `set` ({input: value}). Default: Rupaka.set on [data-guide-id="demo"],
//                                     only when each gate of the demo is done (never show the result first), with each value
//                                     made to fit its input first (fitDemo). A host demo must do its own gate check, and can
//                                     use rupakaBoard.fitDemo(spec, set).
//       assets                        the URL folder of rough.js and perfect-freehand.mjs (rupaka.board.assets().libs). Default '/vendor/'.
//     A board with `streaming: true` waits for more steps: it can start with step 1 only. The strip shows no step count and
//     no end line until finish(board).
//   add(step) -> bool    add one checked step to the streaming board that shows now. A step with the `n` of a step that is here
//                        grows it: its new strokes draw at their word (the server sends a step with its first mark, then again). When that board waits at its last step
//                        with auto on, it goes on to the new step. False when no streaming board shows.
//   finish(board) -> bool   the whole checked board for the streaming board that shows now: it adds the steps that are not
//                        there yet, takes the tier, sources and end of `board`, and stops the wait for steps. False when no
//                        streaming board shows, or when its steps are not the first steps of `board` (then play `board`).
//                        An `end` of '' shows no end line: the stream ended with no whole board.
//   stop()  note(text)  next()  back()  again()  seekVideo(t)  boxOf(at)  normTex(tex)
//   room(on)    the page column makes room for the picture of an idea at the top right, or takes its place back (see has-panel above)
//   timeline()  [op, part, ms] for each part of each mark of the step that shows: the order in which they draw
//   speakBrowser(text, onWord, done)   the default speak (speechSynthesis), for a host speak that falls back to it.
//   notice({text, href, link})          set the quiet line of the board that shows now (see play).
//   voiceAt({model, where, who, local}) name the voice that speaks the board that shows now, as after a fallback to the browser voice.
//   status(event)        the state line in the strip while the guide works: the `wait` text of a state event of the guide route
//                        ({wait, state, model, where, who, local, query, sources}), a chip "on this Mac" or "hosted · <who>", the seconds
//                        after 3 s while it asks, and Stop.
//   A board can carry `saved` ({title, url, undo}: "Saved to your vault: <title>. Undo" at the end; Undo posts to the local
//   path `undo`) and `hint` (a line for the open check, shown at the end).
//   demoAnchors(host) -> {anchors, demo: {slug, inputs, readouts, open}} | null   the anchors of the rupaka demo `host`: `demo` for
//                        the host, `in:<bind>` for each input of spec.state, `out:<n>` for each readout that shows (n from 1, in
//                        spec order). It sets data-guide-id on each one. An id of more than 40 characters is dropped, never cut.
//   state    {i, steps, tier, first, done, streaming} or null. `done` is true when each mark of the step shows in full.
//   pointer  {tip, to, flying} in window pixels, or null: where the tip of the pointer is, and the point that it flies to.
// Strokes (see rupaka.board.OPS) are the ops of the server, plus these rules of the page:
//   sketch   {at, pts}: drawn only when the element of its anchor is a figure (an img, svg, canvas or video, or inside a figure or
//            [data-guide-id="figure"]). A sketch on any other anchor is dropped: it never draws over the words.
//   panel    {title, head, cols, numbered}: starts the side panel, fixed at the top right of the window (#board-panel). The panel
//            is the place of the tutor's small concrete example. A new panel line starts a new beat: its rows replace the rows before.
//   row      {cells, to, at, chain}: one row of the panel that shows with its step and stays for the next steps. Each cell is a box;
//            `to` comes after an arrow, in the accent. Maths in a cell, a head, a title, a column name or a note (`$…$`, or a bare token
//            such as w_1x_1, x_i or \sum_i) draws as in the strip: KaTeX where the page loaded it, else <sub> and <sup>. With `at`, the
//            row draws its own circle on that thing at its word, a hand-drawn curve from it 120 ms later (up into the gap over its line,
//            along the edge of the column, then into the row from the left, so it crosses no line of text), then the row when the curve lands, each cell 80 ms after the one before (the circle and the
//            curve hide when the thing is not on the page; the row stays). With `chain`, the cells are words with arrows between; the chains of one panel line up on one grid.
//            On D next the panel and its rows stay as they are; only the rows of the new step come. While the panel shows, the
//            body has the class `has-panel`, and the page column moves left with its width kept. Below 1100 px the panel stands in the page, under
//            the thing that its first row marks.
//   Before a step draws, the page scrolls its first mark into view when it is off screen or under the strip.
//   note     {text}: one quiet line of the panel.
//            A cell (or `to`) {blank: value} is a part for the learner to fill: an empty dashed box that shows its value when the
//            next step plays, or when the learner clicks it (or presses Enter on it).
//   panel {stages: true}: its rows are a case, a picture and the symbols, each with its name over it.
//   myth     {think, fact, why}: a card of a wrong idea: "You might think" and the idea, "In fact" and the fact, then one line of why.
//   node     {id, text}: one box of a flow diagram in the panel. The boxes go from the top down: a box is one rank under the boxes
//            that point to it, and the boxes of one rank stand side by side (a branch).
//   edge     {from, to, text}: an arrow from box `from` to box `to`, with a short label. An arrow to a box above it, or to the same
//            box, is a loop: it goes around on the right side. Each new box or arrow lays out the diagram again, and the arrows move
//            with their boxes. A cell, a word or a box does not wrap: the panel makes its type smaller, to 80 %, before it lets one wrap.
//   A circle, box, underline or label needs a thing under it: on a bare point, on a box of no size, or on a part of its anchor
//   with no text and no picture in it, it is not drawn (it would be an empty mark). The server drops a bare point too.
// Events on document: board:first (the first mark shows), board:stop (detail.by is 'learner' after Esc or Stop, else '').
(() => {
  if (window.rupakaBoard || window.abhyasaBoard) { window.rupakaBoard = window.abhyasaBoard = window.rupakaBoard || window.abhyasaBoard; return; }
  const NS = 'http://www.w3.org/2000/svg', WAIT = 1200, LOOKS = ['tick', 'dot', 'ring'];
  let pf = null, st = null;   // the pen module, and the board that shows now
  const script = src => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), {src, onload: ok, onerror: no})));
  const libs = async base => {
    if (!window.rough) await script(base + 'rough.js');
    if (!pf) pf = await import(base + 'perfect-freehand.mjs');
  };
  const normTex = s => { s = String(s || '').replace(/\s+/g, ''); for (let t; (t = s.replace(/\{(\\[A-Za-z]+|[^{}\\])\}/g, '$1')) !== s;) s = t; return s; };
  const flat = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const seen = el => el && el.isConnected && (el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null);
  const pageRect = r => ({x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height});
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- motion -----------------------------------------------------------------------------------------------------------
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = p => p * p * (3 - 2 * p);                                      // Clicky's flight
  const pen = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;          // a hand speeds up, then slows
  function spring(ms, response = .4, damping = .6) {                            // SwiftUI .spring(response:, dampingFraction:), 0 to 1
    if (ms <= 0) return 0;
    const t = ms / 1000, w = 2 * Math.PI / response, z = damping, wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t));
  }

  // --- the host: where anchors, voice, demo and pen files come from -------------------------------------------------------
  const HOST = {resolve: id => document.querySelector(`[data-guide-id="${CSS.escape(id)}"]`), speak: voice, demo: rupaka, assets: '/vendor/'};
  const hooks = () => st ? st.host : HOST;
  const anchorEl = id => { try { const e = hooks().resolve(String(id)); return e instanceof Element ? e : null; } catch (e) { return null; } };

  // The box of a run of words inside `el`, from its text nodes (not the hidden MathML of a formula).
  function textBox(el, words) {
    const nodes = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {acceptNode: n => n.parentElement.closest('.katex-mathml, script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
    let all = '';
    for (let n; (n = tw.nextNode());) { nodes.push([n, all.length]); all += n.data; }
    const w = flat(words), edge = c => /[\p{L}\p{N}_]/u.test(c);   // whole words, as the server checks them: "form" is not in "transform"
    const re = new RegExp((edge(w[0]) ? '(?<![\\p{L}\\p{N}_])' : '') + w.split(' ').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')
                          + (edge(w[w.length - 1]) ? '(?![\\p{L}\\p{N}_])' : ''), 'u');   // white space made single
    const m = re.exec(all.toLowerCase());
    if (!m) return null;
    const where = k => { let i = nodes.length - 1; while (i > 0 && nodes[i][1] > k) i--; return [nodes[i][0], k - nodes[i][1]]; };
    const r = document.createRange(), [a, ao] = where(m.index), [b, bo] = where(m.index + m[0].length);
    r.setStart(a, ao); r.setEnd(b, Math.min(bo, b.data.length));
    const rs = [...r.getClientRects()];
    return rs.length ? {...pageRect(rs[0]), el: a.parentElement, glyphs: true} : null;   // the first line only, so a mark on words that wrap stays on one line
  }

  // The box of a part of a formula. KaTeX gives a part a box taller than its line, so in a passage a mark under it would land on the
  // next line: the part of an inline formula gets the height of its line of text. A part such as x_1 is narrow, so the box is at
  // least PART px wide around its middle, and a mark on it reads as a mark.
  const PART = 28;
  function partBox(part, el) {
    const r = pageRect(part.getBoundingClientRect()), over = q => Math.min(q.y + q.h, r.y + r.h) - Math.max(q.y, r.y);
    const qs = INLINE_BOX.test(getComputedStyle(el).display) ? [...el.getClientRects()].map(pageRect).filter(q => over(q) > 0) : [];
    const line = qs.sort((p, q) => over(q) - over(p))[0];   // the line of the formula that the part is on: the most overlap
    const w = Math.max(r.w, PART), x = r.x + r.w / 2 - w / 2;
    return line ? {x, w, y: line.y, h: line.h} : {x, w, y: r.y, h: r.h};
  }

  // The box of an anchor in page pixels, or null when it is not on the page now. `el` is the element under it.
  function locate(at) {
    const a = typeof at === 'string' ? {a: at} : at || {}, el = anchorEl(a.a);
    if (!seen(el)) return null;
    const R = {...pageRect(el.getBoundingClientRect()), el};
    if (a.tex != null) {
      let parts = []; try { parts = JSON.parse(el.dataset.parts || '[]'); } catch (e) {}
      const hit = parts.find(p => normTex(p[0]) === normTex(a.tex)), pid = hit && String(hit[1]);
      const part = pid && (el.querySelector('#' + CSS.escape(pid)) || document.getElementById(pid));
      return seen(part) ? {...partBox(part, el), el: part, glyphs: true} : R;   // no part element: the whole formula, so the stroke stays
    }
    if (a.text != null) return textBox(el, a.text);
    const rel = b => ({x: R.x + R.w * b[0] / 1000, y: R.y + R.h * b[1] / 1000, w: R.w * (b[2] - b[0]) / 1000, h: R.h * (b[3] - b[1]) / 1000, el});
    if (a.label != null) { const b = (st && st.labels[a.a] || {})[a.label]; return b ? rel(b) : null; }
    if (a.box) return rel(a.box);
    if (a.pt) return {x: R.x + R.w * a.pt[0] / 1000, y: R.y + R.h * a.pt[1] / 1000, w: 0, h: 0, pt: true, el};
    return R;
  }
  const boxOf = at => { const b = locate(at); return b && {x: b.x, y: b.y, w: b.w, h: b.h, ...(b.pt && {pt: true})}; };

  // Is the surface under `el` dark? From the first background colour up the tree; a picture counts as light (a figure card).
  const tone = {}, probe = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  function lum(c) {
    if (c in tone) return tone[c];
    probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = c; probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    return (tone[c] = a < 200 ? null : (.2126 * r + .7152 * g + .0722 * b) / 255);
  }
  function dark(el) {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (/^(IMG|CANVAS|VIDEO|svg)$/.test(e.tagName) || e.ownerSVGElement) return false;
      const c = getComputedStyle(e).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) { const l = lum(c); if (l != null) return l < .5; }
    }
    const l = lum(getComputedStyle(document.body).backgroundColor);
    return l != null ? l < .5 : matchMedia('(prefers-color-scheme: dark)').matches;
  }

  // --- layers -------------------------------------------------------------------------------------------------------------
  // The host is 1 px with overflow shown, so it never makes the page larger. The marker layers are outside it, at the top of
  // the page, so that their blend mode mixes with the page under them, not with the board only.
  function host() {
    let h = document.getElementById('board-host');
    if (!h) {
      h = Object.assign(document.createElement('div'), {id: 'board-host'});
      h.setAttribute('aria-hidden', 'true');
      const glows = Object.assign(document.createElement('div'), {className: 'board-glows'});
      const svg = svgEl('svg'); svg.id = 'board-layer';
      const ptr = Object.assign(document.createElement('div'), {id: 'board-pointer'});
      const tri = svgEl('svg'); tri.setAttribute('viewBox', '-8 -8 16 16');
      const p = svgEl('path'); p.setAttribute('d', 'M0 -9.24 L8 4.62 L-8 4.62 Z'); tri.append(p); ptr.append(tri);
      h.append(glows, svg, ptr);
      document.body.append(h);
      for (const blend of ['multiply', 'screen']) {
        const s = svgEl('svg', 'board-hl'); s.dataset.blend = blend; s.setAttribute('aria-hidden', 'true');
        document.body.append(s);
      }
    }
    return h;
  }
  const layer = () => host().querySelector('#board-layer');
  const hlLayer = blend => document.querySelector(`.board-hl[data-blend="${blend}"]`);
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const svgEl = (tag, cls) => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); return e; };

  // --- point lists for strokes: [x, y, pressure] ----------------------------------------------------------------------------
  function dense(path, step = 2) {   // a polyline with a point each `step` px
    const out = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1], [bx, by] = path[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
    }
    return out;
  }
  const press = (pts, a = .35, m = .8, b = .3) => pts.map(([x, y], i) => { const u = i / Math.max(1, pts.length - 1); return [x, y, u < .3 ? a + (m - a) * u / .3 : m + (b - m) * (u - .3) / .7]; });
  const length = pts => pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
  function ring(b, pad, seed) {   // one loop with a 0.55 rad overrun and a 5 % spiral, as a hand draws it
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = b.w / 2 + pad, ry = b.h / 2 + pad * .8, out = [];
    for (let i = 0; i <= 90; i++) { const u = i / 90, a = -2.3 + u * (2 * Math.PI + .55), k = 1 + .03 * Math.sin(3 * a + seed) + .05 * (u - .5); out.push([cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)]); }
    return out;
  }
  function svgPath(o) {   // perfect-freehand's outline as a smooth closed path
    if (o.length < 3) return '';
    const d = ['M', o[0][0].toFixed(1), o[0][1].toFixed(1), 'Q'];
    for (let i = 0; i < o.length; i++) { const [x0, y0] = o[i], [x1, y1] = o[(i + 1) % o.length]; d.push(x0.toFixed(1), y0.toFixed(1), ((x0 + x1) / 2).toFixed(1), ((y0 + y1) / 2).toFixed(1)); }
    return d.join(' ') + ' Z';
  }
  // A stroke part of a mark: its points, its pen, and when it draws (from the start of the mark, in ms).
  const stroke = (el, pts, {size = 3.4, thin = .6, at = 0, dur} = {}) => ({kind: 'pen', el, pts, size, thin, at, dur: dur || clamp(length(pts) * 1.1, 420, 720)});

  // Where an arrow starts: the first of 8 places around the target that is in the window and not on text.
  function onText(x, y) {
    let n, o;
    if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (!r) return false; n = r.startContainer; o = r.startOffset; }
    else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (!p) return false; n = p.offsetNode; o = p.offset; }
    if (!n || n.nodeType !== 3) return false;
    const r = document.createRange(); r.setStart(n, Math.max(0, o - 1)); r.setEnd(n, Math.min(n.data.length, o + 1));
    return [...r.getClientRects()].some(q => x >= q.left - 6 && x <= q.right + 6 && y >= q.top - 4 && y <= q.bottom + 4);
  }
  function freePlace(b) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.max(64, Math.min(110, Math.max(b.w, b.h) / 2 + 52));
    const tries = [-140, -40, 180, 0, 140, 40, -90, 90].map(d => [Math.cos(d * Math.PI / 180) * (R + b.w / 4), Math.sin(d * Math.PI / 180) * (R * .8 + b.h / 4)]);
    const ok = ([dx, dy]) => { const x = cx + dx - scrollX, y = cy + dy - scrollY; return x > 8 && y > 8 && x < innerWidth - 8 && y < innerHeight - 8 && !onText(x, y); };
    return tries.find(ok) || tries[0];
  }

  // --- around the text: a curve from a mark to its row leaves the mark through the gap next to its line, then goes along the edge of
  // the column, so it never crosses the lines of the passage. A chip goes where it covers no line of the thing that it marks.
  const NOT_TEXT = '.katex-mathml, script, style, #board-host, #board-panel, #guide-strip, #guide-show';
  const lineCache = new Map();
  function textLines(root) {   // the lines of text in `root`, in page px: one box for each line, from the boxes of its text nodes
    const c = lineCache.get(root), now = performance.now();
    if (c && now - c.t < 150 && c.x === scrollX && c.y === scrollY) return c.lines;
    const out = [], r = document.createRange();
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => n.parentElement && n.parentElement.closest(NOT_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
    for (let n, k = 0; (n = tw.nextNode()) && k < 3000; k++) {
      if (!n.data.trim()) continue;
      r.selectNodeContents(n);
      for (const q of r.getClientRects()) {
        if (q.width < 1 || q.height < 1) continue;
        const b = pageRect(q), line = out.find(l => Math.min(b.y + b.h, l.y + l.h) - Math.max(b.y, l.y) > Math.min(b.h, l.h) / 2);
        if (!line) { out.push(b); continue; }
        const x1 = Math.max(line.x + line.w, b.x + b.w), y1 = Math.max(line.y + line.h, b.y + b.h);
        line.x = Math.min(line.x, b.x); line.y = Math.min(line.y, b.y); line.w = x1 - line.x; line.h = y1 - line.y;
      }
    }
    out.sort((a, b) => a.y - b.y);
    lineCache.set(root, {t: now, x: scrollX, y: scrollY, lines: out});
    return out;
  }
  const INLINE_BOX = /^(inline|inline-block|inline-flex|inline-grid|contents|ruby)$/;
  function blockOf(b) {   // the block of text that holds box `b`: the first parent that is not inline, so a formula in a passage gives the paragraph
    let e = b && b.el;
    while (e && e !== document.body && (e.ownerSVGElement || INLINE_BOX.test(getComputedStyle(e).display))) e = e.parentElement;
    return e || null;
  }
  const pageOf = e => (e && e.closest('main, article')) || document.body;
  const cuts = (q, x0, y0, x1, y1) => Math.min(x0, x1) < q.x + q.w && q.x < Math.max(x0, x1) && Math.min(y0, y1) < q.y + q.h && q.y < Math.max(y0, y1);
  const area = (q, r) => Math.max(0, Math.min(q.x + q.w, r.x + r.w) - Math.max(q.x, r.x)) * Math.max(0, Math.min(q.y + q.h, r.y + r.h) - Math.max(q.y, r.y));
  // The column of the thing in box `b`: the lines of its block, their left and right edges, and the middle of the gap above and below the line of `b`.
  function column(b) {
    const root = blockOf(b), lines = root ? textLines(root) : [];
    if (!lines.length) return null;
    const cy = b.y + b.h / 2, mine = lines.filter(q => q.y <= cy && cy <= q.y + q.h);
    const top = mine.length ? Math.min(...mine.map(q => q.y)) : b.y, bot = mine.length ? Math.max(...mine.map(q => q.y + q.h)) : b.y + b.h;
    const over = lines.filter(q => q.y + q.h <= top + 1), under = lines.filter(q => q.y >= bot - 1);
    return {lines, page: textLines(pageOf(root)), l: Math.min(...lines.map(q => q.x)), r: Math.max(...lines.map(q => q.x + q.w)),
            top: lines[0].y, bottom: Math.max(...lines.map(q => q.y + q.h)),
            up: over.length ? (Math.max(...over.map(q => q.y + q.h)) + top) / 2 : top - 7, down: under.length ? (Math.min(...under.map(q => q.y)) + bot) / 2 : bot + 7};
  }
  // The points of a path from the mark in box `b` to the point `to` that crosses no line of text after its start: straight when it can,
  // else out through the gap next to the line of `b`, along the gap to the edge of the column on the side of `to`, along that edge, then
  // to `to`. Null when `b` is in no block of text.
  function around(b, to) {
    const c = column(b);
    if (!c) return null;
    const sx = b.x + b.w / 2, up = to[1] < b.y + b.h / 2, sy = up ? b.y - 1 : b.y + b.h + 1, gy = up ? c.up : c.down;
    const free = pts => pts.every((p, k) => !k || !c.page.some(q => cuts({x: q.x + 1, y: q.y + 1, w: q.w - 2, h: q.h - 2}, pts[k - 1][0], pts[k - 1][1], p[0], p[1]) && !(k === 1 && q.y <= sy && sy <= q.y + q.h)));
    const straight = [[sx, sy], [sx, to[1]], to];
    if (free(straight)) return straight;
    const right = to[0] > c.r || (to[0] >= c.l && c.r - sx < sx - c.l), lo = Math.min(gy, to[1]), hi = Math.max(gy, to[1]);
    const side = c.page.filter(q => q.y < hi && lo < q.y + q.h);   // the lines beside the way along the edge
    let ex = right ? Math.max(c.r, ...side.map(q => q.x + q.w)) + 12 : Math.min(c.l, ...side.map(q => q.x)) - 12;
    if (right && to[0] > c.r) ex = Math.min(ex, to[0] - 6); else if (!right && to[0] < c.l) ex = Math.max(ex, to[0] + 6);   // it stops before a thing outside the column
    return [[sx, sy], [sx, gy], [ex, gy], [ex, to[1]], to];
  }
  // An SVG path through `pts` with each corner rounded.
  function rounded(pts, r = 12) {
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let k = 1; k < pts.length - 1; k++) {
      const [a, b, c] = [pts[k - 1], pts[k], pts[k + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      if (la < .5 || lc < .5) continue;
      const q = Math.min(r, la / 2, lc / 2), p0 = [b[0] + (a[0] - b[0]) * q / la, b[1] + (a[1] - b[1]) * q / la], p1 = [b[0] + (c[0] - b[0]) * q / lc, b[1] + (c[1] - b[1]) * q / lc];
      d += ` L${p0[0].toFixed(1)} ${p0[1].toFixed(1)} Q${b[0].toFixed(1)} ${b[1].toFixed(1)} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
    }
    const e = pts[pts.length - 1];
    return d + ` L${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
  }

  // --- marks: `place` reads the page and builds the parts; `paint` sets them for one moment ------------------------------------
  const PASTEL = ['pink', 'green', 'blue', 'yellow', 'violet', 'peach'], MARKS = ['circle', 'box', 'underline', 'label'], PANEL = ['panel', 'row', 'note', 'node', 'edge', 'myth'];
  // Whether the box `b` of a mark holds a thing to mark: words, a formula part or a picture. A mark on empty space is not drawn.
  const REPLACED = /^(IMG|SVG|CANVAS|VIDEO|INPUT|TEXTAREA|SELECT|BUTTON|IFRAME|PICTURE)$/i;
  const meets = (r, b) => r.width > 0 && r.height > 0 && r.left + scrollX < b.x + b.w && b.x < r.right + scrollX && r.top + scrollY < b.y + b.h && b.y < r.bottom + scrollY;
  function inked(b) {
    if (b.pt || b.w < 2 || b.h < 2) return false;
    if (b.glyphs) return true;
    const el = b.el;
    if (!el) return false;
    if (REPLACED.test(el.tagName) || el.ownerSVGElement) return meets(el.getBoundingClientRect(), b);
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), r = document.createRange();
    for (let n, k = 0; (n = tw.nextNode()) && k < 3000; k++) {
      if (n.nodeType === 1) { if ((REPLACED.test(n.tagName) || n.tagName.toLowerCase() === 'svg') && seen(n) && meets(n.getBoundingClientRect(), b)) return true; continue; }
      if (!n.data.trim()) continue;
      r.selectNodeContents(n);
      if ([...r.getClientRects()].some(q => meets(q, b))) return true;
    }
    return false;
  }
  // One light Rough.js stroke from `from` to `to` in the group of mark `m`, then a filled head that springs in. `w` scales its weight. It adds its parts and gives when it ends.
  // With `way` (points from `around`), the shaft follows that way, with round corners and less wobble, so it stays off the text.
  function inkArrow(m, parts, from, to, at = 0, w = 1, cls = 'board-fill', way = null) {
    const rc = rough.svg(layer()), ink = css('--board-ink') || '#b5551c';
    const c = way ? way[way.length - 2] : [(from[0] + to[0]) / 2 + (to[1] - from[1]) * .18, (from[1] + to[1]) / 2 - (to[0] - from[0]) * .18];
    const pen = {stroke: ink, strokeWidth: 1.8 * w, disableMultiStroke: true, preserveVertices: true, seed: m.seed};
    const shaft = way ? rc.path(rounded(way), {...pen, roughness: .25, bowing: .2}) : rc.curve([from, c, to], {...pen, roughness: .7, bowing: .6});
    m.g.append(shaft);
    const line = shaft.querySelector('path'), L = line ? line.getTotalLength() : 0, dur = clamp(L * 1.4, 380, 640);
    if (line) { line.setAttribute('stroke-linecap', 'round'); parts.push({kind: 'dash', el: line, L, at, dur}); }
    let tip = to, a = Math.atan2(to[1] - c[1], to[0] - c[0]);
    if (L) { const P = line.getPointAtLength(L), Q = line.getPointAtLength(Math.max(0, L - 10)); tip = [P.x, P.y]; a = Math.atan2(P.y - Q.y, P.x - Q.x); }   // the head turns with the end of the line
    const head = svgEl('path', cls); m.g.append(head);
    parts.push({kind: 'head', el: head, tip, a, w, at: at + dur * .92});
    return at + dur;
  }
  function place(m) {
    const o = m.o;
    if (PANEL.includes(o.op)) return placePanel(m);
    const svg = layer();
    const b = o.at !== undefined ? locate(o.at) : null;
    if (o.at !== undefined && !b) return hide(m);
    if (MARKS.includes(o.op) && !inked(b)) { m.skip = true; return hide(m); }   // no thing under it: no empty mark
    if (o.op === 'sketch' && !onFigure(b.el)) return hide(m);   // a sketch marks a part of a figure only: never a shape over the words
    if (!m.g && o.op !== 'label' && o.op !== 'box') { m.g = svgEl('g'); m.g.dataset.op = o.op; m.g.dataset.step = m.step; svg.append(m.g); }
    if (m.g) { m.g.replaceChildren(); m.g.style.display = ''; }
    const parts = [];
    let target = b && {x: b.x, y: b.y, w: b.w, h: b.h};
    for (const e of [m.g, m.hl, m.el, m.lead]) if (e) e.style.display = '';
    const pathIn = (g, cls) => { const p = svgEl('path', cls); g.append(p); return p; };
    const arrow = (from, to, at, w, cls) => inkArrow(m, parts, from, to, at, w, cls);
    if (o.op === 'circle') {
      if (b.glyphs) {   // a marker through the middle of the glyphs: they stay sharp and get a tint
        const blend = dark(b.el) ? 'screen' : 'multiply', size = Math.max(8, b.h * .92);
        if (!m.hl || m.hl.ownerSVGElement !== hlLayer(blend)) { if (m.hl) m.hl.remove(); m.hl = svgEl('path', 'board-marker'); m.hl.dataset.op = 'marker'; m.hl.dataset.step = m.step; hlLayer(blend).append(m.hl); }
        const inset = Math.min(size * .42, b.w / 2 - 1);
        parts.push(stroke(m.hl, press(dense([[b.x + inset, b.y + b.h * .55], [b.x + b.w - inset, b.y + b.h * .5]]), .9, 1, .9), {size, thin: 0, dur: 420}));
      }
      parts.push(stroke(pathIn(m.g, 'board-fill board-ring'), press(ring(b, b.glyphs ? 9 : 12, m.seed)), {size: 3.3, at: b.glyphs ? 160 : 0}));
    }
    if (o.op === 'underline') parts.push(stroke(pathIn(m.g, 'board-fill'), press(dense([[b.x - 3, b.y + b.h + 5], [b.x + b.w * .5, b.y + b.h + 7], [b.x + b.w + 4, b.y + b.h + 3]])), {size: 3.5}));
    if (o.op === 'box') {   // a soft glow that blooms, then settles: no frame on the text
      if (!m.el) { m.el = Object.assign(document.createElement('div'), {className: 'board-glow'}); m.el.dataset.op = 'box'; m.el.dataset.step = m.step; host().querySelector('.board-glows').append(m.el); }
      const pad = 10, py = b.glyphs ? Math.min(pad, b.h * .25) : pad; m.el.hidden = false; m.dark = dark(b.el);   // on words: at most a quarter line above and below, so it stays inside its line
      Object.assign(m.el.style, {left: b.x - pad + 'px', top: b.y - py + 'px', width: b.w + 2 * pad + 'px', height: b.h + 2 * py + 'px'});
      m.el.classList.toggle('on-dark', m.dark);
      parts.push({kind: 'glow', el: m.el, at: 0, dur: 1200});
    }
    if (o.op === 'point') {   // weaker than a circle in each look (see `point` in the API), so a circle stays the main mark
      const look = st.point, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      m.g.dataset.look = look;
      if (look === 'dot') {   // a small dot under the target; one soft pulse goes out from it
        const x = cx, y = b.pt ? cy : b.y + b.h + 7, dot = svgEl('circle', 'board-weak board-dot');
        dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1)); m.g.append(dot);
        parts.push({kind: 'dot', el: dot, at: 0, dur: 260});
        if (!reduced() && !m.still) { const p = svgEl('circle', 'board-pulse'); p.setAttribute('cx', x.toFixed(1)); p.setAttribute('cy', y.toFixed(1)); m.g.append(p); parts.push({kind: 'pulse', el: p, at: 120, dur: 700}); }
      } else {
        if (!m.off) m.off = freePlace(b);
        const a = Math.atan2(m.off[1], m.off[0]), ca = Math.cos(a), sa = Math.sin(a);
        if (look === 'tick') {   // a short thin arrow that stops 6 px before the edge of the target: no ring, so it never looks like a circle
          const e = Math.min(Math.abs(ca) > 1e-6 ? b.w / 2 / Math.abs(ca) : 1e9, Math.abs(sa) > 1e-6 ? b.h / 2 / Math.abs(sa) : 1e9) + 6;
          arrow([cx + ca * (e + 30), cy + sa * (e + 30)], [cx + ca * e, cy + sa * e], 0, .75, 'board-weak');
        } else {   // 'ring': a short arrow and a ring, thinner and smaller than a circle, at half the ink
          const r = Math.max(b.w, b.h) / 2 + 7, end = arrow([cx + ca * (r + 36), cy + sa * (r + 36)], [cx + ca * r, cy + sa * r], 0, .7, 'board-weak');
          parts.push(stroke(pathIn(m.g, 'board-weak board-ring'), press(ring(b, 4, m.seed)), {size: 1.8, at: end - 80}));   // the ring is the last child: it is on the target
        }
      }
    }
    if (o.op === 'arrow') {
      const f = locate(o.from), t = locate(o.to);
      if (!f || !t) return hide(m);
      const fx = f.x + f.w / 2, fy = f.y + f.h / 2, tx = t.x + t.w / 2, ty = fy < t.y ? t.y - 5 : t.y + t.h + 5;
      arrow([fx, fy], [tx, ty]);
      target = {x: t.x, y: t.y, w: t.w, h: t.h};
    }
    if (o.op === 'sketch' && pf) {
      const W = b.pt ? 240 : b.w, H = b.pt ? 90 : b.h;
      const pts = o.pts.map(([x, y]) => [b.x + W * x / 1000, b.y + H * y / 1000]);
      if (b.pt) { const ax = pathIn(m.g, 'board-axis'); ax.setAttribute('d', `M${b.x} ${b.y - 6} V${b.y + H} H${b.x + W + 6}`); }
      parts.push(stroke(pathIn(m.g, 'board-fill'), press(dense(pts, 3), .4, .8, .45), {size: 3.6, dur: clamp(length(pts) * 1.1, 420, 900)}));
    }
    if (o.op === 'label') { if (!placeLabel(m, b)) return hide(m); parts.push({kind: 'chip', at: 0, dur: 900}); }
    m.parts = parts; m.aim = target; m.ok = true;
    m.life = parts.reduce((s, p) => Math.max(s, p.at + (p.dur || 300)), 0) + (parts.some(p => p.kind === 'head') ? 500 : 0);
    return true;
  }
  // The side panel: one card at the top right of the window that the rows of the board fill, step by step (see the API).
  const INLINE = 1100;   // below this window width the panel stands in the page
  // The side pane (pane.js) owns the right side: while it is open, the panel and the Show card stand in the page, as below 1100 px.
  const inPage = () => innerWidth < INLINE || document.documentElement.classList.contains('rh-open');
  function panelEl() {
    let p = document.getElementById('board-panel');
    if (!p) {
      p = el('div', 'board-panel', null); p.id = 'board-panel'; p.setAttribute('role', 'region'); p.setAttribute('aria-label', 'The example of the tutor');
      p.append(el('p', 'board-panel-title', ''), el('p', 'board-panel-head', ''), el('div', 'board-panel-cols', null), el('div', 'board-panel-rows', null));
      if (st && st.past && st.past.panel) p.prepend(st.past.panel);   // the panel of the board before, as it showed: the new rows come under it
      host().append(p);
      room(true);
      requestAnimationFrame(() => st && into(st.marks.filter(m => m.step === st.i && m.drawn).slice(-1)));   // after the layout settles: the newest mark of the step is in view
    }
    return p;
  }
  // The panel of the board that shows now as one block that does not change, for the board that builds on it (`keep`): its shape classes
  // and grid with it, its blanks shown, and no ids. The block in it stays, and none in that one: the panels of two boards before show at most.
  function pastOf(p) {
    const d = el('div', 'board-panel-past', null);
    for (const c of ['cols', 'chains', 'numbered', 'stages', 'wrap']) d.classList.toggle(c, p.classList.contains(c));
    for (const v of ['--grid', '--chain', '--fit']) { const x = p.style.getPropertyValue(v); if (x) d.style.setProperty(v, x); }
    d.append(...[...p.children].map(c => c.cloneNode(true)));
    d.querySelectorAll(':scope > .board-panel-past .board-panel-past').forEach(e => e.remove());
    d.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    d.querySelectorAll('.blank').forEach(e => e.classList.add('shown'));
    d.querySelectorAll('button').forEach(e => { e.disabled = true; e.tabIndex = -1; });
    d.setAttribute('aria-label', 'The example before');
    return d;
  }
  const live = p => [...p.children].filter(e => !e.classList.contains('board-panel-past'));   // title, head, columns, rows
  const newest = p => { if (p.querySelector(':scope > .board-panel-past')) p.scrollTop = p.scrollHeight; };   // under the block before: the new part is in view
  function panelGone() { const p = document.getElementById('board-panel'); if (p) p.remove(); room(!!document.getElementById('guide-show')); }
  // One place for a picture of an idea (this panel, or the Show card of the guide): while it shows, the body has `has-panel`, and the page
  // column moves left into the free gutter with its width kept, so no line wraps again and no mark moves down. Only when the gutter is
  // too small does the column get narrower. Below 1100 px the picture stands in the page, so the column stays.
  function room(on) {
    const main = document.querySelector('main'), pic = document.getElementById('board-panel') || document.getElementById('guide-show');
    document.body.classList.toggle('has-panel', !!on);
    if (!main) return;
    main.style.marginLeft = main.style.maxWidth = '';
    if (!on || inPage() || (pic && pic.classList.contains('inline'))) return;
    const left = pic ? pic.getBoundingClientRect().left : innerWidth - 16 - Math.min(440, innerWidth * .36);   // before the panel comes: its place (board.css --panel-w)
    const r = main.getBoundingClientRect(), over = r.right - (left - 24);
    if (over <= 0) return;
    const shift = Math.min(over, Math.max(0, r.left - 16));
    main.style.marginLeft = r.left - shift + 'px';   // the right margin stays auto: the width stays
    if (over > shift) main.style.maxWidth = r.width - (over - shift) + 'px';
  }
  function dockPanel(p, b) {   // in the page under the marked thing below 1100 px or beside the pane; else fixed at the top right (board.css)
    if (b !== undefined) p._at = b;
    b = p._at;
    const at = b && b.el && b.el.isConnected ? b.el : document.documentElement.classList.contains('rh-open') && document.querySelector('main h1');
    const inline = inPage() && at;
    p.classList.toggle('inline', !!inline);
    if (inline) { const after = at.closest('pre, p, li, figure, section, .check') || at; if (after.nextElementSibling !== p) after.after(p); }
    else if (p.parentElement !== host()) host().append(p);
  }
  // The pane opens or closes: the panel and the Show card go into the page, or back to the top right.
  new MutationObserver(() => {
    const p = document.getElementById('board-panel'), c = document.getElementById('guide-show');
    if (p) dockPanel(p);
    if (c) {
      const main = document.querySelector('main'), h1 = main && main.querySelector('h1'), inline = inPage() && main;
      c.classList.toggle('inline', !!inline);
      if (inline && !main.contains(c)) h1 ? h1.after(c) : main.prepend(c); else if (!inline && c.parentElement !== document.body) document.body.append(c);
    }
    if (p || c) room(true);
  }).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
  // The columns of a panel: one CSS grid (--grid) for the heads and for each row that is not a chain, so each head stands over its cells.
  // With n columns: n - 1 columns of cells, a column for the arrow, then the column of the answer. A numbered panel has a column for the number first.
  function grid(p, n) {
    p.classList.toggle('cols', n > 1);
    p.dataset.cols = n > 1 ? n : '';
    if (n < 2) return p.style.removeProperty('--grid');
    p.style.setProperty('--grid', `${p.classList.contains('numbered') ? '24px ' : ''}repeat(${n - 1}, minmax(0, 1fr)) 40px minmax(0, 1fr)`);
    [...p.querySelector(':scope > .board-panel-cols').children].forEach((h, k) => h.style.gridColumn = colAt(p, k, n));
  }
  // The grid column of thing k of a row (a head or a cell; 'arrow' or 'to' for the arrow and the answer): the last one goes in the column of the answer.
  function colAt(p, k, n) {
    const lead = p.classList.contains('numbered') ? 1 : 0;
    if (k === 'arrow') return String(lead + n);
    if (k === 'to' || k === n - 1) return String(lead + n + 1);
    return k < n - 1 ? String(lead + k + 1) : '';
  }
  // The chains of a panel: one grid for all of them (--chain), with a column for each word and a column for each arrow between, so
  // the words and the arrows of the rows line up. The rows are a subgrid of it, so each column is as wide as its widest word.
  // A pair in a panel of chains (a list) has its cells in the first columns and its answer in the last one, with a long arrow between.
  function chains(p) {
    const rs = [...p.querySelectorAll(':scope > .board-panel-rows > .board-row')].filter(r => r.dataset.beat === p.dataset.beat), ch = rs.filter(r => r.classList.contains('chain'));
    const parts = r => r.classList.contains('chain') ? r.querySelectorAll('.board-word').length : r.querySelectorAll('.board-cell').length;
    const n = ch.length && !p.dataset.cols && !p.classList.contains('stages') ? Math.max(...rs.map(parts)) : 0, lead = p.classList.contains('numbered') ? 1 : 0;
    p.classList.toggle('chains', n > 1);
    if (n < 2) return p.style.removeProperty('--chain');
    p.style.setProperty('--chain', `${lead ? '24px ' : ''}repeat(${n - 1}, auto 28px) auto`);
    for (const r of rs) {
      if (r.classList.contains('chain')) continue;
      const cells = [...r.querySelectorAll('.board-cell:not(.board-target)')], arrow = r.querySelector('.board-row-arrow.long'), to = r.querySelector('.board-target');
      cells.forEach((c, k) => c.style.gridColumn = String(lead + 2 * k + 1));
      if (arrow) arrow.style.gridColumn = `${lead + 2 * cells.length} / ${lead + 2 * n - 1}`;
      if (to) to.style.gridColumn = String(lead + 2 * n - 1);
    }
  }
  // No cell, word or box wraps: while one does not fit, the type of the panel gets smaller, down to 80 %. Then it may wrap.
  function fit(p) {
    const rows = p.querySelector(':scope > .board-panel-rows'), f = rows.querySelector(':scope > .board-flow');
    const over = () => (f ? layoutFlow(f) : false) || rows.scrollWidth > rows.clientWidth + 1
      || [...rows.querySelectorAll('.board-cell, .board-word')].some(e => e.scrollWidth > e.clientWidth + 4);   // KaTeX glyphs stand out 1 to 3 px: that is no wrap
    p.classList.remove('wrap');
    let k = 1;
    p.style.setProperty('--fit', '1');
    while (over() && k > .8) { k = Math.round((k - .05) * 100) / 100; p.style.setProperty('--fit', String(k)); }
    if (k <= .8 && over()) { p.classList.add('wrap'); if (f) layoutFlow(f); }
  }

  // --- the flow diagram of a panel (node, edge; see the API) ----------------------------------------------------------------
  const FLOW = {gap: 40, side: 16, loop: 14};
  function flowEl(p, beat) {
    let f = p.querySelector(':scope > .board-panel-rows > .board-flow');
    if (!f) { f = el('div', 'board-flow', null); f.dataset.beat = beat; f.append(svgEl('svg', 'board-flow-lines')); p.lastElementChild.append(f); }
    return f;
  }
  // The places of the boxes and the paths of the arrows of flow `f`, from what is in it now. True when a rank is wider than the flow.
  function layoutFlow(f) {
    const boxes = [...f.querySelectorAll('.board-node')], ids = boxes.map(b => b.dataset.id), at = id => ids.indexOf(id);
    const gs = [...f.querySelectorAll('g.board-flow-edge')].filter(g => at(g.dataset.from) > -1 && at(g.dataset.to) > -1);
    // The rank of a box: the longest path of arrows to it, so a box is under each box that points to it in whatever order the model named
    // them. An arrow back to a box on its own path (a loop) does not count. A box with no arrow yet goes under the boxes before it.
    const back = new Set(), seen = {}, outs = id => gs.filter(g => g.dataset.from === id && g.dataset.to !== id);
    const visit = id => { seen[id] = 1; for (const g of outs(id)) { const t = g.dataset.to; if (seen[t] === 1) back.add(g); else if (!seen[t]) visit(t); } seen[id] = 2; };
    ids.filter(id => !gs.some(g => g.dataset.to === id && g.dataset.from !== id)).forEach(id => seen[id] || visit(id));
    ids.forEach(id => seen[id] || visit(id));
    const rank = Object.fromEntries(ids.map(id => [id, 0])), fwd = gs.filter(g => !back.has(g) && g.dataset.from !== g.dataset.to);
    for (let n = 0; n < ids.length; n++) for (const g of fwd) rank[g.dataset.to] = Math.max(rank[g.dataset.to], rank[g.dataset.from] + 1);
    ids.forEach((id, k) => { if (k && !gs.some(g => g.dataset.from === id || g.dataset.to === id)) rank[id] = Math.max(...ids.slice(0, k).map(x => rank[x])) + 1; });
    const up = gs.filter(g => rank[g.dataset.to] < rank[g.dataset.from] || g.dataset.to === g.dataset.from);
    const labels = up.map(g => g.label ? g.label.offsetWidth : 0), W = f.clientWidth;
    const room = up.length ? FLOW.loop + 10 * (up.length - 1) + Math.max(0, ...labels) + 8 : 0, A = Math.max(80, W - room);
    const geo = {}, ranks = [...new Set(ids.map(id => rank[id]))].sort((a, b) => a - b);
    let y = 0, over = false;
    for (const r of ranks) {   // a rank that is wider than the flow goes on more lines, so no box goes out of the panel
      const lines = [[]];
      for (const b of boxes.filter(b => rank[b.dataset.id] === r)) {
        const l = lines[lines.length - 1], w = l.reduce((t, x) => t + x.offsetWidth + FLOW.side, 0) + b.offsetWidth;
        if (l.length && w > A) lines.push([b]); else l.push(b);
      }
      lines.forEach((bs, n) => {
        const ws = bs.map(b => b.offsetWidth), h = Math.max(...bs.map(b => b.offsetHeight)), total = ws.reduce((a, b) => a + b, 0) + FLOW.side * (bs.length - 1);
        over = over || total > A + 1;
        let x = Math.max(0, (A - total) / 2);
        bs.forEach((b, k) => { geo[b.dataset.id] = {x, y: y + (h - b.offsetHeight) / 2, w: ws[k], h: b.offsetHeight}; Object.assign(b.style, {left: x + 'px', top: geo[b.dataset.id].y + 'px'}); x += ws[k] + FLOW.side; });
        y += h + (n < lines.length - 1 ? FLOW.side : FLOW.gap);
      });
    }
    const H = Math.max(0, y - FLOW.gap);
    f.style.height = H + 'px';
    const svg = f.querySelector('svg'); svg.setAttribute('width', W); svg.setAttribute('height', H);
    const right = Math.max(0, ...Object.values(geo).map(q => q.x + q.w));
    let low = H;   // a loop under the last boxes needs room under them
    gs.forEach(g => {
      const a = geo[g.dataset.from], b = geo[g.dataset.to], j = up.indexOf(g);
      let pts, d;
      if (g.dataset.from === g.dataset.to) {   // a loop on one box
        const x = a.x + a.w, cy = a.y + a.h / 2, k = FLOW.loop + 18;
        d = `M${x} ${cy - 6} C${x + k} ${cy - 26} ${x + k} ${cy + 26} ${x + 3} ${cy + 6}`; pts = [[x + k, cy + 26], [x + 3, cy + 6]];
        g.lx = x + k + 4; g.ly = cy - 9;
      } else if (j > -1) {   // a loop back up: out on the right, up, and in from the right
        const lx = Math.max(right, a.x + a.w, b.x + b.w) + FLOW.loop + 10 * j, ay = a.y + a.h / 2, by = b.y + b.h / 2;
        const last = !Object.values(geo).some(q => q !== a && Math.abs(q.y + q.h / 2 - ay) < 2 && q.x > a.x);   // a box on its right: go out under it
        pts = last ? [[a.x + a.w, ay], [lx, ay], [lx, by], [b.x + b.w + 3, by]]
                   : [[a.x + a.w / 2, a.y + a.h], [a.x + a.w / 2, a.y + a.h + 12], [lx, a.y + a.h + 12], [lx, by], [b.x + b.w + 3, by]];
        d = rounded(pts, 10); if (!last) low = Math.max(low, a.y + a.h + 16);
        g.lx = lx + 6; g.ly = (ay + by) / 2 - 9;
      } else if (rank[g.dataset.to] === rank[g.dataset.from]) {   // side by side
        const l = a.x < b.x, y0 = a.y + a.h / 2, y1 = b.y + b.h / 2;
        pts = [[l ? a.x + a.w : a.x, y0], [l ? b.x - 3 : b.x + b.w + 3, y1]]; d = rounded(pts);
        g.lx = (pts[0][0] + pts[1][0]) / 2 - 20; g.ly = Math.min(y0, y1) - 18;
      } else if (rank[g.dataset.to] - rank[g.dataset.from] > 1) {   // past a rank: around on the left, so it crosses no box; on the right when a box stands left of it
        const ay = a.y + a.h / 2, by = b.y + b.h / 2, mid = Object.values(geo).filter(q => q.y > a.y && q.y < b.y), line = q => q !== a && Math.abs(q.y + q.h / 2 - ay) < 2;
        const rx = Math.max(a.x + a.w, b.x + b.w, ...mid.map(q => q.x + q.w)) + FLOW.loop, right = Object.values(geo).some(q => line(q) && q.x < a.x) && rx <= W - 4
          && !Object.values(geo).some(q => line(q) && q.x > a.x);
        const lx = Math.max(4, Math.min(a.x, b.x, ...mid.map(q => q.x)) - FLOW.loop);
        pts = right ? [[a.x + a.w, ay], [rx, ay], [rx, by], [b.x + b.w + 3, by]] : [[a.x, ay], [lx, ay], [lx, by], [b.x - 3, by]]; d = rounded(pts, 10);
        g.lx = (right ? rx : lx) + 6; g.ly = (ay + by) / 2 - 9;
      } else {   // down to the next rank
        const outs = gs.filter(e => e.dataset.from === g.dataset.from && rank[e.dataset.to] === rank[g.dataset.from] + 1), k = outs.indexOf(g);
        const x0 = a.x + a.w * (k + 1) / (outs.length + 1), y0 = a.y + a.h, x1 = b.x + b.w / 2, y1 = b.y - 3, m = (y1 - y0) / 2;   // a branch leaves from its own place
        d = `M${x0} ${y0} C${x0} ${y0 + m} ${x1} ${y1 - m} ${x1} ${y1}`; pts = [[x1, y1 - m], [x1, y1]];
        const lw = g.label ? g.label.offsetWidth : 0;   // the label on the outer side of the curve
        const mx = (x0 + x1) / 2;   // over the middle of the curve, on its outer side: the curve is on the inner side there
        g.lx = Math.abs(x1 - x0) < 2 ? x0 + 8 : x1 < x0 ? mx - 4 - lw : mx + 4; g.ly = y0 + m - 17;
      }
      const [line, head] = g.children, [[px, py], [ex, ey]] = pts.slice(-2), an = Math.atan2(ey - py, ex - px), c = Math.cos(an), si = Math.sin(an);
      line.setAttribute('d', d);
      head.setAttribute('d', `M${ex + c * 2} ${ey + si * 2} L${ex - 10 * c + 5 * si} ${ey - 10 * si - 5 * c} L${ex - 10 * c - 5 * si} ${ey - 10 * si + 5 * c} Z`);
      if (g.label) Object.assign(g.label.style, {left: g.lx + 'px', top: g.ly + 'px'});
    });
    if (low > H) { f.style.height = low + 'px'; svg.setAttribute('height', low); }
    const taken = Object.values(geo).map(q => [q.x, q.y, q.x + q.w, q.y + q.h]), hit = (a, b) => a[0] < b[2] + 2 && b[0] < a[2] + 2 && a[1] < b[3] + 2 && b[1] < a[3] + 2;
    for (const g of gs) if (g.label) {   // a label that would cover a box or another label goes: the arrow stays, and a box names its own part
      const q = [g.lx, g.ly, g.lx + g.label.offsetWidth, g.ly + g.label.offsetHeight], off = taken.some(t => hit(q, t));
      g.label.style.visibility = off ? 'hidden' : '';
      if (!off) taken.push(q);
    }
    return over || right > W + 1;
  }
  function placeFlow(m, p, beat) {
    const o = m.o, f = flowEl(p, beat), parts = [];
    if (!m.el || !m.el.isConnected) {
      if (o.op === 'node') { m.el = richInto(el('div', 'board-node', null), o.text); m.el.dataset.id = o.id; f.append(m.el); }
      else {
        m.el = svgEl('g', 'board-flow-edge'); m.el.dataset.from = o.from; m.el.dataset.to = o.to;
        m.el.append(Object.assign(svgEl('path', 'board-flow-line'), {}), svgEl('path', 'board-flow-head')); m.el.firstChild.setAttribute('pathLength', '1');
        f.querySelector('svg').append(m.el);
        if (o.text) { m.lead = richInto(el('div', 'board-flow-label', null), o.text); f.append(m.lead); m.el.label = m.lead; }   // its maths too, as a box draws it
      }
      m.el.dataset.step = m.step; m.el.dataset.beat = beat;
      fit(p);
      newest(p);
    }
    m.el.style.display = ''; if (m.lead) m.lead.style.display = '';
    layoutFlow(f);   // a scroll or a resize: the boxes and arrows follow the width of the panel
    if (o.op === 'node') parts.push({kind: 'node', el: m.el, at: 0, dur: 260});
    else {
      parts.push({kind: 'dash', el: m.el.firstChild, L: 1, at: 0, dur: 460}, {kind: 'node', el: m.el.lastChild, at: 420, dur: 200});
      if (m.lead) parts.push({kind: 'node', el: m.lead, at: 300, dur: 260});
    }
    const r = m.el.getBoundingClientRect(), box = {x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height};
    m.parts = parts; m.aim = box; m.box = box; m.ok = true;
    m.life = 800;
    return true;
  }
  const STAGES = ['A case', 'A picture', 'The symbols'];   // the rows of a panel with `stages`, from the concrete to the abstract
  const beatOf = m => { const k = st.marks.indexOf(m); return st.marks.slice(0, k + 1).filter(x => x.o.op === 'panel').length; };
  function placePanel(m) {
    const o = m.o, p = panelEl(), beat = String(beatOf(m)), parts = [];
    if (o.op === 'panel') {
      if (p.dataset.beat !== beat) {   // a new beat: its own title, heading and columns, and none of the rows before
        p.dataset.beat = beat; p.classList.toggle('numbered', !!o.numbered && !o.stages); p.classList.toggle('stages', !!o.stages);
        const [t, h, cs, rs] = live(p);
        richInto(t, o.title || ''); richInto(h, o.head || '');
        cs.replaceChildren(...(o.cols || []).map(c => richInto(el('span', '', null), c)));
        grid(p, (o.cols || []).length);
        [...rs.children].forEach(r => { if (r.dataset.beat !== beat) r.remove(); });
        chains(p);
      }
      parts.push({kind: 'node', el: p, at: 0, dur: 260});   // also when the board places it again (a scroll, a resize): the pop-in keeps its own clock
      m.parts = parts; m.aim = null; m.ok = true; m.life = 300;
      return true;
    }
    if (!p.dataset.beat) p.dataset.beat = beat;
    if (p.dataset.beat !== beat) return hide(m);   // a row of an older beat
    const b = o.at !== undefined ? locate(o.at) : null;
    if (!p.dataset.docked || (b && m === st.marks.find(x => x.o.op === 'row' && x.o.at !== undefined))) { dockPanel(p, b); p.dataset.docked = '1'; }
    if (o.op === 'node' || o.op === 'edge') return placeFlow(m, p, beat);
    if (!m.el || !m.el.isConnected) {
      m.el = el('div', o.op === 'note' ? 'board-panel-note' : o.op === 'myth' ? 'board-myth' : 'board-row' + (o.chain ? ' chain' : ''), null);
      if (o.op === 'note') richInto(m.el, o.text);
      if (o.op === 'myth') {   // the wrong idea, the fact, and the line of why: each pops in after the one before
        const side = (cls, k, t) => { const d = el('div', cls, null); d.append(el('span', 'board-myth-k', k), richInto(el('span', '', null), t)); return d; };
        m.el.append(side('board-myth-think', 'You might think', o.think), side('board-myth-fact', 'In fact', o.fact));
        if (o.why) m.el.append(richInto(el('p', 'board-myth-why', null), o.why));
      }
      m.el.dataset.step = m.step; m.el.dataset.beat = beat;
      if (o.op === 'row') {
        const n = [...p.querySelectorAll(':scope > .board-panel-rows > .board-row')].length + 1;
        if (p.classList.contains('numbered')) m.el.append(el('span', 'board-row-n', String(n)));
        if (p.classList.contains('stages')) m.el.append(el('span', 'board-stage', STAGES[n - 1] || ''));
        const part = (cls, c) => {   // a cell, or a blank: a button that shows its value
          if (!c || typeof c !== 'object') return richInto(el('span', cls, null), c);
          const s = el('span', cls + ' blank' + (m.step < st.i ? ' shown' : ''), null), b = el('button', 'board-blank', null);
          b.type = 'button'; b.setAttribute('aria-label', 'Show the value'); b.addEventListener('click', () => s.classList.add('shown'));
          s.append(richInto(b, c.blank)); return s;
        };
        o.cells.forEach((c, k) => { if (k && o.chain) m.el.append(el('span', 'board-row-arrow', '→')); m.el.append(part(o.chain ? 'board-word' : 'board-cell', c)); });
        if (o.to != null) m.el.append(el('span', 'board-row-arrow long', '⟶'), part('board-cell board-target', o.to));
        const nc = +p.dataset.cols;
        if (nc && !o.chain) {   // each cell in the column of its head
          const cells = [...m.el.querySelectorAll('.board-cell:not(.board-target)')];
          cells.forEach((c, k) => c.style.gridColumn = o.to != null && k >= nc - 1 ? '' : colAt(p, k, nc));   // a cell more than the heads: the grid places it
          m.el.querySelector('.board-row-arrow.long')?.style.setProperty('grid-column', colAt(p, 'arrow', nc));
          m.el.querySelector('.board-target')?.style.setProperty('grid-column', colAt(p, 'to', nc));
        }
      }
      p.lastElementChild.append(m.el);
      if (o.op === 'row') chains(p);
      fit(p);
      newest(p);
    }
    m.el.style.display = '';
    const box = pageRect(m.el.getBoundingClientRect());
    for (const e of [m.g, m.ring]) if (e) { e.replaceChildren(); e.style.display = ''; }
    let land = 0;
    const twin = b && st.marks.some(x => x !== m && x.step === m.step && x.o.op === 'circle' && JSON.stringify(x.o.at) === JSON.stringify(o.at));
    if (b && inked(b)) {   // its own circle on the thing at its word (none when a circle line has it), then the curve 120 ms later, from the circle to the first cell
      if (!m.ring) { m.ring = svgEl('g'); m.ring.dataset.op = 'circle'; m.ring.dataset.step = m.step; layer().append(m.ring); }
      if (!m.g) { m.g = svgEl('g'); m.g.dataset.op = 'link'; m.g.dataset.step = m.step; layer().append(m.g); }
      if (!twin) { const rp = svgEl('path', 'board-fill board-ring'); m.ring.append(rp); parts.push(stroke(rp, press(ring(b, b.glyphs ? 9 : 12, m.seed)), {size: 3.3})); }
      const c0 = (m.el.querySelector('.board-cell, .board-word') || m.el).getBoundingClientRect();
      const inline = p.classList.contains('inline'), x0 = c0.left + scrollX, under = inline && x0 < b.x + b.w && b.x < c0.right + scrollX;
      const to = [x0 + Math.min(18, c0.width / 2), c0.top + scrollY - 3], from = inline ? [b.x + b.w / 2, b.y + b.h + 8] : [b.x + b.w + 10, b.y + b.h / 2];
      const side = [m.el.getBoundingClientRect().left + scrollX - 4, c0.top + scrollY + c0.height / 2], way = !inline && x0 > b.x + b.w ? around(b, side) : null;   // to the left edge of the row, around the text
      if (way) land = inkArrow(m, parts, way[0], side, 120, .8, 'board-fill', way);
      else if (!under) land = inkArrow(m, parts, from, to, 120, .8);   // in the page, a curve goes down from the ring, never back up across the text
    } else for (const e of [m.g, m.ring]) if (e) e.style.display = 'none';
    if (o.op === 'note') parts.push({kind: 'node', el: m.el, at: land, dur: 260});
    else [...m.el.children].forEach((c, k) => parts.push({kind: 'node', el: c, at: land + (o.op === 'myth' ? 400 : 80) * k, dur: 260}));   // the row when the curve lands, then each cell
    m.parts = parts; m.aim = box; m.box = box; m.ok = true;
    m.life = parts.reduce((t, q) => Math.max(t, q.at + (q.dur || 300)), 0) + 500;
    return true;
  }
  function hide(m) {
    m.ok = false;
    for (const e of [m.g, m.hl, m.el, m.lead, m.ring]) if (e) e.style.display = 'none';
    return false;
  }
  function unmount(m) {
    for (const e of [m.g, m.hl, m.el, m.lead, m.ring]) if (e) e.remove();
    m.g = m.hl = m.el = m.lead = m.ring = null; m.parts = []; m.drawn = false; m.ok = false;
    m.box = null; m.skip = false;
  }

  // A chip: pastel, with a coloured bar, near its target and never on it. A thin leader line ends with a dot on the part.
  function placeLabel(m, b) {
    if (!m.el) {
      m.el = Object.assign(document.createElement('div'), {className: 'board-label'}); m.el.textContent = m.o.text;
      const k = st.marks.filter(x => x.step === m.step && x.o.op === 'label').indexOf(m);
      m.el.dataset.tint = PASTEL[k % PASTEL.length]; host().append(m.el);
      m.lead = svgEl('g', 'board-lead'); m.lead.dataset.step = m.step; m.lead.append(svgEl('path'), svgEl('circle')); layer().append(m.lead);
    }
    m.el.hidden = false;
    const w = m.el.offsetWidth, h = m.el.offsetHeight, gap = 20, pad = 3;
    const sides = [m.o.side || 'above', 'above', 'below', 'right', 'left'].filter((s, i, a) => a.indexOf(s) === i);
    const others = st.marks.filter(x => x !== m && x.o.op === 'label' && x.ok && x.box).map(x => x.box);   // each label that shows: of this step, an earlier one, the board before
    const hits = (r, q, p = 0) => r.x < q.x + q.w + p && q.x < r.x + r.w + p && r.y < q.y + q.h + p && q.y < r.y + r.h + p;
    const maxX = Math.max(document.documentElement.scrollWidth, scrollX + innerWidth) - w - 4;
    const c = column(b), mx = b.x + b.w / 2 - w / 2, my = b.y + b.h / 2 - h / 2, pan = document.getElementById('board-panel');
    const pb = pan && !pan.classList.contains('inline') ? pageRect(pan.getBoundingClientRect()) : null;
    const spots = sides.map(side => side === 'below' ? [mx, b.y + b.h + gap, side] : side === 'left' ? [b.x - w - gap, my, side] : side === 'right' ? [b.x + b.w + gap, my, side] : [mx, b.y - h - gap, side]);
    if (c) for (const dx of [0, 90, -90, 180, -180]) spots.push([mx + dx, c.top - h - 10, 'above']);   // above the block, a little to the side when other words are there
    if (c) spots.push([c.r + 16, my, 'right'], [c.l - w - 16, my, 'left'], [mx, c.bottom + 10, 'below']);   // in a margin, under the block
    let pick = null, best = Infinity;
    spots.forEach(([x, y, side], k) => {   // the least cost: never on the thing or on its own lines, then the least text under it, then the order
      const r = {x: clamp(x, 4, maxX), y: Math.max(4, y), w, h, side};
      const mine = c ? c.lines.reduce((s, q) => s + area(q, r), 0) : 0, any = c ? c.page.reduce((s, q) => s + area(q, r), 0) : 0;
      const cost = (hits(r, b, pad) ? 1e9 : 0) + (others.some(q => hits(r, q, 4)) ? 1e8 : 0) + (pb && hits(r, pb, 6) ? 1e8 : 0) + (r.x !== x ? 1e7 : 0) + mine * 1e3 + any + k;
      if (cost < best) { best = cost; pick = r; }
    });
    if (best >= 1e8) { m.box = null; return false; }   // each place is on its thing, on another label or on the panel: no label, never one on another
    m.box = pick;
    m.el.style.left = pick.x + 'px'; m.el.style.top = pick.y + 'px';
    m.el.style.transformOrigin = {above: '50% 100%', below: '50% 0', left: '100% 50%', right: '0 50%'}[pick.side];
    // the leader: from the edge of the chip to the edge of the part that faces it
    const cx = clamp(pick.x + w / 2, b.x, b.x + b.w), cy = clamp(pick.y + h / 2, b.y, b.y + b.h);
    const p0 = pick.side === 'above' ? [cx, b.y] : pick.side === 'below' ? [cx, b.y + b.h] : pick.side === 'left' ? [b.x, cy] : [b.x + b.w, cy];
    const p1 = pick.side === 'above' ? [clamp(p0[0], pick.x + 8, pick.x + w - 8), pick.y + h] : pick.side === 'below' ? [clamp(p0[0], pick.x + 8, pick.x + w - 8), pick.y]
             : pick.side === 'left' ? [pick.x + w, clamp(p0[1], pick.y + 4, pick.y + h - 4)] : [pick.x, clamp(p0[1], pick.y + 4, pick.y + h - 4)];
    m.leadPts = [p0, p1];
    m.lead.classList.toggle('on-dark', dark(b.el));
    const dot = m.lead.children[1]; dot.setAttribute('cx', p0[0]); dot.setAttribute('cy', p0[1]); dot.setAttribute('r', '2.6');
    return true;
  }

  const onFigure = e => !!e && (/^(img|canvas|video|svg|picture)$/i.test(e.tagName) || !!e.closest('figure, svg, canvas, [data-guide-id="figure"]'));

  // Each part of a mark at time `t` (ms, performance.now).
  function paint(m, t) {
    if (!m.ok) return;
    const k = t - m.t0, still = reduced() || m.still, fade = still ? clamp(k / 150) : 1;
    const op = (k < 0 ? 0 : fade) * dim(m, t);
    for (const p of m.parts) {
      const q = k - p.at, f = still ? (k < 0 ? 0 : 1) : pen(clamp(q / p.dur));
      if (p.kind === 'pen') {
        const n = Math.max(2, Math.ceil(f * p.pts.length)), pts = f > 0 ? p.pts.slice(0, n) : [];
        const out = pts.length > 1 ? pf.getStroke(pts, {size: p.size, thinning: p.thin, smoothing: .55, streamline: .35, simulatePressure: false,
                                                        start: {taper: p.thin ? 6 : 0, cap: true}, end: {taper: f >= 1 && p.thin ? 10 : 0, cap: true}, last: f >= 1}) : [];
        p.el.setAttribute('d', svgPath(out));
      }
      if (p.kind === 'dash') { p.el.style.strokeDasharray = p.L; p.el.style.strokeDashoffset = p.L * (1 - f); p.el.style.opacity = f > 0 ? 1 : 0; }
      if (p.kind === 'head') {
        const s = (still ? (k >= 0 ? 1 : 0) : spring(q, .32, .55)) * (p.w || 1), [ex, ey] = p.tip, a = p.a, L = 12 * s, W = 6.5 * s, c = Math.cos(a), si = Math.sin(a);
        p.el.setAttribute('d', s <= 0 ? '' : `M${ex + c * 2} ${ey + si * 2} L${ex - L * c + W * si} ${ey - L * si - W * c} Q${ex - L * .7 * c} ${ey - L * .7 * si} ${ex - L * c - W * si} ${ey - L * si + W * c} Z`);
      }
      if (p.kind === 'node') {   // a part of the side panel: it pops in on a spring
        const s = still ? 1 : spring(q, .32, .6);
        Object.assign(p.el.style, {opacity: still ? (k >= 0 ? 1 : 0) : clamp(q / 200), transform: still || q >= p.dur * 3 ? '' : `scale(${(.9 + .1 * s).toFixed(3)})`});
      }
      if (p.kind === 'dot') p.el.setAttribute('r', (3.2 * (still ? (k >= 0 ? 1 : 0) : spring(q, .32, .55))).toFixed(2));
      if (p.kind === 'pulse') { const u = clamp(q / p.dur); p.el.setAttribute('r', (3.2 + 11 * smooth(u)).toFixed(2)); p.el.style.opacity = q < 0 || u >= 1 ? 0 : (.55 * (1 - u)).toFixed(3); }
      if (p.kind === 'glow') {   // Clicky's bubble glow: strong at first, then it settles
        const settle = still ? 0 : Math.exp(-Math.max(0, q) / 380), a = still ? fade : clamp(q / 220), d = m.dark;
        Object.assign(p.el.style, {opacity: op * a, boxShadow: `0 0 0 1.5px color-mix(in srgb, var(--board-ink) ${(38 + 30 * settle).toFixed(0)}%, transparent), ` +
          `0 0 ${(14 + 22 * settle).toFixed(1)}px ${(2 + 4 * settle).toFixed(1)}px color-mix(in srgb, var(--board-ink) ${((d ? 34 : 24) + 30 * settle).toFixed(0)}%, transparent)`});
      }
      if (p.kind === 'chip') {   // it pops in on a spring; its leader draws from the chip to the part, then the dot shows
        const s = still ? 1 : spring(q), lk = still ? (k >= 0 ? 1 : 0) : smooth(clamp((q - 120) / 260));
        Object.assign(m.el.style, {opacity: op * (still ? 1 : clamp(q / 160)), transform: still ? '' : `translateY(${((1 - s) * 6).toFixed(2)}px) scale(${(.86 + .14 * s).toFixed(3)})`});
        m.el.classList.toggle('on', k >= 0);
        const [[x0, y0], [x1, y1]] = m.leadPts, [line, dot] = m.lead.children;
        line.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)} L${(x1 + (x0 - x1) * lk).toFixed(1)} ${(y1 + (y0 - y1) * lk).toFixed(1)}`);
        line.style.opacity = lk > 0 ? op : 0; dot.style.opacity = lk >= 1 ? op : 0;
      }
    }
    if (m.g) m.g.style.opacity = op;
    if (m.hl) m.hl.style.opacity = op;
    if (m.o.op === 'row' && m.g) m.g.style.opacity = op * (st && m.step < st.i ? .3 / .45 : 1);   // the curves of earlier rows go to 30 %
    if (m.ring) m.ring.style.opacity = op;
  }
  // Marks of earlier steps step back to 45 %, and a glow goes. A mark of the step before fades; the others are there at once.
  function dim(m, t) {
    if (m.past) return m.o.op === 'box' ? 0 : .3;   // a mark of the board before (keep): it stays, quiet
    if (!st || m.step >= st.i) return 1;
    const low = m.o.op === 'box' ? 0 : .45;
    return m.fade ? 1 - (1 - low) * smooth(clamp((t - st.stepAt) / (low ? 350 : 300))) : low;
  }

  // --- the pointer ----------------------------------------------------------------------------------------------------------
  const home = () => { const s = document.getElementById('guide-strip'), sh = s && !s.hidden ? s.offsetHeight : 0; return [scrollX + 44, scrollY + innerHeight - sh - 36]; };
  // Where the tip rests: at the lower right of the target, so the body stays off the text; else at its right or under it, so that
  // the body (about 24 px around its centre, 6 px right and 10 px down from the tip) never sits on a chip of the step.
  function aimAt(b) {
    const chips = st ? st.marks.filter(m => m.step === st.i && m.o.op === 'label' && m.ok && m.box).map(m => m.box) : [];
    const tries = [[b.x + b.w + 6, b.y + b.h + 4], [b.x + b.w + 8, b.y + b.h / 2 - 6], [b.x + b.w + 6, b.y + 2], [b.x + b.w / 2, b.y + b.h + 4]];
    const free = ([x, y]) => !chips.some(c => x + 6 + 12 > c.x - 3 && x + 6 - 12 < c.x + c.w + 3 && y + 10 + 12 > c.y - 3 && y + 10 - 12 < c.y + c.h + 3);
    return tries.find(free) || tries[0];
  }
  function where(t) {   // the pointer at time t: its place, turn and size
    const P = st.ptr, f = P.f;
    if (!f) return {pos: P.pos || home(), rot: -35, sc: 1};
    if (f.m && f.m.ok && f.m.aim && t < f.t0 + f.dur) { const [ax, ay] = aimAt(f.m.aim); f.to = [ax + 6, ay + 10]; }   // in flight, the target can move (scroll, resize)
    const to = f.to;
    const lin = clamp((t - f.t0) / f.dur), u = smooth(lin), s = 1 - u, c = [(f.from[0] + to[0]) / 2, (f.from[1] + to[1]) / 2 - f.arc];
    const pos = [s * s * f.from[0] + 2 * s * u * c[0] + u * u * to[0], s * s * f.from[1] + 2 * s * u * c[1] + u * u * to[1]];
    if (lin < 1) {   // it turns to its path, and grows to 1.3x as it comes in
      const tx = 2 * s * (c[0] - f.from[0]) + 2 * u * (to[0] - c[0]), ty = 2 * s * (c[1] - f.from[1]) + 2 * u * (to[1] - c[1]);
      return {pos, rot: Math.atan2(ty, tx) * 180 / Math.PI + 90, sc: 1 + .3 * u, to, flying: true};
    }
    const k = t - f.t0 - f.dur, a = Math.atan2(to[1] - c[1], to[0] - c[0]) * 180 / Math.PI + 90;
    if (f.jump) return {pos, rot: -35, sc: 1, to};   // reduced motion: it is there at once
    return {pos, rot: a + (((-35 - a + 540) % 360) - 180) * smooth(clamp(k / 300)), sc: 1 + .3 * (1 - spring(k, .4, .6)), to, busy: k < 900};
  }
  function fly(m, t) {
    if (!m.aim) return t;
    const now = where(t), from = now.pos, b = m.aim, [ax, ay] = aimAt(b), to = [ax + 6, ay + 10], d = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (reduced() || st.fast) { st.ptr.f = {t0: t, dur: 0, from: to, to, arc: 0, m, jump: true}; return t; }
    const dur = clamp(d / 800, .6, 1.4) * 1000;
    st.ptr.f = {t0: t, dur, from, to, arc: Math.min(d * .2, 80), m};
    return t + dur;   // when it lands
  }
  function paintPointer(t) {
    const f = st.ptr.f;   // at rest, a target that moved or a chip that came gives a short new flight, not a jump
    if (f && f.m && f.m.ok && f.m.aim && t >= f.t0 + f.dur) { const [ax, ay] = aimAt(f.m.aim); if (Math.hypot(ax + 6 - f.to[0], ay + 10 - f.to[1]) > 2) fly(f.m, t); }
    const el = document.getElementById('board-pointer');
    if (!el) return;
    const w = where(t), breathe = reduced() ? 0 : .5 + .5 * Math.sin(t / 2500 * 2 * Math.PI), glow = 8 + (w.sc - 1) * 20 + breathe * 2;
    st.ptr.now = w;
    el.style.transform = `translate(${w.pos[0].toFixed(1)}px, ${w.pos[1].toFixed(1)}px) rotate(${w.rot.toFixed(1)}deg) scale(${w.sc.toFixed(3)})`;
    el.style.opacity = reduced() ? 1 : clamp((t - st.t0) / 400);
    el.style.setProperty('--glow', glow.toFixed(1) + 'px');
  }

  // --- one clock: each frame paints the pointer and each mark that still moves ----------------------------------------------
  let ticking = false;
  function tick() {
    if (!st) { ticking = false; return; }
    const t = performance.now();
    paintPointer(t);
    for (const m of st.marks) if (m.drawn) {
      if (m.dirty || t - m.t0 < m.life + 50 || t - st.stepAt < 400) { paint(m, t); m.dirty = false; m.settled = false; }
      else if (!m.settled) { paint(m, t + 1e6); m.settled = true; }   // the end state of each part, also when the last frames came late (a faint panel)
    }
    requestAnimationFrame(tick);
  }
  const clock = () => { if (!ticking) { ticking = true; requestAnimationFrame(tick); } };

  // Each mark again from its anchor, in the next frame. A mark whose anchor is gone hides; when all are gone, the strip says so.
  let queued = false;
  function follow() {
    if (!st || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!st || !pf) return;
      host();
      const ms = st.marks.filter(m => m.drawn), t = performance.now();
      ms.forEach(m => { place(m); paint(m, t); });
      const live = ms.filter(m => !m.skip);   // a mark with no thing under it is not a lost mark
      if (live.length && !live.some(m => m.ok)) note('The page changed. Ask again.');
    });
  }

  // --- the strip ----------------------------------------------------------------------------------------------------
  const TIER = {tutor: 'tutor', vault: 'your vault', web: 'web'};
  const local = u => /^\/(?![\/\\])/.test(u = String(u || '')) && !/[\x00-\x1f\x7f\\]/.test(u);   // as is_local: a backslash makes /\x.com another site
  const safeHref = u => /^https?:\/\//.test(String(u || '')) || local(u);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function strip() { return document.getElementById('guide-strip') || document.body.appendChild(Object.assign(el('div', 'guide-strip'), {id: 'guide-strip'})); }
  let ticker = 0;   // the seconds of the state line
  function note(text) { clearInterval(ticker); const s = strip(); s.hidden = false; s.replaceChildren(el('p', 'board-note', text)); }
  const HERE = 'on this Mac';
  // The one rule for local: the flag `local` of the host when it sends one (true: on this Mac, false: hosted). With no flag, only the
  // `where` "on this Mac" is local, and any other `where` is hosted.
  const isLocal = w => typeof w.local === 'boolean' ? w.local : w.where === HERE;
  function chip(w) {   // where the text goes: "on this Mac" (quiet), or "hosted · <who>" (outlined)
    if (!w || (!w.where && typeof w.local !== 'boolean')) return null;
    const here = isLocal(w), c = el('span', 'board-where' + (here ? '' : ' hosted'), here ? HERE : w.who ? `hosted · ${w.who}` : 'hosted');
    if (w.model) c.title = w.model;
    return c;
  }
  function button(text, cls, act) { const b = el('button', 'board-btn ' + cls, text); b.type = 'button'; b.addEventListener('click', act); return b; }
  function status(ev) {   // see the API at the top of this file
    if (!ev || typeof ev.wait !== 'string') return;
    clearInterval(ticker);
    const s = strip(), p = el('p', 'board-note board-state', null), t0 = performance.now();
    p.dataset.state = ev.state || '';
    p.append(el('span', 'board-wait', ev.wait));
    if (ev.query && !ev.wait.includes(ev.query)) p.append(' ', el('q', 'board-query', ev.query));
    const c = chip(ev); if (c) p.append(' ', c);
    if (ev.state === 'asking') {
      const n = el('span', 'board-secs', '');
      p.append(' ', n);
      ticker = setInterval(() => { const k = Math.floor((performance.now() - t0) / 1000); if (k >= 3) n.textContent = `${k} s`; if (!n.isConnected) clearInterval(ticker); }, 250);
    }
    p.append(' ', button('Stop', 'board-stop', () => stop('learner')));
    s.hidden = false; s.replaceChildren(p);
  }
  function caption() {
    clearInterval(ticker);
    const s = strip(), b = st.board, step = b.steps[st.i];
    s.hidden = false;
    const top = el('div', 'board-top'), dots = el('span', 'board-dots');
    b.steps.forEach((_, k) => dots.append(el('i', k === st.i ? 'on' : '')));
    top.append(el('span', 'pill tier-' + b.tier, TIER[b.tier] || 'tutor'), dots, el('span', 'board-n', st.streaming ? `Step ${st.i + 1}` : `Step ${st.i + 1} of ${b.steps.length}`));
    if (st.who && st.who.model) top.append(el('span', 'board-who', `${st.who.model} · ${(chip(st.who) || {textContent: 'hosted'}).textContent}`));   // the words of the chip of the state line
    const say = el('p', 'board-say');   // each word (or formula) in its own span, so it can light up when it is said
    sayParts(step.say).forEach((w, k) => { if (k) say.append(' '); say.append(texInto(el('span', k <= st.lit ? 'on' : '', null), w)); });
    const parts = [top, say];
    if (step.quote) {
      const src = b.sources[step.quote.src - 1] || {}, q = el('p', 'board-quote');
      q.append(el('q', '', step.quote.text), ' ', el('span', 'pill', src.label || 'source'), ' ', link(src));
      parts.push(q);
    }
    if (st.video) parts.push(st.video);
    if (st.i === b.steps.length - 1 && !st.streaming && b.end !== '') {   // an end of '' shows no end line
      const end = el('p', 'board-end', b.end || "In the tutor's own words. No source found.");
      (b.sources || []).filter(x => x.quoted).forEach(x => end.append(' ', link(x)));
      parts.push(end);
    }
    if (st.i === b.steps.length - 1 && !st.streaming) {
      if (b.saved && b.saved.title) {   // a thing that stays after the board: say it, with Undo
        const sv = el('p', 'board-saved', `Saved to your vault: ${b.saved.title}. `), u = String(b.saved.undo || '');
        if (local(u)) sv.append(button('Undo', 'board-undo', async () => {
          try { const r = await fetch(u, {method: 'POST'}); sv.textContent = (await r.text()).slice(0, 200); } catch (e) { sv.textContent = 'The app could not remove it. Try again, or remove it in your vault.'; }
          if (st) st.board.saved = null;
        }));
        parts.push(sv);
      }
      if (b.hint) parts.push(el('p', 'board-hint', b.hint));
    }
    if (st.onVoice && !st.quiet && !st.told) {   // the first board with a voice says how to turn it off, one time
      st.told = true;
      if (!localStorage.getItem('board-voice-told')) { localStorage.setItem('board-voice-told', '1'); st.tellAt = st.i; }
    }
    if (st.tellAt === st.i && !st.quiet) parts.push(el('p', 'board-tell', 'The tutor speaks each step aloud. Voice off stops the voice.'));   // it stays until the step changes
    else st.tellAt = null;
    if (st.notice && st.notice.text) {   // one quiet line for this board: the voice fell back, or a natural voice is ready
      const n = el('p', 'board-tell board-notice', st.notice.text + ' ');
      if (st.notice.link && local(st.notice.href)) { const a = el('a', '', st.notice.link); a.href = st.notice.href; n.append(a); }
      parts.push(n);
    }
    const keys = el('p', 'board-keys', 'A again · S back · D next · Esc stop');
    if (st.onVoice) keys.append(' ', button(st.quiet ? 'Voice on' : 'Voice off', 'board-voice', () => setVoice(st.quiet)));
    if (st.voiceAt && st.voiceAt.model && !st.quiet) { const c = chip(st.voiceAt); keys.append(' ', el('span', 'board-voice-at', st.voiceAt.model), ...(c ? [' ', c] : [])); }
    keys.append(' ', button('Stop', 'board-stop', () => stop('learner')));
    parts.push(keys);
    s.replaceChildren(...parts);
  }
  // The words of a step, with its maths: `$…$` is one part, and a bare W_Q or d_{k} (one letter with a short subscript) is maths too.
  // A part with maths is drawn by KaTeX where the page loaded it (trust off), else as text with <sub> elements. Model text never goes in as HTML.
  // A longer bare token is maths too when it is made only of maths atoms (w_1x_1, x_i^2, \sum_i) with a script or a command in it,
  // and has no two bare letters in a row: alpha_bar and x_train are code names, not maths.
  const BARE = /^([A-Za-z])_(\{[^{}\s]{1,12}\}|[A-Za-z0-9]{1,3})([.,;:!?)]*)$/;
  const SCRIPT = String.raw`[_^](?:\{[^{}\s]{1,12}\}|[A-Za-z0-9]{1,2})`;
  const ATOM = new RegExp(String.raw`\\[A-Za-z]+(?:${SCRIPT})*|[A-Za-z0-9](?:${SCRIPT})+|[A-Za-z]|\d+(?:\.\d+)?|[+\-=*/(),']`, 'y');
  function mathy(t) {
    let k = 0, bare = false, mark = false;
    for (ATOM.lastIndex = 0; k < t.length;) {
      const m = ATOM.exec(t);
      if (!m) return false;
      const b = /^[A-Za-z]$/.test(m[0]);
      if (b && bare) return false;
      bare = b; mark = mark || /[_^\\]/.test(m[0]); k = ATOM.lastIndex;
    }
    return mark;
  }
  function sayParts(text) {
    const out = [];
    for (const m of String(text || '').matchAll(/\$([^$]+)\$([.,;:!?)]*)|(\S+)/g)) {
      if (m[1] != null) { out.push({tex: m[1], after: m[2]}); continue; }
      const b = m[3].match(BARE), t = m[3].match(/^(.*?)([.,;:!?)]*)$/);
      out.push(b ? {tex: `${b[1]}_${b[2]}`, after: b[3]} : t[1] && mathy(t[1]) ? {tex: t[1], after: t[2]} : m[3]);
    }
    return out;
  }
  const SIGNS = {sum: '∑', prod: '∏', cdot: '·', times: '×', ldots: '…', cdots: '⋯', dots: '…', to: '→', le: '≤', ge: '≥', ne: '≠', approx: '≈',
                 infty: '∞', partial: '∂', nabla: '∇', sqrt: '√', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ',
                 mu: 'μ', pi: 'π', sigma: 'σ', tau: 'τ', phi: 'φ', omega: 'ω', Sigma: 'Σ', Delta: 'Δ'};
  function texInto(span, w) {
    if (typeof w === 'string') { span.textContent = w; return span; }
    const m = el('span', 'board-tex', null);
    try { if (!window.katex) throw 0; katex.render(w.tex, m, {throwOnError: false, trust: false, strict: false}); }
    catch (e) {   // no KaTeX: each _x or _{xy} is a <sub>, each ^x a <sup>, and a command its sign (\sum is ∑), in italic as maths is
      m.replaceChildren(); m.classList.add('plain');
      const sign = t => t.replace(/\\([A-Za-z]+)\s*/g, (_, c) => SIGNS[c] ?? c);
      let at = 0;
      for (const s of w.tex.matchAll(/([_^])(\{([^{}]*)\}|(.))/g)) { m.append(sign(w.tex.slice(at, s.index))); m.append(el(s[1] === '_' ? 'sub' : 'sup', '', sign(s[3] ?? s[4]))); at = s.index + s[0].length; }
      m.append(sign(w.tex.slice(at)));
    }
    span.append(m);
    if (w.after) span.append(w.after);
    return span;
  }
  // Model text into `node`, with its maths drawn as the strip draws it: a panel cell, head, title, column name or note.
  function richInto(node, text) {
    node.replaceChildren();
    sayParts(text).forEach((w, k) => { if (k) node.append(' '); if (typeof w === 'string') node.append(w); else texInto(node, w); });
    return node;
  }
  function light(k) {
    if (!st || k <= st.lit) return;
    st.lit = k;
    if (st.later && st.later.length) { const now = st.later.filter(m => (m.o.w ?? 0) <= k); st.later = st.later.filter(m => !now.includes(m)); now.forEach(late); }
    document.querySelectorAll('#guide-strip .board-say > span').forEach((w, n) => w.classList.toggle('on', n <= k));
  }
  function link(src) {
    if (!src || !src.title) return el('span', '', '');
    if (!safeHref(src.url)) return el('span', 'board-src', src.title);
    const a = el('a', 'board-src', src.title);
    a.href = src.url;
    if (!src.url.startsWith('/')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  }

  // --- steps and voice ----------------------------------------------------------------------------------------------
  function byLetters(text, onWord, done) {   // no voice: time the words by their letters
    let t = 0;
    text.split(/\s+/).forEach((w, k) => { st.timers.push(setTimeout(() => onWord(k), t)); t += 55 * (w.length + 1); });
    st.timers.push(setTimeout(done, t + 200));
  }
  function voice(text, onWord, done) {   // the default speak: speechSynthesis, else the words timed by their letters
    const words = text.split(/\s+/);
    if (!('speechSynthesis' in window) || !speechSynthesis.getVoices().length) return byLetters(text, onWord, done);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = st.rate;
    let got = false;
    u.onboundary = e => { if (e.name && e.name !== 'word') return; got = true; onWord(text.slice(0, e.charIndex).split(/\s+/).filter(Boolean).length); };
    u.onend = () => { if (!got) words.forEach((_, k) => onWord(k)); done(); };
    u.onerror = () => { if (st) byLetters(text, onWord, done); };
    st.utter = u;
    speechSynthesis.speak(u);
    st.timers.push(setTimeout(() => { if (!got) words.forEach((_, k) => onWord(k)); }, 1500));   // WebKit can send no word marks
    return () => speechSynthesis.cancel();
  }
  function talk(text, onWord, done) {   // the host's speak, with calls from an old step ignored, and done only once
    const gen = st.gen, live = f => (...a) => { if (st && st.gen === gen) f(...a); };
    let over = false;
    const w = live(k => onWord(Math.max(0, +k || 0))), d = live(() => { if (!over) { over = true; done(); } });
    if (st.quiet) return byLetters(text, w, d);
    try { const r = st.host.speak(text, w, d); if (typeof r === 'function') st.hush = r; }
    catch (e) { console.warn('board: speak', e); byLetters(text, w, d); }
  }
  function quiet() {
    if (!st) return;
    st.gen++;
    st.timers.forEach(clearTimeout); st.timers = [];
    if (st.hush) { try { st.hush(); } catch (e) {} st.hush = null; }
  }
  function setVoice(on) {   // Voice off stops the speech and says the step again with no sound; Voice on speaks from the next step
    if (!st) return;
    st.quiet = !on;
    try { st.onVoice(on); } catch (e) { console.warn('board: voice', e); }
    if (on) caption(); else show(st.i);
  }
  function show(i) {
    if (!st) return;
    quiet();
    i = Math.max(0, Math.min(st.board.steps.length - 1, i));
    const forward = i === st.i + 1, t = performance.now();
    st.i = i; st.stepAt = t; st.lit = -1; st.wait = false;
    document.querySelectorAll('#board-panel > .board-panel-rows .blank:not(.shown)').forEach(b => { if (+b.closest('[data-step]').dataset.step < i) b.classList.add('shown'); });   // the next step shows the blanks before it
    for (const m of st.marks) if (!(forward && PANEL.includes(m.o.op) && m.step < i)) unmount(m);   // on D next the panel and its rows stay
    if (!forward) panelGone();   // else the panel is built again from the marks of the steps up to this one
    if (st.past && st.past.panel && !document.getElementById('board-panel')) panelEl();   // the panel of the board before shows also when this board has none
    st.video = null;
    if (!inPage() && st.marks.some(m => m.step <= i && PANEL.includes(m.o.op))) room(true);   // the column makes room first, so the scroll below is the last one
    into(st.marks.filter(m => m.step === i));
    const run = (m, live) => {   // a mark that starts: `clear` takes away the marks before it
      if (m.o.op === 'clear') { st.marks.filter(x => x.drawn && (m.o.n == null || x.step === m.o.n - 1)).forEach(unmount); return; }
      if (m.o.op === 'demo_set') return demo(m.o.set);
      if (m.o.op === 'video_at') return video(m.o);
      m.drawn = true; m.fade = forward && m.step === i - 1; m.still = !live;
      if (!place(m)) { m.t0 = performance.now(); return; }
      const now = performance.now(), first = st.first == null;
      m.t0 = live ? now : -1e9;
      if (live) { const land = fly(m, now); if (!first) m.t0 = Math.max(now, land - 120); }   // the mark draws from the tip of the pointer
      m.dirty = true; paint(m, now);
    };
    st.run = run; st.later = [];   // a stroke of this step that comes later (grow) starts with `run` at its word
    st.marks.filter(m => m.step < i).forEach(m => { if (m.o.op !== 'demo_set' && m.o.op !== 'video_at') run(m, false); });
    const step = st.board.steps[i], mine = st.marks.filter(m => m.step === i), started = new Set();
    caption();
    if (st.fast) { mine.forEach(m => run(m, false)); light(1e9); const a = mine.find(m => m.aim); if (a) fly(a, t); return; }
    // the first mark of a board draws at once, so the learner sees at once that the tutor answers
    const wordOf = (m, n) => i === 0 && n === 0 ? 0 : m.o.w ?? Math.round(n * step.say.split(/\s+/).length / Math.max(1, mine.length));
    const firstMark = () => { if (st.first == null) { st.first = performance.now(); document.dispatchEvent(new CustomEvent('board:first')); } };
    const at = k => { light(k); mine.forEach((m, n) => { if (!started.has(n) && wordOf(m, n) <= k) { started.add(n); run(m, true); if (m.drawn) firstMark(); } }); };
    at(0);
    talk(step.say, at, () => {
      light(1e9);
      mine.forEach((m, n) => { if (!started.has(n)) { started.add(n); run(m, true); } });
      if (st && st.auto && i < st.board.steps.length - 1) st.timers.push(setTimeout(() => show(i + 1), WAIT));
      else if (st && st.auto && st.streaming) st.wait = true;   // the last step so far is said: the next step that comes plays at once
    });
  }
  // Scroll the marks of `ms` (the marks of one step) into view before they draw, when one of them is off screen, just above the top
  // bar or under the strip: all of them when they fit in the window, else the first one.
  function into(ms) {
    const bs = ms.map(m => m.o.at ?? m.o.from).filter(a => a !== undefined).map(locate).filter(Boolean);
    if (!bs.length) return;
    const s = document.getElementById('guide-strip'), low = innerHeight - (s && !s.hidden ? s.offsetHeight : 0) - 8, nav = document.querySelector('body > nav');
    const high = (nav ? Math.max(0, nav.getBoundingClientRect().bottom) : 0) + 8;
    const top = Math.min(...bs.map(b => b.y)), bot = Math.max(...bs.map(b => b.y + b.h)), b = bot - top <= low - high ? {y: top, h: bot - top} : bs[0];
    const y = b.y - scrollY;
    if (y >= high && y + Math.min(b.h, low - high) <= low) return;
    scrollTo({top: Math.max(0, b.y - high - Math.max(0, (low - high - b.h) / 2)), behavior: reduced() || st.fast ? 'auto' : 'smooth'});
  }
  function marksOf(os, k, from = 0) { return os.map((o, n) => ({o, step: k, seed: 1 + k * 10 + from + n, parts: []})); }
  function add(step) {   // see the API at the top of this file
    if (!st || !st.streaming || !step || typeof step.say !== 'string' || !Array.isArray(step.strokes)) return false;
    if (step.n >= 1 && step.n <= st.board.steps.length) return grow(step.n - 1, step);   // a step that is here: it has more strokes now
    const k = st.board.steps.length;
    st.board.steps.push(step); st.marks.push(...marksOf(step.strokes, k));
    if ((st.fast || st.wait) && st.i === k - 1) show(k); else caption();
    return true;
  }
  // Step `k` again, with more strokes: the server sends a step as soon as its first mark is in, then again as it grows (a panel and its
  // rows). The strokes that are new draw at their word, or at once when the line passed it.
  function grow(k, step) {
    const have = st.board.steps[k];
    if (have.say !== step.say) return false;
    const old = new Set(have.strokes.map(o => JSON.stringify(o))), more = step.strokes.filter(o => !old.has(JSON.stringify(o)));
    const ms = marksOf(more, k, have.strokes.length);
    have.strokes.push(...more); st.marks.push(...ms);
    if (st.i === k && st.run) for (const m of ms) ((m.o.w ?? 0) <= st.lit ? late(m) : st.later.push(m));
    return true;
  }
  function late(m) { into([m]); st.run(m, true); }   // a stroke that came late: out of view, it scrolls in first, as the first mark does
  function finish(board) {   // see the API at the top of this file
    if (!st || !st.streaming || !board || !Array.isArray(board.steps)) return false;
    const have = st.board.steps;
    if (board.steps.length < have.length || have.some((s, k) => s.say !== board.steps[k].say)) return false;
    board.steps.forEach((s, k) => k < have.length ? grow(k, s) : add({...s, n: undefined}));   // the strokes that a step here does not have yet, and the steps that are not here
    Object.assign(st.board, board, {steps: have});
    st.streaming = false;
    caption();
    return true;
  }
  // The anchors of a rupaka demo, for a host that reads the page (guide.js, Leela). The ids are fixed, so that every host and the
  // engine agree: `demo` for the host; `in:<bind>` for each block whose bind is a key of spec.state; `out:<n>` for each readout,
  // caption, bars, pixels or plot block that shows, n from 1 in the depth-first order of the spec. The blocks are built in the
  // order of the spec, so the n-th block is the n-th [data-rk-type]. An id of more than 40 characters is dropped, never cut.
  const cut = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const allBlocks = bs => (bs || []).flatMap(b => [b, ...allBlocks(b.blocks)]);   // depth first, as the spec builds them
  const gatesDone = s => allBlocks(s.spec.blocks).every(b => b.type !== 'gate' || (s.st.gate && s.st.gate[b.id] === 'done'));
  function demoAnchors(host) {
    const s = host && host.rupaka, spec = s && s.spec;
    if (!spec) return null;
    const nodes = [...host.querySelectorAll('[data-rk-type]')], inputs = {}, anchors = [], readouts = [];
    const mark = (node, id, a) => { if (id.length <= 40) { node.dataset.guideId = id; anchors.push({id, ...a}); } };
    allBlocks(spec.blocks).forEach((b, n) => {
      const node = nodes[n];
      if (b.bind && Object.hasOwn(spec.state || {}, b.bind)) {
        inputs[b.bind] = {value: s.st[b.bind], label: b.label || b.bind, ...(b.min != null && {min: b.min}), ...(b.max != null && {max: b.max}), ...(b.step != null && {step: b.step})};
        if (node && seen(node)) mark(node, 'in:' + b.bind, {kind: 'input', text: `${b.label || b.bind} = ${JSON.stringify(s.st[b.bind])}`});
      } else if (node && seen(node) && /readout|caption|bars|pixels|plot/.test(b.type)) {
        const id = 'out:' + (readouts.length + 1);
        readouts.push(cut(node.textContent, 120));
        mark(node, id, {kind: 'readout', text: cut(node.textContent, 200) || b.label || b.type});
      }
    });
    host.dataset.guideId = 'demo';
    anchors.unshift({id: 'demo', kind: 'demo', text: cut((spec.title || '') + '. ' + (spec.ask || ''), 300)});
    return {anchors, demo: {slug: spec.id || '', inputs, readouts, open: gatesDone(s)}};
  }
  function demo(set) { try { hooks().demo(set); } catch (e) { console.warn('board: demo', e); } }
  function rupaka(set) {   // the default demo: Rupaka.set, only when each gate is done
    const h = anchorEl('demo');
    if (!h || !window.Rupaka || !h.rupaka) return;
    const s = h.rupaka;
    if (!gatesDone(s)) return;   // the gate is still closed: never show the result first
    const fit = fitDemo(s.spec, set);
    if (Object.keys(fit).length) Rupaka.set(h, fit);
  }
  // A value from the model in the range of its input, as the demo itself allows: Rupaka.set copies a value as it is given. A number
  // of a slider or a point goes to its min or max and to its step. A choice or a wheel item that is not one of its options, a toggle
  // that is not true or false, a number input with no number, and a key that no input binds are dropped.
  const SLIDER = {min: 0, max: 100, step: 1};
  function fitDemo(spec, set) {
    const by = {}, out = {};
    for (const b of allBlocks(spec && spec.blocks)) for (const k of [b.bind, b.x, b.y, b.angle]) if (typeof k === 'string' && !(k in by)) by[k] = b;
    for (const [k, v] of Object.entries(set || {})) {
      const b = by[k];
      if (!b) continue;
      if (b.type === 'choice' || (b.type === 'wheel' && k === b.bind)) { if ((b.type === 'choice' ? b.options : b.items || []).some(o => JSON.stringify(o) === JSON.stringify(v))) out[k] = v; }
      else if (b.type === 'toggle') { if (typeof v === 'boolean') out[k] = v; }
      else if (typeof v === 'number' && Number.isFinite(v)) {
        const d = b.type === 'slider' ? SLIDER : {}, lo = b.min ?? d.min, hi = b.max ?? d.max, step = b.step ?? d.step;
        let x = v;
        if (lo != null) x = Math.max(lo, x);
        if (hi != null) x = Math.min(hi, x);
        if (step > 0) { const o = lo ?? 0; x = +(o + Math.round((x - o) / step) * step).toFixed(10); if (hi != null && x > hi) x -= step; }
        out[k] = x;
      } else if (!['slider', 'point'].includes(b.type) && k !== b.angle) out[k] = v;   // a number input takes only a number; a list goes as it is
    }
    return out;
  }
  function seekVideo(t) {   // the YouTube player API by postMessage: the embed has enablejsapi=1, and no autoplay
    const f = document.querySelector('#guide-video iframe');
    if (!f || !f.contentWindow) return;
    const send = m => f.contentWindow.postMessage(JSON.stringify(m), 'https://www.youtube-nocookie.com');
    send({event: 'listening', id: 'guide-video'});
    send({event: 'command', func: 'seekTo', args: [t, true]});
  }
  const YT_LINK = /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}&t=\d+s$/;
  function video(o) {
    const f = document.querySelector('#guide-video iframe');
    seekVideo(o.t);
    if (f) f.closest('#guide-video').scrollIntoView({block: 'nearest'});
    const vid = (document.getElementById('guide-video') || {dataset: {}}).dataset.vid || '', p = el('p', 'board-quote');
    const mm = `${Math.floor(o.t / 60)}:${String(Math.floor(o.t % 60)).padStart(2, '0')}`;
    p.append(el('q', '', o.quote), ' ');
    const href = YT_LINK.test(o.link || '') ? o.link : /^[A-Za-z0-9_-]{11}$/.test(vid) ? `https://www.youtube.com/watch?v=${vid}&t=${Math.floor(o.t)}s` : '';   // the server's yt_link, else the same shape
    if (href) { const a = el('a', 'board-src', `The video at ${mm}`); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(el('span', 'pill', 'video'), ' ', a); }
    st.video = p; caption();
  }

  // --- keys: A again, S back, D next, Esc stop, only while a board shows and never in a text box ----------------------
  function onKey(e) {
    if (!st || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat) return;
    const t = e.target;
    if (t && t.closest && t.closest('textarea, input, select, [contenteditable]:not([contenteditable="false"]), .cm-editor')) return;
    const act = {KeyA: () => show(st.i), KeyS: () => show(st.i - 1), KeyD: () => show(st.i + 1), Escape: () => stop('learner')}[e.code];
    if (!act) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code !== 'Escape') st.auto = e.code !== 'KeyS' && st.auto;
    act();
  }
  function stop(by) {
    quiet(); clearInterval(ticker);
    const back = st && st.refocus;
    st = null;
    if (back && back.isConnected && !document.activeElement.matches('textarea, input, select, [contenteditable]')) back.focus({preventScroll: true});
    for (const e of document.querySelectorAll('#board-host, .board-hl')) e.remove();
    panelGone();
    const s = document.getElementById('guide-strip'); if (s) { s.hidden = true; s.replaceChildren(); }
    document.dispatchEvent(new CustomEvent('board:stop', {detail: {by: by === 'learner' ? 'learner' : ''}}));
  }

  // What the board that shows now leaves for a board that builds on it (`keep`): its marks up to its step (after its last clear), as still
  // marks of step -1, and its panel as it shows now (`pastOf`). An unfinished board leaves what it kept.
  function kept() {
    if (!st) return null;
    if (st.streaming) return st.past || null;
    const c = Math.max(-1, ...st.marks.filter(m => !m.past && m.o.op === 'clear' && m.step <= st.i).map(m => m.step));
    const marks = st.marks.filter(m => !m.past && m.step <= st.i && m.step >= c && !PANEL.includes(m.o.op) && !/^(clear|demo_set|video_at)$/.test(m.o.op))
                          .map(m => ({o: m.o, step: -1, seed: m.seed, parts: [], past: true}));
    const p = document.getElementById('board-panel');
    return {marks, panel: p ? pastOf(p) : st.past ? st.past.panel : null};
  }
  // Play a checked board. See the API at the top of this file.
  async function play(board, {labels = {}, fast = false, quiet: q = false, auto = true, host: hk = {}, who = null, onVoice = null, point = 'tick', voiceAt = null, notice = null, keep = false} = {}) {
    const past = keep ? kept() : null;
    if (st && !past) stop();
    const h = {...HOST};
    for (const k of ['resolve', 'speak', 'demo']) if (typeof (hk || {})[k] === 'function') h[k] = hk[k];
    if (hk && typeof hk.assets === 'string' && hk.assets) h.assets = hk.assets.endsWith('/') ? hk.assets : hk.assets + '/';
    await libs(h.assets);
    if (st) stop();   // a kept board goes only now, so the page never shows nothing between the two
    if (!board || !board.steps || !board.steps.length) { note(board && board.failed ? 'The tutor could not draw this board. Ask again.' : 'The tutor did not answer. Try again.'); return; }
    if (board.streaming) board = {...board, steps: [...board.steps]};   // add() grows the steps of its own copy
    st = {board, labels, host: h, fast, quiet: q || fast, auto: auto && !fast, i: 0, gen: 0, lit: -1, timers: [], rate: +(localStorage.getItem('board-rate') || 1), first: null,
          t0: performance.now(), stepAt: 0, ptr: {pos: null, f: null}, streaming: !!board.streaming, wait: false,
          who: who && typeof who === 'object' ? who : null, point: LOOKS.includes(point) ? point : LOOKS[0], onVoice: !fast && typeof onVoice === 'function' ? onVoice : null,
          voiceAt: voiceAt && typeof voiceAt === 'object' ? voiceAt : null, notice: notice && typeof notice === 'object' ? notice : null,
          past, marks: [...(past ? past.marks : []), ...board.steps.flatMap((s, k) => marksOf(s.strokes, k))]};
    // An empty answer box with the focus (a check takes it when it loads) lets go of it, so A, S and D work. A box with your text
    // keeps it: then the keys type, and a click outside the box gives them to the board. Esc gives the focus back.
    const a = document.activeElement;
    if (a && a.matches && a.matches('textarea, input, select, [contenteditable]') && !a.value && !a.textContent) { st.refocus = a; a.blur(); }
    host();
    st.ptr.pos = home();
    if (past && past.panel) panelEl();
    show(0);
    if (fast) for (let k = 1; k < board.steps.length; k++) show(k);
    clock();
  }

  addEventListener('keydown', onKey, true);
  addEventListener('scroll', follow, {capture: true, passive: true});
  addEventListener('resize', follow);
  if (document.fonts) document.fonts.addEventListener('loadingdone', follow);   // KaTeX fonts come late and move the parts of a formula
  addEventListener('resize', () => { if (document.body.classList.contains('has-panel')) room(true); });
  if (window.ResizeObserver) new ResizeObserver(follow).observe(document.documentElement);
  // A new page (an htmx swap of the body) takes the layer away: the board stops. A change inside the page moves the marks.
  const watch = () => new MutationObserver(ms => {
    if (!st) return;
    if (!document.getElementById('board-host')) return stop();
    if (ms.some(m => !(m.target.closest && m.target.closest('#board-host, #board-panel, #guide-strip, .board-hl, #board-trail')))) follow();
  }).observe(document.body, {childList: true, subtree: true});
  if (document.body) watch(); else addEventListener('DOMContentLoaded', watch);
  const view = p => [p[0] - scrollX, p[1] - scrollY];
  window.rupakaBoard = window.abhyasaBoard = {play, add, finish, stop: () => stop(), note, status, room, seekVideo, demoAnchors, fitDemo,
                         speakBrowser: (text, onWord, done) => st ? voice(text, onWord, done) : undefined,
                         notice: n => { if (st && n && typeof n === 'object') { st.notice = n; caption(); } },
                         voiceAt: v => { if (st && v && typeof v === 'object') { st.voiceAt = v; caption(); } },
                         next: () => st && show(st.i + 1), back: () => st && show(st.i - 1), again: () => st && show(st.i), boxOf, normTex,
                         timeline: () => st ? st.marks.filter(m => m.step === st.i && m.drawn).flatMap(m => m.parts.map(p => [m.o.op, p.kind, Math.round(p.at)])) : [],   // the parts of this step and when each starts, in ms
                         get state() {
                           if (!st) return null;
                           const t = performance.now(), mine = st.marks.filter(m => m.step === st.i && !/^(clear|demo_set|video_at)$/.test(m.o.op));
                           return {i: st.i, steps: st.board.steps.length, tier: st.board.tier, first: st.first, streaming: st.streaming, done: !(st.ptr.now && (st.ptr.now.flying || st.ptr.now.busy)) && mine.every(m => m.drawn && (!m.ok || t - m.t0 >= (reduced() || m.still ? 150 : m.life)))};
                         },
                         get pointer() {
                           if (!st || !st.ptr.now) return null;
                           const w = st.ptr.now, a = w.rot * Math.PI / 180, r = 9.24 * w.sc;   // the tip is 9.24 px from the centre, turned with it
                           return {tip: view([w.pos[0] + r * Math.sin(a), w.pos[1] - r * Math.cos(a)]), to: w.to ? view([w.to[0] - 6, w.to[1] - 10]) : null, flying: !!w.flying};
                         }};
})();
