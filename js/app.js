(function () {
/* Every word the app shows or says comes from js/i18n.js (English) and js/i18n-es.js (Spanish), through t().
   G holds the grammar helpers: piece names, articles and colours, which differ between languages. */
const { t, lang: LANG, g: G } = TC_I18N;
const FILES = 'abcdefgh';
const SQUARES = []; for (let r = 8; r >= 1; r--) for (const f of FILES) SQUARES.push(f + r);
const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PAT = {
  p: [40], n: [40, 70, 40], b: [40, 70, 40, 70, 40], r: [180], q: [180, 90, 180], k: [180, 90, 180, 90, 180],
  empty: [8], check: [350, 120, 350], success: [60, 50, 60, 50, 220], error: [220], edge: [15, 40, 15]
};
const START = TC_START;
const CAN_VIBRATE = typeof navigator.vibrate === 'function';
const other = c => c === 'w' ? 'b' : 'w';
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const sv = c => ({ side: G.side(c), Side: G.Side(c) });

/* Lessons, puzzles and the tour, with their words in the chosen language. */
function localize(list) {
  const over = LANG !== 'en' && typeof TC_LESSONS_ES !== 'undefined' ? TC_LESSONS_ES : null;
  return list.map(c => {
    const o = over && over[c.id];
    if (!o) return c;
    return Object.assign({}, c, { title: o.title || c.title, tag: o.tag || c.tag, intro: o.intro || c.intro, steps: c.steps.map((st, i) => {
      const so = (o.steps || [])[i] || {};
      return Object.assign({}, st, { goal: so.goal || st.goal, why: so.why || st.why, hint: so.hint || st.hint,
        choices: st.choices && st.choices.map((ch, j) => Object.assign({}, ch, ((so.choices || [])[j]) || {})) });
    }) });
  });
}
const LESSONS = localize(TC_LESSONS), PUZZLES = localize(TC_PUZZLES), TOUR = localize([TC_TOUR])[0];

const MARKS = { p: '•', n: '• •', b: '• • •', r: '—', q: '— —', k: '— — —' };
const PIECE_INFO = {};
for (const k of 'pnbrqk') PIECE_INFO[k] = { how: t('info.' + k + '.how'), points: t('info.' + k + '.points'), buzz: t('info.' + k + '.buzz'), mark: MARKS[k] };

/* Pieces are drawn here rather than taken from a font, so they look the same on every device and work offline. */
const PIECE_ART = {
  p: '<circle class="fill" cx="50" cy="28" r="15"/><path class="fill" d="M37 46H63L58 53C58 63 64 71 72 80H28C36 71 42 63 42 53Z"/><rect class="fill" x="20" y="78" width="60" height="13" rx="3"/>',
  n: '<path class="fill" d="M28 80C28 62 38 55 47 46C43 45 37 49 31 51C24 53 18 46 21 40L38 20L38 8L49 17C70 19 80 42 80 80Z"/><circle class="mark" cx="44" cy="30" r="4"/><rect class="fill" x="20" y="78" width="60" height="13" rx="3"/>',
  b: '<circle class="fill" cx="50" cy="11" r="6"/><path class="fill" d="M50 17C63 28 69 38 69 47C69 57 62 62 59 65L64 80H36L41 65C38 62 31 57 31 47C31 38 37 28 50 17Z"/><path class="mark" d="M47 33H53V41H61V47H53V55H47V47H39V41H47Z"/><rect class="fill" x="20" y="78" width="60" height="13" rx="3"/>',
  r: '<path class="fill" d="M24 12H37V23H44V12H56V23H63V12H76V36L67 44V70L76 80H24L33 70V44L24 36Z"/><rect class="fill" x="20" y="78" width="60" height="13" rx="3"/>',
  q: '<path class="fill" d="M15 31L33 53L35 22L50 50L65 22L67 53L85 31L74 80H26Z"/><circle class="fill" cx="15" cy="27" r="6"/><circle class="fill" cx="35" cy="17" r="6"/><circle class="fill" cx="65" cy="17" r="6"/><circle class="fill" cx="85" cy="27" r="6"/><rect class="fill" x="20" y="78" width="60" height="13" rx="3"/>',
  k: '<path class="fill" d="M45 4H55V12H63V22H55V34H45V22H37V12H45Z"/><path class="fill" d="M50 37C61 25 85 27 84 47C83 60 73 67 71 80H29C27 67 17 60 16 47C15 27 39 25 50 37Z"/><rect class="fill" x="20" y="78" width="60" height="13" rx="3"/>'
};
const pieceSvg = (type, color) => `<svg class="pc ${color}" viewBox="0 0 100 100" aria-hidden="true" focusable="false">${PIECE_ART[type]}</svg>`;

/* Line icons, drawn here so they work offline and follow the text colour (including forced colours). */
const ICONS = {
  grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M8 4v16M12 4v16M16 4v16M4 8h16M4 12h16M4 16h16"/>',
  ruler: '<rect x="2.5" y="8" width="19" height="8" rx="1"/><path d="M6 8v3M9 8v2M12 8v3M15 8v2M18 8v3"/>',
  speaker: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  speakerOff: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5V14"/><path d="M12 17.2v.1"/>',
  repeat: '<path d="M4 11a8 8 0 0 1 14.3-4.9L20 8"/><path d="M20 3.5V8h-4.5"/><path d="M20 13a8 8 0 0 1-14.3 4.9L4 16"/><path d="M4 20.5V16h4.5"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  board: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 12h17M12 3.5v17"/><path d="M3.5 7.75h8.5M12 16.25h8.5"/>',
  last: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  more: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  flip: '<path d="M7 20V4M7 4L4 7M7 4l3 3"/><path d="M17 4v16M17 20l-3-3M17 20l3-3"/>',
  plus: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.6.5.8 1.2.8 2V16h6v-.4c0-.8.2-1.5.8-2A6 6 0 0 0 12 3z"/>',
  captions: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h4M13 10h4M7 14h7M16 14h1"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  next: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  todo: '<circle cx="12" cy="12" r="7"/>',
  ear: '<path d="M7 9.5a5.5 5.5 0 1 1 9.4 3.9c-1.2 1.2-2.4 2-2.4 3.8a3 3 0 0 1-5.5 1.6"/><path d="M10 10a2 2 0 1 1 3 1.7"/>',
  hand: '<path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5"/><path d="M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6"/><path d="M14 10.5V6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.3a6 6 0 0 1-5.4-3.4l-1.6-3.4a1.5 1.5 0 0 1 2.7-1.3L8 14.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  moon: '<path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z"/>',
  reader: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M7 9.5h2M11 9.5h2M15 9.5h2M7 12.5h10"/>',
  deaf: '<path d="M7 9.5a5.5 5.5 0 1 1 9.4 3.9c-1.2 1.2-2.4 2-2.4 3.8a3 3 0 0 1-5.5 1.6"/><path d="M4 4l16 16"/>',
  puzzle: '<path d="M10 3.5h4v3a1.5 1.5 0 1 0 3 0v-3h3.5v7h-3a1.5 1.5 0 1 0 0 3h3v7H14v-3a1.5 1.5 0 1 0-3 0v3H3.5v-7h3a1.5 1.5 0 1 0 0-3h-3v-7H10z"/>',
  teach: '<path d="M3 8.5l9-4.5 9 4.5-9 4.5z"/><path d="M7 10.5v4.5c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5"/><path d="M21 8.5v5"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="7.5" rx="1.5"/><path d="M7 14h10v6.5H7z"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>',
  tactile: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><circle cx="8" cy="8" r="1.4"/><circle cx="16" cy="8" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="8" cy="16" r="1.4"/><circle cx="16" cy="16" r="1.4"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.5 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.5-3.5-8.5s1-5.9 3.5-8.5z"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>'
};
const iconSvg = name => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
function paintIcons(root = document) { root.querySelectorAll('[data-icon]').forEach(el => { if (el.dataset.painted !== el.dataset.icon) { el.innerHTML = iconSvg(el.dataset.icon); el.dataset.painted = el.dataset.icon; } }); }
const HAS_SPEECH = 'speechSynthesis' in window;

const DEFAULTS = {
  speech: false, rate: 1, volume: 1, voice: '', sound: false, haptics: true, explore: false, flash: true, brief: false,
  contrast: false, letters: false, coords: false, hints: true, calm: false,
  theme: 'auto', textSize: 'normal', cpu: 'gentle', opponent: 'cpu', side: 'w', warn: true, sqColor: false, onboarded: false, captionsOpen: false,
  lang: 'auto', playAlong: false, coach: false, overlay: false, ovTap: 'auto', ovSq: 96.6, ovX: 0, ovY: 12
};
const settings = Object.assign({}, DEFAULTS);
function readJson(key) { try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
Object.assign(settings, readJson('tpc-settings'));
/* App speech is opt-in for each visit. It is kept for this tab only, never between visits,
   so the app cannot start talking before someone chooses it. */
settings.speech = (() => { try { return sessionStorage.getItem('tpc-speech') === '1'; } catch (e) { return false; } })();
function save() {
  const keep = Object.assign({}, settings); delete keep.speech;
  try { localStorage.setItem('tpc-settings', JSON.stringify(keep)); } catch (e) {}
  try { sessionStorage.setItem('tpc-speech', settings.speech ? '1' : '0'); } catch (e) {}
}
const done = readJson('tpc-done');
function saveDone() { try { localStorage.setItem('tpc-done', JSON.stringify(done)); } catch (e) {} changed(); }
/* Solved puzzles, by their permanent id. */
const solved = readJson('tc-puzzles');
function saveSolved() { try { localStorage.setItem('tc-puzzles', JSON.stringify(solved)); } catch (e) {} changed(); }
const onChange = [];
function changed() { onChange.forEach(f => { try { f(); } catch (e) {} }); }

const S = {
  game: new Chess(), selected: null, focus: 'e2', flipped: false, last: null, hint: null, busy: false, timer: null,
  lesson: null, step: 0, awaitNext: false, complete: false, saved: null, typed: false, tourReturn: null, cpuToken: 0, askToken: 0, view: 'play'
};
const $ = id => document.getElementById(id);
const boardEl = $('board'), srP = $('sr-polite'), banner = $('banner'), logEl = $('log');
const cells = {};
/* Filled in by js/overlay.js (phone overlay mode). Every hook is optional. */
const OV = { on: false };
const pieceName = p => p ? G.piece(p) : t('sq.empty');

/* No sound of any kind until the person has pressed a key or touched the screen. */
let userActed = false;
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { userActed = true; }, { capture: true, once: true });

/* ---------- Feedback channels ---------- */
let audioCtx = null;
function ctx() {
  if (!userActed) return null;
  if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}
function beep(freq, type, peak, length, pan, delay = 0) {
  const a = ctx(); if (!a) return;
  const at = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g);
  if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(a.destination); } else g.connect(a.destination);
  o.start(at); o.stop(at + length + 0.03);
}
const soundOn = () => settings.sound && !settings.calm;
function tone(sq, piece, force) {
  if (!force && !soundOn()) return;
  const scale = [0, 2, 4, 5, 7, 9, 11, 12], r = +sq[1] - 1, f = FILES.indexOf(sq[0]);
  beep(261.63 * Math.pow(2, scale[r] / 12), piece ? 'triangle' : 'sine', piece ? 0.22 : 0.12, piece ? 0.22 : 0.12, (f - 3.5) / 3.5);
}
function chime(level) {
  if (!soundOn()) return;
  if (level === 'success') [523, 659, 784].forEach((n, i) => beep(n, 'triangle', 0.18, 0.18, 0, i * 0.11));
  else if (level === 'error') beep(196, 'sine', 0.16, 0.25, 0);
  else if (level === 'alert') [880, 660].forEach((n, i) => beep(n, 'square', 0.08, 0.2, 0, i * 0.2));
}
function buzz(p, force) { if ((!settings.haptics && !force) || !p || !CAN_VIBRATE || !userActed) return; try { navigator.vibrate(p); } catch (e) {} }

let voices = [];
function loadVoices() {
  if (!HAS_SPEECH) return;
  try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
  fillVoices();
}
function say(text, force) {
  if ((!settings.speech && !force) || !userActed || !HAS_SPEECH || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = settings.calm ? Math.min(settings.rate, 0.9) : settings.rate;
    u.volume = settings.volume;
    const v = settings.voice && voices.find(x => x.voiceURI === settings.voice);
    if (v) { u.voice = v; u.lang = v.lang; }
    else if (LANG !== 'en') u.lang = t('speech.lang');  // the device's default voice for that language
    speechSynthesis.speak(u);
  } catch (e) {}
}
function stopSpeech(quiet) {
  if (HAS_SPEECH) try { speechSynthesis.cancel(); } catch (e) {}
  if (!quiet) { banner.textContent = t('speech.stopped'); banner.dataset.level = 'info'; }
}
function flash() {
  if (!settings.flash || settings.calm) return;
  const w = $('boardWrap'); w.classList.add('flash');
  clearTimeout(flash.t); flash.t = setTimeout(() => w.classList.remove('flash'), 1400);
}
function logAdd(text, level) {
  const li = document.createElement('li'); li.dataset.level = level;
  const tm = document.createElement('time'); tm.textContent = new Date().toTimeString().slice(0, 5);
  li.append(tm, document.createTextNode(text)); logEl.prepend(li);
  while (logEl.children.length > 100) logEl.lastChild.remove();
}

/* Everything said in the same moment is joined into one message, so a reply never cuts off the
   message before it, and nothing is read twice. One polite live region carries it all.
   opt.short:   what the banner shows, and what braille and speech get in brief mode.
   opt.noLive:  focus is about to land on this same text, so the live region stays out of it.
   opt.repeat:  a repeat of the last message; not added to Captions again.
   opt.bar:     text for the message bar only, when the full text is already on screen nearby. */
