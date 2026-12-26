/* scene: a 3D view in a toon style, drawn with three.js. Its child blocks (body, force, label3d, shot) are its parts.
   three.js loads only for a spec that has a scene (Rupaka.need). The look: flat colour in three soft bands, ink outlines from
   one edge pass on depth and normals, a soft floor with contact shadows, and label chips in screen space that never overlap.
   Colours come from the --rk-* vars. The camera moves between named shots with easing; with prefers-reduced-motion it cuts.
   `bind` is the step: a part with `step: n` shows from step n. Keys on the view: A/D back and next, 1-9 a step, Q/E turn, W/S tilt, R/F in and out.
   `look: "sky"` is a dark, lit view with no floor and no ink, for space, circuits and maps. `coords` ("geo", "globe") reads at and pts as
   [lon, lat, alt]. A body with `drag` has a grip: a button that the learner drags, or moves with A/D, and that writes a state key. */
(() => {
  const R = Rupaka, {el, sv, fmt} = R;
  const SHOTS = {wide: {az: 30, el: 18, fov: 30}, high: {az: 20, el: 40, fov: 30}, side: {az: 0, el: 4, fov: 12}, front: {az: 90, el: 4, fov: 12},
                 top: {az: 0, el: 89, fov: 12}, close: {az: 30, el: 18, fov: 28}};
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const inout = t => (t = clamp(t, 0, 1)) < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  const settle = t => { t = clamp(t, 0, 1) - 1; return 1 + 2.4 * t ** 3 + 1.4 * t ** 2; };   // a small overshoot, then rest
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rad = d => d * Math.PI / 180;
  const lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  // Where [lon, lat, alt] is. "geo": a flat map, x = lon, z = -lat, y = alt (one unit is one degree). "globe": a ball of radius GLOBE.
  const GLOBE = 10, FLAT = {geo: ([lo, la, h]) => [lo, h, -la],
    globe: ([lo, la, h]) => { const r = GLOBE + h, p = rad(la), l = rad(lo); return [r * Math.cos(p) * Math.cos(l), r * Math.sin(p), -r * Math.cos(p) * Math.sin(l)]; }};
  R.GLOBE = GLOBE;
  const scenes = new WeakMap();   // store -> its scenes, for Rupaka.cam
  // One watch on the theme for all scenes: a change of the OS scheme, or of a class, data-theme or style on <html>.
  // Each scene in `themed` gives false when its view has left the page; then it frees its WebGL context and drops out.
  const themed = new Set();
  let watch = null;
  const retheme = () => themed.forEach(f => { if (!f()) themed.delete(f); });
  const onTheme = f => {
    themed.add(f);
    if (watch) return;
    watch = new MutationObserver(retheme);
    watch.observe(document.documentElement, {attributes: true, attributeFilter: ['class', 'data-theme', 'style']});
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);
  };
  R.SHOTS = Object.keys(SHOTS).filter(k => k !== 'close');

  // A shot name: wide, side, front, top, or close:<body id>.
  const isShot = (v, ids) => typeof v === 'string' && (R.SHOTS.includes(v) || (v.startsWith('close:') && ids.has(v.slice(6))));

  // The board's `cam` operation: set the key that a shot block binds. It gives false for a bad name or a scene with no such key.
  R.cam = (host, shot) => {
    const s = host?.rupaka;
    if (!s) throw new Error('no rupaka demo is mounted in this element');
    for (const S of scenes.get(s) || []) {
      const k = S.shotKey();
      if (k && isShot(shot, S.ids)) { R.set(host, {[k]: shot}); return true; }
    }
    return false;
  };

  const TOON_V = `varying vec3 vN;
    void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  // Three bands of light with soft edges, so a flat colour stays true in the light band and a round part still reads as round.
  const TOON_F = `uniform vec3 color; uniform vec3 light; uniform float alpha; varying vec3 vN;
    void main() {
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      float d = dot(n, light), a = fwidth(d) + .11;
      float band = .66 + .16 * smoothstep(-.3 - a, -.3 + a, d) + .18 * smoothstep(.3 - a, .3 + a, d);
      gl_FragColor = vec4(color * band, alpha);
      #include <colorspace_fragment>
    }`;
  const FLAT_V = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  // The floor fades into the page at its rim. A contact shadow is dark at its middle and soft at its edge.
  const FLOOR_F = `uniform vec3 color; varying vec2 vUv;
    void main() { float r = length(vUv - .5) * 2., a = 1. - smoothstep(0., 1., r); gl_FragColor = vec4(color, a * a); }`;
  // The contact shadow: the scene seen from under the floor, dark where a part is near the floor, then blurred.
  const DARK_V = `varying float vY; void main() { vec4 p = modelMatrix * vec4(position, 1.); vY = p.y; gl_Position = projectionMatrix * viewMatrix * p; }`;
  const DARK_F = `uniform float floor, fade; varying float vY;
    void main() { float a = 1. - clamp((vY - floor) / fade, 0., 1.); gl_FragColor = vec4(0., 0., 0., a * a); }`;
  const BLUR_F = `uniform sampler2D map; uniform vec2 step; varying vec2 vUv;
    void main() {
      float w[5]; w[0] = .227; w[1] = .194; w[2] = .121; w[3] = .054; w[4] = .016;
      float a = texture2D(map, vUv).a * w[0];
      for (int i = 1; i < 5; i++) a += (texture2D(map, vUv + step * float(i)).a + texture2D(map, vUv - step * float(i)).a) * w[i];
      gl_FragColor = vec4(0., 0., 0., a);
    }`;
  const SHADOW_F = `uniform vec3 color; uniform float alpha; uniform sampler2D map; varying vec2 vUv;
    void main() { float r = length(vUv - .5) * 2.; gl_FragColor = vec4(color, alpha * texture2D(map, vec2(vUv.x, 1. - vUv.y)).a * (1. - smoothstep(.7, 1., r))); }`;
  const POST_V = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  // The ink: a line where the depth steps toward the viewer (the outline) or where the normal turns fast (a crease).
  // Where no part draws, the floor and its shadow fade into the page near the edges of the view, so the ground has no edge.
  const POST_F = `uniform sampler2D tC; uniform sampler2D tN; uniform sampler2D tD; uniform vec2 texel; uniform float w, near, far; uniform vec3 ink, bg;
    varying vec2 vUv;
    float lin(float d) { float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
    void main() {
      vec3 col = texture2D(tC, vUv).rgb;
      float d0 = texture2D(tD, vUv).x, l0 = lin(d0), de = 0., ne = 0.;
      vec3 n0 = texture2D(tN, vUv).xyz * 2. - 1.;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * .7853982;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * texel * w;
        float d = texture2D(tD, uv).x;
        de += min(lin(d) - l0, l0);
        if (d0 < 1. && d < 1.) ne = max(ne, 1. - dot(n0, texture2D(tN, uv).xyz * 2. - 1.));
      }
      vec2 q = abs(vUv - .5) * 2.;
      if (d0 >= 1.) col = mix(col, bg, smoothstep(.55, 1., max(q.x, q.y)));
      float e = d0 < 1. ? max(smoothstep(.05, .16, de / l0), smoothstep(.3, .6, ne)) : 0.;
      gl_FragColor = vec4(mix(col, ink, e * .92), 1.);
      #include <colorspace_fragment>
    }`;

  Rupaka.block('scene', (b, ctx) => {
    // With no look, a lamp body gives the sky look: the toon key light would light the night side of every body.
    const look = b.look || ((b.blocks || []).some(k => k.type === 'body' && k.light) ? 'sky' : 'toon'), sky = look === 'sky', s = ctx.s, parts = [], specs = Object.fromEntries((b.blocks || []).filter(k => k.type === 'body').map(k => [k.id, k]));
    const pathSpec = Object.fromEntries((b.blocks || []).filter(k => k.type === 'path' && k.id).map(k => [k.id, k])), ids = new Set(Object.keys(specs)), S = {b, s, ids, bodies: {}, anims: new Map()};
    S.part = (pb, impl, node) => { parts.push({b: pb, impl, node}); return node; };
    S.num = (v, d = 0) => { const n = typeof v === 'number' ? v : +s.get(v); return Number.isFinite(n) ? n : d; };   // a bad value is d, so one key cannot blank the view
    S.list = k => { const v = s.get(k); return Array.isArray(v) ? v : []; };
    S.rows = k => S.list(k).filter(p => p && typeof p === 'object').map(p => Array.isArray(p) ? p : [p.x, p.y, p.z]).map(p => [0, 1, 2].map(i => typeof p[i] === 'number' ? p[i] : 0));
    S.vec = (v, d = [0, 0, 0]) => Array.isArray(v) ? v.map((x, i) => { const n = S.num(x); return Number.isFinite(n) ? n : d[i]; }) : d;
    S.pos = (v, d) => v == null ? d ?? [0, 0, 0] : (FLAT[b.coords] || (a => a))(S.vec(v, d));   // a place: at, pivot and pts go through the coords
    S.sky = sky; S.paths = {}; S.still = still;   // paths: id -> {at(t), length()}, for the parts that ride it; still: reduced motion is on
    S.step = () => b.bind ? (+s.get(b.bind) || 1) : Infinity;
    const own = pb => ctx.live(pb.after) && (pb.step == null || S.step() >= pb.step) && (pb.show == null || !!s.get(pb.show));
    S.seen = id => !!specs[id] && own(specs[id]) && (!specs[id].in || S.seen(specs[id].in));   // a body and each body that holds it
    const rides = pb => [pb.type === 'drift' && pathSpec[pb.on], pb.type === 'body' && pathSpec[pb.along]].filter(Boolean);
    S.live = pb => own(pb) && (pb.on == null || !['force', 'label3d'].includes(pb.type) || S.seen(pb.on))   // a part shows only with the bodies and paths it uses
      && rides(pb).every(own) && (pb.type !== 'links' || pb.nodes.every(S.seen));
    S.shotKey = () => parts.find(p => p.b.type === 'shot' && p.b.bind)?.b.bind;
    // A chip: a label in screen space with a leader line to its point. Its text fills {path} from the state.
    S.chip = (pb, tpl, tone) => {
      const t = el('span', {class: 'txt'}), n = el('div', {class: 'rk-chip off', 'data-tone': pb.tone || tone || 'ink'}, t);
      const fill = () => { t.textContent = fmt(tpl, s.st); };
      s.on(fill); if (S.T) fill();   // a chip that a part makes late (a name of points) has its text at once
      return n;
    };
    // An animation of one thing (`key`). A new one for the same key takes its place. f(k) gets k from 0 to 1.
    S.anim = (key, ms, f, ease = inout) => {
      if (still() || !ms || !S.T) { S.anims.delete(key); f(1); return; }
      S.anims.set(key, {t0: performance.now(), ms, f, ease, k: 0}); f(0); kick();
    };
    // Show or hide an object: it grows in with a small overshoot, or shrinks out.
    S.show = (P, o, live) => {
      if (P.on === live) return;
      const first = P.on === undefined; P.on = live;
      if (first || !S.T) { o.visible = live; o.scale.setScalar(1); return; }
      o.visible = true;
      if (live) S.anim(o, 420, k => { o.scale.setScalar(Math.max(1e-3, k)); }, settle);
      else S.anim(o, 220, k => { o.scale.setScalar(Math.max(1e-3, 1 - k)); if (k >= 1) o.visible = false; });
    };
    S.point = (on, at) => {
      const v = new S.T.Vector3(...S.pos(at));
      return on ? S.bodies[on].frame.localToWorld(v) : v;
    };

    S.gripBox = el('div', {class: 'grips'});
    const chips = el('div', {class: 'chips'}); S.chipBox = chips;   // a part can add chips of its own (points with names)
    // A frame across the axis n: u and v, so that the angle a gives cos(a) u + sin(a) v. For n = y: x = cos a, z = -sin a.
    S.basis = n => {
      const u = new S.T.Vector3(1, 0, 0).addScaledVector(n, -n.x);
      if (u.lengthSq() < 1e-6) u.set(0, 0, 1).addScaledVector(n, -n.z);
      u.normalize(); return [u, new S.T.Vector3().crossVectors(n, u)];
    };
    const c2 = Object.assign(Object.create(ctx), {scene: S});
    const nodes = (b.blocks || []).map(k => R.build(k, c2));
    let cv = el('canvas', {class: 'gl'});
    const leads = sv('svg', {class: 'leads', 'aria-hidden': 'true'});
    const msg = el('p', {class: 'rk-note msg', hidden: true});
    const stage = el('div', {class: 'stage', tabindex: 0, role: 'group', 'aria-roledescription': '3D scene',
                             'aria-label': b.label || 'A 3D scene', 'data-look': look, style: `height: ${+b.height || 380}px`}, cv, leads, chips, S.gripBox, msg);
    const sr = el('ul', {class: 'rk-sr'});
    nodes.forEach(n => (n.classList.contains('rk-chip') ? chips : sr).append(n));

    const N = b.steps?.length || Math.max(1, ...(b.blocks || []).map(k => k.step || 1));
    const say = el('p', {class: 'say', 'aria-live': 'polite'}), count = el('span', {class: 'count'});
    const go = d => { if (b.bind) { const v = clamp(S.step() + d, 1, N); if (v !== S.step()) ctx.put(b, b.bind, v); } };
    const prev = el('button', {type: 'button', onclick: () => go(-1)}, 'Back', el('kbd', {text: 'A'}));
    const next = el('button', {type: 'button', onclick: () => go(1)}, 'Next', el('kbd', {text: 'D'}));
    const bar = b.bind ? el('div', {class: 'bar'}, prev, count, next) : null;

    const user = {az: 0, el: 0, zoom: 0};
    const turn = (daz, del, now, dz = 0) => { user.az += daz; user.el = clamp(user.el + del, -20, 60); user.zoom = clamp(user.zoom + dz, -3, 4); if (S.T) aim(frameOf(S.shot), now ? 0 : 260); };
    stage.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') go(-1);
      else if (k === 'd' || k === 'arrowright') go(1);
      else if (k === 'q') turn(-20, 0); else if (k === 'e') turn(20, 0);
      else if (k === 'w') turn(0, 10); else if (k === 's') turn(0, -10);
      else if (k === 'r') turn(0, 0, false, 1); else if (k === 'f') turn(0, 0, false, -1);
      else if (/^[1-9]$/.test(k) && b.bind && +k <= N) ctx.put(b, b.bind, +k);
      else return;
      e.preventDefault();
    });
    let held = null;
    stage.addEventListener('pointerdown', e => { if (e.target.closest?.('.rk-grip')) return; held = [e.clientX, e.clientY]; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); turn(0, 0, true, -Math.sign(e.deltaY) * .5); }, {passive: false});
    stage.addEventListener('pointermove', e => {
      if (!held) return;
      turn((e.clientX - held[0]) * .4, (e.clientY - held[1]) * .3, true); held = [e.clientX, e.clientY];
    });
    stage.addEventListener('pointerup', () => { held = null; });

    // three.js parts, made when the library is there.
    let rtM, mask, MW = 96, MH = 48;
    let T, gl, world, cam, post, postCam, rtC, rtN, floor, W = 0, H = 0, raf = 0, sig = '', pal;
    const view = {az: 35, el: 22, fov: 32, dist: 10, tx: 0, ty: 0, tz: 0};
    let tw = null, last = 0;
    S.kick = () => kick();
    const texs = {};   // a vendored picture (window.RupakaTEX, data URIs), loaded once; the view draws again when it is there
    S.tex = name => texs[name] ??= (u => { if (!u) return null; const t = new T.TextureLoader().load(u, () => kick()); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.wrapS = T.RepeatWrapping; return t; })(window.RupakaTEX?.[name]);
    const kick = () => { again(); if (!raf && gl) raf = requestAnimationFrame(frame); };
    // A host can take the view off the page and put it back (a tab switch): the view keeps its renderer then. When it has no renderer
    // (the browser took the WebGL context away), it makes a new one on a new canvas as soon as it is on the page again.
    const again = () => {
      if (gl || !T || !stage.isConnected || stage.dataset.rkGl === 'error') return;
      try { start(T); } catch (e) { console.error('rupaka: scene', e); gl = null; msg.hidden = false; msg.textContent = 'This browser cannot draw the 3D view.'; stage.dataset.rkGl = 'error'; }
    };
    // A real teardown: the host mounted another demo in place of this one, so this view never comes back.
    const over = () => !stage.isConnected && (!ctx.root?.parentNode || ctx.root.parentNode.rupaka !== s);

    function palette() {
      const g = v => R.rgb(stage, v).map(x => x / 255);
      const bg = g('--rk-bg'), fg = g('--rk-fg'), acc = g('--rk-acc'), ok = g('--rk-ok'), no = g('--rk-no');
      // On a dark page the parts take a dimmed paper, so a light part does not glare.
      const night = lum(bg) < lum(fg), paper = night ? mix(fg, bg, .25) : bg, ink = night ? bg : fg;
      const tint = c => mix(c, paper, night ? .35 : .62), deep = c => mix(c, paper, night ? .12 : .3);
      return {night, bg, floor: mix(bg, fg, night ? .07 : .05), shade: mix(ink, [0, 0, 0], .5), line: mix(ink, [0, 0, 0], night ? .7 : .3),
              body: mix(paper, ink, night ? .2 : .12), light: night ? mix(paper, fg, .3) : mix(paper, [1, 1, 1], .35), dark: mix(paper, ink, .4),
              glass: mix(mix(paper, ink, .45), acc, .12), acc: tint(acc), ok: tint(ok), no: tint(no), up: deep(ok), down: deep(no), side: deep(acc),
              glow: mix(acc, [1, 1, 1], .3), mute: mix(paper, ink, .35), ink: mix(paper, ink, .6), lines: {ink: fg, acc, ok, no, dim: mix(fg, bg, .55), mute: mix(fg, bg, .55), glow: mix(acc, [1, 1, 1], .3), light: mix(fg, [1, 1, 1], .5)}};
    }
    const mats = {};
    const col = c => new T.Color().setRGB(c[0], c[1], c[2], T.SRGBColorSpace);
    const LIGHT = {value: null}; S.light = LIGHT;
    const paint = (m, c) => { if (m.uniforms) m.uniforms.color.value = col(c); else m.color.copy(col(c)); };
    S.mat = name => mats[name] ??= sky ? new T.MeshStandardMaterial({color: col(pal[name] || pal.body), roughness: .85, metalness: 0})
                                       : new T.ShaderMaterial({uniforms: {color: {value: col(pal[name] || pal.body)}, light: LIGHT, alpha: {value: 1}}, vertexShader: TOON_V, fragmentShader: TOON_F});
    S.col = col; S.paint = paint; S.palette = () => pal; S.font = () => getComputedStyle(stage).fontFamily || 'serif';
    // The colour of a line, a dot or a halo: full strength, from the tone name. It follows the theme.
    S.lineMat = (tone, opts) => {
      const m = new T.MeshBasicMaterial({color: col(pal.lines[tone] || pal.lines.ink), ...opts});
      S.recolors.push(() => paint(m, pal.lines[tone] || pal.lines.ink));
      return m;
    };
    S.recolors = [];   // functions that a part gives to repaint what it made when the theme changes
    // Lights for lit materials: an ambient, and a sun in the toon look. A lamp body dims the ambient, so its far side goes dark.
    S.lights = () => {
      if (S.lit?.parent === world) return S.lit;
      S.lit = new T.Group(); S.lit.add(S.amb = new T.AmbientLight(0xffffff, sky ? .55 : .9));
      const key = new T.DirectionalLight(0xffffff, sky ? 2.2 : 1.6); key.position.set(-.45, .78, .45); S.lit.add(key);
      S.lamp = () => { S.amb.intensity = sky ? .09 : .5; if (sky) key.intensity = 0; };   // a lamp body is the only light of a sky
      world.add(S.lit);
      return S.lit;
    };
    function recolor() {
      if (!T) return;
      pal = palette();
      for (const [k, m] of Object.entries(mats)) paint(m, pal[k] || pal.body);
      S.recolors.forEach(f => f());
      floor.material.uniforms.color.value = col(pal.floor);
      shadow.material.uniforms.color.value = col(pal.shade);
      post.material.uniforms.ink.value = col(pal.line); post.material.uniforms.bg.value = col(pal.bg);
      kick();
    }

    // The box of what shows: each visible mesh at its end state (animations at k = 1), without the floor and the shadows.
    const tmp = () => new T.Box3();
    function boxes(o, out = []) {
      o.updateWorldMatrix(true, true);
      o.traverseVisible(m => {
        if (!(m.isMesh || m.isLine) || m.userData.flat) return;
        m.geometry.boundingBox ?? m.geometry.computeBoundingBox();
        out.push(tmp().copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
      });
      return out;
    }
    const boxOf = o => boxes(o).reduce((a, x) => a.union(x), tmp());
    const corners = bx => [...Array(8)].map((_, i) => new T.Vector3(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z));
    function atEnd(f) {
      const as = [...S.anims.values()];
      as.forEach(a => a.f(1)); const r = f(); as.forEach(a => a.f(a.k));
      return r;
    }
    // The camera for a shot: its angles, and the distance at which what shows fits the view, with a margin for the chips.
    // It fits the corners of the box of each mesh (not one box of all), so a long, thin shape fills the view.
    function frameOf(name) {
      const close = name.startsWith('close:'), p = SHOTS[close ? 'close' : name] || SHOTS.wide;
      const pts = atEnd(() => {
        let bs = close && S.bodies[name.slice(6)] ? boxes(S.bodies[name.slice(6)].outer) : [];
        if (bs.length) bs = [bs.reduce((a, x) => a.union(x), tmp()).expandByScalar(S.size * .1)];   // a close shot keeps some room
        if (!bs.length) bs = boxes(world);
        const out = bs.flatMap(corners);
        if (!close) for (const q of parts) { const a = q.impl.anchor?.(q); if (a && S.live(q.b)) out.push(a); }
        return out;
      });
      if (!pts.length) pts.push(new T.Vector3(-1, -1, -1), new T.Vector3(1, 1, 1));
      const sb = S.cur?.b || {}, az = p.az + (sb.turn || 0) + user.az, elv = clamp(p.el + (sb.tilt || 0) + user.el, -10, 89), a = rad(az), e = rad(elv);
      const c = pts.reduce((m, x) => m.add(x), new T.Vector3()).divideScalar(pts.length);
      const dir = new T.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
      const right = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), dir).normalize(), up = new T.Vector3().crossVectors(dir, right);
      const tv = Math.tan(rad(p.fov) / 2) * .8, th = tv * (W / H || 1);
      const fit = () => pts.reduce((D, x) => {
        const v = x.clone().sub(c), z = v.dot(dir);
        return Math.max(D, z + Math.abs(v.dot(right)) / th, z + Math.abs(v.dot(up)) / tv);
      }, .1);
      for (let i = 0; i < 2; i++) {   // move the centre to the middle of what shows, then fit again
        const D = fit(), xs = pts.map(x => { const v = x.clone().sub(c), z = D - v.dot(dir); return [v.dot(right) / z, v.dot(up) / z]; });
        const mid = k => (Math.min(...xs.map(q => q[k])) + Math.max(...xs.map(q => q[k]))) / 2;
        c.addScaledVector(right, mid(0) * D).addScaledVector(up, mid(1) * D);
      }
      return {az, el: elv, fov: p.fov, dist: fit() * .8 ** user.zoom, tx: c.x, ty: c.y, tz: c.z};
    }
    function aim(to, ms) {
      if (still() || !ms || !W) { Object.assign(view, to); tw = null; }
      else tw = {from: {...view}, to, t0: performance.now(), ms};
      kick();
    }
    function place() {
      const a = rad(view.az), e = rad(view.el), size = view.dist;
      cam.fov = view.fov; cam.aspect = W / H || 1;
      cam.position.set(view.tx + size * Math.cos(e) * Math.sin(a), view.ty + size * Math.sin(e), view.tz + size * Math.cos(e) * Math.cos(a));
      cam.up.set(0, 1, 0); cam.lookAt(view.tx, view.ty, view.tz);
      cam.near = Math.max(.01, size - S.size * 3); cam.far = size + S.size * 6;
      cam.updateProjectionMatrix();
    }

    // The contact shadow: draw the parts from under the floor into a small target, blur it two times, and lay it on the floor.
    let shadow, shCam, shRT, shRT2, dark, blur, blurCam;
    function shade() {
      if (b.ground === false) return;
      const flat = [floor, shadow], vis = flat.map(o => o.visible);
      flat.forEach(o => { o.visible = false; });
      world.overrideMaterial = dark; gl.setRenderTarget(shRT); gl.setClearColor(0, 0); gl.clear(); gl.render(world, shCam);
      world.overrideMaterial = null;
      flat.forEach((o, i) => { o.visible = vis[i]; });
      const u = blur.children[0].material.uniforms;
      for (const r of [1.6, .8]) {
        u.map.value = shRT.texture; u.step.value.set(r / 512, 0); gl.setRenderTarget(shRT2); gl.render(blur, blurCam);
        u.map.value = shRT2.texture; u.step.value.set(0, r / 512); gl.setRenderTarget(shRT); gl.render(blur, blurCam);
      }
    }

    // Chips: each one goes to the first free place around its point, and keeps its place while that stays free.
    const DIRS = [-45, -135, 0, 180, 45, 135, -90, 90].map(d => [Math.cos(rad(d)), Math.sin(rad(d))]);
    const hit = (p, q, m) => p.x < q.x + q.w + m && q.x < p.x + p.w + m && p.y < q.y + q.h + m && q.y < p.y + p.h + m;
    // The leader of a chip: from its point to the nearest point of its box. Two leaders that cross are hard to follow.
    const lead = (it, bx) => [[it.x, it.y], [clamp(it.x, bx.x, bx.x + bx.w), clamp(it.y, bx.y, bx.y + bx.h)]];
    const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const cross = ([a, b], [c, d]) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
    // In globe coords: a point near the ball that the ball hides from the camera.
    const behind = a => { if (b.coords !== 'globe' || a.length() > GLOBE * 1.5) return false;
      const d = cam.position.clone().sub(a), t = -a.dot(d) / d.lengthSq();
      return t > 1e-3 && t < 1 && a.clone().addScaledVector(d, t).length() < GLOBE * .995; };
    function layout() {
      const placed = [], items = [], segs = [];
      for (const q of parts) {
        if (!q.node.classList.contains('rk-chip')) continue;
        const a = q.node.hidden || !S.live(q.b) ? null : q.impl.anchor?.(q);
        let it = null;
        if (a && !behind(a)) {
          const v = a.clone().project(cam);
          if (v.z > -1 && v.z < 1) it = {q, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, w: q.node.offsetWidth, h: q.node.offsetHeight};
        }
        if (it && it.w) items.push(it); else off(q);
      }
      const free = (bx, it, strict) => bx.x >= 4 && bx.y >= 4 && bx.x + bx.w <= W - 4 && bx.y + bx.h <= H - 4 && !placed.some(p => hit(bx, p, 6))
        && (!strict || (!items.some(o => o !== it && o.x > bx.x - 5 && o.x < bx.x + bx.w + 5 && o.y > bx.y - 5 && o.y < bx.y + bx.h + 5)
                        && !segs.some(s => cross(s, lead(it, bx)))));
      const mid = new T.Vector3(view.tx, view.ty, view.tz).project(cam), mx = (mid.x + 1) / 2 * W, my = (1 - mid.y) / 2 * H;
      for (const it of items) {
        const at = ([dx, dy]) => ({x: it.x + dx - it.w / 2, y: it.y + dy - it.h / 2, w: it.w, h: it.h, d: [dx, dy]});
        const tries = [], ox = it.x - mx, oy = it.y - my, on = Math.hypot(ox, oy) || 1;
        const out = d => (d[0] * ox + d[1] * oy) / on - d[1] * .35;   // away from the middle, and a little up
        const dirs = [...DIRS].sort((p, q) => out(q) - out(p));
        if (it.q.d) tries.push(it.q.d);
        for (const r of [22, 40, 64, 96]) for (const [cx, cy] of dirs) {
          const ext = Math.abs(cx) * it.w / 2 + Math.abs(cy) * it.h / 2;
          tries.push([cx * (r + ext), cy * (r + ext)]);
        }
        // A chip must not cover a part. So the first free place that covers almost no part wins, and a place with no dot
        // under it and no crossed leader wins over one with them. If each free place covers a part, the one that covers the least wins.
        const ok = tries.map(at).filter(x => free(x, it, false)), cs = ok.map(cover), clear = ok.filter((x, i) => cs[i] < .03);
        const bx = clear.find(x => free(x, it, true)) || clear[0] || ok[cs.indexOf(Math.min(...cs))];
        if (!bx) { off(it.q); continue; }
        placed.push(bx); segs.push(lead(it, bx)); it.q.d = bx.d;
        it.q.node.style.transform = `translate(${bx.x.toFixed(1)}px, ${bx.y.toFixed(1)}px)`;
        it.q.node.classList.remove('off');
        const ln = it.q.ln ??= leads.appendChild(sv('g', {}, sv('line'), sv('circle', {r: 2.6})));
        const [, [ex, ey]] = lead(it, bx), [l, c] = ln.children;
        l.setAttribute('x1', it.x); l.setAttribute('y1', it.y); l.setAttribute('x2', ex); l.setAttribute('y2', ey);
        c.setAttribute('cx', it.x); c.setAttribute('cy', it.y);
        ln.style.display = '';
      }
    }
    // The share of a box that covers a part, from a small mask of the parts that draw() reads each frame.
    function cover(bx) {
      if (!mask) return 0;
      const sx = MW / W, sy = MH / H, i0 = Math.max(0, Math.floor(bx.x * sx)), i1 = Math.min(MW, Math.ceil((bx.x + bx.w) * sx));
      const j0 = Math.max(0, Math.floor(bx.y * sy)), j1 = Math.min(MH, Math.ceil((bx.y + bx.h) * sy));
      let n = 0, t = 0;
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { t++; if (mask[((MH - 1 - j) * MW + i) * 4] > 127) n++; }
      return t ? n / t : 0;
    }
    function off(q) { q.node.classList.add('off'); q.d = null; if (q.ln) q.ln.style.display = 'none'; }

    function frame(now) {
      raf = 0;
      if (!stage.isConnected || !gl) { if (over()) gone(); return; }   // only off the page: the context stays for when the view comes back
      if (!S.anims.size && !tw && running() && now - last < 33) { kick(); return; }   // a steady motion draws at about 30 frames a second
      last = now;
      for (const [k, a] of S.anims) {
        a.k = a.ease((now - a.t0) / a.ms); a.f(a.k);
        if (now - a.t0 >= a.ms) S.anims.delete(k);
      }
      if (tw) {
        const k = inout((now - tw.t0) / tw.ms), f = tw.from, t = tw.to, daz = ((t.az - f.az) % 360 + 540) % 360 - 180;
        for (const key of ['el', 'fov', 'dist', 'tx', 'ty', 'tz']) view[key] = f[key] + (t[key] - f[key]) * k;
        view.az = f.az + daz * k;
        if (k >= 1) tw = null;
      }
      draw(now);
      if (S.anims.size || tw || running()) kick();
      stage.dataset.rkStill = S.anims.size || tw ? '0' : '1';
    }
    // A part with `run` moves with no change of state (a drift, a spin). Not with reduced motion.
    const running = () => !still() && parts.some(q => q.impl.run?.(q) && S.live(q.b));
    function draw(now = performance.now()) {
      if (!W || !H) return;
      place();
      world.updateMatrixWorld(true);
      for (const q of parts) q.impl.frame?.(q, now);
      world.updateMatrixWorld(true);
      if (sky) { gl.setRenderTarget(null); gl.setClearColor(col(pal.bg), 1); gl.clear(); gl.render(world, cam); layout(); for (const q of parts) q.impl.over?.(q); return; }
      shade();
      LIGHT.value.set(-.45, .78, .45).normalize();
      const flat = [], vis = [];
      world.traverseVisible(o => { if (o.userData.flat || o.isSprite || o.isPoints || o.isLine) { flat.push(o); vis.push(true); } });
      flat.forEach(o => { o.visible = false; });
      world.overrideMaterial = S.normal; gl.setRenderTarget(rtN); gl.setClearColor(0, 0); gl.clear(); gl.render(world, cam);
      world.overrideMaterial = S.white; gl.setRenderTarget(rtM); gl.setClearColor(0, 1); gl.clear(); gl.render(world, cam);
      gl.readRenderTargetPixels(rtM, 0, 0, MW, MH, mask);
      flat.forEach((o, i) => { o.visible = vis[i]; });
      world.overrideMaterial = null; gl.setRenderTarget(rtC); gl.setClearColor(col(pal.bg), 1); gl.clear(); gl.render(world, cam);
      const u = post.material.uniforms;
      u.near.value = cam.near; u.far.value = cam.far;
      gl.setRenderTarget(null); gl.render(S.pass, postCam);
      layout();
      for (const q of parts) q.impl.over?.(q);
    }
    // Helpers for a part that the learner moves: a screen point of a world point, and the ray under a pointer.
    S.screen = v => { const p = v.clone().project(cam); return {x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, on: p.z > -1 && p.z < 1}; };
    S.ray = (cx, cy) => {
      const r = stage.getBoundingClientRect(), rc = new T.Raycaster();
      rc.setFromCamera(new T.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height * 2 - 1)), cam);
      return rc.ray;
    };
    S.cam = () => cam;
    function gone() { if (gl) { gl.dispose(); gl.forceContextLoss(); gl = null; } }
    function resize() {
      const pr = Math.min(2, devicePixelRatio || 1);
      again();
      W = stage.clientWidth; H = stage.clientHeight;
      if (!W || !H || !gl) return;
      gl.setPixelRatio(pr); gl.setSize(W, H, false);
      rtC.setSize(W * pr, H * pr); rtN.setSize(W * pr, H * pr);
      MH = Math.max(8, Math.round(MW * H / W)); rtM.setSize(MW, MH); mask = sky ? null : new Uint8Array(MW * MH * 4);
      post.material.uniforms.texel.value.set(1 / (W * pr), 1 / (H * pr)); post.material.uniforms.w.value = 1.1 * pr;
      aim(frameOf(S.shot), 0);
    }

    let wired = false;
    function start(lib) {
      T = S.T = lib;
      if (wired) { const c = cv.cloneNode(); cv.replaceWith(c); cv = c; }   // a canvas whose context is lost cannot give a new one
      gl = new T.WebGLRenderer({canvas: cv, antialias: sky, preserveDrawingBuffer: true, powerPreference: 'low-power'});
      LIGHT.value = new T.Vector3(); for (const k of Object.keys(mats)) delete mats[k];   // a new renderer: new materials
      pal = palette();
      world = new T.Scene(); S.world = world; S.recolors.length = 0;
      if (sky) S.lights();
      cam = new T.PerspectiveCamera(32, 1, .1, 100);
      S.normal = new T.MeshNormalMaterial(); S.white = new T.MeshBasicMaterial({color: 0xffffff});
      rtM = new T.WebGLRenderTarget(MW, MH);
      for (const q of parts) q.obj = q.impl.make?.(T, q) ?? null;
      world.updateMatrixWorld(true);
      const all = boxOf(world);
      if (all.isEmpty()) all.set(new T.Vector3(-1, -1, -1), new T.Vector3(1, 1, 1));
      S.size = all.getSize(new T.Vector3()).length();
      S.floor = b.floor ?? all.min.y;
      S.unit = S.size / 40;
      const mags = parts.filter(q => q.b.type === 'force').map(q => Math.abs(S.num(q.b.mag))).filter(Number.isFinite);
      S.scale = b.scale ?? (mags.length && Math.max(...mags) ? S.size * .3 / Math.max(...mags) : 1);
      const flatMat = (frag, u) => new T.ShaderMaterial({uniforms: u, vertexShader: FLAT_V, fragmentShader: frag, transparent: true, depthWrite: false});
      floor = new T.Mesh(new T.PlaneGeometry(1, 1), flatMat(FLOOR_F, {color: {value: col(pal.floor)}}));
      floor.rotation.x = -Math.PI / 2; floor.userData.flat = true;
      const c = all.getCenter(new T.Vector3()), r = Math.max(all.max.x - all.min.x, all.max.z - all.min.z, S.size * .5) * 2.4;
      floor.position.set(c.x, S.floor, c.z); floor.scale.set(r * 1.4, r * 1.4, 1); floor.visible = b.ground !== false && !sky;
      world.add(floor);
      const sr = r * .5, fade = S.size * .35;
      shRT = new T.WebGLRenderTarget(512, 512); shRT2 = new T.WebGLRenderTarget(512, 512);
      shCam = new T.OrthographicCamera(-sr, sr, sr, -sr, 0, fade);
      shCam.position.set(c.x, S.floor, c.z); shCam.rotation.x = Math.PI / 2; shCam.updateMatrixWorld();
      dark = new T.ShaderMaterial({uniforms: {floor: {value: S.floor}, fade: {value: fade}}, vertexShader: DARK_V, fragmentShader: DARK_F, side: T.DoubleSide});
      shadow = new T.Mesh(new T.PlaneGeometry(2 * sr, 2 * sr),
                          flatMat(SHADOW_F, {color: {value: col(pal.shade)}, alpha: {value: .62}, map: {value: shRT.texture}}));
      shadow.rotation.x = -Math.PI / 2; shadow.position.set(c.x, S.floor + S.size * 1e-3, c.z);
      shadow.userData.flat = true; shadow.renderOrder = 1; shadow.visible = b.ground !== false && !sky;
      world.add(shadow);
      const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({uniforms: {map: {value: null}, step: {value: new T.Vector2()}},
        vertexShader: POST_V, fragmentShader: BLUR_F, depthTest: false, depthWrite: false}));
      quad.frustumCulled = false; blur = new T.Scene(); blur.add(quad); blurCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      rtC = new T.WebGLRenderTarget(1, 1, {samples: 4, type: T.HalfFloatType});
      rtN = new T.WebGLRenderTarget(1, 1, {depthTexture: new T.DepthTexture(1, 1)});
      post = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
        uniforms: {tC: {value: rtC.texture}, tN: {value: rtN.texture}, tD: {value: rtN.depthTexture}, texel: {value: new T.Vector2()},
                   w: {value: 1}, near: {value: .1}, far: {value: 100}, ink: {value: col(pal.line)}, bg: {value: col(pal.bg)}},
        vertexShader: POST_V, fragmentShader: POST_F, depthTest: false, depthWrite: false}));
      postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const pass = new T.Scene(); pass.add(post); post.frustumCulled = false; S.pass = pass;
      sync();
      cv.addEventListener('webglcontextlost', () => { gl?.dispose(); gl = null; cancelAnimationFrame(raf); raf = 0; stage.dataset.rkGl = 'lost'; });
      stage.dataset.rkGl = 'ready';
      if (wired) { resize(); return; }
      wired = true;
      new ResizeObserver(() => { resize(); kick(); }).observe(stage);
      onTheme(() => { if (over()) { gone(); return false; } if (stage.isConnected && gl) recolor(); return true; });
    }

    // On each change of the state: the step bar, then each part, then the shot.
    function sync() {
      S.ver = (S.ver || 0) + 1;
      if (b.bind) {
        const k = S.step();
        count.textContent = `Step ${Math.min(k, N)} of ${N}`;
        prev.disabled = k <= 1 || !ctx.live(b.lock); next.disabled = k >= N || !ctx.live(b.lock);
        if (b.steps) say.textContent = fmt(b.steps[clamp(k, 1, N) - 1], s.st);
      }
      if (!T) return;
      for (const q of parts) { q.impl.sync?.(q, S.live(q.b)); q.node.toggleAttribute('aria-hidden', !S.live(q.b)); }
      // The newest shot wins: a shot that starts to show, or a bound shot whose name changes. When it goes, the last shot that shows wins.
      const shots = parts.filter(q => q.b.type === 'shot');
      for (const q of shots) { const v = S.live(q.b) ? q.impl.name() : null; if (v !== q.was && v != null) S.cur = q; q.was = v; }
      if (!S.cur || !S.live(S.cur.b)) S.cur = shots.findLast(q => S.live(q.b));
      const shot = S.cur?.impl.name(), name = isShot(shot, ids) ? shot : (S.shot || 'wide');
      const now = parts.map(q => S.live(q.b) ? 1 : 0).join('') + name + parts.indexOf(S.cur);
      if (now !== sig) {
        const moved = name !== S.shot;
        if (moved) { user.az = 0; user.el = 0; user.zoom = 0; }
        S.shot = name; stage.dataset.rkShot = name;
        aim(frameOf(name), sig ? (moved ? 1300 : 800) : 0);
        sig = now;
      }
      kick();
    }
    s.on(sync);
    (scenes.get(s) || scenes.set(s, []).get(s)).push(S);

    R.need('three').then(lib => {
      try { start(lib); }
      catch (e) { console.error('rupaka: scene', e); msg.hidden = false; msg.textContent = 'This browser cannot draw the 3D view.'; stage.dataset.rkGl = 'error'; }
    }, e => { console.error('rupaka: scene', e); msg.hidden = false; msg.textContent = `The 3D view could not load: ${e.message}`; stage.dataset.rkGl = 'error'; });
    return el('div', {}, R.label(b), stage, b.steps ? say : null, bar, sr);
  });
})();
