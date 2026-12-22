/* rupaka core: a demo is a JSON spec of blocks over one small state. Named fns compute derived values.
   No network, no eval, no dependencies. Blocks and fns register with Rupaka.block and Rupaka.fn; boot.js mounts every [data-rupaka]. */
(() => {
  if (window.Rupaka && window.Rupaka.core) return;   // the bundle came in twice (an htmx swap): keep the first copy
  const R = window.Rupaka = {blocks: {}, fns: {}, core: true, version: '{{version}}', schema: 1};   // bundle() writes in rupaka.__version__
  const NS = 'http://www.w3.org/2000/svg', BAD = new Set(['__proto__', 'prototype', 'constructor']);

  function attrs(e, a) {
    for (const [k, v] of Object.entries(a || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
  }
  const kids = ks => ks.flat(9).filter(k => k != null && k !== false);
  const el = (tag, a, ...ks) => { const e = document.createElement(tag); attrs(e, a); e.append(...kids(ks)); return e; };
  const sv = (tag, a, ...ks) => { const e = document.createElementNS(NS, tag); attrs(e, a); e.append(...kids(ks)); return e; };

  // A path such as `fused.0.id` reads into lists and objects. Only own keys, so `constructor` and `__proto__` give nothing.
  const get = (o, path) => String(path).split('.').reduce((x, k) => x == null || BAD.has(k) || !Object.hasOwn(Object(x), k) ? undefined : x[k], o);
  const show = (v, d) => v == null ? '' : typeof v === 'number' ? String(+v.toFixed(d ?? 4)).replace('-', '−') : Array.isArray(v) ? v.join(', ') : String(v);
  // `{path}` or `{path:2}` (two digits) take a value from the state. Text goes in with textContent, never as HTML.
  const fmt = (s, st) => String(s ?? '').replace(/\{([\w.]+)(?::(\d))?\}/g, (_, p, d) => show(get(st, p), d == null ? null : +d));
  // A rich text: **bold** goes in a <strong>, and `st` fills {path} in each part. A ** inside $maths$, or with no pair, stays as it is.
  const rich = (s, st) => {
    const ps = String(s ?? '').split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|\*\*)/), out = [], f = t => st ? fmt(t, st) : t;
    let buf = '', at = -1;
    ps.forEach((t, i) => {
      if (t !== '**') { buf += t; return; }
      if (at < 0) { if (ps.slice(i + 1).includes('**')) { if (buf) out.push(f(buf)); buf = ''; at = i; } else buf += t; return; }
      out.push(el('strong', {text: f(buf)})); buf = ''; at = -1;
    });
    if (buf) out.push(f(buf));
    return out;
  };
  const hide = (n, h) => { if (n instanceof SVGElement) n.style.display = h ? 'none' : ''; else n.hidden = h; };

  Object.assign(R, {el, sv, get, fmt, rich, show, hide, block: (name, f) => { R.blocks[name] = f; }, fn: (name, f) => { R.fns[name] = f; }});
  R.cmp = (a, b) => (a = String(a), b = String(b), a < b ? -1 : a > b ? 1 : 0);   // a tie-break that Python's sort gives too; localeCompare does not
  R.label = (b, ...more) => b.label ? el('span', {class: 'rk-lbl', text: b.label}, ...more) : null;

  // The [r, g, b] (0 to 255) of a CSS colour or a --rk-* var, as it is in effect on `node`. A 1 x 1 canvas reads any colour syntax.
  let probe;
  R.rgb = (node, c) => {
    node.style.color = c.startsWith('--') ? `var(${c})` : c;
    const v = getComputedStyle(node).color;
    node.style.color = '';
    probe ??= el('canvas', {width: 1, height: 1}).getContext('2d', {willReadFrequently: true});
    probe.clearRect(0, 0, 1, 1); probe.fillStyle = v; probe.fillRect(0, 0, 1, 1);
    return [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  };

  // A vendored library that only some blocks need (three.js for a scene). page() puts it in the page when a spec needs it.
  // Else it loads one time from `R.base` (the folder of rupaka.js, or a path that the host sets), never from another site.
  const SRC = document.currentScript?.src || '', LIBS = {three: 'RupakaTHREE'}, loading = {};
  R.base = SRC ? SRC.replace(/[?#].*$/, '').replace(/[^/]*$/, '') : '';
  const query = SRC.match(/\?[^#]*/)?.[0] || '';
  R.need = name => {
    const g = LIBS[name];
    if (!g) return Promise.reject(new Error(`unknown library "${name}"`));
    if (window[g]) return Promise.resolve(window[g]);
    return loading[name] ??= new Promise((ok, no) => {
      if (!R.base) { delete loading[name]; return no(new Error(`${name}.js is not on this page`)); }
      const s = el('script', {src: `${R.base}${name}.js${query}`});
      s.onload = () => window[g] ? ok(window[g]) : no(new Error(`${name}.js did not load`));
      s.onerror = () => { delete loading[name]; no(new Error(`${name}.js did not load`)); };
      document.head.append(s);
    });
  };

  // The input keys are the keys of spec.state. `save(state)` runs after a change of one of them, with the value that Rupaka.state gives.
  const inputs = spec => Object.keys(spec.state || {});
  const snap = s => Object.fromEntries(inputs(s.spec).map(k => [k, structuredClone(s.st[k])]));

  function store(spec, save) {
    const st = structuredClone(spec.state || {}), subs = [], ins = new Set(inputs(spec));
    st.gate = {};
    const derive = () => (spec.derive || []).forEach(d => {
      const f = R.fns[d.fn];
      if (!f) throw new Error(`unknown fn "${d.fn}"`);
      st[d.out] = f(d, st, spec);
    });
    derive();
    const s = {st, spec, derive, get: p => get(st, p), on: f => { subs.push(f); },
               emit: k => subs.forEach(f => { try { f(k); } catch (e) { console.error('rupaka: a block failed to draw', e); } }),   // one bad block must not stop the rest
               set(k, v) {
                 const was = save && ins.has(k) ? JSON.stringify(st[k]) : null;
                 st[k] = v; derive(); s.emit(k);
                 if (was !== null && JSON.stringify(st[k]) !== was) {
                   try { save(snap(s)); } catch (e) { console.error('rupaka: save', e); }
                 }
               }};
    return s;
  }

  // In an explainer, a block with `step` shows from that step of the state key `step`. These blocks use `step` for their own meaning.
  // A Python test keeps this list equal to the manifests that have a `step` prop.
  R.ownStep = new Set(['body', 'drift', 'force', 'grid', 'label3d', 'layer', 'links', 'path', 'point', 'points', 'shot', 'slider', 'timeline', 'wheel']);
  function build(b, ctx) {
    const f = R.blocks[b.type];
    if (!f) throw new Error(`unknown block "${b.type}"`);
    const node = f(b, ctx), from = ctx.learn && b.step != null && !R.ownStep.has(b.type) ? +b.step : null;
    node.classList.add('rk-b', `rk-${b.type}`);
    node.setAttribute('data-rk-type', b.type);
    if (b.after) node.setAttribute('data-rk-after', b.after);
    if (b.lock) node.setAttribute('data-rk-lock', b.lock);
    if (from != null) node.setAttribute('data-rk-step', from);
    if (ctx.ids?.has(b)) node.setAttribute('data-rk-id', ctx.id(b));
    if (b.after || from != null) { const sync = () => hide(node, !ctx.live(b.after) || (from != null && ctx.step() < from)); ctx.s.on(sync); sync(); }
    if (b.lock && !(node instanceof SVGElement)) {
      const note = el('div', {class: 'rk-note rk-locknote', text: 'Locked until you lock in your prediction.'});
      node.append(note);
      const sync = () => { const l = !ctx.live(b.lock); node.classList.toggle('rk-locked', l); note.hidden = !l; };
      ctx.s.on(sync); sync();
    }
    ctx.nodes?.set(b, node);
    return node;
  }

  R.build = build;
  const CTX = new WeakMap();   // store -> ctx, for Rupaka.settle, Rupaka.open and Rupaka.options
  const BUFS = new Map();      // resolved URL -> a promise of a decoded AudioBuffer, for the page
  R.mount = (host, spec, opts) => {
    const save = opts?.save;
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new Error('the spec is not an object');
    const v = spec.rupaka ?? R.schema;
    if (!(v === R.schema || v === R.schema - 1)) throw new Error(`schema ${v} is not supported; this runtime draws ${R.schema - 1} and ${R.schema}`);
    const s = store(spec, typeof save === 'function' ? save : null), root = el('div', {class: 'rk', 'data-rk': spec.id || ''});
    const ctx = {s, spec, root, nodes: new WeakMap(), ids: new WeakMap(), live: g => !g || s.get(`gate.${g}`) === 'done', learn: spec.mode === 'learn',
                 step: () => s.st.step == null ? Infinity : +s.st.step,   // with no step key, each part shows
                 media: host.closest?.('[data-rk-media]')?.getAttribute('data-rk-media') ?? 'media/'};   // the base URL of profile assets
    const inline = JSON.parse(host.closest?.('[data-rk-assets]')?.getAttribute('data-rk-assets') ?? 'null');
    ctx.asset = name => inline?.[name] ?? ctx.media + name;
    ctx.build = b => build(b, ctx);
    ctx.audio = () => (window.__rkAudio ||= new (window.AudioContext || window.webkitAudioContext)());
    // A recording as a decoded AudioBuffer on ctx.audio(). A data URI decodes in place. Another URL loads only from this page's own
    // http(s) origin; any other origin, or a file: or opaque origin, rejects and asks nothing. A redirect is an error, so the request
    // cannot go on to another origin. This is the bundle's only request.
    ctx.buffer = name => {
      const u = String(ctx.asset(name)), m = /^data:[^,]*;base64,([A-Za-z0-9+/=]+)$/.exec(u);
      let at = null; if (!m) try { at = new URL(u, location.href); } catch (_) { /* not a URL: it rejects below */ }
      const key = at ? at.href : u;
      if (!BUFS.has(key)) {
        const sameOrigin = !!at && /^https?:$/.test(at.protocol) && location.origin !== 'null' && at.origin === location.origin;
        const got = m ? Promise.resolve().then(() => { const s = atob(m[1]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; })
          : sameOrigin ? fetch(at.href, {credentials: 'same-origin', redirect: 'error'}).then(r => { if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`); return r.arrayBuffer(); })
          : Promise.reject(new Error(`${name} is not on this page's origin, so it does not load`));
        const p = got.then(x => ctx.audio().decodeAudioData(x));
        p.catch(() => BUFS.delete(key));   // a failed load can try again later
        BUFS.set(key, p);
      }
      return BUFS.get(key);
    };
    // Each block has a stable id: its path in the spec, such as 'blocks.2' or 'blocks.0.blocks.1'. A part adds its own path: 'blocks.2.cells.0'.
    ctx.tag = (b, p) => { if (b && typeof b === 'object') { ctx.ids.set(b, p); (b.blocks || []).forEach((k, i) => ctx.tag(k, `${p}.blocks.${i}`)); } };
    ctx.id = (b, part) => { const p = ctx.ids.get(b); return p == null ? null : part == null ? p : `${p}.${part}`; };
    (spec.blocks || []).forEach((b, i) => ctx.tag(b, `blocks.${i}`));
    ctx.put = (b, k, val) => { if (!ctx.live(b.lock)) return false; s.set(k, val); return true; };   // a locked control refuses
    if (spec.mode === 'learn') { root.dataset.rkMode = 'learn'; root.append(el('p', {class: 'rk-mode', text: 'Explainer'})); }   // no gate, so no prediction step
    if (spec.title) root.append(el('h3', {class: 'rk-title', text: spec.title}));
    if (spec.ask) root.append(el('p', {class: 'rk-ask'}, rich(spec.ask)));
    root.append(...(spec.blocks || []).map(ctx.build));
    if (askable(host, spec, opts)) root.append(ctx.asker = asker(ctx));
    root.addEventListener('keydown', e => {   // ⌘↩ anywhere in the demo locks in the first open gate
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ctx.commit) { e.preventDefault(); ctx.commit(); }
    });
    host.replaceChildren(root);
    s.emit('*');
    root.dataset.rkReady = host.dataset.rkReady = '1';
    host.rupaka = s;
    CTX.set(s, ctx);
    return s;
  };

  // The host API. A host mirrors a demo into a second copy with state and set, closes a gate there with settle and opens it again with open.
  // options maps a pick between an index and a value. None of them fires a gate, sends rk-predict, adds to st.log or calls save.
  const mounted = host => {
    const s = host?.rupaka;
    if (!s || !CTX.has(s)) throw new Error('no rupaka demo is mounted in this element');
    return s;
  };
  R.state = host => snap(mounted(host));
  // Add one block to a mounted demo with no rebuild, so a stream can grow a panel. The block goes at the end, or at the end of the
  // stack or row at the path `opts.into` (for example 'blocks.0'). The parts that show stay as they are. It gives the path of the new block.
  // The host checks the block first (rupaka.spec.append in Python): the runtime only refuses an unknown type or a bad place.
  const GROUPS = new Set(['stack', 'row']);
  R.append = (host, block, opts) => {
    const s = mounted(host), ctx = CTX.get(s), into = opts?.into;
    const box = into ? get(s.spec, into) : s.spec, at = into ? ctx.nodes.get(box) : ctx.root;
    if (!box || (into && !GROUPS.has(box.type)) || !at) throw new Error(`${into} is not a stack or a row of this demo`);
    const b = structuredClone(block), list = box.blocks ||= [], path = `${into ? into + '.' : ''}blocks.${list.length}`;
    ctx.tag(b, path);
    const node = ctx.build(b);
    list.push(b); at.insertBefore(node, into ? null : ctx.asker ?? null); s.emit('*');
    return path;
  };
  // The element of a block or of a part at `path` (its data-rk-id), or null. A host draws a curve from a mark on its page to this element.
  // The element can be hidden, for example a part of a later step: check it before you draw.
  R.anchor = (host, path) => CTX.get(mounted(host)).root.querySelector(`[data-rk-id="${CSS.escape(String(path))}"]`);
  R.set = (host, state) => {
    const s = mounted(host), ks = inputs(s.spec).filter(k => state && Object.hasOwn(state, k));
    if (!ks.length) return;
    for (const k of ks) s.st[k] = structuredClone(state[k]);
    s.derive(); s.emit('*');
  };
  const gateOf = (s, gate) => (CTX.get(s).gates || []).find(g => g.id === gate);
  R.options = (host, gate) => {
    const s = mounted(host), g = gateOf(s, gate);
    return g ? structuredClone(g.options()) : null;
  };
  // `opts.answer` draws the verdict when the spec of this copy has no answer. It is not written into the spec or the state.
  R.settle = (host, gate, pick, opts) => {
    const s = mounted(host), g = gateOf(s, gate);
    if (!g) return false;
    g.settle(pick, opts?.answer); s.emit('*');
    return true;
  };
  // Opens a closed gate again, as its Try another button does, with one draw. It does not move the focus. An open gate does not change.
  // A gate that waits for the host to save its prediction ('pending') is not opened, and the call gives false.
  R.open = (host, gate) => {
    const s = mounted(host), g = gateOf(s, gate);
    if (!g || s.get(`gate.${gate}`) === 'pending') return false;
    g.open();
    return true;
  };

  // The gate tells the page about each prediction; the event crosses a shadow root. It gives false when a listener called preventDefault.
  R.predict = (ctx, detail) => ctx.root.dispatchEvent(new CustomEvent('rk-predict', {bubbles: true, composed: true, cancelable: true, detail: {demo: ctx.spec.id, ...detail}}));

  // An ask carries only what the demo has now: the input keys (clipped), the step or the first open gate, and the learner's words.
  // It never carries DOM or HTML. As with rk-predict, a host that takes the ask calls preventDefault.
  const CLIP = {text: 500, str: 200, items: 50, depth: 3};
  const clip = (v, d = 0) => typeof v === 'string' ? v.slice(0, CLIP.str) : typeof v === 'number' ? (Number.isFinite(v) ? v : null)
    : typeof v === 'boolean' ? v : v == null || d >= CLIP.depth || typeof v !== 'object' ? null
    : Array.isArray(v) ? v.slice(0, CLIP.items).map(x => clip(x, d + 1))
    : Object.fromEntries(Object.entries(v).slice(0, CLIP.items).map(([k, x]) => [k.slice(0, CLIP.str), clip(x, d + 1)]));
  const asked = (ctx, text) => {
    const st = ctx.s.st, g = (ctx.gates || []).find(g => !g.done());
    return {demo: clip(ctx.spec.id ?? null), text: String(text ?? '').trim().slice(0, CLIP.text),
            state: Object.fromEntries(inputs(ctx.spec).slice(0, CLIP.items).map(k => [k, clip(st[k], 1)])),
            step: st.step != null ? clip(st.step, 1) : g ? g.id : null};
  };
  R.ask = (host, text) => {
    const ctx = CTX.get(mounted(host));
    return ctx.root.dispatchEvent(new CustomEvent('rk-ask', {bubbles: true, composed: true, cancelable: true, detail: asked(ctx, text)}));
  };
  // The host switch (opts.askable, or data-rk-askable="true" or "false" on the host) comes first, then the spec, then on.
  const askable = (host, spec, opts) => opts?.askable ?? {true: true, false: false}[host.dataset?.rkAskable] ?? spec.askable !== false;
  function asker(ctx) {
    const field = el('input', {type: 'text', maxlength: CLIP.text, 'aria-label': 'Your question', placeholder: 'What do you want to know? You can leave this empty.'});
    const said = el('p', {class: 'rk-note', 'aria-live': 'polite', hidden: true});
    const form = el('form', {hidden: true}, field, el('button', {type: 'submit', text: 'Ask'}));
    const open = el('button', {type: 'button', class: 'rk-askopen', text: 'Ask about this', 'aria-expanded': 'false'});
    const toggle = o => { form.hidden = !o; open.setAttribute('aria-expanded', String(o)); if (o) { said.hidden = true; field.focus(); } };
    open.onclick = () => toggle(form.hidden);
    form.onsubmit = e => {
      e.preventDefault();
      const took = !R.ask(ctx.root.parentNode, field.value);
      field.value = ''; toggle(false); open.focus();
      said.textContent = took ? 'Sent to the tutor.' : 'No tutor is on this page.'; said.hidden = false;
    };
    field.addEventListener('keydown', e => {
      e.stopPropagation();   // ⌘↩ in the field sends the ask; it does not lock in a gate
      if (e.key === 'Escape') { toggle(false); open.focus(); }
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit(); }
    });
    return el('div', {class: 'rk-asker'}, open, form, said);
  }

  R.boot = (scope = document) => scope.querySelectorAll('[data-rupaka]:not([data-rk-ready])').forEach(n => {
    const src = n.querySelector('script[type="application/json"]');
    try { R.mount(n, JSON.parse(src ? src.textContent : n.dataset.rupaka)); }
    catch (e) { console.error('rupaka:', e); n.dataset.rkReady = 'error'; n.replaceChildren(el('p', {class: 'rk-err', text: `This demo could not draw: ${e.message}`})); }
  });
})();
