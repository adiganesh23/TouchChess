/* Phone overlay mode: for a 3D-printed 4 x 4 grid laid on a phone (designed for an iPhone 17).
   The board shows one quarter at a time, a1-d4, e1-h4, a5-d8 or e5-h8, with squares of an exact size
   (16 mm, about 96.6 CSS px on an iPhone 17), at a position that never moves. Four buttons below the board,
   laid out like the quarters themselves, switch quarters; a picked-up piece stays picked up across them.
   Touch reads a square, double-tap picks up or places. With VoiceOver on, VoiceOver's own touch and
   double-tap do the same. The sizes are calibrated once with a ruler and saved on the device.
   The print geometry the grid must match is in docs/phone-overlay.md. */
(() => {
const TC = window.TC, OV = TC.OV, { t, S, cells, boardEl, settings, save, announce, setFocus, activate, render, FILES, $ } = TC;

const DEFAULT_SQ = 96.6;          // 16 mm at 460 ppi and 3 device pixels per CSS pixel (iPhone 17)
const TAP_GAP = 450;              // ms between the two taps of a double-tap
const layer = $('ovLayer'), pad = $('ovPad'), jumpBtn = $('ovJump'), cal = $('ovCal');
let paused = false, calibrating = false, jumpTo = null, lastTouch = 0, tap = null, lastTap = null;

/* ---------- Quarters ---------- */
const QUARTERS = ['a1', 'e1', 'a5', 'e5'];
const quarterOf = sq => (sq[0] < 'e' ? 'a' : 'e') + (+sq[1] <= 4 ? '1' : '5');
const lastOf = q => String.fromCharCode(q.charCodeAt(0) + 3) + (+q[1] + 3);
// Where a quarter sits on the screen, which depends on which way up the board is.
const spot = q => ({ left: (q[0] === 'a') !== S.flipped, bottom: (q[1] === '1') !== S.flipped });
const spotKey = q => { const p = spot(q); return (p.bottom ? 'b' : 't') + (p.left ? 'l' : 'r'); };
const posName = q => t('ov.q.' + spotKey(q));          // "Bottom left"
const posWord = q => t('ov.p.' + spotKey(q));          // "bottom left", for the middle of a sentence
const quarterText = q => t('ov.quarter', { pos: posName(q), from: q, to: lastOf(q) });
// The square to stand on when arriving in a quarter: the last move, the held piece, or its corner nearest you.
function arrival(q) {
  if (S.last && quarterOf(S.last.to) === q) return S.last.to;
  if (S.selected && quarterOf(S.selected) === q) return S.selected;
  return S.flipped ? lastOf(q) : q;
}

/* ---------- Turning the layer on and off ---------- */
const MOVE = [['.banner-bar', 'ovMsgSlot'], ['#lessonCard', 'ovLessonSlot'], ['#lessonActions', 'ovLessonSlot'], ['#ask', 'ovLessonSlot'], ['#gameOver', 'ovLessonSlot'], ['#boardWrap', 'ovBoard']];
const homes = [];
const wanted = () => settings.overlay && S.view === 'play' && !paused && !calibrating;
function geometry(el) {
  el.style.setProperty('--sq', settings.ovSq + 'px');
  el.style.setProperty('--ox', settings.ovX + 'px');
  el.style.setProperty('--oy', settings.ovY + 'px');
}
function apply() {
  geometry(layer); geometry(cal);
  const want = wanted();
  if (want === OV.on) { if (want) paint(); return; }
  OV.on = want;
  if (want) {
    for (const [sel, slot] of MOVE) {
      const el = document.querySelector(sel); if (!el) continue;
      const mark = document.createComment('overlay'); el.before(mark); homes.push([el, mark]);
      $(slot).appendChild(el);
    }
    if (!S.q || quarterOf(S.focus) !== S.q) S.q = quarterOf(S.focus);
  } else {
    while (homes.length) { const [el, mark] = homes.pop(); mark.replaceWith(el); }
  }
  layer.hidden = !want;
  document.body.classList.toggle('ov', want);
  // Pinch and double-tap zoom are blocked by touch-action and the gesture listeners on the layer, not by the
  // viewport tag: user-scalable=no is a WCAG failure, iOS ignores it, and system Zoom must keep working.
  window.scrollTo(0, 0);
  render();
  if (want && !layer.contains(document.activeElement)) cells[S.focus].focus({ preventScroll: true });
}
OV.view = v => { if (v === 'play') paused = false; apply(); };
OV.toggled = on => {
  apply();
  announce(t(on ? 'ov.on' : 'ov.off'), 'info');
};

/* ---------- Drawing ---------- */
function paint() {
  if (!OV.on) return;
  for (const sq of TC.SQUARES) cells[sq].classList.toggle('ov-out', quarterOf(sq) !== S.q);
  boardEl.querySelectorAll('.row').forEach(r => r.classList.toggle('ov-out', !r.querySelector('.sq:not(.ov-out)')));
  const lastQ = S.last ? quarterOf(S.last.to) : null;
  pad.setAttribute('aria-label', t('ov.padLabel'));
  // Buttons in screen order: top left, top right, bottom left, bottom right.
  const order = ['tl', 'tr', 'bl', 'br'].map(k => QUARTERS.find(q => spotKey(q) === k));
  if (pad.children.length !== 4) {
    pad.innerHTML = '';
    for (let i = 0; i < 4; i++) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ov-q'; b.innerHTML = '<span class="ov-q-name"></span><span class="ov-q-range"></span><i class="ov-q-dot" aria-hidden="true"></i>'; pad.appendChild(b); }
  }
  order.forEach((q, i) => {
    const b = pad.children[i];
    b.dataset.q = q;
    b.querySelector('.ov-q-name').textContent = posName(q);
    b.querySelector('.ov-q-range').textContent = `${q}–${lastOf(q)}`;
    b.setAttribute('aria-pressed', q === S.q ? 'true' : 'false');
    b.classList.toggle('has-last', q === lastQ && q !== S.q);
    b.setAttribute('aria-label', quarterText(q) + (q === lastQ ? t('ov.lastHere') : ''));
    b.onclick = () => go(q, true);
  });
  if (jumpTo && jumpTo === S.q) jumpTo = null;
  jumpBtn.classList.toggle('off', !jumpTo);
  jumpBtn.textContent = jumpTo ? t('ov.jump', { quarter: quarterText(jumpTo) }) : '';
  jumpBtn.tabIndex = jumpTo ? 0 : -1;
  jumpBtn.setAttribute('aria-hidden', jumpTo ? 'false' : 'true');
}
OV.render = paint;

/* ---------- Switching quarters ---------- */
function holdingText() {
  if (!S.selected) return '';
  const p = S.game.get(S.selected);
  return p ? ' ' + t('ov.holding', { the: TC.G.thePiece(p), sq: S.selected }) : '';
}
function go(q, fromButton) {
  const onBoard = boardEl.contains(document.activeElement);
  S.q = q;
  if (quarterOf(S.focus) !== q) S.focus = arrival(q);
  if (jumpTo === q) jumpTo = null;
  render();
  if (onBoard || !fromButton) cells[S.focus].focus({ preventScroll: true });
  announce(quarterText(q) + holdingText(), 'info');
}
// Arrow keys and jump keys can cross into another quarter: follow them there.
OV.beforeFocus = sq => {
  if (!OV.on || quarterOf(sq) === S.q) return;
  S.q = quarterOf(sq); S.focus = sq;
  if (jumpTo === S.q) jumpTo = null;
  paint();
  announce(quarterText(S.q), 'info', { noLog: true });
};
jumpBtn.addEventListener('click', () => { if (jumpTo) go(jumpTo, true); });

/* After each move: which quarter it happened in, and an offer to go there if it is not the one showing. */
OV.moveNote = m => {
  if (!OV.on) return '';
  const a = quarterOf(m.from), b = quarterOf(m.to);
  let note = ' ' + (a === b ? t('ov.moveIn', { pos: posWord(b) }) : t('ov.moveAcross', { a: posWord(a), b: posWord(b) }));
  if (b !== S.q) { jumpTo = b; note += ' ' + t('ov.offer'); paint(); }
  return note;
};

/* ---------- Touch: touch reads, double-tap acts ----------
   Without VoiceOver, a finger's touch arrives as touch pointer events: touching or sliding reads the square,
   and two taps on the same square pick up or place. With VoiceOver on, VoiceOver keeps the touches and reads
   each square itself; its double-tap arrives as a single click with no touch before it, so that click acts
   straight away. Mouse and keyboard clicks act straight away too. */
const cellAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && boardEl.contains(el) ? el.closest('.sq') : null; };
function read(cell) {
  const sq = cell.dataset.sq;
  setFocus(sq, false, true);
  TC.banner.textContent = cell.getAttribute('aria-label'); TC.banner.dataset.level = 'info';
}
boardEl.addEventListener('pointerdown', e => {
  if (!OV.on || e.pointerType === 'mouse') return;
  lastTouch = Date.now();
  const cell = e.target.closest('.sq'); if (!cell) return;
  tap = { sq: cell.dataset.sq, moved: false };
  read(cell);
});
boardEl.addEventListener('pointermove', e => {
  if (!OV.on || !tap || e.pointerType === 'mouse') return;
  lastTouch = Date.now();
  const cell = cellAt(e.clientX, e.clientY);
  if (!cell) { if (!tap.off) { tap.off = true; TC.buzz(TC.PAT.edge); } return; }
  tap.off = false;
  if (cell.dataset.sq !== tap.sq) { tap.moved = true; tap.sq = cell.dataset.sq; read(cell); }
});
boardEl.addEventListener('pointerup', e => {
  if (!OV.on || !tap || e.pointerType === 'mouse') return;
  lastTouch = Date.now();
  const { sq, moved } = tap; tap = null;
  if (moved || settings.ovTap === 'direct') { lastTap = null; return; }
  const now = Date.now();
  if (lastTap && lastTap.sq === sq && now - lastTap.at < TAP_GAP) { lastTap = null; activate(sq); }
  else lastTap = { sq, at: now };
});
boardEl.addEventListener('pointercancel', () => { tap = null; });
// Returns true when the click has been dealt with here and the board should ignore it.
OV.click = () => {
  if (!OV.on) return false;
  const afterTouch = Date.now() - lastTouch < 700;
  if (afterTouch && settings.ovTap !== 'direct') return true;   // a finger tap: the pointer handlers above decide
  return false;                                                   // VoiceOver, mouse, keyboard or one-tap mode: act now
};

/* ---------- Holding still: no scrolling, zooming or sliding ---------- */
const scrollable = el => el && el.closest && el.closest('.ov-scroll');
document.addEventListener('touchmove', e => { if ((OV.on || calibrating) && !scrollable(e.target)) e.preventDefault(); }, { passive: false });
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => { if (OV.on || calibrating) e.preventDefault(); }, { passive: false });