const live = { q: [], speak: [], focusSpeech: '', t: null, force: false };
let lastMsg = null;
function queue() { clearTimeout(live.t); live.t = setTimeout(flushLive, 60); }
function flushLive() {
  live.t = null;
  const text = live.q.join(' '), spoken = live.speak.join(' ');
  if (text) srP.textContent = text;
  const speech = [live.focusSpeech, spoken].filter(Boolean).join('. ');
  if (speech) say(speech, live.force);
  if (spoken) lastMsg = { spoken, shown: banner.textContent, level: banner.dataset.level };
  live.q = []; live.speak = []; live.focusSpeech = ''; live.force = false;
}
function announce(text, level = 'info', opt = {}) {
  const spoken = settings.brief && opt.short ? opt.short : text;
  if (!live.t) srP.textContent = '';  // cleared first, so the same words twice in a row are still read
  if (!opt.noLive) live.q.push(spoken);
  if (opt.speak !== false) live.speak.push(spoken);
  if (opt.forceSpeech) live.force = true;
  queue();
  banner.textContent = opt.bar || opt.short || text; banner.dataset.level = level;
  if (!opt.repeat && !opt.noLog) logAdd(text, level);
  chime(level);
  if (level === 'alert') { flash(); buzz(opt.haptic || PAT.check); }
  else if (level === 'error') buzz(opt.haptic || PAT.error);
  else if (level === 'success') buzz(opt.haptic || PAT.success);
  else if (opt.haptic) buzz(opt.haptic, opt.forceHaptic);
}
/* Square names while moving around: speech only (screen readers already read the focused square),
   and only the newest one, so holding an arrow key does not pile up. */
function speakFocus(text) { if (!settings.speech) return; live.focusSpeech = text; queue(); }
function repeatLast() {
  if (!lastMsg) announce(t('msg.nothingToRepeat'), 'info', { repeat: true });
  else {
    const m = lastMsg;
    announce(m.spoken, m.level === 'alert' ? 'alert' : 'info', { repeat: true, short: m.shown });
  }
  tourEvent('repeat');
}

/* ---------- Questions, built into the page ---------- */
/* options: [{label, value, primary, html}]. Resolves with the chosen value, or null if cancelled with Esc.
   block: the board waits for an answer (used for promotion). */
let askFinish = null;
function ask({ title, body, options, grid, returnTo, block }) {
  if (askFinish) askFinish(null, false);
  const box = $('ask'), holder = $('askOptions');
  $('askTitle').textContent = title; $('askBody').textContent = body || ''; $('askBody').hidden = !body;
  holder.innerHTML = ''; holder.className = 'ask-options' + (grid ? ' grid' : '');
  box.hidden = false; S.askBlocks = !!block;
  return new Promise(resolve => {
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null, true); } };
    const finish = (value, restore) => {
      askFinish = null; S.askBlocks = false;
      box.hidden = true; holder.innerHTML = ''; box.removeEventListener('keydown', onKey);
      resolve(value);
      const back = typeof returnTo === 'function' ? returnTo() : returnTo;
      if (restore && back && document.contains(back)) back.focus();
    };
    box.addEventListener('keydown', onKey);
    askFinish = finish;
    options.forEach(o => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn' + (o.primary ? ' primary' : '') + (o.html ? ' piece-btn' : '');
      if (o.html) { b.innerHTML = o.html; b.setAttribute('aria-label', o.label); } else b.textContent = o.label;
      b.addEventListener('click', () => finish(o.value, true));
      holder.appendChild(b);
    });
    box.scrollIntoView({ block: 'nearest' });
    box.focus({ preventScroll: true });
  });
}
const cancelAsk = () => { if (askFinish) askFinish(null, false); };

/* ---------- Board ---------- */
const isLight = sq => (FILES.indexOf(sq[0]) + (+sq[1])) % 2 === 0;
function buildBoard() {
  boardEl.innerHTML = '';
  const order = S.flipped ? [...SQUARES].reverse() : SQUARES;
  for (let r = 0; r < 8; r++) {
    const row = document.createElement('div'); row.className = 'row'; row.setAttribute('role', 'row');
    for (let c = 0; c < 8; c++) {
      const sq = order[r * 8 + c], cell = document.createElement('div');
      cell.id = 'sq-' + sq; cell.className = 'sq ' + (isLight(sq) ? 'light' : 'dark');
      cell.setAttribute('role', 'gridcell'); cell.dataset.sq = sq;
      cell.addEventListener('click', e => {
        if (OV.click && OV.click(e, sq)) return;
        if (explore.dragged) { explore.dragged = false; return; }
        setFocus(sq, false, false); activate(sq);
      });
      row.appendChild(cell); cells[sq] = cell;
    }
    boardEl.appendChild(row);
  }
  const ranks = S.flipped ? '12345678' : '87654321', files = S.flipped ? 'hgfedcba' : FILES;
  $('ranks').innerHTML = [...ranks].map(x => `<span>${x}</span>`).join('');
  $('files').innerHTML = [...files].map(x => `<span>${x}</span>`).join('');
  render();
}
const along = () => settings.playAlong && !S.lesson;
function render() {
  const g = S.game;
  const tg = (S.selected && settings.hints) ? g.moves({ square: S.selected, verbose: true }).map(m => m.to) : [];
  const inCheck = g.in_check(), turn = g.turn();
  for (const sq of SQUARES) {
    const cell = cells[sq], p = g.get(sq);
    const isT = tg.includes(sq), isLast = !!(S.last && (S.last.from === sq || S.last.to === sq)), chk = !!(inCheck && p && p.type === 'k' && p.color === turn);
    cell.classList.toggle('sel', S.selected === sq); cell.classList.toggle('last', isLast);
    cell.classList.toggle('check', chk); cell.classList.toggle('hint', S.hint === sq);
    cell.tabIndex = sq === S.focus ? 0 : -1;
    cell.setAttribute('aria-selected', S.selected === sq ? 'true' : 'false');
    let h = '';
    if (settings.coords) h += `<span class="co" aria-hidden="true">${sq}</span>`;
    if (p) h += settings.letters ? `<span class="pl ${p.color}" aria-hidden="true">${G.letter(p.type)}</span>` : pieceSvg(p.type, p.color);
    if (isT) h += `<span class="dot${p ? ' cap' : ''}" aria-hidden="true"></span>`;
    cell.innerHTML = h;
    let l = `${sq}, ${pieceName(p)}`;
    if (settings.sqColor) l += isLight(sq) ? t('sq.light') : t('sq.dark');
    if (S.selected === sq) l += t('sq.picked');
    if (isT) l += p ? t('sq.canCapture') : t('sq.canMove');
    if (chk) l += t('sq.check');
    if (isLast) l += t('sq.last');
    if (S.hint === sq) l += t('sq.hint');
    cell.setAttribute('aria-label', l);
  }
  const mode = S.lesson ? (S.lesson.tour ? t('pill.tutorial') : S.lesson.puzzle ? t('pill.puzzle') : t('pill.lesson')) : (settings.opponent === 'cpu' ? t('pill.cpu') : t('pill.human'));
  $('modePill').textContent = along() ? t('pill.along', { mode }) : mode;
  $('oppPanel').hidden = !!S.lesson; $('alongPanel').hidden = !!S.lesson;
  $('bNew').hidden = !!S.lesson;
  $('bUndoText').textContent = S.lesson ? t('undo.restart') : t('undo.undo');
  document.body.classList.toggle('in-lesson', !!S.lesson);
  document.body.classList.toggle('along', along());
  $('paCard').hidden = !along();
  renderStatus(); renderMoves(); renderGameOver();
  if (OV.render) OV.render();
}
function renderStatus() {
  const g = S.game, over = !S.lesson && g.game_over();
  $('turnChip').dataset.turn = g.turn();
  $('turnText').textContent = over ? t('turn.over') : S.busy ? t('turn.thinking') : t('turn.toMove', sv(g.turn()));
  $('readout').textContent = `${S.focus}: ${pieceName(g.get(S.focus))}`;
}
function setFocus(sq, moveFocus = true, feedback = true) {
  if (OV.beforeFocus) OV.beforeFocus(sq);
  S.focus = sq;
  for (const s of SQUARES) cells[s].tabIndex = s === sq ? 0 : -1;
  if (moveFocus) cells[sq].focus();
  renderStatus();
  if (feedback) {
    const p = S.game.get(sq);
    buzz(p ? PAT[p.type] : PAT.empty); tone(sq, p);
    speakFocus(`${sq}, ${pieceName(p)}`);
    // In the tour, arriving on the square is enough: arrow keys alone can finish the step.
    if (S.lesson && S.lesson.tour && !S.awaitNext && curStep().type === 'find' && sq === curStep().target) findCheck(sq);
  }
}
function canControl(color) {
  const turn = S.game.turn();
  if (S.lesson) return color === 'w';
  if (settings.opponent === 'cpu') return color === settings.side && turn === settings.side;
  return color === turn;
}
/* ---------- Jumping around the board without arrowing across it ----------
   Order is reading order from your side of the board: a1, b1 ... h1, then rank 2, and so on. */
const mySide = () => S.lesson ? 'w' : settings.opponent === 'cpu' ? settings.side : S.game.turn();
const READING = []; for (let r = 1; r <= 8; r++) for (const f of FILES) READING.push(f + r);
const orderFromMySide = () => mySide() === 'b' ? [...READING].reverse() : READING;
function cycle(list, dir, what, none) {
  if (!list.length) return announce(none, 'info');
  const n = list.length, i = list.indexOf(S.focus), base = i < 0 ? (dir > 0 ? -1 : 0) : i;
  const pos = (((base + dir) % n) + n) % n, next = list[pos];
  setFocus(next, true, true);
  announce(t('jump.count', { what, i: pos + 1, n }), 'info', { speak: false, repeat: true });
}
const jumpPieces = (color, dir) => cycle(orderFromMySide().filter(sq => { const p = S.game.get(sq); return p && p.color === color; }), dir,
  color === mySide() ? t('jump.yours') : t('jump.theirs'), color === mySide() ? t('jump.noneYours') : t('jump.noneTheirs'));
function jumpKing() {
  const sq = SQUARES.find(q => { const p = S.game.get(q); return p && p.type === 'k' && p.color === mySide(); });
  if (!sq) return announce(t('jump.noKing'), 'info');
  setFocus(sq, true, true);
}
function jumpTarget(dir) {
  if (!S.selected) return announce(t('jump.pickFirst'), 'info');
  const list = orderFromMySide().filter(sq => S.game.moves({ square: S.selected, verbose: true }).some(m => m.to === sq));
  cycle(list, dir, t('jump.target'), t('jump.noMoves', { The: G.The(S.game.get(S.selected).type), sq: S.selected }));
}
/* ? on the board: what you can do right now, in one or two sentences. */
function contextHelp() {
  const g = S.game, p = g.get(S.focus), tip = S.lesson ? t('ctx.hintTip') : '';
  let text;
  if (S.busy) text = t('ctx.thinking');
  else if (S.askBlocks) text = t('ctx.promo');
  else if (S.lesson && S.awaitNext) text = S.complete ? t('ctx.lessonDone') : t('ctx.stepDone');
  else if (S.lesson && curStep().type === 'find') text = t('ctx.find', { sq: curStep().target });
  else if (S.lesson && curStep().type === 'choice') text = t('ctx.choice');
  else if (!S.lesson && g.game_over()) text = t('ctx.over', { state: gameState().text });
  else if (S.selected) text = t('ctx.holding', { the: G.the(g.get(S.selected).type), sq: S.selected });
  else if (p && canControl(p.color)) text = t('ctx.own', { piece: G.noun(p.type) }) + tip;
  else if (p) text = t('ctx.theirs', { pc: pieceName(p), apc: G.aPiece(p) });
  else text = t('ctx.empty', { sq: S.focus }) + tip;
  if (along() && !g.game_over()) text += t('ctx.along');
  announce(text, 'info', { short: text });
}

