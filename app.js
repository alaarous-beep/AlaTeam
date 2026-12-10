/* SwimCoach Pro v1.3 */
const GROUPS = ['Team Performance', 'High Performance'];
const EVENTS = ['50 Free', '100 Free', '200 Free', '400 Free', '800 Free', '1500 Free',
  '50 Back', '100 Back', '200 Back', '50 Breast', '100 Breast', '200 Breast',
  '50 Fly', '100 Fly', '200 Fly', '200 IM', '400 IM'];

const $ = id => document.getElementById(id);
const today = () => new Date().toISOString().slice(0, 10);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const msg = s => {
  const t = $('toast');
  t.textContent = s;
  t.style.display = 'block';
  setTimeout(() => (t.style.display = 'none'), 2200);
};
const isSplit = r => String(r.event || '').startsWith('Training split');

/* ---------- data ---------- */
const emptyDb = () => ({ swimmers: [], workouts: [], results: [], attendance: {} });

// Old Beginner/Junior groups become Team Performance; Elite groups become High Performance.
function normGroup(g) {
  if (GROUPS.includes(g)) return g;
  return /elite|high/i.test(g || '') ? GROUPS[1] : GROUPS[0];
}

function migrate(x) {
  x = x && typeof x === 'object' ? x : {};
  const d = emptyDb();
  d.swimmers = Array.isArray(x.swimmers) ? x.swimmers : [];
  d.workouts = Array.isArray(x.workouts) ? x.workouts : [];
  d.results = Array.isArray(x.results) ? x.results : [];
  d.attendance = x.attendance && typeof x.attendance === 'object' ? x.attendance : {};
  d.swimmers.forEach(s => { s.group = normGroup(s.group || s.level); delete s.level; });
  d.workouts.forEach(w => { w.group = normGroup(w.group); });
  return d;
}

let db;
try { db = migrate(JSON.parse(localStorage.scp11)); } catch (e) { db = emptyDb(); }
let sets = [];
const timers = Array.from({ length: 6 }, () => ({ on: false, start: 0, elapsed: 0, marks: [], name: '', event: EVENTS[0] }));

const persist = () => { try { localStorage.scp11 = JSON.stringify(db); } catch (e) { msg('Could not save data on this device'); } };
const save = () => { persist(); render(); };

/* ---------- time helpers ---------- */
// Accepts 32.45, 1:05.20, 00:32.45, 8:30.12 -> hundredths of a second (NaN if invalid)
function ms(t) {
  const m = /^\s*(?:(\d+):)?(\d+)(?:[.,](\d{1,2}))?\s*$/.exec(String(t));
  if (!m) return NaN;
  const cs = m[3] ? +(m[3] + '0').slice(0, 2) : 0;
  return ((+(m[1] || 0)) * 60 + (+m[2])) * 100 + cs;
}
const pad = n => String(n).padStart(2, '0');
const fmtCs = c => `${pad(Math.floor(c / 6000))}:${pad(Math.floor(c / 100) % 60)}.${pad(c % 100)}`;
const fmt = millis => fmtCs(Math.floor(millis / 10));

/* ---------- UI helpers ---------- */
function fillSelect(id, items, allLabel) {
  const el = $(id);
  el.innerHTML = (allLabel ? `<option value="">${allLabel}</option>` : '') +
    items.map(i => `<option>${esc(i)}</option>`).join('');
}
const groupOf = r => {
  const s = db.swimmers.find(x => x.id === r.sid) || db.swimmers.find(x => x.name === r.name);
  return s ? s.group : '';
};

function go(p) {
  document.querySelectorAll('.page').forEach(x => x.classList.toggle('show', x.id === p));
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('sel', x.dataset.page === p));
}
document.querySelectorAll('nav button').forEach(b => (b.onclick = () => go(b.dataset.page)));
document.querySelectorAll('[data-go]').forEach(b => (b.onclick = () => go(b.dataset.go)));

fillSelect('sgroup', GROUPS);
fillSelect('wgroup', GROUPS);
fillSelect('sfilter', GROUPS, 'All groups');
fillSelect('rfilter', GROUPS, 'All groups');
fillSelect('agroup', GROUPS, 'All groups');
fillSelect('event', EVENTS);

