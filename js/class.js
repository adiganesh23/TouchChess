/* Teacher mode, class codes and printable sheets.
   No accounts and no server. A teacher picks lessons and puzzles, and gets a short class code. Students type
   the code (or open the link), and later make a progress code that they hand back. The teacher's list of
   students lives only on the teacher's device. Codes hold no names: only which items are assigned or done,
   how many puzzles are solved, and the day the code was made. */
(function () {
const { t, G, LESSONS, PUZZLES, done, solved, announce, show, startLesson, startPuzzles, paintIcons, positionWords, describeMove, cap, Chess, $ } = TC;

/* Everything a code can name, in a fixed order. Append only: never reorder or remove, or old codes change meaning. */
const ITEMS = ['map', 'rook', 'bishop', 'queen', 'knight', 'pawn', 'king', 'values', 'check', 'mate', 'tactics', 'draws', 'special', 'opening',
  'patterns', 'safety', 'promote', 'pz-mate', 'pz-win', 'pz-mixed'];
const MASK_BYTES = 5;
const course = id => LESSONS.find(l => l.id === id) || PUZZLES.find(p => p.id === id);
const isDone = id => !!done[id];

/* ---------- Codes: bytes in Crockford base 32 (no I, L, O or U), plus one check character ---------- */
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function encode(bytes) {
  let bits = '', out = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  while (bits.length % 5) bits += '0';
  for (let i = 0; i < bits.length; i += 5) out += ALPHA[parseInt(bits.slice(i, i + 5), 2)];
  let sum = 0; for (let i = 0; i < out.length; i++) sum += ALPHA.indexOf(out[i]) * (i + 1);
  return out + ALPHA[sum % 32];
}
function decode(text, n) {
  const s = String(text || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (!s || [...s].some(c => !ALPHA.includes(c))) return null;
  const body = s.slice(0, -1), check = s.slice(-1);
  let sum = 0; for (let i = 0; i < body.length; i++) sum += ALPHA.indexOf(body[i]) * (i + 1);
  if (ALPHA[sum % 32] !== check || body.length !== Math.ceil(n * 8 / 5)) return null;
  let bits = ''; for (const c of body) bits += ALPHA.indexOf(c).toString(2).padStart(5, '0');
  const bytes = []; for (let i = 0; i < n; i++) bytes.push(parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  return bytes;
}
const group = s => s.replace(/(.{4})(?=.)/g, '$1-');
const maskOf = ids => { const m = new Array(MASK_BYTES).fill(0); ids.forEach(id => { const i = ITEMS.indexOf(id); if (i >= 0) m[i >> 3] |= 1 << (i & 7); }); return m; };
const idsOf = m => ITEMS.filter((id, i) => m[i >> 3] & (1 << (i & 7)));
const ASSIGN = 0xA1, PROGRESS = 0xB1, ASSIGN_LEN = 2 + MASK_BYTES, PROGRESS_LEN = 5 + MASK_BYTES;
const assignId = bytes => bytes.reduce((a, b, i) => (a * 31 + b + i) & 0xff, 7);
const EPOCH = Date.UTC(2026, 0, 1), dayNow = () => Math.max(0, Math.floor((Date.now() - EPOCH) / 864e5));
const dayText = d => new Date(EPOCH + d * 864e5).toLocaleDateString(TC.LANG, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function makeAssign(ids, puzzles) { return encode([ASSIGN, ...maskOf(ids), Math.min(255, puzzles | 0)]); }
function readAssign(code) {
  const b = decode(code, ASSIGN_LEN);
  if (!b || b[0] !== ASSIGN) return null;
  return { items: idsOf(b.slice(1, 1 + MASK_BYTES)).filter(course), puzzles: b[1 + MASK_BYTES], id: assignId(b), code: group(encode(b)) };
}
function makeProgress(assign) {
  const doneIds = ITEMS.filter(isDone), day = dayNow(), aid = assign ? assign.id : 0;
  return encode([PROGRESS, aid, ...maskOf(doneIds), Math.min(255, TC.solvedCount()), day >> 8, day & 0xff]);
}
function readProgress(code) {
  const b = decode(code, PROGRESS_LEN);
  if (!b || b[0] !== PROGRESS) return null;
  return { aid: b[1], done: idsOf(b.slice(2, 2 + MASK_BYTES)), puzzles: b[2 + MASK_BYTES], day: (b[3 + MASK_BYTES] << 8) | b[4 + MASK_BYTES] };
}
/* Read a code aloud one character at a time: "K, 7, M, 2, dash, ..." */
const spell = code => [...code].map(c => c === '-' ? t('cl.dash') : c).join(', ');

function readStore(key) { try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
function writeStore(key, v) { try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
function copy(text, input) {
  const ok = () => announce(t('cl.copied'), 'success'), fail = () => { if (input) { input.focus(); input.select(); } announce(t('cl.copyFail'), 'info'); };
  try { navigator.clipboard.writeText(text).then(ok, fail); } catch (e) { fail(); }
}
const linkFor = code => `${location.origin}${location.pathname}#join=${code.replace(/-/g, '')}`;
const titleOf = id => course(id) ? course(id).title : id;

/* ---------- The student's side: the assignment card on the Learn tab ---------- */
let mine = readStore('tc-class');
function join(code, quiet) {
  const a = readAssign(code);
  if (!a) {
    $('joinMsg').textContent = t('cl.badCode'); $('joinMsg').hidden = false;
    return announce(t('cl.badCode'), 'error');
  }
  mine = a; writeStore('tc-class', { code: a.code });
  renderClass();
  if (!quiet) { $('classH').focus(); announce(t('cl.joined', { n: a.items.length }), 'success'); }
  return a;
}
function renderClass() {
  const box = $('classBody'); if (!box) return;
  if (mine && mine.code && !mine.items) mine = readAssign(mine.code);
  $('classH').textContent = mine ? t('cl.yours') : t('cl.title');
  box.innerHTML = '';
  if (!mine) {
    box.innerHTML = `<p class="hint-text" id="joinHelp"></p>
      <form class="cmd" id="joinForm" autocomplete="off"><label class="sr" for="joinCode"></label>
      <input id="joinCode" type="text" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-describedby="joinHelp joinMsg">
      <button class="btn primary" type="submit"></button></form><p class="form-msg" id="joinMsg" hidden></p>`;
    $('joinHelp').textContent = t('cl.joinHelp'); box.querySelector('label').textContent = t('cl.codeLabel');
    $('joinCode').placeholder = 'XXXX-XXXX-XXXXX'; box.querySelector('button').textContent = t('cl.join');
    $('joinForm').onsubmit = e => { e.preventDefault(); join($('joinCode').value); };
    return;
  }
  const items = mine.items, got = items.filter(isDone).length, pz = TC.solvedCount();
  const sum = document.createElement('p'); sum.className = 'progress-text'; sum.id = 'classSum';
  sum.textContent = t('cl.summary', { done: got, n: items.length }) + (mine.puzzles ? ' ' + t('cl.puzzleGoal', { got: Math.min(pz, mine.puzzles), n: mine.puzzles }) : '');
  box.appendChild(sum);
  const ol = document.createElement('ol'); ol.className = 'unit-list class-list';
  items.forEach((id, i) => {
    const c = course(id), state = isDone(id) ? 'done' : 'todo', word = t('state.' + state);
    const li = document.createElement('li'); li.className = 'lesson ' + state;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'row-btn';
    b.innerHTML = `<span class="row-num" aria-hidden="true">${i + 1}</span><span class="row-main"><span class="row-title"></span><span class="row-sub"></span></span><span class="row-status ${state}" aria-hidden="true">${TC.iconSvg(state === 'done' ? 'check' : 'todo')}</span>`;
    b.querySelector('.row-title').textContent = c.title; b.querySelector('.row-sub').textContent = `${c.puzzle ? t('cl.kindPuzzles') : t('cl.kindLesson')} · ${word}`;
    b.setAttribute('aria-label', `${i + 1}. ${c.title}. ${c.puzzle ? t('cl.kindPuzzles') : t('cl.kindLesson')}. ${word}.`);
    b.onclick = () => c.puzzle ? startPuzzles(id) : startLesson(id);
    li.appendChild(b); ol.appendChild(li);
  });
  box.appendChild(ol);
  const act = document.createElement('div'); act.className = 'test-row';
  act.innerHTML = `<button class="btn primary" type="button" id="bMyCode"></button><button class="link-btn" type="button" id="bLeaveClass"></button>`;
  box.appendChild(act);
  $('bMyCode').textContent = t('cl.makeProgress'); $('bLeaveClass').textContent = t('cl.leave');
  const out = document.createElement('div'); out.className = 'code-out'; out.id = 'myCodeOut'; out.hidden = true;
  out.innerHTML = `<p class="label" id="myCodeL"></p><p class="code" id="myCode" tabindex="-1" aria-labelledby="myCodeL myCode"></p><p class="hint-text" id="myCodeHelp"></p>
    <div class="test-row"><button class="chip-btn" type="button" id="bCopyMine"><span class="ic" data-icon="copy" aria-hidden="true"></span><span></span></button><button class="chip-btn" type="button" id="bSpellMine"><span class="ic" data-icon="ear" aria-hidden="true"></span><span></span></button></div>`;
  box.appendChild(out);
  $('myCodeL').textContent = t('cl.progressLabel'); $('myCodeHelp').textContent = t('cl.progressHelp');
  $('bCopyMine').lastChild.textContent = t('cl.copy'); $('bSpellMine').lastChild.textContent = t('cl.spellBtn');
  paintIcons(box);
  $('bMyCode').onclick = () => {
    const code = group(makeProgress(mine));
    $('myCode').textContent = code; out.hidden = false; $('myCode').focus();
    announce(t('cl.progressMade', { code }), 'success', { noLive: true });
  };
  $('bCopyMine').onclick = () => copy($('myCode').textContent);
  $('bSpellMine').onclick = () => announce(spell($('myCode').textContent), 'info');
  $('bLeaveClass').onclick = () => { mine = null; writeStore('tc-class', null); renderClass(); $('classH').focus(); announce(t('cl.left'), 'info'); };
}

/* ---------- The teacher's side ---------- */
const teacher = Object.assign({ assign: null, students: [] }, readStore('tc-teacher') || {});
const saveTeacher = () => writeStore('tc-teacher', teacher);
function renderTeach() {
  const pick = $('tPick'); if (!pick) return;
  const chosen = teacher.assign ? (readAssign(teacher.assign) || { items: [] }).items : [];
  pick.innerHTML = '';
  const groups = [[t('cl.lessons'), LESSONS], [t('cl.puzzleSets'), PUZZLES]];
  groups.forEach(([name, list], gi) => {
    const fs = document.createElement('fieldset'); fs.className = 'pick-group';
    fs.innerHTML = `<legend></legend>`; fs.querySelector('legend').textContent = name;
    list.forEach(c => {
      const id = 'tp-' + c.id, lab = document.createElement('label'); lab.className = 'pick';
      lab.innerHTML = `<input type="checkbox" id="${id}" value="${c.id}"${chosen.includes(c.id) ? ' checked' : ''}><span></span>`;
      lab.querySelector('span').textContent = c.title;
      fs.appendChild(lab);
    });
    pick.appendChild(fs);
  });
  if (teacher.assign) showAssign(teacher.assign, false);
  renderRoster();
}
function showAssign(code, focus) {
  const a = readAssign(code); if (!a) return;
  $('tOut').hidden = false;
  $('tCode').textContent = a.code;
  $('tLink').value = linkFor(a.code);
  $('tSummary').textContent = t('cl.assignSummary', { list: a.items.map(titleOf).join(', ') || t('cl.nothing'), n: a.puzzles });
  if (a.puzzles) $('tPuzzles').value = String(a.puzzles);
  if (focus) $('tCode').focus();
}
function makeClassCode() {
  const ids = [...document.querySelectorAll('#tPick input:checked')].map(i => i.value), n = +$('tPuzzles').value;
  if (!ids.length && !n) { $('tMsg').textContent = t('cl.pickSome'); $('tMsg').hidden = false; return announce(t('cl.pickSome'), 'error'); }
  $('tMsg').hidden = true;
  teacher.assign = group(makeAssign(ids, n)); saveTeacher();
  showAssign(teacher.assign, true);
  announce(t('cl.assignMade', { code: teacher.assign }), 'success', { noLive: true });
  renderRoster();
}
function addStudent() {
  const name = $('tName').value.trim(), code = $('tStudentCode').value, p = readProgress(code);
  const msg = $('tAddMsg');
  if (!name) { msg.textContent = t('cl.needName'); msg.hidden = false; $('tName').focus(); return announce(t('cl.needName'), 'error'); }
  if (!p) { msg.textContent = t('cl.badProgress'); msg.hidden = false; $('tStudentCode').focus(); return announce(t('cl.badProgress'), 'error'); }
  msg.hidden = true;
  const clean = group(encode(decode(code, PROGRESS_LEN)));
  const old = teacher.students.find(s => s.name.toLowerCase() === name.toLowerCase());
  if (old) old.code = clean; else teacher.students.push({ name, code: clean });
  saveTeacher(); renderRoster();
  $('tName').value = ''; $('tStudentCode').value = ''; $('tName').focus();
  announce(t(old ? 'cl.updated' : 'cl.added', { name, row: rowWords(name, p) }), 'success');
}
function rowFacts(p) {
  const a = teacher.assign && readAssign(teacher.assign), items = a ? a.items : ITEMS.filter(course);
  return { got: items.filter(id => p.done.includes(id)).length, n: items.length, puzzles: p.puzzles, goal: a ? a.puzzles : 0, day: dayText(p.day), other: !!a && p.aid !== a.id && p.aid !== 0, missing: items.filter(id => !p.done.includes(id)) };
}
const rowWords = (name, p) => { const f = rowFacts(p); return t('cl.rowWords', { name, got: f.got, n: f.n, puzzles: f.puzzles, day: f.day }); };
function renderRoster() {
  const body = $('tRoster'); if (!body) return;
  body.innerHTML = '';
  $('tEmpty').hidden = teacher.students.length > 0; $('tTableWrap').hidden = !teacher.students.length; $('tCsv').hidden = !teacher.students.length;
  teacher.students.forEach((s, i) => {
    const p = readProgress(s.code); if (!p) return;
    const f = rowFacts(p), tr = document.createElement('tr');
    tr.innerHTML = '<th scope="row"></th><td></td><td></td><td></td><td></td><td><button class="link-btn" type="button"></button></td>';
    const c = tr.children;
    c[0].textContent = s.name;
    c[1].textContent = t('cl.cellDone', { got: f.got, n: f.n }) + (f.other ? ' ' + t('cl.otherAssign') : '');
    c[2].textContent = f.missing.length ? f.missing.map(titleOf).join(', ') : t('cl.none');
    c[3].textContent = f.goal ? t('cl.cellPuzzles', { got: f.puzzles, n: f.goal }) : String(f.puzzles);
    c[4].textContent = f.day;
    const rm = c[5].firstChild; rm.textContent = t('cl.remove'); rm.setAttribute('aria-label', t('cl.removeName', { name: s.name }));
    rm.onclick = () => { teacher.students.splice(i, 1); saveTeacher(); renderRoster(); $('tName').focus(); announce(t('cl.removed', { name: s.name }), 'info'); };
    body.appendChild(tr);
  });
}
function csv() {
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [[t('cl.colStudent'), t('cl.colDone'), t('cl.colMissing'), t('cl.colPuzzles'), t('cl.colDate'), t('cl.colCode')]];
  teacher.students.forEach(s => { const p = readProgress(s.code); if (!p) return; const f = rowFacts(p); rows.push([s.name, `${f.got}/${f.n}`, f.missing.map(titleOf).join('; '), f.puzzles, f.day, s.code]); });
  download('touchchess-progress.csv', '﻿' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv');
  announce(t('cl.csvDone'), 'success');
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- Printable sheets: braille-ready text and large print ----------
   The text file is laid out for braille: 40 characters a line, 25 lines a page, a form feed between pages,
   plain characters only. It is not translated into braille here: open it in Duxbury, BrailleBlaster or your
   embosser's software, which turns it into contracted (UEB) braille. */
function stepParts(c, st, i) {
  const g = new Chess(); if (st.fen) g.load(st.fen);
  for (const m of st.pre || []) g.move(m);
  const head = t(c.puzzle ? 'sh.puzzle' : 'sh.step', { i: i + 1 });
  const body = [];
  if (st.type !== 'info' && st.fen) body.push(positionWords(g));
  body.push(st.goal);
  if (st.choices) st.choices.forEach((ch, j) => body.push(`${'abcd'[j]}) ${ch.t}`));
  let answer = '';
  if (st.type === 'find') answer = `${st.target}. ${st.why || ''}`;
  else if (st.type === 'choice') { const j = st.choices.findIndex(ch => ch.ok); answer = `${'abcd'[j]}) ${st.choices[j].t}. ${st.choices[j].why}`; }
  else if (st.type === 'do' || st.type === 'info') answer = st.why || '';
  else if (st.from) { const m = g.move({ from: st.from, to: st.to, promotion: 'q' }); answer = `${m ? describeMove(m) : st.from + ' ' + st.to} ${st.why || ''}`; }
  return { head, body, answer: answer.trim() };
}
function plain(s) { return String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/·/g, '-').replace(/×/g, 'x').replace(/ /g, ' '); }
function wrap(text, width = 40) {
  const out = []; let line = '';
  for (let w of plain(text).split(/\s+/).filter(Boolean)) {
    while (w.length > width) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, width)); w = w.slice(width); }
    if (!line) line = w; else if (line.length + 1 + w.length <= width) line += ' ' + w; else { out.push(line); line = w; }
  }
  if (line) out.push(line);
  return out;
}
function sheetText(c) {
  const lines = [], para = s => { lines.push(...wrap(s)); lines.push(''); };
  para(t('app.name')); para(c.title); para(c.intro);
  const parts = c.steps.map((st, i) => stepParts(c, st, i));
  parts.forEach(p => { para(p.head); p.body.forEach(para); });
  const pages = [], answers = [];
  answers.push(...wrap(t('sh.answers')), '');
  parts.forEach(p => { answers.push(...wrap(`${p.head}: ${p.answer}`)); answers.push(''); });
  const paginate = ls => { for (let i = 0; i < ls.length; i += 25) pages.push(ls.slice(i, i + 25).join('\r\n')); };
  paginate(lines); paginate(answers);  // the answers start on a page of their own
  return pages.join('\r\n\f');
}
function printSheet(c) {
  const area = $('printArea'), parts = c.steps.map((st, i) => stepParts(c, st, i));
  area.innerHTML = '';
  const h = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; area.appendChild(e); return e; };
  h('p', t('app.name'), 'print-brand'); h('h1', c.title); h('p', c.intro);
  parts.forEach(p => { h('h2', p.head); p.body.forEach(b => h('p', b)); });
  h('h2', t('sh.answers'), 'print-break');
  parts.forEach(p => h('p', `${p.head}: ${p.answer}`));
  document.body.classList.add('print-sheet');
  const end = () => { document.body.classList.remove('print-sheet'); removeEventListener('afterprint', end); };
  addEventListener('afterprint', end);
  try { window.print(); } catch (e) {}
  announce(t('sh.printing', { title: c.title }), 'info');
}
function renderSheets() {
  const sel = $('shPick'); if (!sel) return;
  sel.innerHTML = '';
  [[t('cl.lessons'), LESSONS], [t('cl.puzzleSets'), PUZZLES]].forEach(([name, list]) => {
    const og = document.createElement('optgroup'); og.label = name;
    list.forEach(c => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.title; og.appendChild(o); });
    sel.appendChild(og);
  });
  $('shText').onclick = () => { const c = course(sel.value); download(`touchchess-${c.id}${TC.LANG === 'en' ? '' : '-' + TC.LANG}.txt`, (TC.LANG === 'en' ? '' : '﻿') + sheetText(c), 'text/plain'); announce(t('sh.downloaded', { title: c.title }), 'success'); };
  $('shPrint').onclick = () => printSheet(course(sel.value));
}

/* ---------- Wiring ---------- */
$('tMake').onclick = makeClassCode;
$('tCopyCode').onclick = () => copy($('tCode').textContent);
$('tCopyLink').onclick = () => copy($('tLink').value, $('tLink'));
$('tSpell').onclick = () => announce(spell($('tCode').textContent), 'info');
$('tAddForm').onsubmit = e => { e.preventDefault(); addStudent(); };
$('tCsv').onclick = csv;
TC.onChange.push(renderClass);
renderClass(); renderTeach(); renderSheets();
/* Links: #join=CODE joins a class, #teach opens teacher mode. */
function route() {
  const h = decodeURIComponent(location.hash || '');
  const m = /^#join=([0-9A-Za-z-]+)$/.exec(h);
  if (m) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (join(m[1], true)) { show('learn', false); $('classH').focus(); announce(t('cl.joined', { n: mine.items.length }), 'success'); }
  } else if (h === '#teach') show('teach');
}
route();
addEventListener('hashchange', route);
window.TC.codes = { makeAssign, readAssign, makeProgress, readProgress, sheetText, group, ITEMS };
})();