/* Legal moves for a piece even when it is not that side's turn, so learners can ask about any piece. */
function movesFor(sq) {
  const g = S.game, p = g.get(sq);
  if (!p) return [];
  if (p.color === g.turn()) return g.moves({ square: sq, verbose: true });
  const parts = g.fen().split(' '); parts[1] = p.color; parts[3] = '-';
  const tmp = new Chess();
  if (!tmp.load(parts.join(' '))) return [];
  return tmp.moves({ square: sq, verbose: true }).filter(m => m.captured !== 'k');
}
function listTargets(sq) {
  const seen = new Set(), out = [];
  for (const m of movesFor(sq)) {
    if (seen.has(m.to)) continue;
    seen.add(m.to);
    out.push((m.captured ? t('tg.capture', { sq: m.to, piece: G.noun(m.captured), the: G.the(m.captured) }) : m.to) + (m.promotion ? t('tg.promote') : ''));
  }
  return out.length ? out.join(', ') : null;
}
const targetCount = sq => new Set(movesFor(sq).map(m => m.to)).size;
const plural = (n, word) => t('n.' + word, { n });
function activate(sq) {
  if (S.busy) return announce(t('busy'), 'info');
  if (S.askBlocks) return announce(t('promoFirst'), 'info');
  const g = S.game, p = g.get(sq);
  if (S.lesson) {
    if (S.awaitNext) return announce(`${sq}, ${pieceName(p)}. ${S.complete ? t('les.finished') : t('les.chooseNext')}`, 'info');
    const st = curStep();
    if (st.type === 'find') return findCheck(sq);
    if (st.type === 'choice') return announce(`${sq}, ${pieceName(p)}. ${t('les.answerFirst')}`, 'info', { haptic: p ? PAT[p.type] : PAT.empty });
  } else if (g.game_over()) {
    return announce(t('over.play', { state: gameState().text }), 'info');
  }
  if (S.selected) {
    if (S.selected === sq) { S.selected = null; render(); return announce(t('sel.putBack', { the: G.the(p.type), sq }), 'info'); }
    const legal = g.moves({ square: S.selected, verbose: true }).find(m => m.to === sq);
    if (legal) return makeMove(S.selected, sq);
    if (p && canControl(p.color)) return select(sq);
    const from = S.selected, fp = g.get(from), list = listTargets(from);
    return announce(`${t('mv.cannot', { The: G.The(fp.type), from, to: sq })} ${whyIllegal(from, sq)} ${list ? t('mv.canGo', { list }) : ''}`.trim(), 'error', { short: t('mv.cannotShort', { The: G.The(fp.type), to: sq }) });
  }
  if (p && canControl(p.color)) return select(sq);
  if (p) return announce(`${sq}, ${pieceName(p)}. ${t('sel.notYours')}`, 'info', { haptic: PAT[p.type] });
  announce(t('sq.isEmpty', { sq }), 'info', { haptic: PAT.empty });
}
function select(sq) {
  S.selected = sq; render();
  const p = S.game.get(sq), list = listTargets(sq), n = targetCount(sq), Pc = cap(pieceName(p));
  announce(`${t('sel.picked', { pc: pieceName(p), thepc: G.thePiece(p), sq })} ${list ? t('sel.canGo', { list }) : t('sel.noMoves')}`, 'info',
    { haptic: PAT[p.type], short: n ? t('sel.short', { Pc, sq, moves: plural(n, 'move') }) + (settings.hints ? t('sel.marked') : '.') : t('sel.shortNone', { Pc, sq }) });
  tourEvent('moves');
}
function describeMove(m) {
  const s = sv(m.color);
  if (m.flags.includes('k')) return t('mv.castleK', s);
  if (m.flags.includes('q')) return t('mv.castleQ', s);
  let text = t('mv.basic', { Pc: cap(G.piece({ color: m.color, type: m.piece })), from: m.from, to: m.to });
  if (m.captured) text += t('mv.captures', { pc: G.piece({ color: other(m.color), type: m.captured }) });
  if (m.flags.includes('e')) text += t('mv.ep');
  if (m.promotion) text += t('mv.becomes', { a: G.a(m.promotion), piece: G.noun(m.promotion) });
  return text + '.';
}
function gameState(g = S.game) {
  const turn = g.turn();
  if (g.in_checkmate()) return { text: t('st.mate', sv(other(turn))), level: 'alert', over: true };
  if (g.in_stalemate()) return { text: t('st.stalemate'), level: 'alert', over: true };
  if (g.in_threefold_repetition()) return { text: t('st.repetition'), level: 'alert', over: true };
  if (g.insufficient_material()) return { text: t('st.material'), level: 'alert', over: true };
  if (g.in_draw()) return { text: t('st.fifty'), level: 'alert', over: true };
  if (g.in_check()) return { text: t('st.check', sv(turn)), level: 'alert' };
  return { text: t('st.toMove', sv(turn)), level: 'info' };
}
function announceMove(m, byCpu, coach) {
  const st = gameState(), lead = byCpu ? t('mv.cpu') : '';
  // Warn the side about to move, when a person is about to move: after the computer's move, or after every move with two players.
  const warn = !st.over && (byCpu || settings.opponent === 'human') ? dangerWarning(S.game.turn()) : '';
  const make = byCpu && along() ? t('pa.makeIt') : '';
  const where = OV.moveNote ? OV.moveNote(m) : '';
  announce(`${lead}${describeMove(m)}${make}${where} ${st.text}${warn}${coach || ''}`, st.level, { haptic: st.level === 'info' ? PAT[m.piece] : null });
  renderGameOver();
}
/* A moved piece slides from its old square (200ms). Never with reduced motion or Calm mode. */
const motionOK = () => !settings.calm && !matchMedia('(prefers-reduced-motion: reduce)').matches;
function animateMove(m) {
  if (!m || OV.on || !motionOK() || !cells[m.from] || !cells[m.to]) return;
  const cell = cells[m.to], el = cell.querySelector('.pc,.pl');
  if (!el || !el.animate) return;
  const a = cells[m.from].getBoundingClientRect(), b = cell.getBoundingClientRect(), base = getComputedStyle(el).transform;
  const end = base === 'none' ? 'none' : base;
  cell.classList.add('moving');
  el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) ${end === 'none' ? '' : end}` }, { transform: end }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' })
    .finished.catch(() => {}).then(() => cell.classList.remove('moving'));
}
/* Anything waiting on the computer or the engine is dropped: a new token makes late answers stale. */
function clearPending() { clearTimeout(S.timer); S.timer = null; S.busy = false; S.cpuToken++; if (typeof TCEngine !== 'undefined') TCEngine.stop(); }
function saveGame() {
  if (S.lesson) return;
  try { localStorage.setItem('tpc-game', S.game.pgn()); } catch (e) {}
}

/* ---------- Computer opponent ----------
   Gentle and Thinking are small engines in this file. Club, Strong and Master are Stockfish (js/engine.js),
   at rising skill levels. If Stockfish cannot start, Thinking plays instead, and the player is told once. */
const LEVELS = { 'sf-club': { skill: 3, movetime: 300 }, 'sf-strong': { skill: 10, movetime: 700 }, 'sf-master': { skill: 20, movetime: 1200 } };
let toldFallback = false;
function engineFailed() {
  if (toldFallback) return;
  toldFallback = true;
  setTimeout(() => announce(t('eng.fallback'), 'info'), 0);
}
/* The engine's move, checked against the rules here; null if there is none or it does not fit the position. */
function engineMove(fen, opt) {
  if (typeof TCEngine === 'undefined') return Promise.reject(new Error('no engine'));
  return TCEngine.search(fen, opt).then(r => {
    if (!r) return null;
    const g = new Chess(fen), m = g.moves({ verbose: true }).find(x => x.from === r.from && x.to === r.to && (!x.promotion || x.promotion === (r.promotion || 'q')));
    if (!m) throw new Error('engine gave an illegal move');
    return m;
  });
}
function pickCpu(fen) {
  const lv = LEVELS[settings.cpu];
  if (!lv) return Promise.resolve(cpuPick(new Chess(fen)));
  return engineMove(fen, lv).catch(() => { engineFailed(); return bestMove(new Chess(fen)); });
}
function maybeCpu() {
  const g = S.game;
  if (S.lesson || g.game_over() || settings.opponent !== 'cpu' || g.turn() === settings.side) return;
  S.busy = true; renderStatus();
  const token = ++S.cpuToken, fen = g.fen(), began = Date.now(), wait = settings.calm ? 1300 : 700;
  pickCpu(fen).then(r => {
    if (token !== S.cpuToken) return;
    S.timer = setTimeout(() => {
      if (token !== S.cpuToken || S.game !== g || g.fen() !== fen) return;
      S.busy = false; S.timer = null;
      if (!r) return renderStatus();
      S.last = g.move({ from: r.from, to: r.to, promotion: r.promotion });
      saveGame(); render(); animateMove(S.last); announceMove(S.last, true);
    }, Math.max(0, wait - (Date.now() - began)));
  });
}
function needsPromotion(from, to) {
  return S.game.moves({ square: from, verbose: true }).some(m => m.to === to && m.promotion);
}
async function makeMove(from, to, promo) {
  const g = S.game;
  let promotion = promo;
  if (!promotion && needsPromotion(from, to)) {
    if (S.lesson) promotion = 'q';
    else {
      const c = g.get(from).color;
      promotion = await ask({
        title: t('promo.title'), body: t('promo.body', { sq: to }), grid: true, block: true,
        returnTo: () => cells[S.focus],
        options: ['q', 'r', 'b', 'n'].map((k, i) => ({ value: k, label: cap(G.noun(k)), primary: i === 0, html: `<span class="swatch">${pieceSvg(k, c)}</span>${cap(G.noun(k))}` }))
          .concat({ value: null, label: t('btn.cancel') })
      });
      if (!promotion) { S.selected = null; render(); return announce(t('promo.cancelled'), 'info'); }
    }
  }
  if (S.lesson) return lessonMove(from, to, promotion);
  const before = new Chess(g.fen());
  const m = g.move({ from, to, promotion });
  if (!m) return announce(t('mv.illegal', { from, to }), 'error');
  S.selected = null; S.last = m; S.hint = null; S.focus = to;
  saveGame(); render(); animateMove(m); announceMove(m, false, coachAfter(before, m));
  maybeCpu();
}
function tryMove(from, to, promo) {
  if (S.busy) return announce(t('busy'), 'info');
  if (S.lesson && S.awaitNext) return announce(S.complete ? t('les.finished') : t('les.chooseNext'), 'info');
  if (!S.lesson && S.game.game_over()) return announce(t('over.type', { state: gameState().text }), 'info');
  if (S.lesson && curStep().type === 'choice') return announce(t('les.answerFirst'), 'info');
  if (S.lesson && curStep().type === 'find') return findCheck(to);
  const p = S.game.get(from);
  if (!p) return announce(t('mv.noPiece', { sq: from }), 'error');
  if (!canControl(p.color)) return announce(t('mv.notYours', { Thepc: cap(G.thePiece(p)), sq: from }), 'error');
  const legal = S.game.moves({ square: from, verbose: true }).find(m => m.to === to);
  if (!legal) {
    const list = listTargets(from), head = t('mv.cannot', { The: G.The(p.type), from, to });
    return announce(`${head} ${whyIllegal(from, to)} ${list ? t('mv.canGo', { list }) : t('mv.noLegal')}`.replace(/\s+/g, ' ').trim(), 'error', { short: head });
  }
  setFocus(to, false, false); makeMove(from, to, promo);
}

/* ---------- The referee: why a move is not allowed ----------
   One plain sentence, for the piece on `from` going to `to`. Used for typed moves, taps and play-along. */
function between(from, to) {
  const f1 = FILES.indexOf(from[0]), r1 = +from[1], f2 = FILES.indexOf(to[0]), r2 = +to[1];
  const df = Math.sign(f2 - f1), dr = Math.sign(r2 - r1), out = [];
  for (let f = f1 + df, r = r1 + dr; f !== f2 || r !== r2; f += df, r += dr) out.push(FILES[f] + r);
  return out;
}
function whyIllegal(from, to, g = S.game) {
  const p = g.get(from), target = g.get(to);
  if (!p) return '';
  if (from === to) return '';
  if (target && target.color === p.color) return t('why.own', { The: cap(G.thePiece(target)), sq: to });
  const dx = FILES.indexOf(to[0]) - FILES.indexOf(from[0]), dyRaw = (+to[1]) - (+from[1]), ax = Math.abs(dx), ay = Math.abs(dyRaw);
  const fwd = p.color === 'w' ? 1 : -1, dy = dyRaw * fwd;
  const blocked = () => { const sq = between(from, to).find(s => g.get(s)); return sq ? t('why.blocked', { pc: G.thePiece(g.get(sq)), sq }) : ''; };
  if (p.type === 'n' && !((ax === 1 && ay === 2) || (ax === 2 && ay === 1))) return t('why.knight');
  if (p.type === 'b' && ax !== ay) return t('why.bishop');
  if (p.type === 'r' && ax && ay) return t('why.rook');
  if (p.type === 'q' && ax && ay && ax !== ay) return t('why.queen');
  if (p.type === 'k') {
    if (ay === 0 && ax === 2 && from[0] === 'e') return t('why.castle');
    if (ax > 1 || ay > 1) return t('why.king');
  }
  if (p.type === 'p') {
    const startRank = p.color === 'w' ? '2' : '7';
    if (dx === 0 && dy === 1 && target) return t('why.pawnAhead', { pc: G.thePiece(target) });
    if (dx === 0 && dy === 2) {
      if (from[1] !== startRank) return t('why.pawnTwo');
      const mid = between(from, to)[0];
      if (g.get(mid) || target) return t('why.pawnAhead', { pc: G.thePiece(g.get(mid) || target) });
    } else if (ax === 1 && dy === 1) { if (!target) return t('why.pawnCapture', { sq: to }); }
    else if (!(dx === 0 && dy === 1)) return t('why.pawn');
  }
  if (['b', 'r', 'q'].includes(p.type)) { const b = blocked(); if (b) return b; }
  // The shape is right and the way is clear, so the trouble is the king.
  if (g.turn() !== p.color) return t('why.notTurn', sv(g.turn()));
  if (p.type === 'k') return t('why.kingAttacked');
  if (g.in_check()) return t('why.inCheck');
  const tmp = new Chess(g.fen()); tmp.remove(from); tmp.put(p, to);
  const king = SQUARES.find(q => { const x = tmp.get(q); return x && x.type === 'k' && x.color === p.color; });
  const by = king && attackerList(king, other(p.color), tmp)[0];
  return by ? t('why.pinned', { The: G.The(p.type), by: G.thePiece(by.p), sq: by.sq }) : t('why.kingSafe');
}
/* A typed move the rules do not allow, like "Nf6" when no knight can get there: say which piece and why. */
function explainTyped(text) {
  let s = text.trim().replace(/[+#!?]+$/, '');
  if (LANG === 'es') s = G.fromLocalSan(s);
  if (/^[nrqk][a-h1-8x]/.test(s)) s = s[0].toUpperCase() + s.slice(1);
  const m = /^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?[QRBNqrbn])?$/.exec(s);
  if (!m) return null;
  const type = m[1] ? m[1].toLowerCase() : 'p', to = m[4], g = S.game, me = g.turn();
  const mine = SQUARES.filter(q => { const x = g.get(q); return x && x.color === me && x.type === type && (!m[2] || q[0] === m[2]) && (!m[3] || q[1] === m[3]); });
  if (!mine.length) return t('ref.none', { pieces: G.nounPl(type), Side: G.Side(me), side: G.side(me) });
  if (mine.length === 1) return `${t('mv.cannot', { The: G.The(type), from: mine[0], to })} ${whyIllegal(mine[0], to)}`.trim();
  return t('ref.noneCanGo', { pieces: G.nounPl(type), to, list: mine.join(', ') });
}

/* ---------- The coach ----------
   After your own move: a free piece you could have taken, or a piece you have just left hanging. */
function coachAfter(before, m) {
  if (!settings.coach || S.lesson) return '';
  const notes = [];
  if (!m.captured && !S.game.in_checkmate()) {
    const free = dangers(other(m.color), before).filter(d => !d.defended && VALUE[d.p.type] >= 300 && before.moves({ verbose: true }).some(x => x.to === d.sq && x.captured));
    if (free.length) notes.push(t('coach.missed', { the: G.the(free[0].p.type), sq: free[0].sq }));
  }
  const d = dangers(m.color).filter(x => !x.defended || VALUE[x.by.p.type] < VALUE[x.p.type]);
  if (d.length && !S.game.game_over()) notes.push(t('coach.hanging', { text: dangerText(d[0]) }));
  return notes.length ? ' ' + t('coach.prefix') + ' ' + notes.join(' ') : '';
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function material(g) { let s = 0; for (const sq of SQUARES) { const p = g.get(sq); if (p) s += (p.color === 'b' ? 1 : -1) * VALUE[p.type]; } return s; }
/* Two plies deep: the best move for the side to move, judged by material after the reply. */
function bestMove(g) {
  const moves = shuffle(g.moves({ verbose: true })), sign = g.turn() === 'b' ? 1 : -1;
  let best = moves[0] || null, bestS = -Infinity;
  for (const m of moves) {
    g.move(m);
    let s;
    if (g.in_checkmate()) s = 1e6;
    else if (g.in_draw()) s = 0;
    else {
      let worst = Infinity;
      for (const r of g.moves({ verbose: true })) {
        g.move(r);
        let v = g.in_checkmate() ? -1e6 : sign * material(g);
        // If the reply captured something, we may take straight back on that square. Without this, every exchange looks like a loss.
        if (r.captured && v > -1e6) for (const x of g.moves({ verbose: true })) {
          if (x.to !== r.to) continue;
          g.move(x); const w = g.in_checkmate() ? 1e6 : sign * material(g); g.undo();
          if (w > v) v = w;
        }
        g.undo(); if (v < worst) worst = v;
      }
      s = worst === Infinity ? 0 : worst;
    }
    g.undo();
    // Tie-breaks worth less than a pawn: the centre, bringing out knights and bishops, castling, not wandering with the king or queen early.
    if (['d4', 'e4', 'd5', 'e5'].includes(m.to)) s += 30;
    if ((m.piece === 'n' || m.piece === 'b') && /[18]$/.test(m.from)) s += 25;
    if (m.flags.includes('k') || m.flags.includes('q')) s += 40;
    if ((m.piece === 'k' && !m.flags.includes('k') && !m.flags.includes('q')) || (m.piece === 'q' && g.history().length < 10)) s -= 20;
    if (m.piece === 'p' && /^[abgh]/.test(m.from)) s -= 10;
    if (s > bestS) { bestS = s; best = m; }
  }
  return best;
}
function cpuPick(g) {
  const moves = shuffle(g.moves({ verbose: true }));
  if (!moves.length) return null;
  if (settings.cpu === 'gentle') {
    const caps = moves.filter(m => m.captured);
    return (caps.length && Math.random() < 0.6) ? caps.sort((a, b) => VALUE[b.captured] - VALUE[a.captured])[0] : moves[0];
  }
  return bestMove(g);
}
/* A suggestion in a game, from Stockfish when it can run (the small engine otherwise).
   It marks the piece and says where to put it; the player still makes the move. */
function gameHint() {
  const g = S.game;
  if (g.game_over()) return announce(t('over.short', { state: gameState().text }), 'info');
  if (!canControl(g.turn())) return announce(t('hint.wait'), 'info');
  const fen = g.fen(), token = ++S.askToken;
  banner.textContent = t('hint.thinking'); banner.dataset.level = 'info';
  engineMove(fen, { skill: 20, depth: 12 }).catch(() => bestMove(new Chess(fen))).then(m => {
    if (token !== S.askToken || S.lesson || S.game !== g || g.fen() !== fen) return;
    if (!m) return announce(t('hint.none'), 'info');
    S.hint = m.from; S.selected = null; render();
    const why = m.captured ? t('hint.captures', { the: G.the(m.captured) }) : m.san.includes('#') ? t('hint.mate') : m.san.includes('+') ? t('hint.check') : m.flags.includes('k') || m.flags.includes('q') ? t('hint.castle') : '';
    announce(t('hint.suggest', { piece: G.noun(m.piece), from: m.from, to: m.to, why, The: G.The(m.piece) }).replace(/\s+/g, ' '), 'info',
      { short: t('hint.short', { piece: G.noun(m.piece), from: m.from, to: m.to, why }).trim() });
  });
}
/* E: who is ahead, from Stockfish. In pawns, from the side to move's point of view, said for both sides. */
function evaluate() {
  if (S.lesson) return announce(t('eval.lesson'), 'info');
  const g = S.game;
  if (g.game_over()) return announce(t('over.short', { state: gameState().text }), 'info');
  const fen = g.fen(), token = ++S.askToken, turn = g.turn();
  banner.textContent = t('eval.thinking'); banner.dataset.level = 'info';
  const local = () => { const v = material(new Chess(fen)); return { cp: turn === 'b' ? v : -v, mate: null, rough: true }; };
  (typeof TCEngine === 'undefined' ? Promise.reject() : TCEngine.search(fen, { depth: 12, multipv: 1 }).then(l => l[0] || local()))
    .catch(local).then(r => {
      if (token !== S.askToken || S.game !== g || g.fen() !== fen) return;
      let text;
      if (r.mate != null) text = t('eval.mate', Object.assign({ n: Math.abs(r.mate) }, sv(r.mate > 0 ? turn : other(turn))));
      else {
        const pawns = Math.round(Math.abs(r.cp) / 100), lead = r.cp > 0 ? turn : other(turn);
        text = pawns === 0 ? t('eval.even') : t('eval.ahead', Object.assign({ n: plural(pawns, 'pawnUnit') }, sv(lead)));
        if (r.rough) text += t('eval.rough');
      }
      announce(text, 'info');
    });
}

/* ---------- Lessons, puzzles and the tutorial ---------- */
const curStep = () => S.lesson.steps[S.step];
const inTour = () => !!(S.lesson && S.lesson.tour);
const inPuzzles = () => !!(S.lesson && S.lesson.puzzle);
const seriesOf = c => c.puzzle ? PUZZLES : LESSONS;
/* Directions as the learner sees them, so they stay right on a flipped board. */
function dirText(from, to) {
  const flip = S.flipped ? -1 : 1;
  const df = (FILES.indexOf(to[0]) - FILES.indexOf(from[0])) * flip, dr = ((+to[1]) - (+from[1])) * flip, parts = [];
  if (df) parts.push(t(df > 0 ? 'dir.right' : 'dir.left', { files: plural(Math.abs(df), 'file') }));
  if (dr) parts.push(t(dr > 0 ? 'dir.up' : 'dir.down', { ranks: plural(Math.abs(dr), 'rank') }));
  return parts.join(t('dir.and'));
}
function focusLessonText(el = 'lcText') {
  // Focus lands on the goal text, so screen readers read it in full and the board is the very next stop.
  // After an answer it lands on the feedback alone, so nothing is read twice.
  $(el).focus({ preventScroll: true });
  $('lessonCard').scrollIntoView({ block: 'nearest' });
}
function enterCourse(course, step = 0) {
  clearPending(); cancelAsk();
  if (!S.lesson) S.saved = { game: S.game, last: S.last, flipped: S.flipped };
  S.game = new Chess();
  S.lesson = course; S.step = step;
  S.flipped = false; buildBoard();  // lesson wording assumes White is at the bottom
  show('play', false); loadStep(true);
}
const startLesson = id => enterCourse(LESSONS.find(l => l.id === id));
/* A puzzle set opens at its first unsolved puzzle, or at the start once every one is solved. */
function startPuzzles(id) {
  const set = PUZZLES.find(x => x.id === id), first = set.steps.findIndex(st => !solved[st.pid]);
  enterCourse(set, first < 0 ? 0 : first);
}
function startTour(returnTo) { S.tourReturn = returnTo || null; enterCourse(TOUR); }
const isLastStep = () => S.step === S.lesson.steps.length - 1;
const nextLabel = () => !isLastStep() ? (inPuzzles() ? t('pz.next') : t('les.next')) : inTour() ? t('les.finishTour') : inPuzzles() ? t('pz.finish') : t('les.finish');
const goalOf = st => inPuzzles() ? `${st.goal} ${positionWords(S.game)}` : st.goal;
function loadStep(first) {
  clearPending();
  const st = curStep(), tour = inTour(), info = st.type === 'info', pz = inPuzzles();
  S.game.load(st.fen); S.last = null;
  for (const m of st.pre || []) S.last = S.game.move(m);
  S.selected = null; S.hint = null; S.awaitNext = info; S.complete = false; S.hints = 0;
  S.focus = st.from || st.start || 'a1';
  if (pz) S.focus = SQUARES.find(q => { const x = S.game.get(q); return x && x.type === 'k' && x.color === 'w'; }) || 'a1';  // the answer is not given away
  $('lessonCard').hidden = false;
  $('lcNext').textContent = nextLabel(); $('lcNext').hidden = !info;
  $('lcHint').hidden = st.type === 'choice' || info;
  $('lcRepeat').hidden = false; $('lcRepeatText').textContent = tour ? t('les.repeatStep') : pz ? t('pz.repeat') : t('les.repeatGoal');
  $('lcExitText').textContent = tour ? t('les.skipTour') : pz ? t('pz.leave') : t('les.leave');
  setCard('goal'); $('lcBack').hidden = true; $('lessonActions').hidden = false;
  $('lcHelp').hidden = !tour;
  $('lcFeedback').hidden = true; $('lcFeedback').textContent = '';
  const n = S.lesson.steps.length;
  $('lcEyebrow').textContent = t(pz ? 'pz.eyebrow' : 'les.eyebrow', { tag: S.lesson.tag, i: S.step + 1, n });
  $('lcTitle').textContent = S.lesson.title;
  $('lcIntro').textContent = S.lesson.intro; $('lcIntro').hidden = !first;
  $('lcIntro').classList.remove('open'); $('lcMore').setAttribute('aria-expanded', 'false'); $('lcMore').textContent = t('les.showIntro'); $('lcMore').hidden = true;
  // Only offer the toggle when the intro is actually cut short on screen (it always is on phones).
  if (first) requestAnimationFrame(() => { const i = $('lcIntro'); $('lcMore').hidden = i.hidden || i.scrollHeight <= i.clientHeight + 2; });
  const goal = goalOf(st);
  $('lcGoal').textContent = goal; $('lcGoal').hidden = false;
  $('lcSteps').innerHTML = S.lesson.steps.map((_, i) => `<span class="${i <= S.step ? 'on' : ''}"></span>`).join('');
  renderChoices(st);
  render();
  announce((first ? `${S.lesson.title}. ${S.lesson.intro} ` : '') + goal, 'info', { noLive: true, short: goal, bar: t(pz ? 'pz.bar' : 'les.bar', { title: S.lesson.title, i: S.step + 1, n }) });
  focusLessonText();
}
function renderChoices(st) {
  const box = $('lcChoices');
  box.innerHTML = '';
  box.hidden = !(st.type === 'choice' || st.presets || st.settings);
  // The main action comes first when the extras below it are optional.
  if (st.presets) box.before($('lcNext')); else box.after($('lcNext'));
  if (st.presets) {
    box.innerHTML = `<p class="label" id="lcPresetL">${t('les.howPlay')}</p>`;
    const grp = document.createElement('div'); grp.className = 'modes presets'; grp.setAttribute('role', 'group'); grp.setAttribute('aria-labelledby', 'lcPresetL');
    PRESETS.forEach(p => grp.appendChild(presetButton(p)));
    box.appendChild(grp);
  }
  if (st.settings) renderTourSettings(box);
  if (st.type !== 'choice') return;
  st.choices.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn'; b.textContent = c.t;
    b.addEventListener('click', () => {
      if (S.awaitNext) return;
      if (c.ok) { b.classList.add('right'); stepPassed(t('les.correct', { why: c.why.replace(/^(Yes|Sí)\.\s*/, '') })); }
      else { b.classList.add('wrong'); setCard('error'); announce(t('les.notQuite', { why: c.why }), 'error'); }
    });
    box.appendChild(b);
  });
}
/* Moves on only when the learner chooses Next, so nobody is rushed and screen readers finish reading first.
   In the tour, focus stays where the learner is (often the board), and the message comes through the live region. */
/* The card's look follows the step: goal, error (a wrong try), success, complete. Shape changes as well as colour. */
function setCard(state) { $('lessonCard').dataset.state = state; }
function stepPassed(text) {
  S.awaitNext = true; S.hint = null; S.selected = null;
  const st = curStep();
  if (inPuzzles() && st.pid && !solved[st.pid]) { solved[st.pid] = 1; saveSolved(); renderPuzzles(); }
  $('lcFeedback').textContent = text; $('lcFeedback').hidden = false; setCard('success');
  $('lcHint').hidden = true; $('lcIntro').hidden = true; $('lcMore').hidden = true;
  $('lcNext').textContent = nextLabel();
  $('lcNext').hidden = false;
  render();
  if (inTour()) return announce(t('tour.passed', { text }), 'success', { short: text });
  announce(text, 'success', { noLive: true, bar: t(inPuzzles() ? 'pz.correctBar' : 'les.correctBar', { title: S.lesson.title, i: S.step + 1, n: S.lesson.steps.length }) });
  focusLessonText('lcFeedback');
}
function findCheck(sq) {
  if (S.awaitNext) return;
  const st = curStep();
  if (sq === st.target) { S.focus = sq; stepPassed(t('les.foundSq', { sq, why: st.why })); S.hint = sq; render(); }
  else setCard('error'), announce(t('les.wrongSq', { sq, target: st.target, dir: dirText(sq, st.target) }), 'error');
}
function tourEvent(kind) {
  if (!inTour() || S.awaitNext) return;
  const st = curStep();
  if (st.type === 'do' && st.expect === kind) stepPassed(t('les.correct', { why: st.why }));
}
const answers = st => [st.from + st.to, ...(st.alt || [])];
function lessonMove(from, to, promotion) {
  const st = curStep(), g = S.game, m = g.move({ from, to, promotion });
  if (!m) return announce(t('les.illegal'), 'error');
  S.selected = null; S.hint = null;
  if (st.typed && !S.typed) {
    g.undo(); S.focus = from; render();
    return announce(t('les.typeIt', { The: G.The(m.piece), sq: from, goal: st.goal }), 'error', { short: t('les.typeItShort', { The: G.The(m.piece), sq: from }) });
  }
  const mate = g.in_checkmate();
  const ok = st.type === 'mate' ? mate : st.type === 'check' ? g.in_check() : answers(st).includes(from + to);
  if (ok) {
    S.last = m; S.focus = to;
    requestAnimationFrame(() => animateMove(m));
    stepPassed(t('les.correctMove', { move: describeMove(m), mate: mate ? t('les.mateBang') : '', why: st.why }));
    return;
  }
  g.undo(); S.last = null; S.focus = from; render(); setCard('error');
  if (st.type === 'do') return announce(t('les.notMoving', { The: G.The(m.piece), sq: from, goal: st.goal }), 'error', { short: t('les.notMovingShort', { The: G.The(m.piece), sq: from }) });
  announce(t('les.wrongMove', { move: describeMove(m), sq: from, goal: goalOf(st) }), 'error', { short: t('les.wrongMoveShort', { sq: from }) });
}
function nextStep() {
  if (!S.lesson || !S.awaitNext) return;
  if (inTour() && isLastStep()) return finishTour(true);
  const series = seriesOf(S.lesson);
  if (S.complete) {
    const nxt = series[series.indexOf(S.lesson) + 1];
    return nxt ? (S.lesson.puzzle ? startPuzzles(nxt.id) : startLesson(nxt.id)) : exitLesson();
  }
  if (!isLastStep()) { S.step++; return loadStep(false); }
  done[S.lesson.id] = true; saveDone(); renderLessons(); renderPuzzles();
  S.complete = true;
  const pz = inPuzzles(), nxt = series[series.indexOf(S.lesson) + 1];
  $('lcEyebrow').textContent = pz ? t('pz.complete') : t('les.complete');
  $('lcGoal').hidden = true; $('lcIntro').hidden = true;
  if (pz) {
    const all = PUZZLES.reduce((a, s) => a + s.steps.length, 0), got = PUZZLES.reduce((a, s) => a + s.steps.filter(x => solved[x.pid]).length, 0);
    $('lcFeedback').textContent = t('pz.completeText', { title: S.lesson.title, count: got, total: all, next: nxt ? t('pz.nextUp', { title: nxt.title }) : t('pz.allDone') });
  } else {
    const count = LESSONS.filter(l => done[l.id]).length;
    $('lcFeedback').textContent = t('les.completeText', { title: S.lesson.title, count, total: LESSONS.length, next: nxt ? t('les.nextUp', { title: nxt.title }) : t('les.allDone') });
  }
  $('lcFeedback').hidden = false;
  $('lcSteps').innerHTML = S.lesson.steps.map(() => '<span class="on"></span>').join('');
  $('lcHint').hidden = true; $('lcRepeat').hidden = true; $('lcChoices').hidden = true; $('lessonActions').hidden = true;
  $('lcNext').textContent = nxt ? t(pz ? 'pz.nextSet' : 'les.nextLesson', { title: nxt.title }) : t(pz ? 'pz.back' : 'les.backToLessons');
  $('lcBack').textContent = t(pz ? 'pz.back' : 'les.backToLessons');
  $('lcBack').hidden = !nxt; setCard('complete');
  announce($('lcFeedback').textContent, 'success', { noLive: true });
  focusLessonText('lcFeedback');
}
function hint() {
  if (!S.lesson) return gameHint();
  if (S.awaitNext) return announce(t('les.chooseNext'), 'info');
  const st = curStep();
  if (st.type === 'choice') return announce(t('hint.readAgain', { goal: st.goal }), 'info');
  if (st.type === 'do') return announce(st.hint, 'info');
  if (st.type === 'find') {
    S.hint = st.target; render();
    const dir = dirText(S.focus, st.target);
    return announce(dir ? t('hint.findDir', { target: st.target, dir, sq: S.focus }) : t('hint.youAreOn', { sq: st.target }), 'info');
  }
  if (st.typed) return announce(t('hint.typed', { from: st.from, to: st.to }), 'info');
  // Puzzles start gently: the first hint names the piece only.
  if (inPuzzles() && !S.hints) {
    S.hints = 1;
    return announce(t('hint.puzzle', { piece: G.noun(S.game.get(st.from).type), sq: st.from }), 'info');
  }
  if (S.selected !== st.from) {
    S.hint = st.from; render();
    const dir = dirText(S.focus, st.from);
    return announce(t('hint.pickUp', { from: st.from, sq: S.focus, where: dir ? t('hint.where', { from: st.from, dir }) : t('hint.rightThere') }), 'info');
  }
  S.hint = st.to; render();
  announce(t('hint.moveTo', { to: st.to, dir: dirText(st.from, st.to), from: st.from }), 'info');
}
function leaveCourse() {
  clearPending(); cancelAsk();
  S.lesson = null; S.awaitNext = false; S.complete = false; S.hint = null; S.selected = null;
  $('lessonCard').hidden = true; $('lessonActions').hidden = true;
  if (S.saved) { S.game = S.saved.game; S.last = S.saved.last; S.flipped = S.saved.flipped; S.saved = null; }
  buildBoard();
}
function exitLesson() {
  if (inTour()) return finishTour(false);
  const pz = inPuzzles();
  leaveCourse();
  show('learn', false);
  $(pz ? 'pzH' : 'learnH').focus();
  announce(pz ? t('pz.left') : t('les.left'), 'info');
  maybeCpu();
}
function finishTour(completed) {
  settings.onboarded = true; save();
  leaveCourse();
  show('play', false);
  const back = S.tourReturn; S.tourReturn = null;
  (back && document.contains(back) ? back : cells[S.focus]).focus();
  announce(completed ? t('tour.finished') : t('tour.closed'), 'info');
  maybeCpu();
}

/* ---------- Commands ---------- */
/* "White: king e1; rook a1. Black: king h8." Used for the board description, puzzles and printed sheets. */
function piecesText(g, c) {
  const out = {};
  for (const sq of READING) { const p = g.get(sq); if (p && p.color === c) (out[p.type] = out[p.type] || []).push(sq); }
  return ['k', 'q', 'r', 'b', 'n', 'p'].filter(k => out[k]).map(k => `${out[k].length > 1 ? G.nounPl(k) : G.noun(k)} ${out[k].join(' ')}`).join('; ') || t('bd.none');
}
const positionWords = g => t('bd.pos', { White: G.Title('w'), Black: G.Title('b'), w: piecesText(g, 'w'), b: piecesText(g, 'b'), state: gameState(g).text });
function describeBoard() {
  announce(positionWords(S.game), 'info', { short: t('bd.short') });
  tourEvent('board');
}
function describeLine(squares, name) {
  const found = squares.map(sq => [sq, S.game.get(sq)]).filter(x => x[1]).map(([sq, p]) => `${sq} ${pieceName(p)}`);
  announce(found.length ? t('bd.line', { name, list: found.join(', ') }) : t('bd.lineEmpty', { name }), 'info');
}
const describeRank = r => describeLine([...FILES].map(f => f + r), t('bd.rank', { r }));
const describeFile = f => describeLine([1, 2, 3, 4, 5, 6, 7, 8].map(r => f + r), t('bd.file', { f }));
/* Play-along: the whole position rank by rank, nearest rank first, to check a real board against. */
function readPosition() {
  const ranks = mySide() === 'b' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const lines = ranks.map(r => {
    const sqs = (mySide() === 'b' ? [...FILES].reverse() : [...FILES]).map(f => f + r), found = sqs.filter(q => S.game.get(q)).map(q => `${q} ${pieceName(S.game.get(q))}`);
    return found.length ? t('bd.line', { name: t('bd.rank', { r }), list: found.join(', ') }) : t('bd.lineEmpty', { name: t('bd.rank', { r }) });
  });
  announce(`${t('pa.check')} ${lines.join(' ')} ${gameState().text}`, 'info', { short: t('pa.checkShort') });
}
function lastMove() {
  if (!S.last) return announce(t('last.none'), 'info');
  announce(t('last.move', { move: describeMove(S.last) }), 'info');
  tourEvent('last');
}
/* Which pieces of `color` bear on sq. Pins are ignored: a pinned piece still attacks. */
function attackerList(sq, color, g = S.game) {
  const tf = FILES.indexOf(sq[0]), tr = +sq[1], res = [];
  const at = (f, r) => (f >= 0 && f < 8 && r >= 1 && r <= 8) ? g.get(FILES[f] + r) : undefined;
  const push = (p, f, r) => { res.push({ p, sq: FILES[f] + r }); };
  const pawnFrom = color === 'w' ? tr - 1 : tr + 1;
  for (const f of [tf - 1, tf + 1]) { const p = at(f, pawnFrom); if (p && p.type === 'p' && p.color === color) push(p, f, pawnFrom); }
  for (const [x, y] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const p = at(tf + x, tr + y); if (p && p.type === 'n' && p.color === color) push(p, tf + x, tr + y); }
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const straight = x === 0 || y === 0;
    for (let i = 1; i < 8; i++) {
      const f = tf + x * i, r = tr + y * i, p = at(f, r);
      if (p === undefined) break;
      if (!p) continue;
      if (p.color === color && (p.type === 'q' || p.type === (straight ? 'r' : 'b') || (p.type === 'k' && i === 1))) push(p, f, r);
      break;
    }
  }
  return res;
}
const attackersOf = (sq, color) => attackerList(sq, color).map(a => t('att.item', { pc: pieceName(a.p), sq: a.sq }));
/* Pieces of `color` that could be lost: attacked, and either undefended or attacked by something cheaper. Most valuable first. */
function dangers(color, g = S.game) {
  const out = [];
  for (const sq of SQUARES) {
    const p = g.get(sq);
    if (!p || p.color !== color || p.type === 'k') continue;
    const att = attackerList(sq, other(color), g);
    if (!att.length) continue;
    const cheapest = att.reduce((a, b) => VALUE[a.p.type] <= VALUE[b.p.type] ? a : b);
    const defended = attackerList(sq, color, g).length > 0;
    if (!defended || VALUE[cheapest.p.type] < VALUE[p.type]) out.push({ sq, p, by: cheapest, defended });
  }
  return out.sort((a, b) => VALUE[b.p.type] - VALUE[a.p.type]);
}
const dangerText = d => t('dg.item', { piece: G.noun(d.p.type), sq: d.sq, the: G.the(d.by.p.type), by: d.by.sq, undef: d.defended ? '' : t('dg.undef') });
function dangerWarning(color) {
  if (!settings.warn || S.lesson) return '';
  const d = dangers(color);
  return d.length ? t('dg.careful', { text: dangerText(d[0]) }) : '';
}
function dangerReport() {
  const d = dangers(mySide());
  announce(d.length ? t('dg.list', { list: d.map(dangerText).join('; ') }) : t('dg.none'), 'info', { short: d.length ? t('dg.list', { list: d.map(x => `${G.noun(x.p.type)} ${x.sq}`).join(', ') }) : t('dg.noneShort') });
}
function attackers(sq) {
  const all = [...attackersOf(sq, 'w'), ...attackersOf(sq, 'b')];
  announce(all.length ? t('att.by', { sq, list: all.join(', ') }) : t('att.none', { sq }), 'info');
}
function listMoves(sq) {
  const p = S.game.get(sq);
  if (!p) return announce(t('lm.empty', { sq }), 'info');
  const list = listTargets(sq), when = p.color !== S.game.turn() ? t('lm.when', sv(p.color)) : '';
  announce(list ? t('lm.moves', { Pc: cap(pieceName(p)), sq, list, when }) : t('lm.none', { Pc: cap(pieceName(p)), sq, when }), 'info');
  tourEvent('moves');
}
/* The whole game in plain words, for the Moves card and the history command. */
function moveWords(m) {
  if (m.flags.includes('k')) return t('mw.castleK');
  if (m.flags.includes('q')) return t('mw.castleQ');
  return t('mw.basic', { piece: G.noun(m.piece), from: m.from, to: m.to }) + (m.captured ? t('mw.takes', { piece: G.noun(m.captured) }) : '') +
    (m.promotion ? t('mw.becomes', { piece: G.noun(m.promotion) }) : '') + (m.san.includes('#') ? t('mw.mate') : m.san.includes('+') ? t('mw.check') : '');
}
function renderMoves() {
  const box = $('moveList'), h = S.lesson ? [] : S.game.history({ verbose: true });
  $('moveCount').textContent = h.length ? plural(Math.ceil(h.length / 2), 'move') : t('mvs.none');
  box.innerHTML = '';
  for (let i = 0; i < h.length; i += 2) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="mv-n" aria-hidden="true">${i / 2 + 1}.</span><span class="mv-w">${cap(moveWords(h[i]))}</span>${h[i + 1] ? `<span class="mv-b">${cap(moveWords(h[i + 1]))}</span>` : ''}`;
    li.setAttribute('aria-label', t('mvs.item', { i: i / 2 + 1, w: moveWords(h[i]) }) + (h[i + 1] ? t('mvs.itemB', { b: moveWords(h[i + 1]) }) : ''));
    box.appendChild(li);
  }
  $('moveEmpty').hidden = h.length > 0;
}
function history() {
  const h = S.game.history({ verbose: true });
  if (!h.length) return announce(t('last.none'), 'info');
  const words = [];
  for (let i = 0; i < h.length; i += 2) words.push(t('hist.item', { i: i / 2 + 1, w: moveWords(h[i]) }) + (h[i + 1] ? t('hist.itemB', { b: moveWords(h[i + 1]) }) : ''));
  const n = plural(Math.ceil(h.length / 2), 'move');
  announce(t('hist.all', { n, list: words.join('. ') }), 'info', { short: t('hist.short', { n }) });
}
/* When a game ends: a clear result, and the two things you can do next. */
function renderGameOver() {
  const over = !S.lesson && S.game.game_over(), card = $('gameOver');
  card.hidden = !over;
  if (!over) return;
  const st = gameState(), mate = S.game.in_checkmate(), winner = other(S.game.turn());
  const me = settings.opponent === 'cpu' ? settings.side : null;
  const won = mate && me ? winner === me : null;
  card.dataset.result = won === true || (mate && won === null) ? 'won' : won === false ? 'lost' : 'draw';
  $('goTitle').textContent = won === true ? t('go.won') : won === false ? t('go.lost') : mate ? t('go.mate', sv(winner)) : t('go.draw');
  const n = plural(Math.ceil(S.game.history().length / 2), 'move');
  $('goText').textContent = mate ? (me ? t('go.mateText', { n }) : `${n}.`) : `${st.text} ${n}.`;
}
function status() {
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 }, left = { w: {}, b: {} };
  for (const sq of SQUARES) { const p = S.game.get(sq); if (p) left[p.color][p.type] = (left[p.color][p.type] || 0) + 1; }
  const lost = c => Object.keys(start).filter(k => (left[c][k] || 0) < start[k]).map(k => G.count(start[k] - (left[c][k] || 0), k)).join(', ') || t('stat.nothing');
  announce(`${gameState().text} ${S.lesson ? '' : t('stat.lost', { w: lost('w'), b: lost('b') })}`.trim(), 'info');
}
function aboutPiece(k) { const i = PIECE_INFO[k]; announce(t('about', { Piece: cap(G.noun(k)), points: i.points, how: i.how, buzz: i.buzz }), 'info', { haptic: PAT[k], forceHaptic: true }); }
function undo() {
  if (S.lesson) return loadStep(false);
  if (S.busy) return announce(t('busy'), 'info');
  const g = S.game;
  if (!g.history().length) return announce(t('undo.nothing'), 'info');
  g.undo();
  if (settings.opponent === 'cpu' && g.turn() !== settings.side && g.history().length) g.undo();
  const h = g.history({ verbose: true });
  S.last = h[h.length - 1] || null; S.selected = null; S.hint = null;
  saveGame(); render();
  announce(t('undo.done', { state: gameState().text }) + (along() ? t('pa.undo') : ''), 'info');
}
function newGame() {
  clearPending();
  const black = settings.opponent === 'cpu' && settings.side === 'b';
  S.game.reset(); S.selected = null; S.last = null; S.hint = null; S.focus = black ? 'e7' : 'e2';
  if (S.flipped !== black) { S.flipped = black; buildBoard(); }
  saveGame(); render();
  announce((settings.opponent === 'cpu' ? (black ? t('new.black') : t('new.white')) : t('new.human')) + (along() ? t('pa.newGame') : ''), 'info');
  maybeCpu();
}
const gameInProgress = () => !S.lesson && S.game.history().length > 0 && !S.game.game_over();
async function confirmReplaceGame(title, returnTo) {
  if (!gameInProgress()) return true;
  const ok = await ask({ title, body: t('conf.body'), returnTo, options: [{ label: t('conf.keep'), value: false, primary: true }, { label: t('conf.yes'), value: true }] });
  return ok === true;
}
async function requestNewGame() { if (await confirmReplaceGame(t('conf.newTitle'), $('bNew'))) newGame(); }
function flip() {
  S.flipped = !S.flipped; buildBoard();
  announce(S.flipped ? t('flip.black') : t('flip.white'), 'info');
}
/* Play-along on a real board: the app is the referee and coach, the real board is where the pieces move. */
function setAlong(on, quiet) {
  settings.playAlong = !!on;
  if (on) settings.coach = true;
  save(); syncControls(); render();
  if (quiet) return;
  if (on) announce(t('pa.on'), 'success', { short: t('pa.onShort') });
  else announce(t('pa.off'), 'info');
}
/* For braille displays: a live announcement only flashes past, so this moves focus to the message bar,
   where the last message stays as long as it is needed. */