/* ---------- Tools under the board ---------- */
function tools() {
  const box = $('ovTools'); box.innerHTML = '';
  const add = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.id = id; b.textContent = text; b.onclick = fn; box.appendChild(b); };
  add('ovDescribe', t('ov.describe'), () => TC.describeBoard());
  add('ovUndo', t('undo.undo'), () => TC.undo());
  add('ovFull', t('ov.full'), () => { paused = true; apply(); TC.$('playH').focus(); announce(t('ov.paused'), 'info'); });
}

/* ---------- Calibration ---------- */
function drawRuler() {
  const f = $('calFrame'); f.innerHTML = '';
  for (let i = 0; i < 16; i++) { const c = document.createElement('i'); c.className = 'cal-sq'; f.appendChild(c); }
  for (let mm = 0; mm <= 64; mm++) {
    for (const side of ['x', 'y']) {
      const k = document.createElement('b'); k.className = `tick ${side}` + (mm % 10 === 0 ? ' ten' : mm % 5 === 0 ? ' five' : '');
      k.style.setProperty('--at', mm); f.appendChild(k);
      if (mm % 10 === 0 && side === 'x') { const n = document.createElement('span'); n.className = 'tick-n'; n.style.setProperty('--at', mm); n.textContent = mm; f.appendChild(n); }
    }
  }
}
function calStatus() {
  $('calStatus').textContent = `${t('cal.size', { px: settings.ovSq.toFixed(1) })} · ${t('cal.pos', { x: settings.ovX, y: settings.ovY })}`;
  const need = settings.ovSq * 4, w = innerWidth;
  $('calWarn').hidden = need <= w;
  $('calWarn').textContent = t('cal.narrow', { w, sq: settings.ovSq.toFixed(1) });
}
function nudge(what, d) {
  if (what === 'size') settings.ovSq = Math.round(Math.min(140, Math.max(60, settings.ovSq + d)) * 100) / 100;
  else if (what === 'reset') { settings.ovSq = DEFAULT_SQ; settings.ovX = 0; settings.ovY = 12; }
  else settings[what] = Math.max(what === 'ovY' ? 0 : -200, Math.min(400, settings[what] + d));
  save(); geometry(cal); geometry(layer); calStatus();
  const msg = what === 'size' ? t('cal.saidSize', { px: settings.ovSq.toFixed(1) }) : what === 'reset' ? t('cal.saidReset') : t('cal.saidPos', { x: settings.ovX, y: settings.ovY });
  announce(msg, 'info', { noLog: true });
}
function calibrate(back) {
  calibrating = true; apply();
  $('calH').textContent = t('cal.title'); $('calHelp').textContent = t('cal.help');
  const ctl = $('calCtl'); ctl.innerHTML = '';
  const add = (text, fn, cls = 'btn') => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = fn; ctl.appendChild(b); return b; };
  add(t('cal.smaller'), () => nudge('size', -0.2)); add(t('cal.bigger'), () => nudge('size', 0.2));
  add(t('cal.up'), () => nudge('ovY', -1)); add(t('cal.down'), () => nudge('ovY', 1));
  add(t('cal.left'), () => nudge('ovX', -1)); add(t('cal.right'), () => nudge('ovX', 1));
  add(t('cal.reset'), () => nudge('reset'));
  add(t('cal.done'), () => {
    calibrating = false; cal.hidden = true; document.body.classList.remove('ov-cal-on'); apply();
    announce(t('cal.closed'), 'success');
    if (back && document.contains(back) && !OV.on) back.focus();
  }, 'btn primary');
  drawRuler(); calStatus();
  cal.hidden = false; document.body.classList.add('ov-cal-on');
  window.scrollTo(0, 0);
  $('calH').focus();
}
OV.calibrate = calibrate;
function wireCalibrate() { const b = $('bCalibrate'); if (b) b.onclick = () => calibrate(b); }
cal.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); [...$('calCtl').children].pop().click(); } });

tools(); wireCalibrate(); apply();
// The Access tab is redrawn when settings change, so the calibrate button is wired again each time.
new MutationObserver(wireCalibrate).observe($('opts'), { childList: true });
TC.overlay = { quarterOf, quarterText, go, calibrate, get on() { return OV.on; } };
})();
