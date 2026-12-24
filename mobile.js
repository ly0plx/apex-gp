// Touch support for phones in landscape. Loaded after the game script; does nothing on desktop.
(() => {
  if (!(matchMedia('(pointer:coarse)').matches || /[?&]mobile=1/.test(location.search))) return;
  const el = (tag, id, parent = document.body) => { const e = document.createElement(tag); e.id = id; parent.appendChild(e); return e; };
  el('style', 'mcss', document.head).textContent = `
html,body{touch-action:none;overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
body>canvas{width:100%!important;height:100%!important}
#mui,#msetup{position:fixed;font:700 14px system-ui,sans-serif;color:#fff}
#mui{inset:0;pointer-events:none;z-index:5}
#mui button,#mui .zone{position:absolute;pointer-events:auto;touch-action:none}
button{font:inherit;color:#fff;background:#141822d9;border:2px solid #ffffff40;border-radius:12px;min-height:40px;padding:6px 12px}
button.on{background:#e10600}
.bar{position:absolute;bottom:8px;left:0;right:0;display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
#mui .bar button{position:static}
#msetup{inset:0;z-index:6;background:#0b0d12;overflow:auto;touch-action:pan-y;padding:10px 14px;display:grid;grid-template-columns:1fr 1fr;gap:10px;align-content:start}
#msetup h1{margin:0;font-size:24px;grid-column:1/-1}
#msetup .col{display:flex;flex-direction:column;gap:6px}
#msetup .row{display:flex;gap:6px;flex-wrap:wrap}
#msetup .row>*{flex:1}
#msetup .go{background:#1f9d45;font-size:20px;min-height:52px}
#mrot{position:fixed;inset:0;z-index:20;background:#0b0d12;color:#fff;font:700 22px system-ui;display:none;place-items:center;text-align:center}
@media (orientation:portrait){#mrot{display:grid}}`;
  el('div', 'mrot').textContent = 'Turn your phone sideways \u21bb';
  const ui = el('div', 'mui'), menuEl = el('div', 'msetup');

  // Draw the 2D game on a virtual screen at least 600px tall, so the desktop layout fits.
  let k = 1;
  const fit = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    k = Math.min(1, innerHeight / 600);
    W = innerWidth / k; H = innerHeight / k;
    cv.width = innerWidth * d; cv.height = innerHeight * d;
    g.setTransform(d * k, 0, 0, d * k, 0, 0);
  };
  addEventListener('resize', fit); fit();

  // Lighter graphics: no mirrors, 1x 3D resolution, a third of the crowd.
  window.TOUCH = true;
  help = false;
  camI = 1; // chase view reads better on a small screen
  mirrors = drawMirrors = () => {};
  const oldIni = ini3; ini3 = () => { const fresh = !rd; oldIni(); if (fresh) rd.setPixelRatio(1); };
  const oldCrowd = addCrowd; addCrowd = () => { const all = T.seats; T.seats = all && all.filter((q, i) => i % 3 == 0); oldCrowd(); T.seats = all; };

  cfg.autogas = cfg.autogas ?? true;
  SETS.push(['Auto gas (touch)', () => cfg.autogas, () => { cfg.autogas = !cfg.autogas; ls('apexSet', cfg); }]);
  ['Your car accelerates by itself or with GAS', 'Hold BRAKE until you are slow', 'Drag left and right on the left side to steer', 'Tap VIEW to change the camera', 'Call a stop: tap MIC and say "pit soft", or use MENU']
    .forEach((s, i) => TUT[i][0] = s);

  // Driving input is fed through the same object the gamepad uses.
  const touch = { st: 0, gas: 0, brk: 0, drs: 0 };
  const release = () => { touch.st = touch.gas = touch.brk = touch.drs = 0; };
  const driving = () => S == 'race' && P && !P.crash && !P.fin && !P.qdone && !RP && !paused && !menu;
  const oldPoll = pollPad;
  pollPad = () => {
    oldPoll();
    if (!driving()) return;
    if (touch.st) pad.st = touch.st;
    const auto = cfg.autogas && !(inPitArea(P) && P.v > 180);
    pad.thr = touch.brk ? 0 : (touch.gas || auto) ? 1 : pad.thr;
    pad.brk = touch.brk || pad.brk;
    pad.drs = touch.drs || pad.drs;
  };

  let unlocked = false;
  const unlock = () => {
    initAudio(); AC?.resume();
    if (!unlocked && TTS) TTS.speak(new SpeechSynthesisUtterance(' ')); // iOS needs speech started by a tap
    unlocked = true;
  };
  const goFull = () => {
    const req = document.documentElement.requestFullscreen?.();
    req?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  };
  const tap = key => { unlock(); onKey(key); };

  function button(parent, label, fn, cls = '') {
    const b = el('button', '', parent);
    b.textContent = label; b.className = cls;
    b.onclick = () => { unlock(); fn(); };
    return b;
  }
  function hold(label, css, prop) {
    const b = el('button', '', ui);
    b.textContent = label; b.style.cssText = css;
    b.onpointerdown = e => { e.preventDefault(); unlock(); b.setPointerCapture(e.pointerId); touch[prop] = 1; b.className = 'on'; };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { touch[prop] = 0; b.className = ''; };
  }
  function steering() {
    const z = el('div', '', ui), knob = el('div', '', ui);
    z.className = 'zone'; z.style.cssText = 'left:0;bottom:0;width:40%;height:62%';
    knob.style.cssText = 'position:absolute;left:110px;bottom:120px;width:64px;height:64px;margin-left:-32px;border-radius:50%;background:#ffffff55;border:3px solid #fff;pointer-events:none';
    let id = null, x0 = 0;
    z.onpointerdown = e => { e.preventDefault(); unlock(); id = e.pointerId; x0 = e.clientX; z.setPointerCapture(id); knob.style.left = x0 + 'px'; };
    z.onpointermove = e => { if (e.pointerId != id) return; touch.st = cl((e.clientX - x0) / 60, -1, 1); knob.style.transform = `translateX(${touch.st * 60}px)`; };
    z.onpointerup = z.onpointercancel = () => { id = null; touch.st = 0; knob.style.transform = ''; };
  }

  // Tap the in-race menu boxes directly; tap below them to close.
  cv.addEventListener('pointerdown', e => {
    unlock();
    if (S != 'race' || !menu) return;
    const x = e.clientX / k - W / 2, y = e.clientY / k - H * .46;
    if (Math.abs(x + 200) < 95 && Math.abs(y + 30) < 45) onKey('arrowleft');
    else if (Math.abs(x) < 95 && Math.abs(y + 100) < 45) onKey('arrowup');
    else if (Math.abs(x - 200) < 95 && Math.abs(y + 30) < 45) onKey('arrowright');
    else onKey('arrowdown');
  });

  const joinCode = () => { const c = (prompt('6-digit party code') || '').replace(/\D/g, ''); if (c.length == 6) mpJoin(c); };
  const U = ['\u25b2', 'arrowup'], D = ['\u25bc', 'arrowdown'], L_ = ['\u25c0', 'arrowleft'], R_ = ['\u25b6', 'arrowright'], BACK = ['Back', 'escape'];
  function screenKeys() {
    if (S == 'setup') return gar ? [U, D, L_, R_, ['Done', 'c']] : info ? [['Next page', 'i'], ['Close', 'escape']] : null;
    if (S == 'settings') return [U, D, ['Toggle', 'enter'], BACK];
    if (S == 'profile') return [U, D, L_, R_, ['Type', 'enter'], BACK];
    if (S == 'shop') return [U, D, ['Buy', 'enter'], ['Race', ' '], ['Stats', 'o'], BACK];
    if (S == 'stats') return [BACK];
    if (S == 'debrief') return [['Continue', 'enter']];
    if (S == 'spons') return [['1st', 'arrowleft'], ['2nd', 'arrowup'], ['3rd', 'arrowright'], ['No sponsor', 'arrowdown']];
    if (S == 'offers') return [['1st', 'arrowleft'], ['2nd', 'arrowup'], ['3rd', 'arrowright']];
    if (S == 'strat') return [U, D, L_, R_, ['Race', 'enter'], ['Skip', 'escape']];
    if (S == 'mp') {
      const st = MP && MP.st;
      if (!st || st == 'error') return [['Create party', 'h'], ['Join code', joinCode], ['Quick match', 'q'], BACK];
      return st == 'lobby' ? [['Ready', 'enter'], ['Copy code', 'c'], ['Copy link', 'l'], ['Leave', 'escape']] : [['Cancel', 'escape']];
    }
    if (S == 'edit') return [BACK];
    if (RP) return [['Camera', 'y'], ['Speed', ' '], ['Close', 'escape']];
    if (paused) return [['Resume', 'p'], ['Quit', 'm']];
    if (P && (P.crash || P.fin || P.qdone)) return [['Continue', 'enter'], ['Replay', 'y'], ['Menu', 'escape']];
    return null;
  }

  function setupMenu() {
    menuEl.innerHTML = '<h1>APEX GP</h1>';
    const left = el('div', '', menuEl), right = el('div', '', menuEl);
    left.className = right.className = 'col';
    MODES.forEach((m, i) => button(left, m, () => tap(String(i + 1)), sel.m == i ? 'on' : ''));
    const row = (...items) => { const r = el('div', '', right); r.className = 'row'; items.forEach(([t, f, c]) => button(r, t, typeof f == 'string' ? () => tap(f) : f, c)); };
    if (sel.m < 4) {
      row(['\u25c0', 'arrowleft'], [trk(sel.t).n, 'arrowright'], ['\u25b6', 'arrowright']);
      if (sel.m) row(['Laps \u2212', 'arrowdown'], [LAPS[sel.l] + ' laps', 'arrowup'], ['Laps +', 'arrowup']);
    }
    row(['Bots: ' + DIFF[sel.d].n, 'd'], ['Events: ' + (sel.e ? 'ON' : 'OFF'), 'e']);
    row([['Day', 'Dusk', 'Night'][sel.n], 'n'], ['Car setup', 'c'], ['Info', 'i']);
    if (sel.m == 5) row(['Garage', 'u'], ['Stats', 'o'], ['Slot ' + slot, 'k'], ['New career', () => confirm('Start a new career in this slot?') && tap('backspace')]);
    row(['Profile', 'p'], ['Settings', 'g'], ['Tutorial', () => { goFull(); tap('j'); }]);
    row([sel.m == 6 ? 'ONLINE LOBBY' : 'START', () => { goFull(); tap('enter'); }, 'go']);
  }

  let shown = '';
  function refresh() {
    const keysNow = screenKeys(), setup = S == 'setup' && !gar && !info;
    const mode = setup ? 'setup' : keysNow ? keysNow.map(b => b[0]).join() : driving() ? 'drive' + cfg.autogas + cfg.voice + !!tut : 'none';
    const sig = setup ? [mode, sel.m, sel.t, sel.l, sel.d, sel.e, sel.n, slot].join() : mode;
    if (sig == shown) return;
    shown = sig; release(); ui.innerHTML = '';
    menuEl.style.display = setup ? 'grid' : 'none';
    if (setup) return setupMenu();
    if (keysNow) {
      const bar = el('div', '', ui); bar.className = 'bar';
      keysNow.forEach(([t, key]) => button(bar, t, typeof key == 'function' ? key : () => tap(key)));
      return;
    }
    if (mode == 'none') return;
    steering();
    hold('BRAKE', `right:${cfg.autogas ? 14 : 124}px;bottom:14px;width:100px;height:100px`, 'brk');
    if (!cfg.autogas) hold('GAS', 'right:14px;bottom:14px;width:100px;height:130px', 'gas');
    hold('DRS', 'right:14px;bottom:154px;width:100px;height:48px', 'drs');
    const bar = el('div', '', ui); bar.className = 'bar'; bar.style.bottom = '30px';
    if (cfg.voice) button(bar, 'MIC', () => voice());
    button(bar, 'MENU', () => tap('9'));
    button(bar, 'VIEW', () => tap('v'));
    button(bar, 'PAUSE', () => tap('p'));
    if (tut) { button(bar, 'Skip', () => tap('enter')); button(bar, 'Exit', () => tap('escape')); }
  }
  const oldFlash = drawFlash;
  drawFlash = dt => { oldFlash(dt); refresh(); };

  // Don't let the race run on while the phone is upright.
  matchMedia('(orientation:portrait)').addEventListener('change', e => { if (e.matches && S == 'race' && !paused && FL.m != 6) onKey('p'); });
})();