function readBar() { banner.focus(); }
/* Command words, in English and the chosen language: English always works too. */
const said = (key, low) => TC_I18N.words(key).includes(low);
function runCommand(raw) {
  const text = raw.trim(), low = text.toLowerCase().replace(/\s+/g, ' ');
  if (said('cmd.board', low)) return describeBoard();
  if (said('cmd.last', low)) return lastMove();
  if (said('cmd.history', low)) return history();
  if (said('cmd.danger', low)) return dangerReport();
  if (said('cmd.now', low)) return contextHelp();
  if (said('cmd.status', low)) return status();
  if (said('cmd.undo', low)) return undo();
  if (said('cmd.flip', low)) return flip();
  if (said('cmd.help', low)) return announce(t('help'), 'info', { short: t('help.short') });
  if (said('cmd.hint', low)) return hint();
  if (said('cmd.eval', low)) return evaluate();
  if (said('cmd.check', low)) return readPosition();
  if (said('cmd.along', low)) return setAlong(true);
  if (said('cmd.alongOff', low)) return setAlong(false);
  if (said('cmd.again', low) || (said('cmd.repeat', low) && !S.lesson)) return repeatLast();
  if (said('cmd.read', low)) return readBar();
  if (said('cmd.stop', low)) return stopSpeech();
  if (said('cmd.speechOn', low)) return setSpeech(true);
  if (said('cmd.speechOff', low)) return setSpeech(false);
  if (said('cmd.tour', low)) return startTour($('cmdInput'));
  if (said('cmd.new', low)) return S.lesson ? exitLesson() : requestNewGame();
  if (S.lesson) {
    if (said('cmd.next', low)) return S.awaitNext ? nextStep() : announce(t('les.finishFirst'), 'info');
    if (said('cmd.repeat', low)) return repeatGoal();
    if (said('cmd.leave', low)) return exitLesson();
  }
  const word = (key, re) => new RegExp(`^(?:${TC_I18N.words(key).join('|')})\\s+(${re})$`).exec(low);
  let mm = word('cmd.moves', '[a-h][1-8]'); if (mm) return listMoves(mm[1]);
  mm = word('cmd.attacks', '[a-h][1-8]'); if (mm) return attackers(mm[1]);
  mm = word('cmd.rank', '[1-8]'); if (mm) return describeRank(mm[1]);
  mm = word('cmd.file', '[a-h]'); if (mm) return describeFile(mm[1]);
  mm = word('cmd.about', '\\S+'); if (mm) { const k = G.typeOf(mm[1]); if (k) return aboutPiece(k); }
  if (/^[a-h][1-8]$/.test(low) && S.lesson && curStep().type === 'find' && !S.awaitNext) { setFocus(low, false, true); return findCheck(low); }
  S.typed = true;
  try { return typedMove(text, low); } finally { S.typed = false; }
}
function typedMove(text, low) {
  let mm = low.match(/^([a-h][1-8])\s*(?:-|x|to|a|\s)?\s*([a-h][1-8])\s*=?([qrbn])?$/); if (mm) return tryMove(mm[1], mm[2], mm[3]);
  // Pawn moves in plain text ("e4", "exd5", "e8") and piece moves in any case ("nf3", "O-O"). In Spanish, "Cf3" too.
  const tmp = new Chess(S.game.fen());
  const san = LANG === 'es' ? G.fromLocalSan(text) : text;
  let m = tmp.move(san, { sloppy: true });
  if (!m && /^[nbrqk]/i.test(san)) m = tmp.move(san[0].toUpperCase() + san.slice(1), { sloppy: true });
  if (!m && /^(o-o(-o)?|0-0(-0)?)$/i.test(san)) m = tmp.move(san.toUpperCase().replace(/0/g, 'O'), { sloppy: true });
  if (m) return tryMove(m.from, m.to, m.promotion);
  // "e8" with no piece named: a pawn reaching the far side, so the promotion question comes up.
  if (!/=/.test(san)) { m = tmp.move(san + '=Q', { sloppy: true }); if (m) return tryMove(m.from, m.to); }
  if (!S.lesson && S.game.game_over()) return announce(t('over.type', { state: gameState().text }), 'info');
  if (/^[a-h][1-8]$/.test(low)) { setFocus(low, true, true); return announce(`${low}, ${pieceName(S.game.get(low))}.`, 'info'); }
  // A real move that the rules do not allow: the referee says which piece and why.
  if (!S.lesson || curStep().type !== 'choice') {
    const why = explainTyped(text);
    if (why) return announce(why, 'error');
  }
  announce(t('cmd.unknown', { t: text, help: t('help') }), 'error', { short: t('cmd.unknownShort', { t: text }) });
}
function repeatGoal() { const st = S.lesson && curStep(); if (st) announce(goalOf(st), 'info'); }

