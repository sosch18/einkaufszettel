'use strict';

const STORAGE_KEY = 'einkaufsliste.v1';
const ANY = 'egal'; // Artikel, die bei Hit oder Aldi gekauft werden können
const ANY_STORES = ['hit', 'aldi'];
const OTHER = 'sonstiges';

const $ = (sel) => document.querySelector(sel);
const main = $('#main');
const sheet = $('#sheet');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const keyOf = (name) => 'k:' + (normalize(name) || name.trim().toLowerCase());

// Kleiner DOM-Helfer. Texte landen immer als Text im Dokument, nie als HTML.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (k === 'color') el.style.setProperty('--store', v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

function icon(path) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  return t.content.firstChild;
}
const ICONS = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  more: 'M12 5.5h.01M12 12h.01M12 18.5h.01',
  drag: 'M5 9h14M5 15h14',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12',
};

/* ---------- Daten ---------- */

const toDepts = (list) => list.map(([id, name]) => ({ id, name }));

function freshState() {
  return {
    version: 1,
    tab: 'hit',
    stores: DEFAULT_STORES.map((s) => ({ ...s, depts: toDepts(s.depts) })),
    items: [], // { id, name, store, home, done, doneIn }
    pack: [], // { id, itemId, name, packed }
    memory: {}, // Artikel -> zuletzt gewählter Laden
    learned: {}, // Laden -> { dept: { Artikel: Abteilung }, order: { Abteilung: [Artikel] } }
  };
}

// Prüft geladene oder importierte Daten und übernimmt nur, was passt.
function cleanState(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.stores) || !Array.isArray(raw.items)) {
    throw new Error('Unbekanntes Format');
  }
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const s = freshState();

  const stores = raw.stores.filter((x) => x && text(x.id) && text(x.name)).map((x) => ({
    id: x.id,
    name: x.name,
    color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#7b8794',
    depts: (Array.isArray(x.depts) ? x.depts : []).filter((d) => d && text(d.id) && text(d.name))
      .map((d) => ({ id: d.id, name: d.name })),
  }));
  if (!stores.some((x) => x.id === OTHER)) stores.push(s.stores.find((x) => x.id === OTHER));
  s.stores = stores;
  const ids = stores.map((x) => x.id);
  s.tab = ids.includes(raw.tab) ? raw.tab : ids[0];

  const anyOk = ANY_STORES.every((id) => ids.includes(id));
  const validStore = (id) => ids.includes(id) || (id === ANY && anyOk);
  s.items = raw.items.filter((i) => i && text(i.id) && text(i.name)).map((i) => {
    const store = validStore(i.store) ? i.store : OTHER;
    return {
      id: i.id, name: i.name, store, home: !!i.home, done: !!i.done,
      doneIn: i.done ? (store === ANY ? (ANY_STORES.includes(i.doneIn) ? i.doneIn : ANY_STORES[0]) : store) : null,
    };
  });
  s.pack = (Array.isArray(raw.pack) ? raw.pack : []).filter((p) => p && text(p.id) && text(p.name))
    .map((p) => ({ id: p.id, itemId: p.itemId || null, name: p.name, packed: !!p.packed }));
  for (const [k, v] of Object.entries(obj(raw.memory))) if (validStore(v)) s.memory[k] = v;
  for (const [id, l] of Object.entries(obj(raw.learned))) {
    if (!ids.includes(id)) continue;
    const dept = Object.fromEntries(Object.entries(obj(obj(l).dept)).filter(([, v]) => typeof v === 'string'));
    const order = Object.fromEntries(Object.entries(obj(obj(l).order)).filter(([, v]) => Array.isArray(v))
      .map(([k, v]) => [k, v.filter(text)]));
    s.learned[id] = { dept, order };
  }
  return s;
}

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    return raw ? cleanState(JSON.parse(raw)) : freshState();
  } catch (err) {
    console.error(err);
    if (raw) try { localStorage.setItem(STORAGE_KEY + '.defekt', raw); } catch { /* Speicher voll */ }
    return freshState();
  }
}

let state = loadState();

function commit() {
  hideToast();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast('Speichern fehlgeschlagen. Ist der Speicher voll?');
  }
  render();
}