/* ---------- render ---------- */
function render() {
  const real = db.results.filter(r => !isSplit(r));
  const count = g => db.swimmers.filter(s => s.group === g).length;
  $('stats').innerHTML = [['Swimmers', db.swimmers.length], [GROUPS[0], count(GROUPS[0])],
    [GROUPS[1], count(GROUPS[1])], ['Results', real.length], ['Workouts', db.workouts.length]]
    .map(x => `<div class="stat">${esc(x[0])}<b>${x[1]}</b></div>`).join('');

  const sf = $('sfilter').value;
  $('swimmerlist').innerHTML = db.swimmers.filter(s => !sf || s.group === sf).map(s =>
    `<div class="card"><b>${esc(s.name)}</b><p class="muted">${esc(s.dob)} ${esc(s.notes)}</p>
     <select data-grp="${esc(s.id)}">${GROUPS.map(g => `<option${g === s.group ? ' selected' : ''}>${g}</option>`).join('')}</select>
     <p><button class="danger" data-del="${esc(s.id)}">Delete</button></p></div>`).join('')
    || '<p class="muted">No swimmers yet.</p>';

  const cur = $('rname').value;
  $('rname').innerHTML = db.swimmers.map(s => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.group)})</option>`).join('');
  if (db.swimmers.some(s => s.id === cur)) $('rname').value = cur;
  $('swl').innerHTML = db.swimmers.map(s => `<option value="${esc(s.name)}">`).join('');

  $('recent').innerHTML = real.slice(-5).reverse().map(r =>
    `<div class="item">${esc(r.name)} · ${esc(r.event)} · <b>${esc(r.time)}</b></div>`).join('') || 'No results yet';

  $('worklist').innerHTML = db.workouts.map((w, i) =>
    `<div class="item"><b>${esc(w.name)}</b> · ${esc(w.group)} · ${esc(w.date)} · ${+w.total || 0}m
     <button class="danger sm" data-dw="${i}">×</button></div>`).join('') || 'No workouts saved';

  const rf = $('rfilter').value;
  $('resultlist').innerHTML = db.results.map((r, i) => ({ r, i }))
    .filter(o => !rf || groupOf(o.r) === rf).reverse().map(o =>
      `<div class="item">${esc(o.r.name)} · ${esc(o.r.event)} · <b>${esc(o.r.time)}</b> · ${esc(o.r.course || '25m')} · ${esc(o.r.date)}
       <button class="danger sm" data-dr="${o.i}">×</button></div>`).join('') || 'No results';

  const pool = real.filter(r => (!rf || groupOf(r) === rf) && !isNaN(ms(r.time)));
  const keys = [...new Set(pool.map(r => r.event + '|' + (r.course || '25m')))].sort((x, y) => {
    const ix = EVENTS.indexOf(x.split('|')[0]), iy = EVENTS.indexOf(y.split('|')[0]);
    return (ix < 0 ? 999 : ix) - (iy < 0 ? 999 : iy) || x.localeCompare(y);
  });
  $('best').innerHTML = keys.map(k => {
    const [e, c] = k.split('|');
    const b = pool.filter(r => r.event === e && (r.course || '25m') === c).sort((p, q) => ms(p.time) - ms(q.time))[0];
    return `<div class="item">${esc(e)} <span class="muted">(${esc(c)})</span>: <b>${esc(b.time)}</b> — ${esc(b.name)}</div>`;
  }).join('') || 'No times recorded';

  const day = $('aday').value || today(), ag = $('agroup').value;
  $('attlist').innerHTML = db.swimmers.filter(s => !ag || s.group === ag).map(s =>
    `<div class="item"><label><input type="checkbox" data-att="${esc(s.id)}" ${db.attendance[day] && db.attendance[day][s.id] ? 'checked' : ''}>
     ${esc(s.name)} <span class="muted">${esc(s.group)}</span></label></div>`).join('') || 'Add swimmers first';
}

/* ---------- swimmers ---------- */
$('sfilter').onchange = render;
$('addsw').onclick = () => {
  const n = $('sname').value.trim();
  if (!n) return;
  db.swimmers.push({ id: uid(), name: n, group: $('sgroup').value, dob: $('dob').value, notes: $('notes').value });
  $('sname').value = ''; $('dob').value = ''; $('notes').value = '';
  save(); msg('Swimmer added');
};
$('swimmerlist').onclick = e => {
  const id = e.target.dataset.del;
  if (id && confirm('Delete swimmer?')) { db.swimmers = db.swimmers.filter(s => s.id !== id); save(); }
};
$('swimmerlist').onchange = e => {
  const id = e.target.dataset.grp;
  const s = id && db.swimmers.find(x => x.id === id);
  if (s) { s.group = normGroup(e.target.value); save(); msg('Group updated'); }
};

/* ---------- stopwatch ---------- */
const elapsedOf = t => t.elapsed + (t.on ? performance.now() - t.start : 0);

function drawLanes() {
  const dist = +$('pool').value;
  $('lanes').innerHTML = timers.map((t, i) => `<div class="lane"><h3>Lane ${i + 1}</h3>
    <input data-name="${i}" list="swl" placeholder="Swimmer name" value="${esc(t.name)}">
    <select data-ev="${i}">${EVENTS.map(ev => `<option${ev === t.event ? ' selected' : ''}>${ev}</option>`).join('')}</select>
    <div class="clock" id="cl${i}">${fmt(elapsedOf(t))}</div>
    <button data-t="start" data-i="${i}">${t.on ? 'Pause' : 'Start'}</button>
    <button data-t="lap" data-i="${i}">Split (${dist}m)</button>
    <button data-t="save" data-i="${i}">Save result</button>
    <button class="danger" data-t="reset" data-i="${i}">Reset</button>
    <div class="split splitbox">${t.marks.map((m, j) =>
      `${(j + 1) * dist}m ${fmt(m)} (+${fmt(m - (t.marks[j - 1] || 0))})`).join('<br>')}</div></div>`).join('');
}

$('lanes').oninput = e => {
  if (e.target.dataset.name !== undefined) timers[+e.target.dataset.name].name = e.target.value;
};
$('lanes').onchange = e => {
  if (e.target.dataset.ev !== undefined) timers[+e.target.dataset.ev].event = e.target.value;
};
$('lanes').onclick = e => {
  const b = e.target.closest('[data-t]');
  if (!b) return;
  const i = +b.dataset.i, t = timers[i], a = b.dataset.t;
  if (a === 'start') {
    if (t.on) { t.elapsed = elapsedOf(t); t.on = false; }
    else { t.start = performance.now(); t.on = true; }
  }
  if (a === 'lap') {
    if (!t.on && !t.elapsed) return;
    t.marks.push(elapsedOf(t));
  }
  if (a === 'save') {
    if (t.on) { t.elapsed = elapsedOf(t); t.on = false; }
    if (!t.elapsed) return msg('Start the timer first');
    const name = (t.name || '').trim() || `Lane ${i + 1}`;
    const sw = db.swimmers.find(s => s.name.toLowerCase() === name.toLowerCase());
    db.results.push({ id: uid(), sid: sw ? sw.id : undefined, name: sw ? sw.name : name, event: t.event,
      time: fmt(t.elapsed), date: today(), meet: 'Stopwatch', course: $('pool').value + 'm' });
    save(); msg(`Saved ${t.event} for ${name}`);
  }
  if (a === 'reset') Object.assign(t, { on: false, start: 0, elapsed: 0, marks: [] });
  drawLanes();
};
setInterval(() => timers.forEach((t, i) => {
  const c = $('cl' + i);
  if (c && t.on) c.textContent = fmt(elapsedOf(t));
}), 40);
$('pool').onchange = drawLanes;

/* ---------- workouts ---------- */
$('addset').onclick = () => {
  const d = +$('dist').value;
  if (d > 0) {
    sets.push({ d, type: $('kind').value, note: $('wnote').value });
    $('dist').value = ''; $('wnote').value = '';
    $('sets').innerHTML = sets.map(s => `<div class="item">${esc(s.type)} · ${s.d}m · ${esc(s.note)}</div>`).join('');
    $('total').textContent = sets.reduce((a, s) => a + s.d, 0);
  }
};
$('savework').onclick = () => {
  if (!sets.length) return msg('Add a set first');
  db.workouts.push({ name: $('wname').value || 'Workout', group: $('wgroup').value, date: $('wdate').value || today(),
    sets: [...sets], total: sets.reduce((a, s) => a + s.d, 0) });
  sets = []; $('sets').innerHTML = ''; $('total').textContent = '0';
  save(); msg('Workout saved');
};
$('worklist').onclick = e => {
  const i = e.target.dataset.dw;
  if (i !== undefined && confirm('Delete this workout?')) { db.workouts.splice(+i, 1); save(); }
};

/* ---------- results ---------- */
$('rfilter').onchange = render;
$('addresult').onclick = () => {
  const s = db.swimmers.find(x => x.id === $('rname').value), time = $('time').value.trim();
  if (!s || !time) return msg('Choose a swimmer and enter a time');
  const c = ms(time);
  if (isNaN(c) || c <= 0) return msg('Time format: 32.45 or 1:05.20');
  db.results.push({ id: uid(), sid: s.id, name: s.name, event: $('event').value, time: fmtCs(c),
    date: $('rdate').value || today(), meet: $('meet').value, course: $('rcourse').value });
  $('time').value = '';
  save(); msg('Result saved');
};
$('resultlist').onclick = e => {
  const i = e.target.dataset.dr;
  if (i !== undefined && confirm('Delete this result?')) { db.results.splice(+i, 1); save(); }
};


/* ---------- import meet results (Hy-Tek CL2 / SD3, or the ZIP from Meet Manager) ---------- */
const STROKES = { 1: 'Free', 2: 'Back', 3: 'Breast', 4: 'Fly', 5: 'IM' };
const COURSES = { S: '25m', 1: '25m', L: '50m', 2: '50m', Y: 'yards', 3: 'yards' };
const goodTime = t => /^(\d{1,2}:\d{2}\.\d{2}|\d{1,2}\.\d{2})$/.test(t);
const tok = s => String(s).toLowerCase().replace(/[^a-z\u00c0-\u024f\u0600-\u06ff ]/g, ' ').split(/\s+/).filter(Boolean);
let pending = null;

function parseD0(L) {
  const raw = L.slice(80, 88);
  let time = L.slice(115, 123).trim(), c = L.slice(123, 124).trim();
  if (!goodTime(time)) { time = L.slice(97, 105).trim(); c = L.slice(105, 106).trim(); }
  const dist = +L.slice(67, 71), stroke = STROKES[+L.slice(71, 72)];
  if (!goodTime(time) || !dist || !stroke || !/^\d{8}$/.test(raw)) return null;
  return { name: L.slice(11, 39).trim(), event: `${dist} ${stroke}`, time: fmtCs(ms(time)),
    course: COURSES[c] || '', date: `${raw.slice(4, 8)}-${raw.slice(0, 2)}-${raw.slice(2, 4)}` };
}

function parseSdif(text) {
  let meet = '', team = null;
  const teams = {};
  text.split(/\r?\n/).forEach(L => {
    const t = L.slice(0, 2);
    if (t === 'B1') meet = L.slice(11, 41).trim();
    else if (t === 'C1') {
      team = L.slice(11, 17).trim() || '?';
      teams[team] = teams[team] || { name: L.slice(17, 47).trim() || team, rows: [] };
    } else if (t === 'D0' && team) {
      const r = parseD0(L);
      if (r) teams[team].rows.push(r);
    }
  });
  return { meet, teams };
}

function matchSwimmer(row) {
  const b = tok((row.name.split(',')[1] || '') + ' ' + (row.name.split(',')[0] || ''));
  let best = null, score = 1, tie = false;
  db.swimmers.forEach(s => {
    const n = tok(s.name).filter(x => b.includes(x)).length;
    if (n > score) { best = s; score = n; tie = false; }
    else if (n === score && best && best.id !== s.id) tie = true;
  });
  return tie ? null : best;
}

async function readZipText(buf) {
  const dv = new DataView(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a ZIP file');
  const n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < n && dv.getUint32(p, true) === 0x02014b50; i++) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true),
      nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true),
      off = dv.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    p += 46 + nl + el + cl;
    if (!/\.(cl2|sd3)$/i.test(name)) continue;
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    let data = new Uint8Array(buf, start, size);
    if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else if (method !== 0) throw new Error('Unsupported ZIP compression');
    return new TextDecoder('latin1').decode(data);
  }
  throw new Error('No .CL2 or .SD3 file inside the ZIP');
}

function buildPreview() {
  const code = $('mteam').value, team = pending.teams[code];
  const addNew = $('maddnew').checked;
  const have = new Set(db.results.map(r => [r.name, r.event, r.time, r.date].join('|')));
  const out = { add: [], dup: 0, yards: 0, unmatched: new Set() };
  team.rows.forEach(r => {
    if (r.course === 'yards') { out.yards++; return; }
    let s = matchSwimmer(r);
    const nm = s ? s.name : (r.name.includes(',') ? r.name.split(',')[1].trim().replace(/\s+\S$/, '') + ' ' + r.name.split(',')[0].trim() : r.name);
    if (!s && !addNew) { out.unmatched.add(r.name); return; }
    if (have.has([nm, r.event, r.time, r.date].join('|'))) { out.dup++; return; }
    out.add.push({ r, s, nm });
  });
  pending.plan = out;
  $('mprev').innerHTML = `<p><b>${out.add.length}</b> result(s) ready to import from <b>${esc(pending.meet || 'meet')}</b>.
    ${out.dup ? out.dup + ' already in the app (skipped). ' : ''}${out.yards ? out.yards + ' in yards (skipped). ' : ''}</p>` +
    out.add.slice(0, 40).map(o => `<div class="item">${esc(o.nm)} · ${esc(o.r.event)} · <b>${esc(o.r.time)}</b> · ${esc(o.r.course || '?')} · ${esc(o.r.date)}${o.s ? '' : ' <span class="muted">(new swimmer)</span>'}</div>`).join('') +
    (out.add.length > 40 ? `<p class="muted">…and ${out.add.length - 40} more</p>` : '') +
    (out.unmatched.size ? `<p class="muted">Not matched to any swimmer in the app (skipped): ${[...out.unmatched].map(esc).join('; ')}</p>` : '');
  $('mgo').style.display = out.add.length ? 'inline-block' : 'none';
}

$('mread').onclick = async () => {
  const f = $('mfile').files[0];
  if (!f) return msg('Choose the meet results file');
  try {
    const buf = await f.arrayBuffer();
    const isZip = new Uint8Array(buf, 0, 2).join() === '80,75';
    pending = parseSdif(isZip ? await readZipText(buf) : new TextDecoder('latin1').decode(buf));
    const codes = Object.keys(pending.teams).filter(c => pending.teams[c].rows.length);
    if (!codes.length) { $('mbox').style.display = 'none'; return msg('No individual results found in this file'); }
    $('mteam').innerHTML = codes.map(c => `<option value="${esc(c)}">${esc(pending.teams[c].name)} (${pending.teams[c].rows.length})</option>`).join('');
    $('mbox').style.display = 'block';
    buildPreview();
  } catch (e) { msg(e && e.message ? e.message : 'Could not read the file'); }
};
$('mteam').onchange = () => pending && buildPreview();
$('maddnew').onchange = () => pending && buildPreview();
$('mgo').onclick = () => {
  if (!pending || !pending.plan) return;
  pending.plan.add.forEach(o => {
    let s = o.s;
    if (!s) { s = { id: uid(), name: o.nm, group: GROUPS[0], dob: '', notes: 'Added from meet import' }; db.swimmers.push(s); }
    db.results.push({ id: uid(), sid: s.id, name: s.name, event: o.r.event, time: o.r.time, date: o.r.date,
      meet: pending.meet || 'Meet import', course: o.r.course || '25m' });
  });
  const n = pending.plan.add.length;
  pending = null; $('mbox').style.display = 'none'; $('mfile').value = '';
  save(); msg(`${n} result(s) imported`);
};

/* ---------- attendance ---------- */
$('aday').value = today();
$('aday').onchange = render;
$('agroup').onchange = render;
$('saveatt').onclick = () => {
  const d = $('aday').value || today();
  db.attendance[d] = db.attendance[d] || {};
  document.querySelectorAll('[data-att]').forEach(c => (db.attendance[d][c.dataset.att] = c.checked));
  save(); msg('Attendance saved');
};

/* ---------- backup ---------- */
$('export').onclick = () => {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
  a.href = u; a.download = 'SwimCoach-backup.json'; a.click(); URL.revokeObjectURL(u);
};
$('import').onclick = () => {
  const f = $('importfile').files[0];
  if (!f) return msg('Choose a JSON file');
  const r = new FileReader();
  r.onload = () => {
    try {
      const x = JSON.parse(r.result);
      if (!Array.isArray(x.swimmers) || !Array.isArray(x.results) || !Array.isArray(x.workouts)) throw 0;
      if (!confirm('Replace current data?')) return;
      db = migrate(x); save(); msg('Backup restored');
    } catch (e) { msg('Invalid backup file'); }
  };
  r.readAsText(f);
};

/* ---------- start ---------- */
persist();
render();
drawLanes();
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js'));