/* ---------- Views ---------- */
const VIEWS = ['play', 'learn', 'options', 'welcome', 'teach'];
const VIEW_HEADS = { play: 'playH', learn: 'learnH', options: 'optH', welcome: 'welH', teach: 'teachH' };
function show(v, moveFocus = true) {
  for (const id of VIEWS) $('view-' + id).hidden = id !== v;
  document.body.classList.toggle('welcoming', v === 'welcome');
  const tabFor = v === 'teach' ? 'learn' : v;
  document.querySelectorAll('nav.tabs button').forEach(b => { if (b.dataset.view === tabFor) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  document.title = `${t('view.' + v)} - ${t('app.name')}`;
  window.scrollTo(0, 0);
  S.view = v;
  if (OV.view) OV.view(v);
  if (moveFocus && !OV.on) $(VIEW_HEADS[v]).focus({ preventScroll: true });
}
document.querySelectorAll('nav.tabs button').forEach(b => {
  b.addEventListener('click', () => show(b.dataset.view));
  const gl = b.querySelector('.g');
  gl.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${PIECE_ART[gl.dataset.piece]}</svg>`;
});

/* Lessons come in units, in order. Each lesson is one large row; status has its own shape and words, not just colour. */
const UNITS = [
  ['unit.board', ['map', 'rook', 'bishop', 'queen', 'knight', 'pawn', 'king']],
  ['unit.attack', ['values', 'check', 'mate', 'tactics', 'patterns', 'safety']],
  ['unit.draws', ['draws', 'special', 'promote']],
  ['unit.first', ['opening']]
];
function rowButton({ num, title, sub, state, label, onClick }) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'row-btn';
  b.innerHTML = `<span class="row-num" aria-hidden="true">${num}</span><span class="row-main"><span class="row-title"></span><span class="row-sub"></span></span><span class="row-status ${state}" aria-hidden="true">${iconSvg(state === 'done' ? 'check' : state === 'next' ? 'next' : 'todo')}</span>`;
  b.querySelector('.row-title').textContent = title; b.querySelector('.row-sub').textContent = sub;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}
function renderLessons() {
  const box = $('lessons'), next = LESSONS.find(l => !done[l.id]), finished = LESSONS.filter(l => done[l.id]).length, all = finished === LESSONS.length;
  $('progress').textContent = all ? t('prog.all', { n: LESSONS.length }) : t('prog.some', { done: finished, n: LESSONS.length });
  $('progressBar').value = finished; $('progressBar').max = LESSONS.length;
  const cont = $('bContinue');
  cont.textContent = all ? t('prog.play') : finished ? t('prog.continue', { title: next.title }) : t('prog.start', { title: next.title });
  cont.onclick = () => all ? show('play') : startLesson(next.id);
  $('lessonsAll').hidden = !all;
  box.innerHTML = '';
  const units = UNITS.map(([name, ids]) => [t(name), ids.filter(id => LESSONS.some(l => l.id === id))]);
  const rest = LESSONS.filter(l => !units.some(u => u[1].includes(l.id))).map(l => l.id);
  if (rest.length) units.push([t('unit.more'), rest]);
  units.forEach(([name, ids], u) => {
    const sec = document.createElement('section'); sec.className = 'unit'; sec.setAttribute('aria-labelledby', 'unit-' + u);
    const doneHere = ids.filter(id => done[id]).length;
    sec.innerHTML = `<div class="unit-head"><h3 id="unit-${u}"></h3><span class="unit-count">${t('unit.count', { done: doneHere, n: ids.length })}</span></div>`;
    sec.querySelector('h3').textContent = name;
    const ol = document.createElement('ol'); ol.className = 'unit-list'; ol.start = LESSONS.findIndex(l => l.id === ids[0]) + 1;
    for (const id of ids) {
      const l = LESSONS.find(x => x.id === id), i = LESSONS.indexOf(l), isNext = next && l.id === next.id;
      const state = done[l.id] ? 'done' : isNext ? 'next' : 'todo', word = t('state.' + state), steps = plural(l.steps.length, 'step');
      const li = document.createElement('li'); li.className = 'lesson ' + state;
      li.appendChild(rowButton({ num: i + 1, title: l.title, sub: `${steps} · ${word}`, state, label: `${i + 1}. ${l.title}. ${steps}. ${word}.`, onClick: () => startLesson(l.id) }));
      ol.appendChild(li);
    }
    sec.appendChild(ol); box.appendChild(sec);
  });
}
/* Puzzle sets: one row each, with how many are solved. */
const puzzleCount = () => PUZZLES.reduce((a, s) => a + s.steps.length, 0);
const solvedCount = (set) => (set ? [set] : PUZZLES).reduce((a, s) => a + s.steps.filter(x => solved[x.pid]).length, 0);
function renderPuzzles() {
  const box = $('puzzles'); if (!box) return;
  $('pzProgress').textContent = t('pz.progress', { solved: solvedCount(), n: puzzleCount() });
  box.innerHTML = '';
  const ol = document.createElement('ol'); ol.className = 'unit-list';
  PUZZLES.forEach((set, i) => {
    const got = solvedCount(set), n = set.steps.length, state = got === n ? 'done' : got ? 'next' : 'todo';
    const sub = t('pz.rowSub', { got, n });
    const li = document.createElement('li'); li.className = 'lesson puzzle ' + state;
    li.appendChild(rowButton({ num: i + 1, title: set.title, sub, state, label: `${set.title}. ${sub}.`, onClick: () => startPuzzles(set.id) }));
    ol.appendChild(li);
  });
  box.appendChild(ol);
}
function renderFeel() {
  const box = $('feel'); box.innerHTML = '';
  if (!CAN_VIBRATE) $('feelIntro').textContent = t('feel.noVibrate');
  ['p', 'n', 'b', 'r', 'q', 'k'].forEach(k => {
    const i = PIECE_INFO[k], b = document.createElement('button'), Piece = cap(G.noun(k));
    b.type = 'button'; b.className = 'tile';
    b.innerHTML = `<span class="swatch">${pieceSvg(k, 'w')}</span><span class="tile-name">${Piece}</span><span class="tile-sub">${i.points}</span><span class="buzz" aria-hidden="true">${i.mark}</span>`;
    b.setAttribute('aria-label', t('about', { Piece, points: i.points, how: i.how, buzz: i.buzz }));
    b.addEventListener('click', () => {
      announce(t('feel.say', { Piece, points: i.points, how: i.how }) + (CAN_VIBRATE ? t('feel.vib', { buzz: i.buzz }) : ''), 'info', { haptic: PAT[k], forceHaptic: true, short: t('feel.short', { Piece, points: i.points, buzz: i.buzz }) });
    });
    box.appendChild(b);
  });
}
/* "How do you want to play?" Four main ways, plus two more specific ones. */
const PRESETS = [
  { id: 'voice', main: true, icon: 'ear', set: { speech: true, sound: true, haptics: true, explore: true, brief: false, flash: true, calm: false, contrast: false, letters: false } },
  { id: 'braille', main: true, icon: 'hand', set: { speech: false, sound: false, haptics: true, explore: true, brief: true, flash: true, calm: false, contrast: false, letters: false, captionsOpen: true } },
  { id: 'lowvision', main: true, icon: 'eye', set: { speech: false, sound: false, haptics: true, explore: false, brief: false, flash: true, calm: false, contrast: true, letters: true, coords: true, textSize: 'large' } },
  { id: 'calm', main: true, icon: 'moon', set: { speech: false, sound: false, haptics: false, explore: false, brief: true, flash: false, calm: true, contrast: false, letters: false } },
  { id: 'reader', icon: 'reader', set: { speech: false, sound: false, haptics: true, explore: false, brief: false, flash: true, calm: false, contrast: false, letters: false } },
  { id: 'deaf', icon: 'deaf', set: { speech: false, sound: false, haptics: true, explore: false, brief: false, flash: true, calm: false, contrast: false, letters: false, captionsOpen: true } }
].map(p => Object.assign(p, { label: t('pre.' + p.id + '.l'), detail: t('pre.' + p.id + '.d') }));
function applyPreset(p, quiet) {
  Object.assign(settings, p.set, { onboarded: true, mode: p.id }); save(); renderPresets();
  syncControls(); applySettings(); $('capBox').open = !!settings.captionsOpen;
  // On the first-visit screen focus moves to the confirmation, so the live region stays out of it.
  announce(t('pre.set', { label: p.label }), 'success', { forceSpeech: p.id === 'voice', noLive: !!quiet });
}
function presetButton(p) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'mode-card' + (p.main ? '' : ' minor');
  const chosen = settings.mode === p.id;
  b.innerHTML = `<span class="mode-ic">${iconSvg(p.icon)}</span><span class="mode-text"><span class="mode-title">${p.label}${chosen ? ` <span class="mode-chosen">${t('pre.chosen')}</span>` : ''}</span><span class="mode-sub">${p.detail}</span></span>`;
  b.addEventListener('click', () => applyPreset(p));
  return b;
}
function renderPresets() {
  document.querySelectorAll('.modes').forEach(box => {
    const had = box.contains(document.activeElement) ? [...box.children].indexOf(document.activeElement) : -1;
    box.innerHTML = ''; PRESETS.forEach(p => box.appendChild(presetButton(p)));
    if (had >= 0 && box.children[had]) box.children[had].focus();
  });
}
const GROUPS = ['lang', 'hear', 'see', 'touch', 'messages', 'game'];
const TEXT_SIZES = ['normal', 'large', 'xlarge', 'huge'].map(k => [k, t('ts.' + k)]);
const opt = (k, g, extra = {}) => Object.assign({ k, g, t: t('opt.' + k + '.t'), d: t('opt.' + k + '.d'), tags: t('opt.' + k + '.tags') }, extra);
const OPTS = [
  opt('lang', 'lang', { type: 'select', choices: [['auto', t('lang.auto')], ['en', 'English'], ['es', 'Español']] }),
  opt('speech', 'hear'),
  opt('voice', 'hear', { type: 'voice' }),
  opt('rate', 'hear', { type: 'range', min: 0.6, max: 1.8, step: 0.1, vt: v => t('rate.vt', { v: (+v).toFixed(1) }), show: v => `${(+v).toFixed(1)}×` }),
  opt('volume', 'hear', { type: 'range', min: 0.1, max: 1, step: 0.1, vt: v => t('vol.vt', { v: Math.round(v * 100) }), show: v => `${Math.round(v * 100)}%` }),
  opt('sound', 'hear'),
  opt('textSize', 'see', { type: 'select', choices: TEXT_SIZES }),
  opt('contrast', 'see'),
  opt('theme', 'see', { type: 'select', choices: ['auto', 'light', 'dark'].map(k => [k, t('theme.' + k)]) }),
  opt('letters', 'see'),
  opt('coords', 'see'),
  opt('hints', 'see'),
  opt('haptics', 'touch', { d: t('opt.haptics.d') + (CAN_VIBRATE ? '' : t('opt.haptics.cant')) }),
  opt('explore', 'touch'),
  opt('overlay', 'touch'),
  opt('ovTap', 'touch', { type: 'select', choices: ['auto', 'direct'].map(k => [k, t('ovTap.' + k)]) }),
  opt('brief', 'messages'),
  opt('flash', 'messages'),
  opt('calm', 'messages'),
  opt('warn', 'game'),
  opt('coach', 'game'),
  opt('playAlong', 'game'),
  opt('sqColor', 'messages'),
  opt('cpu', 'game', { type: 'select', choices: ['gentle', 'think', 'sf-club', 'sf-strong', 'sf-master'].map(k => [k, t('cpu.' + k)]) })
];
function control(o, id) {
  const v = settings[o.k];
  if (o.type === 'range') return `<span class="range"><input type="range" id="${id}" min="${o.min}" max="${o.max}" step="${o.step}" value="${v}" aria-describedby="${id}-d" aria-valuetext="${o.vt(v)}"><output for="${id}" id="${id}-o" aria-hidden="true">${o.show(v)}</output></span>`;
  if (o.type === 'select') return `<select id="${id}" aria-describedby="${id}-d">${o.choices.map(([cv, l]) => `<option value="${cv}"${v === cv ? ' selected' : ''}${cv === 'en' ? ' lang="en"' : cv === 'es' ? ' lang="es"' : ''}>${l}</option>`).join('')}</select>`;
  if (o.type === 'voice') return `<select id="${id}" aria-describedby="${id}-d" data-voice></select>`;
  return `<span class="switch"><input type="checkbox" role="switch" id="${id}" aria-describedby="${id}-d"${v ? ' checked' : ''}><span></span></span>`;
}
function wireControl(o, el) {
  el.addEventListener(o.type === 'range' ? 'input' : 'change', () => {
    const v = o.type === 'range' ? +el.value : (o.type === 'select' || o.type === 'voice') ? el.value : el.checked;
    setOpt(o.k, v);
    if (o.k === 'haptics' && v) buzz(PAT.n);
    if (o.k === 'sound' && v) tone('e4', true);
    if (o.k === 'rate' || o.k === 'volume' || o.k === 'voice') { clearTimeout(wireControl.t); wireControl.t = setTimeout(() => say(t('voice.sample'), true), 250); }
  });
}
function renderOpts() {
  const box = $('opts'); box.innerHTML = '';
  for (const gid of GROUPS) {
    const sec = document.createElement('section'); sec.className = 'opt-group card'; sec.setAttribute('aria-labelledby', 'grp-' + gid);
    sec.innerHTML = `<h3 id="grp-${gid}">${t('grp.' + gid)}</h3>`;
    const list = document.createElement('div'); list.className = 'opt-list';
    for (const o of OPTS.filter(x => x.g === gid)) {
      const id = 'opt-' + o.k, d = document.createElement('div'); d.className = 'opt';
      d.innerHTML = `<div class="opt-head"><label for="${id}">${o.t}</label>${control(o, id)}</div><p id="${id}-d">${o.d}</p><p class="tags">${t('helps', { list: o.tags.map(x => t('tag.' + x)).join(', ') })}</p>`;
      list.appendChild(d);
      wireControl(o, d.querySelector('#' + id));
    }
    sec.appendChild(list);
    if (gid === 'touch') {
      const cal = document.createElement('div'); cal.className = 'test-row';
      cal.innerHTML = `<button class="chip-btn" type="button" id="bCalibrate"><span class="ic" data-icon="grid" aria-hidden="true"></span>${t('ov.calibrate')}</button>`;
      sec.appendChild(cal);
    }
    if (gid === 'hear') {
      const tests = document.createElement('div'); tests.className = 'test-row';
      tests.innerHTML = `<button class="chip-btn" type="button" id="tVoice"><span class="ic" data-icon="speaker" aria-hidden="true"></span>${t('test.voice')}</button><button class="chip-btn" type="button" id="tTone"><span class="ic" data-icon="ear" aria-hidden="true"></span>${t('test.tones')}</button><button class="chip-btn" type="button" id="tVib"><span class="ic" data-icon="hand" aria-hidden="true"></span>${t('test.vib')}</button>`;
      sec.appendChild(tests);
    }
    box.appendChild(sec);
  }
  fillVoices(); paintIcons(box);
  $('tVib').onclick = () => {
    if (!CAN_VIBRATE) return announce(t('test.cantVib'), 'error');
    buzz(PAT.check, true); announce(t('test.vibSent'), 'info');
  };
  $('tVoice').onclick = () => {
    if (!HAS_SPEECH) return announce(t('test.noVoice'), 'error');
    say(t('test.voiceSample'), true); banner.textContent = t('test.voiceBar', { s: t('test.voiceSample') }); banner.dataset.level = 'info';
  };
  $('tTone').onclick = () => {
    ['a1', 'c3', 'e5', 'h8'].forEach((s, i) => setTimeout(() => tone(s, i % 2, true), i * 260));
    banner.textContent = t('test.toneBar'); banner.dataset.level = 'info';
  };
}
function fillVoices() {
  document.querySelectorAll('select[data-voice]').forEach(sel => {
    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    const mine = voices.filter(v => (v.lang || '').toLowerCase().startsWith(lang));
    const list = mine.length ? mine : voices;
    sel.innerHTML = `<option value="">${t('voice.default')}</option>` + list.map(v => `<option value="${v.voiceURI.replace(/"/g, '&quot;')}">${v.name.replace(/</g, '&lt;')} (${v.lang})</option>`).join('');
    sel.value = list.some(v => v.voiceURI === settings.voice) ? settings.voice : '';
    sel.disabled = !HAS_SPEECH;
  });
}
/* The tour's own small settings panel. Changes are confirmed in the message bar, Captions and speech. */
function renderTourSettings(box) {
  const wrap = document.createElement('div'); wrap.className = 'tour-settings';
  const lab = k => OPTS.find(o => o.k === k).t;
  wrap.innerHTML =
    `<div class="opt-head"><label for="ts-speech">${lab('speech')}</label>${control({ k: 'speech' }, 'ts-speech')}</div>` +
    `<div class="opt-head"><label for="ts-textSize">${lab('textSize')}</label>${control(OPTS.find(o => o.k === 'textSize'), 'ts-textSize')}</div>` +
    `<div class="opt-head"><label for="ts-contrast">${lab('contrast')}</label>${control({ k: 'contrast' }, 'ts-contrast')}</div>` +
    `<div class="opt-head"><label for="ts-rate">${lab('rate')}</label>${control(OPTS.find(o => o.k === 'rate'), 'ts-rate')}</div>`;
  wrap.querySelectorAll('[aria-describedby]').forEach(el => el.removeAttribute('aria-describedby'));
  box.appendChild(wrap);
  const confirm = { textSize: v => t('conf.textSize', { v: TEXT_SIZES.find(x => x[0] === v)[1] }), contrast: v => t(v ? 'conf.contrastOn' : 'conf.contrastOff'), rate: v => t('conf.rate', { v: (+v).toFixed(1) }) };
  for (const k of ['speech', 'textSize', 'contrast', 'rate']) {
    const el = $('ts-' + k), o = OPTS.find(x => x.k === k);
    el.addEventListener('change', () => {
      const v = o.type === 'range' ? +el.value : o.type === 'select' ? el.value : el.checked;
      setOpt(k, v);
      if (confirm[k]) announce(t('conf.happy', { msg: confirm[k](v) }), 'success', { noLive: true, short: confirm[k](v) });
      if (k === 'rate') say(t('voice.sample'), true);
    });
  }
}
function setOpt(k, v) {
  if (k === 'speech') return setSpeech(v);
  if (k === 'playAlong') return setAlong(v);
  if (k === 'overlay') { settings.overlay = !!v; save(); syncControls(); if (OV.toggled) OV.toggled(!!v); return; }
  if (k === 'lang') {
    // Every word on the page changes, so the page reloads in the new language. Your game and progress are kept.
    settings.lang = v; save();
    try { sessionStorage.setItem('tc-langchanged', '1'); } catch (e) {}
    return location.reload();
  }
  settings[k] = v; save(); applySettings(); syncControls();
}
/* Keeps every copy of a setting (Access tab, tour, header, More options) showing the same value. */
function syncControls() {
  for (const o of OPTS) for (const id of ['opt-' + o.k, 'ts-' + o.k]) {
    const el = $(id); if (!el) continue;
    const v = settings[o.k];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.dataset.voice !== undefined) el.value = voices.some(x => x.voiceURI === v) ? v : '';
    else if (String(el.value) !== String(v)) el.value = v;
    if (o.type === 'range') { el.setAttribute('aria-valuetext', o.vt(v)); const out = $(id + '-o'); if (out) out.textContent = o.show(v); }
  }
  $('paToggle').checked = !!settings.playAlong;
  const b = $('bSpeech');
  b.setAttribute('aria-pressed', settings.speech ? 'true' : 'false');
  $('bSpeechState').textContent = settings.speech ? t('state.on') : t('state.off');
  b.querySelector('.ic').dataset.icon = settings.speech ? 'speaker' : 'speakerOff'; paintIcons(b);
  $('bStop').hidden = !settings.speech;
}
function setSpeech(on) {
  settings.speech = !!on; save(); syncControls();
  if (on) announce(t('speech.on'), 'info', { noLive: true, forceSpeech: true, short: t('speech.onShort') });
  else { stopSpeech(true); announce(t('speech.off'), 'info', { noLive: true, speak: false, short: t('speech.offShort') }); }
}
function applySettings() {
  document.body.classList.toggle('contrast', settings.contrast);
  document.body.classList.toggle('letters', settings.letters);
  document.body.classList.toggle('calm', settings.calm);
  document.body.classList.toggle('explore', settings.explore);
  document.body.classList.toggle('coords-on', settings.coords);
  const root = document.documentElement;
  if (settings.theme === 'auto') root.removeAttribute('data-theme'); else root.dataset.theme = settings.theme;
  if (settings.textSize === 'normal') root.removeAttribute('data-text'); else root.dataset.text = settings.textSize;
  $('oppCpu').checked = settings.opponent === 'cpu'; $('oppHuman').checked = settings.opponent === 'human';
  $('sideW').checked = settings.side !== 'b'; $('sideB').checked = settings.side === 'b';
  $('sidePanel').hidden = settings.opponent !== 'cpu';
  render();
}