// Führt eine Änderung aus, die sich über den Hinweis unten rückgängig machen lässt.
function undoable(message, change) {
  const before = JSON.stringify(state);
  change();
  commit();
  toast(message, 'Rückgängig', () => { state = JSON.parse(before); commit(); });
}

const storeById = (id) => state.stores.find((s) => s.id === id);
const hasAny = () => ANY_STORES.every(storeById);
const anyLabel = () => ANY_STORES.map((id) => storeById(id).name).join(' oder ');
const storeLabel = (id) => (id === ANY ? 'Egal' : storeById(id).name);

const inStore = (item, storeId) => item.store === storeId || (item.store === ANY && ANY_STORES.includes(storeId));
const openItems = (storeId) => state.items.filter((i) => !i.done && inStore(i, storeId));
const doneItems = (storeId) => state.items.filter((i) => i.done && i.doneIn === storeId);

/* ---------- Sortieren und Lernen ---------- */

function learnedFor(storeId) {
  return (state.learned[storeId] ||= { dept: {}, order: {} });
}

function deptOf(item, store) {
  const learned = state.learned[store.id]?.dept[keyOf(item.name)];
  if (learned === '' || store.depts.some((d) => d.id === learned)) return learned;
  return deptForStore(item.name, store);
}

function sortedItems(store, deptId) {
  const order = state.learned[store.id]?.order[deptId] || [];
  const rank = (i) => { const n = order.indexOf(keyOf(i.name)); return n < 0 ? Infinity : n; };
  return openItems(store.id).filter((i) => deptOf(i, store) === deptId)
    .map((item, n) => ({ item, n, r: rank(item) }))
    .sort((a, b) => (a.r === b.r ? a.n - b.n : a.r - b.r))
    .map((x) => x.item);
}

// visible: alle sichtbaren Artikel der Abteilung in der neuen Reihenfolge.
function learnPosition(storeId, deptId, key, visible) {
  const l = learnedFor(storeId);
  l.dept[key] = deptId;
  for (const id of Object.keys(l.order)) l.order[id] = l.order[id].filter((k) => k !== key);
  const order = (l.order[deptId] ||= []);
  const at = visible.indexOf(key);
  const before = visible.slice(0, at).filter((k) => k !== key);
  const after = visible.slice(at + 1).filter((k) => k !== key);
  for (const k of [...before, ...after]) if (!order.includes(k)) order.push(k);
  if (before.length) order.splice(order.indexOf(before.at(-1)) + 1, 0, key);
  else if (after.length) order.splice(order.indexOf(after[0]), 0, key);
  else order.push(key);
}

/* ---------- Artikel ---------- */

function syncPack(item) {
  const entry = state.pack.find((p) => p.itemId === item.id);
  if (item.done && item.home) {
    if (entry) entry.name = item.name;
    else state.pack.push({ id: uid(), itemId: item.id, name: item.name, packed: false });
  } else if (entry) {
    state.pack = state.pack.filter((p) => p !== entry);
  }
}

function addItem(name, store, home) {
  const key = keyOf(name);
  const twin = state.items.find((i) => !i.done && i.home === home && i.store === store && keyOf(i.name) === key);
  state.memory[key] = store;
  if (!twin) state.items.push({ id: uid(), name, store, home, done: false, doneIn: null });
  commit();
  toast(twin ? `${name} steht schon auf der Liste` : `${name} → ${storeLabel(store)}`);
}

function toggleItem(item, storeId) {
  item.done = !item.done;
  item.doneIn = item.done ? storeId : null;
  syncPack(item);
  commit();
}

/* ---------- Hinweis unten ---------- */

let toastTimer;
function hideToast() { clearTimeout(toastTimer); $('#toast').hidden = true; }
function toast(message, action, onAction) {
  const el = $('#toast');
  el.replaceChildren(h('span', {}, message), action ? h('button', { type: 'button', onclick: onAction }, action) : '');
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 6000 : 2500);
}

/* ---------- Dialoge ---------- */

function openSheet(title, ...content) {
  sheet.replaceChildren(h('h2', { id: 'sheet-title', tabindex: '-1' }, title), ...content);
  sheet.setAttribute('aria-labelledby', 'sheet-title');
  sheet.showModal();
  // Nicht ins erste Textfeld springen, sonst klappt sofort die Tastatur auf.
  (sheet.querySelector('.suggested') || $('#sheet-title')).focus();
}
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