/* ---------- Explore by finger ---------- */
const explore = { active: false, dragged: false, off: false };
boardEl.addEventListener('pointerdown', e => {
  if (!settings.explore || OV.on || e.pointerType === 'mouse') return;
  explore.active = true; explore.dragged = false; explore.start = e.target.closest('.sq'); explore.off = false;
});
boardEl.addEventListener('pointermove', e => {
  if (!explore.active) return;
  const el = document.elementFromPoint(e.clientX, e.clientY), cell = el && el.closest('.sq');
  if (!cell) { if (!explore.off) { explore.off = true; buzz(PAT.edge); } return; }
  explore.off = false;
  if (cell !== explore.start) explore.dragged = true;
  if (cell.dataset.sq !== S.focus) setFocus(cell.dataset.sq, false, true);
});
const endExplore = () => { explore.active = false; setTimeout(() => { explore.dragged = false; }, 0); };
boardEl.addEventListener('pointerup', endExplore);
boardEl.addEventListener('pointercancel', endExplore);

/* ---------- Wire up ---------- */
boardEl.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  let f = FILES.indexOf(S.focus[0]), r = +S.focus[1];
  const d = S.flipped ? -1 : 1;
  if (k === 'ArrowUp') r += d; else if (k === 'ArrowDown') r -= d; else if (k === 'ArrowRight') f += d; else if (k === 'ArrowLeft') f -= d;
  else if (k === 'Home') f = S.flipped ? 7 : 0; else if (k === 'End') f = S.flipped ? 0 : 7;
  else if (k === 'Enter' || k === ' ') { e.preventDefault(); return activate(S.focus); }
  else if (k === 'Escape') {
    stopSpeech(true);
    if (askFinish) return askFinish(null, true);
    if (S.selected) { S.selected = null; render(); announce(t('sel.putDown'), 'info'); }
    return;
  } else {
    const back = e.shiftKey ? -1 : 1;
    const fn = { m: () => listMoves(S.focus), a: () => attackers(S.focus), b: describeBoard, d: describeBoard, l: lastMove, h: hint, r: () => describeRank(S.focus[1]), f: () => describeFile(S.focus[0]), s: status, n: nextStep, p: repeatLast, x: () => stopSpeech(),
      j: () => jumpPieces(mySide(), back), o: () => jumpPieces(other(mySide()), back), k: jumpKing, t: () => jumpTarget(back), '?': contextHelp, w: dangerReport, e: evaluate, v: readPosition }[k === '?' ? k : k.toLowerCase()];
    if (fn) { e.preventDefault(); fn(); }
    return;
  }
  e.preventDefault();
  if (f < 0 || f > 7 || r < 1 || r > 8) { buzz(PAT.edge); return announce(t('edge'), 'info'); }
  setFocus(FILES[f] + r, true, true);
});
boardEl.addEventListener('focusin', e => { const c = e.target.closest('.sq'); if (c && c.dataset.sq !== S.focus) setFocus(c.dataset.sq, false, false); });
$('skipBoard').addEventListener('click', e => { e.preventDefault(); if (!settings.onboarded) { settings.onboarded = true; save(); } show('play', false); cells[S.focus].focus(); });
$('skipMain').addEventListener('click', e => { e.preventDefault(); $('main').focus(); });
$('cmdForm').addEventListener('submit', e => { e.preventDefault(); const v = $('cmdInput').value; if (!v.trim()) return; $('cmdInput').value = ''; runCommand(v); });
$('bDescribe').onclick = describeBoard; $('bLast').onclick = lastMove; $('bUndo').onclick = undo;
$('bFlip').onclick = flip;
$('bNew').onclick = requestNewGame;
$('bRepeat').onclick = repeatLast;
$('goNew').onclick = () => { newGame(); cells[S.focus].focus(); };
$('goReview').onclick = () => { $('movesBox').open = true; $('moveList').focus(); $('movesBox').scrollIntoView({ block: 'nearest' }); };
$('bStop').onclick = () => stopSpeech();
$('bSpeech').onclick = () => setSpeech(!settings.speech);
$('bTour').onclick = () => startTour($('bTour'));
$('paToggle').addEventListener('change', () => setAlong($('paToggle').checked));
$('paCheck').onclick = readPosition;
$('paOff').onclick = () => { setAlong(false); $('bMore').focus(); };
document.querySelectorAll('input[name=opp]').forEach(r => r.addEventListener('change', async () => {
  const value = r.value;
  applySettings();  // keep the old choice showing until the switch is confirmed
  if (!await confirmReplaceGame(t('conf.opp'), r)) return;
  settings.opponent = value; save(); applySettings(); newGame();
}));
document.querySelectorAll('input[name=side]').forEach(r => r.addEventListener('change', async () => {
  const value = r.value;
  applySettings();
  if (!await confirmReplaceGame(t('conf.side', { color: G.Title(value) }), r)) return;
  settings.side = value; save(); applySettings(); newGame();
}));
$('lcHint').onclick = hint; $('lcRepeat').onclick = repeatGoal;
$('lcExit').onclick = exitLesson; $('lcNext').onclick = nextStep; $('lcBack').onclick = exitLesson;
$('lcMore').onclick = () => {
  const open = $('lcIntro').classList.toggle('open');
  $('lcMore').setAttribute('aria-expanded', open ? 'true' : 'false'); $('lcMore').textContent = open ? t('les.hideIntro') : t('les.showIntro');
};
/* More options: a tray that opens in place. Esc or Close shuts it and puts focus back on More. */
function setMore(open, restore) {
  $('moreOpts').hidden = !open; $('bMore').setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) { $('moreOpts').focus({ preventScroll: true }); $('moreOpts').scrollIntoView({ block: 'nearest' }); }
  else if (restore) $('bMore').focus();
}
$('bMore').onclick = () => setMore($('moreOpts').hidden);
$('bMoreClose').onclick = () => setMore(false, true);
$('moreOpts').addEventListener('keydown', e => { if (e.key === 'Escape' && !askFinish) { e.preventDefault(); setMore(false, true); } });
$('capBox').open = !!settings.captionsOpen;
$('capBox').addEventListener('toggle', () => { if (settings.captionsOpen !== $('capBox').open) { settings.captionsOpen = $('capBox').open; save(); } });
$('lcHelpBody').innerHTML = $('speechHelpBody').innerHTML;
$('bTeach').onclick = () => show('teach');
$('teachBack').onclick = () => { show('learn', false); $('bTeach').focus(); };
$('welLang').onclick = () => setOpt('lang', LANG === 'es' ? 'en' : 'es');
$('welLangText').lang = LANG === 'es' ? 'en' : 'es';

function restoreGame() {
  let pgn = null;
  try { pgn = localStorage.getItem('tpc-game'); } catch (e) {}
  if (!pgn) return false;
  const g = new Chess();
  if (!g.load_pgn(pgn) || !g.history().length) return false;
  const h = g.history({ verbose: true });
  S.game = g; S.last = h[h.length - 1];
  return true;
}

/* The message bar sticks to the top, so anything scrolled into view keeps clear of it. */
if ('ResizeObserver' in window) new ResizeObserver(([e]) => document.documentElement.style.setProperty('--bar-h', Math.ceil(e.contentRect.height) + 'px')).observe(document.querySelector('.banner-bar'));

/* For js/class.js (teacher mode, class codes and printable sheets), which builds on the same course and words. */
window.TC = { t, G, LANG, LESSONS, PUZZLES, done, solved, onChange, announce, show, startLesson, startPuzzles, iconSvg, paintIcons,
  positionWords, describeMove, cap, plural, settings, save, puzzleCount, solvedCount, Chess, START, $,
  OV, S, cells, boardEl, banner, setFocus, activate, render, undo, describeBoard, buzz, tone, PAT, pieceName, FILES, SQUARES };

TC_I18N.applyStatic(document);
const resumed = restoreGame();
if (settings.opponent === 'cpu' && settings.side === 'b') { S.flipped = true; if (!resumed) S.focus = 'e7'; }
buildBoard(); renderLessons(); renderPuzzles(); renderFeel(); renderPresets(); renderOpts(); applySettings(); paintIcons(); syncControls();
if (HAS_SPEECH) { loadVoices(); try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) {} }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
let langNote = '';
try { if (sessionStorage.getItem('tc-langchanged')) { sessionStorage.removeItem('tc-langchanged'); langNote = t('lang.changed') + ' '; } } catch (e) {}
if (resumed) {
  const st = gameState();
  banner.textContent = langNote + t('wel.back', { state: st.text });
  logAdd(t('wel.backLog', { move: describeMove(S.last), state: st.text }), 'info');
} else {
  const black = settings.opponent === 'cpu' && settings.side === 'b';
  banner.textContent = langNote + (black ? t('wel.black') : t('wel.white'));
  logAdd(t('wel.log', { msg: banner.textContent }), 'info');
}
if (settings.playAlong && LEVELS[settings.cpu]) TCEngine.warm();
maybeCpu();
/* First visit: one question, then an offer of the tour. Nothing here is a pop-up, and Skip is always there. */
function startWelcome() {
  $('welPick').hidden = false; $('welDone').hidden = true;
  const box = $('welModes'); box.innerHTML = '';
  PRESETS.forEach(p => { const b = presetButton(p); b.onclick = () => chooseWelcome(p); box.appendChild(b); });
  show('welcome');
  banner.textContent = t('wel.first'); banner.dataset.level = 'info';
}
function chooseWelcome(p) {
  applyPreset(p, true);
  $('welPick').hidden = true; $('welDone').hidden = false;
  $('welDoneH').textContent = t('wel.set', { label: p.label });
  $('welDoneText').textContent = t('wel.setText', { detail: p.detail });
  $('welDoneH').focus();
}
function leaveWelcome(tour) {
  settings.onboarded = true; save();
  if (tour) return startTour(null);
  show('play', false); cells[S.focus].focus();
  announce(t('wel.go'), 'info', { short: t('wel.goShort') });
}
$('welSkip').onclick = () => leaveWelcome(false);
$('welTour').onclick = () => leaveWelcome(true);
$('welPlay').onclick = () => leaveWelcome(false);
if (!settings.onboarded) startWelcome();
})();