const homeSwitch = (checked) => h('label', { class: 'switch' },
  h('span', {}, 'Für Troisdorf'), h('input', { type: 'checkbox', name: 'home', checked }), h('i'));

const storeOptions = () => state.stores.flatMap((s) =>
  (s.id === ANY_STORES[1] && hasAny() ? [s, { id: ANY, name: 'Egal', hint: anyLabel() }] : [s]));

function askStore(name) {
  const suggested = state.memory[keyOf(name)];
  const toggle = homeSwitch(false);
  const choose = (id) => {
    const home = toggle.querySelector('input').checked;
    sheet.close();
    $('#add-input').value = '';
    addItem(name, id, home);
    $('#add-input').focus();
  };
  openSheet(`Wo kaufst du „${name}“?`, toggle,
    h('div', { class: 'choices' }, storeOptions().map((s) =>
      h('button', {
        type: 'button', color: s.color, class: s.id === suggested ? 'choice suggested' : 'choice',
        onclick: () => choose(s.id),
      }, h('strong', {}, s.name),
      s.id === suggested ? h('small', {}, 'wie zuletzt') : s.hint ? h('small', {}, s.hint) : null))),
    h('button', { type: 'button', class: 'plain', onclick: () => sheet.close() }, 'Abbrechen'));
}

function editItem(item, store) {
  const name = h('input', { type: 'text', value: item.name, maxlength: '80', required: true });
  const shop = h('select', {}, storeOptions().map((s) =>
    h('option', { value: s.id, selected: s.id === item.store }, s.hint ? `Egal (${s.hint})` : s.name)));
  const current = deptOf(item, store);
  const dept = h('select', {}, h('option', { value: '', selected: current === '' }, 'Noch nicht zugeordnet'),
    store.depts.map((d) => h('option', { value: d.id, selected: d.id === current }, d.name)));
  const home = homeSwitch(item.home);

  openSheet('Artikel bearbeiten', h('form', {
    class: 'fields',
    onsubmit: (e) => {
      e.preventDefault();
      const newName = name.value.trim();
      if (!newName) return;
      item.name = newName;
      item.home = home.querySelector('input').checked;
      if (shop.value !== item.store) {
        item.store = shop.value;
        state.memory[keyOf(newName)] = item.store;
        if (item.done && !inStore(item, item.doneIn)) item.doneIn = item.store === ANY ? ANY_STORES[0] : item.store;
      }
      if (dept.value !== current) {
        const keys = sortedItems(store, dept.value).map((i) => keyOf(i.name)).filter((k) => k !== keyOf(newName));
        learnPosition(store.id, dept.value, keyOf(newName), [...keys, keyOf(newName)]);
      }
      syncPack(item);
      sheet.close();
      commit();
    },
  },
  h('label', {}, 'Name', name),
  h('label', {}, 'Laden', shop),
  store.depts.length ? h('label', {}, `Abteilung bei ${store.name}`, dept) : null,
  home,
  h('button', { class: 'primary' }, 'Speichern'),
  h('button', {
    type: 'button', class: 'plain danger',
    onclick: () => {
      sheet.close();
      undoable(`${item.name} gelöscht`, () => {
        state.items = state.items.filter((i) => i !== item);
      });
    },
  }, 'Artikel löschen')));
}

function addStore() {
  const name = h('input', { type: 'text', maxlength: '30', required: true, placeholder: 'z. B. Rewe' });
  const template = h('select', {},
    h('option', { value: 'supermarkt' }, 'Supermarkt (Reihenfolge wie Hit)'),
    h('option', { value: 'drogerie' }, 'Drogerie (Reihenfolge wie dm)'),
    h('option', { value: 'leer' }, 'Ohne Abteilungen'));
  openSheet('Neuer Laden', h('form', {
    class: 'fields',
    onsubmit: (e) => {
      e.preventDefault();
      if (!name.value.trim()) return;
      const used = state.stores.map((s) => s.color);
      const store = {
        id: uid(), name: name.value.trim(), depts: toDepts(TEMPLATES[template.value]),
        color: STORE_COLORS.find((c) => !used.includes(c)) || STORE_COLORS[state.stores.length % STORE_COLORS.length],
      };
      state.stores.splice(state.stores.findIndex((s) => s.id === OTHER), 0, store);
      state.tab = store.id;
      sheet.close();
      commit();
    },
  },
  h('label', {}, 'Name', name),
  h('label', {}, 'Abteilungen', template),
  h('button', { class: 'primary' }, 'Laden hinzufügen'),
  h('button', { type: 'button', class: 'plain', onclick: () => sheet.close() }, 'Abbrechen')));
  name.focus();
}

/* ---------- Verschieben per Griff ---------- */

function dragHandle(label, onDrop) {
  return h('button', {
    type: 'button', class: 'icon handle', 'aria-label': label,
    onpointerdown: (e) => { if (e.button === 0) startDrag(e, onDrop); },
  }, icon(ICONS.drag));
}

function startDrag(e, onDrop) {
  e.preventDefault();
  const row = e.currentTarget.closest('li');
  const list = row.parentElement;
  const pointer = e.pointerId;
  list.classList.add('sorting');

  const box = row.getBoundingClientRect();
  const grab = e.clientY - box.top;
  const gap = h('li', { class: 'gap' });
  gap.style.height = box.height + 'px';
  row.before(gap);
  Object.assign(row.style, { width: box.width + 'px', left: box.left + 'px', top: e.clientY - grab + 'px' });
  row.classList.add('dragging');
  let y = e.clientY;
  let frame;
  let moved = false;

  const place = () => {
    row.style.top = y - grab + 'px';
    // Ein Nachbar macht Platz, sobald die gezogene Zeile ihn zur Hälfte überdeckt.
    const others = [...list.children].filter((c) => c !== row && c !== gap);
    const mid = (c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2; };
    const start = others.filter((c) => gap.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_PRECEDING).length;
    const top = y - grab;
    let at = start;
    while (at > 0 && mid(others[at - 1]) > top) at--;
    if (at === start) while (at < others.length && mid(others[at]) < top + box.height) at++;
    if (at !== start) { list.insertBefore(gap, others[at] || null); moved = true; }
  };
  const loop = () => {
    const area = main.getBoundingClientRect();
    const edge = 70;
    if (y < area.top + edge) main.scrollBy(0, -Math.min(12, (area.top + edge - y) / 4));
    else if (y > area.bottom - edge) main.scrollBy(0, Math.min(12, (y - area.bottom + edge) / 4));
    place();
    frame = requestAnimationFrame(loop);
  };
  const move = (ev) => { if (ev.pointerId === pointer) { y = ev.clientY; place(); } };
  const end = (ev) => {
    if (ev.pointerId !== pointer) return;
    cancelAnimationFrame(frame);
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', end);
    document.removeEventListener('pointercancel', end);
    gap.replaceWith(row);
    row.classList.remove('dragging');
    row.removeAttribute('style');
    list.classList.remove('sorting');
    if (ev.type === 'pointerup' && moved) onDrop(row, list);
    else render();
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  frame = requestAnimationFrame(loop);
}

// Abteilungen sind auf dem Zettel unsichtbar. Passt der neue Platz zur bisherigen Abteilung,
// bleibt sie und nur die Position wird gelernt. Sonst übernimmt der Artikel die Abteilung seines Nachbarn.
function dropItem(store) {
  return (row, list) => {
    const rank = (el) => store.depts.findIndex((d) => d.id === el.dataset.dept); // -1: nicht zugeordnet, steht oben
    const prev = row.previousElementSibling;
    const next = row.nextElementSibling;
    const fits = (!prev || rank(prev) <= rank(row)) && (!next || rank(row) <= rank(next));
    const { dept } = fits ? row.dataset : (prev || next).dataset;
    const keys = [...list.children].filter((el) => el === row || el.dataset.dept === dept).map((el) => el.dataset.key);
    learnPosition(store.id, dept, row.dataset.key, keys);
    commit();
  };
}

/* ---------- Ansichten ---------- */

function checkRow({ name, checked, tag, onToggle, key = '', dept = '' }, ...actions) {
  return h('li', { class: checked ? 'row checked' : 'row', data: { key, dept } },
    h('button', { type: 'button', class: 'check', role: 'checkbox', 'aria-checked': String(checked), onclick: onToggle },
      h('span', { class: 'circle' }, icon(ICONS.check)),
      h('span', { class: 'label' }, h('span', { class: 'name' }, name), tag ? h('span', { class: 'tag' }, 'Troisdorf') : null)),
    actions);
}

// Der Einkaufszettel. Das Papier liegt als eigene Ebene dahinter, damit Maske und Schatten das Ziehen nicht stören.
const paper = (...kids) => h('div', { class: 'paper' }, h('div', { class: 'paper-bg' }), ...kids);

/* ---------- Zettel wegwerfen und neuen abreißen ---------- */

let attachedId = null; // Liste, deren neuer Zettel noch oben am Block hängt
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Räumt Artikel weg. Ist der Zettel danach leer, wird er zerknüllt und ein neuer rutscht nach.
function tidy(id, message, change, isEmpty) {
  const old = $('.paper');
  const box = old.getBoundingClientRect();
  const copy = old.cloneNode(true);
  undoable(message, change);
  if (!isEmpty() || calm.matches) return;
  attachedId = id;
  render();
  throwAway(copy, box);
  $('.pad').animate([{ transform: 'translateY(-480px)' }, { transform: 'translateY(6px)', offset: .8 }, { transform: 'none' }],
    { duration: 650, delay: 1200, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards' });
}

function throwAway(copy, box) {
  // Nur den sichtbaren Teil des Zettels zerknüllen, er kann länger als der Bildschirm sein.
  const view = main.getBoundingClientRect();
  const top = Math.max(box.top, view.top);
  const height = Math.max(120, Math.min(box.bottom, view.bottom) - top);
  Object.assign(copy.style, { position: 'absolute', top: box.top - top + 'px', left: 0, width: box.width + 'px', height: box.height + 'px', margin: 0 });
  const creases = h('div', { class: 'creases' });
  const sheetEl = h('div', { class: 'crumple' }, copy, creases);
  const ball = h('img', { src: 'img/kugel.webp', alt: '', class: 'ball' });
  const flight = h('div', { class: 'flight', inert: true, 'aria-hidden': 'true' }, sheetEl, ball);
  Object.assign(flight.style, { top: top + 'px', left: box.left + 'px', width: box.width + 'px', height: height + 'px' });
  document.body.append(flight);

  // Der Umriss wandert in Stufen vom Rechteck zum unregelmäßigen Knäuel.
  const points = 32;
  const outline = (round, rough) => 'polygon(' + Array.from({ length: points }, (_, i) => {
    const a = (i / points) * 2 * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = (1 - round) / Math.max(Math.abs(c), Math.abs(s)) + round - Math.random() * rough;
    return `${(50 + 50 * r * c).toFixed(1)}% ${(50 + 50 * r * s).toFixed(1)}%`;
  }).join() + ')';
  const size = 104;
  const step = (offset, shrink, round, rough, turn) => ({
    offset,
    clipPath: outline(round, rough),
    transform: `rotate(${turn}deg) scale(${1 + (size / box.width - 1) * shrink}, ${1 + (size / height - 1) * shrink})`,
    easing: 'ease-in-out',
  });
  const crumple = 700;
  sheetEl.animate([
    step(0, 0, 0, 0, 0), step(.2, .12, .1, .14, -2), step(.45, .45, .45, .26, 5), step(.72, .8, .85, .2, -8), step(1, 1, 1, .06, 6),
  ], { duration: crumple, fill: 'forwards' });
  creases.animate([{ opacity: 0 }, { opacity: .45, offset: .25 }, { opacity: 1, offset: .6 }, { opacity: 1 }], { duration: crumple, fill: 'forwards' });
  for (const part of copy.querySelectorAll(':scope > :not(.paper-bg)')) {
    part.animate([{ opacity: 1 }, { opacity: 1, offset: .2 }, { opacity: 0, offset: .65 }, { opacity: 0 }], { duration: crumple, fill: 'forwards' });
  }
  sheetEl.animate([{ opacity: 1 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: crumple, fill: 'forwards' });
  ball.animate([{ opacity: 0, scale: 1.25 }, { opacity: 0, scale: 1.25, offset: .68 }, { opacity: 1, scale: 1, offset: .9 }, { opacity: 1, scale: 1 }],
    { duration: crumple, fill: 'forwards' });

  // Kurz ausholen, dann im Bogen nach rechts aus dem Bild.
  const far = innerWidth - box.left - box.width / 2 + size;
  const arc = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return { transform: `translate(${far * t}px, ${-260 * t + 330 * t * t}px) rotate(${420 * t}deg)` };
  });
  ball.animate([{ transform: 'none' }, { transform: 'translate(-26px, 14px) rotate(-30deg)', easing: 'ease-in' }, { transform: 'none' }],
    { duration: 260, delay: crumple });
  ball.animate(arc, { duration: 480, delay: crumple + 260, fill: 'forwards' }).finished.finally(() => flight.remove());
}

// Ein neuer Zettel: Oben hängt der Rest des Blocks, beide teilen sich dieselbe Risskante.
function attachedPaper(id) {
  const block = h('div', { class: 'block' }, h('div'));
  const fresh = paper(h('button', { type: 'button', class: 'blank tear', onclick: () => tear(1) },
    'Neuer Zettel', h('span', {}, 'Zum Abreißen wischen'), icon('M4 12h15M14 7l5 5-5 5')));
  const seam = h('div', { class: 'seam' }); // heiles Papier über der Risskante, weicht beim Wischen zurück
  let torn = false;

  const pull = (dx, dy) => { // Wisch nach rechts reißt links an, nach links rechts
    const side = dx < 0 ? -1 : 1;
    const far = Math.min(1, Math.max(Math.abs(dx), dy) / 150);
    fresh.style.transformOrigin = side > 0 ? '100% 0' : '0 0';
    fresh.style.transform = `translateY(${far * 5}px) rotate(${-side * far * 3.5}deg)`;
    seam.style.clipPath = side > 0 ? `inset(0 0 0 ${far * 100}%)` : `inset(0 ${far * 100}% 0 0)`;
    return far;
  };
  const tear = (side) => {
    if (torn) return;
    torn = true;
    seam.remove();
    navigator.vibrate?.(25);
    const from = fresh.style.transform || 'none';
    block.animate([{ transform: 'none' }, { transform: 'translateY(-90px)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
    fresh.animate([{ transform: from }, { transform: `translateY(34px) rotate(${side * 2}deg)` }], { duration: 240, easing: 'ease-out', fill: 'forwards' })
      .finished.then(() => {
        if (attachedId !== id || !fresh.isConnected) return;
        attachedId = null;
        render();
        $('.paper').animate([{ transform: `translateY(64px) rotate(${side * 2}deg)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3, 1.3, .5, 1)' });
      });
  };

  fresh.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || torn) return;
    let far = 0;
    let side = 1;
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const dx = ev.clientX - e.clientX;
      side = dx < 0 ? -1 : 1;
      far = pull(dx, ev.clientY - e.clientY);
      if (far === 1) { stop(); tear(side); }
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      stop();
      if (far > .5) tear(side);
      else if (far > 0) {
        fresh.animate([{ transform: fresh.style.transform }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
        fresh.style.transform = '';
        seam.style.clipPath = '';
      }
    };
    const stop = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  });
  return h('div', { class: 'pad' }, block, fresh, seam);
}

function viewLists() {
  const store = storeById(state.tab);
  const open = openItems(store.id);
  const done = doneItems(store.id);

  const tabs = h('div', { class: 'tabs' }, state.stores.map((s) => {
    const n = openItems(s.id).length;
    return h('button', {
      type: 'button', color: s.color, 'aria-pressed': String(s === store),
      onclick: () => { state.tab = s.id; commit(); main.scrollTop = 0; },
    }, s.name, n ? h('b', {}, String(n)) : null);
  }), h('button', { type: 'button', class: 'new', 'aria-label': 'Laden hinzufügen', onclick: addStore }, '+'));

  const itemRow = (item, dept) => checkRow({
    name: item.name, checked: item.done, tag: item.home, key: keyOf(item.name), dept, onToggle: () => toggleItem(item, store.id),
  },
  h('button', { type: 'button', class: 'icon', 'aria-label': `${item.name} bearbeiten`, onclick: () => editItem(item, store) }, icon(ICONS.more)),
  item.done ? null : dragHandle(`${item.name} verschieben`, dropItem(store)));

  // Noch nicht zugeordnete Artikel ('') stehen oben, damit man sie nicht übersieht.
  const rows = ['', ...store.depts.map((d) => d.id)].flatMap((dept) =>
    sortedItems(store, dept).map((item) => itemRow(item, dept)));

  const empty = !open.length && !done.length;
  if (attachedId === store.id && !empty) attachedId = null; // schon wieder beschrieben
  if (attachedId === store.id) return [[tabs], [attachedPaper(store.id)]];

  return [[tabs], [paper(
    open.length
      ? h('ul', { class: 'list' }, rows)
      : h('p', { class: 'blank' }, done.length ? `Alles erledigt bei ${store.name}.` : `Bei ${store.name} brauchst du gerade nichts.`),
    REMINDERS[store.id] && open.length + done.length ? h('p', { class: 'reminder' }, REMINDERS[store.id]) : null,
    done.length ? h('section', { class: 'done' },
      h('div', { class: 'bar' }, h('h2', {}, `Erledigt (${done.length})`),
        h('button', {
          type: 'button', class: 'plain',
          onclick: () => tidy(store.id, 'Erledigte entfernt', () => {
            state.items = state.items.filter((i) => !done.includes(i));
          }, () => !openItems(store.id).length),
        }, 'Aufräumen')),
      h('ul', { class: 'list' }, done.map((item) => itemRow(item, '')))) : null,
  )]];
}

function viewPack() {
  const row = (p) => checkRow({
    name: p.name, checked: p.packed, onToggle: () => { p.packed = !p.packed; commit(); },
  });
  const open = state.pack.filter((p) => !p.packed);
  const packed = state.pack.filter((p) => p.packed);
  const title = h('h1', {}, 'Mitnehmen nach Troisdorf');
  if (attachedId === 'pack' && state.pack.length) attachedId = null;
  if (attachedId === 'pack') return [[title], [attachedPaper('pack')]];

  return [[title], [paper(
    open.length ? h('ul', { class: 'list' }, open.map(row))
      : h('p', { class: 'blank' }, packed.length ? 'Alles eingepackt.'
        : 'Hier erscheint, was du für Troisdorf gekauft und abgehakt hast.'),
    packed.length ? h('section', { class: 'done' },
      h('div', { class: 'bar' }, h('h2', {}, `Eingepackt (${packed.length})`),
        h('button', {
          type: 'button', class: 'plain',
          onclick: () => tidy('pack', 'Eingepackte entfernt', () => { state.pack = open; }, () => !state.pack.length),
        }, 'Aufräumen')),
      h('ul', { class: 'list' }, packed.map(row))) : null,
  )]];
}

function viewSettings() {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: importBackup });
  return [[h('h1', {}, 'Einstellungen')], [
    h('h2', {}, 'Läden'),
    h('ul', { class: 'list' }, state.stores.map((s) => h('li', { class: 'row' },
      h('a', { href: `#/laden/${s.id}`, color: s.color }, h('span', { class: 'dot' }), h('span', { class: 'name' }, s.name),
        s.depts.length ? h('small', {}, `${s.depts.length} Abteilungen`) : null, icon(ICONS.next))))),
    h('button', { type: 'button', class: 'secondary', onclick: addStore }, 'Laden hinzufügen'),
    h('h2', {}, 'Backup'),
    h('p', {}, 'Deine Listen liegen nur auf diesem Gerät. Sichere sie ab und zu, zum Beispiel vor einem Handywechsel.'),
    h('button', { type: 'button', class: 'secondary', onclick: exportBackup }, 'Backup speichern'),
    h('button', { type: 'button', class: 'secondary', onclick: () => file.click() }, 'Backup einlesen'),
    file,
  ]];
}

function viewStore(store) {
  const rename = (target, input) => {
    const v = input.value.trim();
    if (v) { target.name = v; commit(); } else input.value = target.name;
  };
  const dropDept = (_row, list) => {
    const order = [...list.children].map((li) => li.dataset.id);
    store.depts.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    commit();
  };
  const field = h('input', { type: 'text', maxlength: '40', placeholder: 'Neue Abteilung', 'aria-label': 'Neue Abteilung' });

  return [[
    h('a', { href: '#/einstellungen', class: 'icon', 'aria-label': 'Zurück' }, icon(ICONS.back)),
    h('h1', {}, store.name),
  ], [
    h('label', { class: 'field' }, 'Name des Ladens',
      h('input', { type: 'text', value: store.name, maxlength: '30', onchange: (e) => rename(store, e.target) })),
    h('h2', {}, 'Abteilungen'),
    h('p', {}, 'Vom Eingang bis zur Kasse. Ziehe am Griff, um die Reihenfolge zu ändern.'),
    h('ul', { class: 'list' }, store.depts.map((d) => h('li', { class: 'row', data: { id: d.id } },
      h('input', { type: 'text', class: 'inline', value: d.name, maxlength: '40', 'aria-label': 'Name der Abteilung', onchange: (e) => rename(d, e.target) }),
      h('button', {
        type: 'button', class: 'icon', 'aria-label': `${d.name} löschen`,
        onclick: () => undoable(`${d.name} gelöscht`, () => { store.depts = store.depts.filter((x) => x.id !== d.id); }),
      }, icon(ICONS.trash)),
      dragHandle(`${d.name} verschieben`, dropDept)))),
    h('form', {
      class: 'inline-form',
      onsubmit: (e) => {
        e.preventDefault();
        if (!field.value.trim()) return;
        store.depts.push({ id: uid(), name: field.value.trim() });
        commit();
      },
    }, field, h('button', { class: 'secondary' }, 'Hinzufügen')),
    store.id === OTHER ? null : h('button', {
      type: 'button', class: 'plain danger', onclick: () => deleteStore(store),
    }, 'Laden löschen'),
  ]];
}

function deleteStore(store) {
  undoable(`${store.name} gelöscht`, () => {
    const isAny = ANY_STORES.includes(store.id);
    const rest = isAny && ANY_STORES.find((id) => id !== store.id && storeById(id));
    const fix = (id) => (id === store.id ? OTHER : id === ANY && isAny ? rest || OTHER : id);
    for (const i of state.items) {
      i.store = fix(i.store);
      if (i.done) i.doneIn = i.store === ANY ? i.doneIn : i.store;
    }
    for (const [k, v] of Object.entries(state.memory)) {
      if (v === store.id) delete state.memory[k];
      else state.memory[k] = fix(v);
    }
    delete state.learned[store.id];
    state.stores = state.stores.filter((s) => s.id !== store.id);
    if (state.tab === store.id) state.tab = state.stores[0].id;
    history.replaceState(null, '', '#/einstellungen');
  });
}

/* ---------- Backup ---------- */

function exportBackup() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' }));
  const day = new Date().toLocaleDateString('sv-SE');
  h('a', { href: url, download: `einkaufsliste-${day}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function importBackup(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const next = cleanState(JSON.parse(await file.text()));
    undoable('Backup eingelesen', () => { state = next; });
  } catch (err) {
    console.error(err);
    toast('Diese Datei ist kein gültiges Backup.');
  }
}

/* ---------- Start ---------- */

let lastRoute;
function render() {
  const [, page = 'liste', id] = location.hash.split('/');
  const store = page === 'laden' && storeById(id);
  const [head, body] = store ? viewStore(store)
    : page === 'mitnehmen' ? viewPack()
      : page === 'einstellungen' || page === 'laden' ? viewSettings() : viewLists();

  const tabsScroll = $('.tabs')?.scrollLeft || 0;
  const scroll = main.scrollTop;
  $('#header').replaceChildren(...head);
  main.replaceChildren(...body.filter(Boolean));
  main.scrollTop = lastRoute === location.hash ? scroll : 0;
  lastRoute = location.hash;
  const tabs = $('.tabs');
  if (tabs) {
    tabs.scrollLeft = tabsScroll;
    tabs.querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  const active = page === 'mitnehmen' ? 'mitnehmen' : page === 'einstellungen' || page === 'laden' ? 'einstellungen' : 'liste';
  for (const a of document.querySelectorAll('#nav a')) {
    if (a.hash === `#/${active}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  $('#add').hidden = active !== 'liste';
  const n = state.pack.filter((p) => !p.packed).length;
  $('#pack-count').hidden = !n;
  $('#pack-count').textContent = n;
}

$('#add').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#add-input').value.trim();
  if (name) askStore(name);
});
addEventListener('hashchange', render);
// Falls die App doppelt offen ist: Änderungen aus dem anderen Fenster übernehmen.
addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) { state = loadState(); render(); } });

render();
navigator.storage?.persist?.(); // bittet den Browser, die Daten nicht automatisch zu löschen
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
