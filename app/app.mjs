import { birdArt } from './art.mjs';
import * as C from './core.mjs';

/* ---------- narzędzia ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 2) => Number(x).toLocaleString('pl-PL', { maximumFractionDigits: d });
const zl = x => Number(x).toLocaleString('pl-PL', { style: 'currency', currency: 'PLN' });
const day = s => (/^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0, 10).split('-').reverse().join('.') : 'brak daty');
const num = v => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const ext = (url, label, cls = '') => (C.safeUrl(url) ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>` : '');
const HOUR = 3600000;

const BIRDS = [
  { id: 'kury-nioski-lekkie', name: 'Kury nioski', sub: 'lekkie', kind: 'hen', color: '#b07644' },
  { id: 'brojlery', name: 'Brojlery', sub: 'kurczęta mięsne', kind: 'hen', color: '#d2bc8e' },
  { id: 'kaczki', name: 'Kaczki', sub: 'chów i tucz', kind: 'duck', color: '#7a968c' },
  { id: 'gesi', name: 'Gęsi', sub: 'mięso, rozród', kind: 'goose', color: '#c3cab8' },
  { id: 'indyki', name: 'Indyki', sub: 'indory, indyczki', kind: 'turkey', color: '#877566' },
  { id: 'kury-nioski-ciezkie', name: 'Kury nioski', sub: 'ciężkie', kind: 'hen', color: '#886642' },
];
const birdOf = id => BIRDS.find(b => b.id === id) || BIRDS[0];
const WOJ = ['dolnoslaskie:dolnośląskie', 'kujawsko-pomorskie:kujawsko-pomorskie', 'lubelskie:lubelskie', 'lubuskie:lubuskie', 'lodzkie:łódzkie', 'malopolskie:małopolskie', 'mazowieckie:mazowieckie', 'opolskie:opolskie', 'podkarpackie:podkarpackie', 'podlaskie:podlaskie', 'pomorskie:pomorskie', 'slaskie:śląskie', 'swietokrzyskie:świętokrzyskie', 'warminsko-mazurskie:warmińsko-mazurskie', 'wielkopolskie:wielkopolskie', 'zachodniopomorskie:zachodniopomorskie'].map(x => x.split(':'));
const BRAKUJE = [['', 'cokolwiek'], ['bialko', 'białko'], ['energia', 'energię'], ['wapn', 'wapń'], ['fosfor', 'fosfor'], ['sod', 'sód'], ['lizyna', 'lizynę'], ['metionina', 'metioninę'], ['treonina', 'treoninę'], ['tryptofan', 'tryptofan'], ['mangan', 'mangan'], ['cynk', 'cynk'], ['zelazo', 'żelazo'], ['selen', 'selen'], ['jod', 'jod'], ['miedz', 'miedź'], ['witamina_a', 'witaminę A'], ['witamina_d3', 'witaminę D3'], ['witamina_e', 'witaminę E']];
const KATEGORIE = ['Koncentraty', 'Premiksy', 'Dodatki mineralne', 'Produkty uboczne, śruty i oleje', 'Aminokwasy i dodatki paszowe', 'Mieszanki do osobnego karmidła', 'Ziarna, nasiona i strączkowe', 'Gotowe mieszanki (pełnoporcjowe)', 'Pasze uzupełniające'];
const GATUNKI = [['', 'wszystkie'], ['nioski', 'nioski'], ['odchow', 'odchów kurek'], ['brojlery', 'brojlery'], ['kaczki', 'kaczki'], ['gesi', 'gęsi'], ['indyki', 'indyki'], ['przepiorki', 'przepiórki']];
const ICON = {
  home: '<path d="M3 10l7-6 7 6v7H3z"/>',
  mix: '<path d="M3 6h14M3 10h14M3 14h14"/><circle cx="7" cy="6" r="2" fill="#fff"/><circle cx="13" cy="10" r="2" fill="#fff"/><circle cx="9" cy="14" r="2" fill="#fff"/>',
  shop: '<path d="M4 7h12l-1 10H5zM7 7a3 3 0 016 0"/>',
  list: '<path d="M3 5h8M3 10h8M3 15h8M14 5l1.5 1.5L18 4M14 10l1.5 1.5L18 9"/>',
  back: '<path d="M12 4l-6 6 6 6"/>',
};
const icon = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------- stan ---------- */
const KEY = 'obrok-v1';
let db = { flocks: [], active: null };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.flocks)) db = s; } catch { /* pusty start */ }
db.prices ||= {}; // ostatnio wpisane ceny hodowcy, wspólne dla wszystkich stad
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Nie udało się zapisać na urządzeniu.'); } }
let guest = null; // mieszanka z linku: tylko w pamięci karty, do zapisanych stad trafia dopiero po kliknięciu
const flock = () => guest || db.flocks.find(f => f.id === db.active) || null;

// Ceny, oferty i wyniki tylko w pamięci karty, najwyżej godzinę (warunki Dane Rolne).
// Skład surowców (CC BY 4.0, bez cen) trzymamy na urządzeniu przez tydzień: bilans liczy się wtedy bez zapytań do API.
const PROF_KEY = 'obrok-prof-v1', WEEK = 7 * 24 * 3600000;
let prof = {}, profBulk = false;
try { const s = JSON.parse(localStorage.getItem(PROF_KEY) || 'null'); if (s && Date.now() - s.at < WEEK) { prof = s.items || {}; profBulk = !!s.bulk; } } catch { /* pobierzemy ponownie */ }
const profMissing = f => f.mix.filter(x => !(x.nazwa in prof)).map(x => x.nazwa);
const PROF_CATS = ['Ziarna, nasiona i strączkowe', 'Produkty uboczne, śruty i oleje', 'Dodatki mineralne'];
// Trzy zapytania o całe kategorie zamiast jednego na surowiec: mieści się w limicie API i wystarcza na tydzień.
async function loadProfiles(names) {
  const keep = d => { for (const x of d.surowce || []) if (x.sklad_pelny) prof[x.nazwa] = C.slimProfile(x.sklad_pelny); return d; };
  try {
    if (!profBulk) {
      // Jedno zapytanie o wszystkie kategorie; gdy brama go jeszcze nie przyjmuje, niżej zapas ze stronicowaniem.
      const all = await C.callTool('pasze_skladniki_paszy', { kategorie: PROF_CATS, pelny: true, limit: 300 }).catch(() => null);
      if (all && !all.dalej && (all.surowce || []).length > 40) { keep(all); profBulk = true; }
    }
    if (!profBulk) {
      for (const kategoria of PROF_CATS) {
        let od = 0;
        for (let page = 0; page < 3; page++) {
          const d = keep(await C.callTool('pasze_skladniki_paszy', { kategoria, pelny: true, limit: 40, od }));
          if (!d.dalej) break;
          od = d.dalej.od;
        }
      }
      profBulk = true;
    }
    // Reszta (premiksy, dodatki): pojedynczo i najwyżej pięć, żeby nie zużyć limitu.
    for (const nazwa of names.filter(n => !(n in prof)).slice(0, 5)) keep(await C.callTool('pasze_skladniki_paszy', { zapytanie: nazwa, pelny: true, limit: 10 }));
  } catch { /* bez składu bilans policzy Moja Pasza */ }
  try { localStorage.setItem(PROF_KEY, JSON.stringify({ at: Date.now(), bulk: profBulk, items: Object.fromEntries(Object.entries(prof).filter(([, v]) => v)) })); } catch { /* zostaje w pamięci */ }
  for (const n of names) if (!(n in prof)) prof[n] = null; // do końca sesji: ten surowiec ocenia API
}
let profJob = null;
function warmProfiles(f) { const need = profMissing(f); if (need.length && !profJob) profJob = loadProfiles(need).finally(() => { profJob = null; }); return profJob; }
// Bilans do pokazania: świeża ocena API dla tej mieszanki, a bez niej liczenie na urządzeniu.
function balanceOf(f, scale = false) {
  const api = resOf(f); if (api && !scale) return api;
  const last = [...(mem.res[f.id]?.data?.poza_norma || []), ...(mem.res[f.id]?.data?.w_normie || [])];
  const total = C.sumMix(f.mix), mix = scale && total > 0 ? f.mix.map(x => ({ ...x, procent: x.procent * 100 / total })) : f.mix;
  const local = C.localBalance(mix, prof, ctxOf(f)?.norm?.norma, Object.fromEntries(last.map(n => [n.parametr, n.tolerancja_proc]).filter(([, t]) => t > 0)));
  if (!local) return null;
  // Z premiksem API ocenia też mikroelementy, których lokalnie nie liczymy: wtedy bilans zostaje przy API.
  const mine = new Set([...local.poza_norma, ...local.w_normie].map(n => n.parametr));
  return (last.length ? last.every(n => mine.has(n.parametr)) : !f.premix) ? local : null;
}
const mem = { species: null, ctx: {}, res: {}, bad: {}, zam: {}, price: {}, cur: null, shop: { q: '', brakuje: '', gatunek: null, kategoria: '', gmo: false, sort: 'cena_za_kg', items: null, found: 0, next: null } };
const ui = { busy: '', error: '', draft: { bird: BIRDS[0].id, period: '', count: 30, batch: 100 }, form: null, search: null, addPct: 1 };

function newFlock(o) {
  return { id: 'f' + Date.now().toString(36), name: '', bird: BIRDS[0].id, period: '', system: 'sciolka', sex: 'indory', direction: 'mieso', count: 30, doseG: null, layPct: 80, woj: '', batch: 100, stock: {}, picked: null, extra: [], limits: {}, premix: '', exclude: [], buyMissing: true, cel: 'normy', mix: [], mode: 'prosty', horizon: 'partia', offerMode: 'najtaniej', status: null, ...o };
}
const periodsOf = bird => mem.species?.find(s => s.drob === bird)?.okresy || [];
function defaultPeriod(bird) { const p = periodsOf(bird); return p.find(x => x === 'Niesienie (powyżej 45%)') || p.find(x => !x.startsWith('Zarodowe')) || p[0] || ''; }
const ctxKey = f => JSON.stringify(C.baseArgs(f));
const ctxOf = f => { const c = mem.ctx[ctxKey(f)]; return c && Date.now() - c.at < HOUR ? c : null; };
const prices = f => Object.fromEntries(Object.entries(f.limits || {}).filter(([, v]) => v.cena > 0).map(([k, v]) => [k, v.cena]));
const resSig = f => JSON.stringify([C.baseArgs(f), f.mix, f.count, f.doseG, f.woj, f.exclude, prices(f)]);
const resOf = f => { const r = mem.res[f.id]; return r && r.sig === resSig(f) && Date.now() - r.at < HOUR ? r.data : null; };
const doseOf = (f, data) => f.doseG || data?.zapotrzebowanie?.dawka_g_na_sztuke || ctxOf(f)?.norm?.dawka_typowa_g_na_sztuke?.g || null;
const limitOf = (f, nazwa) => ctxOf(f)?.norm?.zalecane_udzialy?.surowce?.find(l => l.nazwy_w_bazie?.includes(nazwa)) || null;
function stadoArgs(f) {
  return { ...C.baseArgs(f), stado: { sztuk: f.count, ...(f.doseG ? { dawka_g: f.doseG } : {}) }, ...(f.woj ? { wojewodztwo: f.woj } : {}), ...(f.exclude.length ? { wyklucz: f.exclude } : {}) };
}
function shopSpecies(f) {
  if (!f) return '';
  if (f.bird.includes('nioski')) return C.isLaying(f) ? 'nioski' : 'odchow';
  return f.bird;
}

/* ---------- wywołania API ---------- */
async function run(label, fn) {
  if (ui.busy) return;
  ui.busy = label; ui.error = ''; render();
  try { await fn(); } catch (e) { ui.error = e.message || String(e); } finally { ui.busy = ''; render(); }
}
function kick(label, fn) { if (!ui.busy && !ui.error) queueMicrotask(() => run(label, fn)); }

async function loadSpecies() {
  const d = await C.callTool('pasze_normy_drobiu', {});
  if (!Array.isArray(d.gatunki)) throw new Error('Baza nie zwróciła gatunków.');
  mem.species = d.gatunki;
  if (!ui.draft.period) ui.draft.period = defaultPeriod(ui.draft.bird);
}
async function loadCtx(f) {
  const [starter, norm] = await Promise.all([
    C.callTool('pasze_zestaw_startowy', { ...C.baseArgs(f), wariant: f.exclude.includes('soja') ? 'bez_soi' : 'z_soja', ...(f.exclude.length ? { wyklucz: f.exclude } : {}) }).catch(() => C.callTool('pasze_zestaw_startowy', C.baseArgs(f))),
    C.callTool('pasze_normy_drobiu', C.baseArgs(f)),
  ]);
  if (!Array.isArray(starter.skladniki) || !norm.norma) throw new Error('Nie znaleziono zestawu lub norm dla tego etapu. Wybierz inny okres.');
  mem.ctx[ctxKey(f)] = { starter, norm, at: Date.now() };
  if (!f.picked) { f.picked = []; save(); } // hodowca sam zaznacza, z czego miesza
}
function storeResult(f, data) {
  mem.res[f.id] = { data, sig: resSig(f), at: Date.now() };
  f.status = { out: (data.poza_norma || []).length, ready: !!data.karta_mieszanki?.gotowa };
  save();
}
async function evaluate(f) {
  const mix = f.mix.filter(x => x.procent > 0);
  if (!mix.length) throw new Error('Mieszanka jest pusta. Dodaj składniki.');
  const own = prices(f);
  delete mem.bad[f.id];
  const data = await C.callTool('pasze_policz_mieszanke', { ...stadoArgs(f), skladniki: mix.map(x => ({ nazwa: x.nazwa, procent: x.procent, ...(own[x.nazwa] ? { cena: own[x.nazwa] } : {}) })) }).catch(e => { if (e.popraw) mem.bad[f.id] = e.popraw; throw e; });
  if (!Array.isArray(data.poza_norma) || !Array.isArray(data.w_normie)) throw new Error('Brak oceny norm w odpowiedzi.');
  storeResult(f, data);
  return data;
}
// Składniki mieszanki, których baza nie rozpoznała: hodowca je poprawia albo usuwa, zanim cokolwiek policzymy.
const badOf = f => (mem.bad[f.id] || []).filter(b => f.mix.some(x => x.nazwa === b.nazwa && x.procent > 0));
async function autoMix(f, names) {
  const c = ctxOf(f) || (await loadCtx(f), ctxOf(f));
  const skladniki = names ? names.map(nazwa => ({ nazwa, ...(prices(f)[nazwa] ? { cena: prices(f)[nazwa] } : {}) })) : C.buildCandidates(f, c.starter, c.norm);
  const cel = f.mode === 'ekspert' && f.cel === 'najtaniej' ? 'najtaniej' : 'normy';
  if (cel === 'najtaniej') {
    // Cel „najtaniej" wymaga ceny każdego składnika: cena hodowcy, potem cena z bazy.
    const known = name => c.starter.skladniki.find(s => s.nazwa === name)?.cena_do_wyliczen?.cena_za_kg_zl ?? c.starter.premiks?.do_wyboru?.find(p => p.nazwa === name)?.najtansza_oferta?.cena_za_kg_zl ?? mem.price[name];
    const missing = [];
    for (const s of skladniki) { if (!(s.cena > 0)) { const p = known(s.nazwa); if (p > 0) s.cena = p; else missing.push(s.nazwa); } }
    if (missing.length) throw new Error(`Do celu „najtaniej” brakuje ceny: ${missing.join(', ')}. Wpisz cenę przy tych składnikach albo je odznacz.`);
  }
  const data = await C.callTool('pasze_dobierz_proporcje', { ...stadoArgs(f), cel, skladniki });
  if (!Array.isArray(data.mieszanka) || !data.mieszanka.length) throw new Error(data.uwaga || 'Usługa nie zwróciła mieszanki. Zmień składniki.');
  f.mix = data.mieszanka.filter(x => x.procent > 0).map(x => ({ nazwa: x.nazwa, procent: x.procent }));
  storeResult(f, data);
}

/* ---------- wspólne fragmenty ---------- */
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => (el.style.display = 'none'), 3500); }
const head = (f, title, extra = '') => `<div><div class="eyebrow">${esc(f.name)} · ${esc(f.period)}</div><h1>${title}</h1>${extra}</div>`;
const seg = (k, cur, opts, label) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button data-act="seg" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div>`;
const select = (k, cur, opts, attrs = '') => `<select data-f="${k}" ${attrs}>${opts.map(([v, t]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
function sourceNote(d) {
  return `<details class="no-print"><summary>Źródło danych i zastrzeżenia</summary><p>${esc(d?.zrodlo || 'Moja Pasza, moduł Dane Rolne')}</p><p>${esc(d?.zastrzezenie || 'Obliczenie na danych wzorcowych, nie porada lekarza weterynarii ani doradcy żywieniowego.')}</p><p>${esc(d?.licencja || '')}</p><p>${ext('https://danerolne.com', 'Dane Rolne')} · ${ext('https://mojapasza.com', 'Moja Pasza')} · ${ext('https://mojapasza.com/prywatnosc', 'Prywatność')}</p></details>`;
}
function offerLine(o) {
  return `${esc(o.sklep || 'Sklep')}${o.sklep_miejscowosc ? ', ' + esc(o.sklep_miejscowosc) : ''} · ${Number.isFinite(o.cena_za_kg_zl) ? zl(o.cena_za_kg_zl) + '/kg' : 'cena niepodana'} · cena z ${day(o.cena_z_dnia)}`;
}

/* ---------- ekran: start ---------- */
function vStart() {
  const d = ui.draft, ready = !!mem.species;
  if (!ready) kick('Pobieram gatunki i okresy chowu…', loadSpecies);
  return `
  <div class="row between"><span class="h" style="font-size:22px">Obrok</span><span class="m tiny">dane: Dane Rolne · Moja Pasza</span></div>
  <div><h1>Dla kogo mieszasz paszę?</h1><p class="m" style="margin:6px 0 0">Przesuń i wybierz gatunek.</p></div>
  <div class="species">${BIRDS.map(b => `<button class="sp" data-act="pick-bird" data-v="${b.id}" aria-pressed="${d.bird === b.id}">${birdArt(b)}${b.name}<small>${b.sub}</small></button>`).join('')}</div>
  <div><div class="eyebrow" style="margin-bottom:8px">Etap chowu</div><div class="chips">${periodsOf(d.bird).map(p => `<button class="chip" data-act="pick-period" data-v="${esc(p)}" aria-pressed="${d.period === p}">${esc(p)}</button>`).join('') || '<span class="m small">Wczytuję etapy…</span>'}</div></div>
  <div class="grid2">
    <label class="f">Ile ptaków?<input type="number" inputmode="numeric" min="1" max="100000" step="1" data-f="d-count" value="${d.count}"></label>
    <label class="f">Partia paszy (kg)<input type="number" inputmode="decimal" min="1" max="100000" step="1" data-f="d-batch" value="${d.batch}"></label>
  </div>
  <button class="btn" data-act="quick-start" ${ready ? '' : 'disabled'}>Ułóż mieszankę</button>
  <div class="row between" style="margin-top:8px"><h2>Twoje stada</h2><button class="link" data-act="new-flock">Dodaj stado</button></div>
  ${db.flocks.length ? `<div class="stack">${db.flocks.map(f => `<div class="card row" style="gap:0"><button class="flock" style="border:0;background:none" data-act="open-flock" data-v="${f.id}"><span><strong>${esc(f.name)}</strong><br><span class="m small">${fmt(f.count)} szt. · ${esc(f.period)}</span></span>${f.mix.length ? (f.status ? `<span class="badge ${f.status.out ? 'lo' : 'ok'}">${f.status.out ? f.status.out + ' poza normą' : 'w normie'}</span>` : '<span class="badge">do przeliczenia</span>') : '<span class="badge">bez mieszanki</span>'}</button><button class="link" style="padding:0 14px" data-act="edit-flock" data-v="${f.id}">Edytuj</button></div>`).join('')}</div>` : '<p class="m" style="margin:0">Nie masz jeszcze zapisanych stad. Stada zapisują się tylko na tym urządzeniu, bez konta.</p>'}`;
}

/* ---------- ekran: stado ---------- */
function vStado() {
  const s = ui.form; if (!s) { location.hash = ''; return ''; }
  if (!mem.species) kick('Pobieram gatunki…', loadSpecies);
  const editing = db.flocks.some(f => f.id === s.id), per = periodsOf(s.bird);
  const typical = ctxOf(s)?.norm?.dawka_typowa_g_na_sztuke, dose = s.doseG || typical?.g;
  return `
  <a class="back" href="#">${icon('back', 18)}Stada</a>
  <h1>${editing ? 'Edycja stada' : 'Nowe stado'}</h1>
  <label class="f">Nazwa stada<input type="text" maxlength="60" data-f="s-name" value="${esc(s.name)}" placeholder="np. Nioski za stodołą"></label>
  <div class="grid2">
    <label class="f">Gatunek${select('s-bird', s.bird, BIRDS.map(b => [b.id, `${b.name} (${b.sub})`]))}</label>
    <label class="f">Etap chowu${select('s-period', s.period, per.map(p => [p, p]))}</label>
  </div>
  ${s.bird.includes('nioski') ? `<div class="f">System chowu${seg('system', s.system, [['sciolka', 'Ściółka lub wybieg'], ['klatki', 'Klatki']], 'System chowu')}<small>Od systemu zależy norma w okresie nieśności.</small></div>` : ''}
  ${s.bird === 'indyki' ? `<div class="f">Płeć${seg('sex', s.sex, [['indory', 'Indory'], ['indyczki', 'Indyczki']], 'Płeć')}</div>` : ''}
  ${s.bird === 'gesi' ? `<div class="f">Kierunek chowu${seg('direction', s.direction, [['mieso', 'Na mięso'], ['rozrod', 'Na rozród']], 'Kierunek')}</div>` : ''}
  <div class="grid2">
    <label class="f">Liczba ptaków<input type="number" inputmode="numeric" min="1" max="100000" step="1" data-f="s-count" value="${s.count}"></label>
    <label class="f">Dawka na sztukę (g dziennie)<input type="number" inputmode="decimal" min="5" max="1000" step="1" data-f="s-dose" value="${s.doseG ?? ''}" placeholder="${typical ? typical.g : 'typowa z normy'}"><small>Puste pole: typowa dawka z normy.</small></label>
  </div>
  <div class="grid2">
    ${C.isLaying(s) ? `<label class="f">Nieśność (%)<input type="number" inputmode="numeric" min="1" max="100" step="1" data-f="s-lay" value="${s.layPct}"><small>Do kosztu jajka.</small></label>` : ''}
    <label class="f">Województwo${select('s-woj', s.woj, [['', 'nie podaję'], ...WOJ])}<small>Do sklepów z odbiorem osobistym.</small></label>
  </div>
  ${dose ? `<div class="card pad"><div class="eyebrow">To stado zje</div><div class="grid3" style="margin-top:8px">${[[1, 'dziennie'], [7, 'w tydzień'], [30, 'w 30 dni']].map(([n, t]) => `<div><div class="h" style="font-size:20px">${fmt(s.count * dose * n / 1000, 1)} kg</div><div class="m small">${t}</div></div>`).join('')}</div></div>` : ''}
  <button class="btn" data-act="save-flock">${editing ? 'Zapisz zmiany' : 'Zapisz i wybierz składniki'}</button>
  ${editing ? '<button class="link" style="align-self:center;color:#8F3C06" data-act="del-flock">Usuń stado</button>' : ''}
  <p class="m small" style="margin:0;text-align:center">Stado zapisuje się tylko na tym urządzeniu, bez konta.</p>`;
}

/* ---------- ekran: składniki ---------- */
// Wyniki wyszukiwania surowca: osobno skład wzorcowy (własny surowiec, bez etykiety), osobno konkretne produkty ze sklepów.
const isProduct = i => !!(i.producent || i.najtansza_oferta);
function foundRow(f, i, n) {
  const sklad = [[i.bialko_proc, 'białko', '%'], [i.em_mj_kg, 'energia', ' MJ/kg'], [i.wlokno_proc, 'włókno', '%']].filter(([v]) => Number.isFinite(v)).map(([v, t, u]) => `${t} ${fmt(v)}${u}`).join(' · ');
  const o = i.najtansza_oferta, c = i.cena_do_wyliczen, gmo = i.gmo && !/bez gmo/i.test(i.gmo) ? ` · ${esc(i.gmo)}` : '';
  const cena = isProduct(i)
    ? (o && Number.isFinite(o.cena_za_kg_zl) ? `<strong>${zl(o.cena_za_kg_zl)}/kg</strong> · ${esc(o.sklep || 'sklep')}${o.opakowanie_kg ? `, worek ${fmt(o.opakowanie_kg)} kg` : ''} · cena z ${day(o.cena_z_dnia)}` : 'brak aktualnej oferty')
    : (c?.cena_za_kg_zl > 0 ? `w sklepach od ${zl(c.cena_za_kg_zl)}/kg (${day(c.data)}); własny wpiszesz po swojej cenie` : 'bez ceny w bazie: wpiszesz własną');
  const have = f.picked.includes(i.nazwa);
  return `<div class="item"><span>${esc(i.nazwa)}<small>${sklad}${gmo}</small><small>${cena}</small></span>${have ? '<span class="badge ok">na liście</span>' : `<button class="btn ghost sm" data-act="add-ing" data-v="${n}">Dodaj</button>`}</div>`;
}
function foundHtml(f, found) {
  const all = found.map((i, n) => [i, n]), std = all.filter(([i]) => !isProduct(i));
  const shop = all.filter(([i]) => isProduct(i)).sort(([a], [b]) => (a.najtansza_oferta?.cena_za_kg_zl ?? 1e9) - (b.najtansza_oferta?.cena_za_kg_zl ?? 1e9));
  const group = (title, hint, list) => (list.length ? `<div class="grp"><strong>${title}</strong><small>${hint}</small></div>${list.map(([i, n]) => foundRow(f, i, n)).join('')}` : '');
  return `<p class="m small" style="margin:8px 0 0">Masz własny surowiec albo bez etykiety? Wybierz skład wzorcowy. Masz konkretny worek albo chcesz go kupić? Wybierz ten produkt: liczy się jego skład z etykiety i cena ze sklepu.</p>
  <div class="card" style="margin-top:8px">
    ${group('Skład wzorcowy', 'Typowe wartości z tabel żywieniowych, dla surowca własnego, z młyna lub od sąsiada.', std)}
    ${group('Produkty ze sklepów', 'Konkretne worki, od najtańszego za kilogram. Skład według etykiety lub sklepu.', shop)}
  </div>`;
}

function vSkladniki(f) {
  const c = ctxOf(f);
  if (!c) { kick('Pobieram zestaw surowców, premiksy i normy…', () => loadCtx(f)); return head(f, 'Co masz w gospodarstwie?'); }
  const list = [...c.starter.skladniki, ...f.extra.filter(e => !c.starter.skladniki.some(s => s.nazwa === e.nazwa))];
  const expert = f.mode === 'ekspert', premixes = c.starter.premiks?.do_wyboru || [], pm = premixes.find(p => p.nazwa === f.premix);
  applyPriceBook(f);
  const rows = list.map((i, n) => {
    const on = f.picked.includes(i.nazwa), lim = limitOf(f, i.nazwa), own = f.limits[i.nazwa] || {}, base = i.cena_do_wyliczen?.cena_za_kg_zl ?? mem.price[i.nazwa];
    return `<div class="ing"><input type="checkbox" id="ing${n}" data-f="pick" data-n="${esc(i.nazwa)}" ${on ? 'checked' : ''}>
      <label for="ing${n}">${esc(i.nazwa)}<small>${Number(f.stock[i.nazwa]) > 0 ? 'własny zapas' : on ? 'do kupienia' : esc(i.kategoria || '')}${lim?.maks_proc != null && expert ? ` · zalecane do ${fmt(lim.maks_proc)}%` : ''}</small></label>
      <span class="unit"><input class="num" type="number" inputmode="decimal" min="0" step="1" data-f="stock" data-n="${esc(i.nazwa)}" value="${f.stock[i.nazwa] ?? ''}" placeholder="0" aria-label="Zapas: ${esc(i.nazwa)}, kg"><span>kg</span></span>
      <span class="unit price"><input class="num" type="number" inputmode="decimal" min="0" step="0.01" data-f="lim-cena" data-n="${esc(i.nazwa)}" value="${own.cena ?? ''}" placeholder="${base > 0 ? fmt(base, 2) : '—'}" aria-label="Cena: ${esc(i.nazwa)}, zł za kg${base > 0 ? '. Puste pole: cena z bazy ' + fmt(base, 2) + ' zł' : ''}" ${on ? '' : 'disabled'}><span>zł/kg</span></span>
      ${expert && on ? `<div class="expert"><label>min %<input class="num" type="number" inputmode="decimal" min="0" max="100" step="0.5" data-f="lim-min" data-n="${esc(i.nazwa)}" value="${own.min ?? ''}"></label><label>max %<input class="num" type="number" inputmode="decimal" min="0" max="100" step="0.5" data-f="lim-max" data-n="${esc(i.nazwa)}" value="${own.max ?? ''}"></label></div>` : ''}
    </div>`;
  }).join('');
  const found = ui.search;
  return `
  ${head(f, 'Co masz w gospodarstwie?')}
  ${seg('mode', f.mode, [['prosty', 'Prosty'], ['ekspert', 'Ekspert: limity i cel']], 'Tryb')}
  <p class="m" style="margin:0">Zaznacz surowce, z których chcesz ułożyć paszę. <b id="picked-n">${f.picked.length ? 'Wybrane: ' + f.picked.length : 'Nic jeszcze nie wybrano'}</b></p>
  <div class="card"><div class="ing ing-h"><span></span><span>Surowiec</span><span>Zapas</span><span>Cena</span></div>${rows}</div>
  <p class="m tiny" style="margin:0">Zapas: ile masz w magazynie; wpisanie ilości samo zaznacza surowiec. Cena: Twoja ostatnio wpisana; w pustym polu szarym kolorem cena z bazy (sklep lub rynek), której użyjemy do wyceny.</p>
  <details ${found ? 'open' : ''}><summary>Dodaj inny surowiec z bazy</summary>
    <div class="row"><input class="inp" type="search" maxlength="80" data-f="q-ing" placeholder="np. otręby, bobik, łubin" aria-label="Nazwa surowca"><button class="btn ghost sm" data-act="search-ing">Szukaj</button></div>
    ${found ? (found.length ? foundHtml(f, found) : '<p class="m">Brak surowców o tej nazwie.</p>') : ''}
  </details>
  <label class="check"><input type="checkbox" data-f="buy" ${f.buyMissing ? 'checked' : ''}>Pozwól dokupić to, czego zabraknie</label>
  <label class="f">Premiks (stała dawka z etykiety)${select('premix', f.premix, [['', 'Bez premiksu'], ...premixes.map(p => [p.nazwa, `${p.nazwa} · ${fmt(p.dawka_proc)}%`])])}
    <small>${pm ? esc(pm.dawkowanie || '') : 'Bez premiksu wynik nie potwierdza pokrycia witamin i mikroelementów.'}</small></label>
  <div class="row wrap"><span class="eyebrow">Bez:</span>${[['soja', 'soi'], ['gmo', 'GMO']].map(([v, t]) => `<button class="chip" data-act="toggle-ex" data-v="${v}" aria-pressed="${f.exclude.includes(v)}">${t}</button>`).join('')}</div>
  ${expert ? `<div class="f">Cel doboru${seg('cel', f.cel, [['normy', 'Najbliżej norm'], ['najtaniej', 'Najtaniej']], 'Cel doboru')}</div>` : ''}
  <button class="btn" data-act="auto">Dobierz proporcje za mnie</button>
  <button class="btn ghost" data-act="manual">Ustawię udziały sam</button>
  ${sourceNote(c.starter)}`;
}

/* ---------- ekran: bilans ---------- */
function cmpHtml(data) {
  if (!data) return '<div class="pad m">Ustaw udziały tak, żeby suma wynosiła 100%. Porównanie z normą policzymy od razu.</div>';
  const all = [...(data.poza_norma || []), ...(data.w_normie || [])];
  const order = ['Energia metaboliczna', 'Białko ogólne', 'Wapń', 'Fosfor', 'Włókno', 'Sód'];
  all.sort((a, b) => (order.indexOf(a.parametr) + 99) % 99 - (order.indexOf(b.parametr) + 99) % 99);
  return `<div class="cmp-h"><span>Składnik pokarmowy</span><span>Dajesz</span><span>Norma</span><span>Różnica</span></div>
  ${all.map(n => { const d = C.diffLabel(n), w = Math.min(150, Math.max(0, Number(n.procent_normy) || 0)) / 1.5; return `<div class="cmp-r"><div class="g"><span>${esc(n.parametr)} <span class="m tiny">${esc(n.jednostka)}</span></span><strong>${fmt(n.wynik)}</strong><span>${fmt(n.norma)}</span><span class="${d.kind}">${d.text}</span></div><div class="track" role="img" aria-label="${fmt(n.procent_normy, 0)}% normy"><i class="bar-${d.kind}" style="width:${w.toFixed(1)}%"></i><b></b></div></div>`; }).join('')}
  ${data.bez_normy?.length ? `<details style="padding:0 14px"><summary>Pozostałe parametry (bez normy)</summary>${data.bez_normy.map(n => `<p>${esc(n.parametr)}: ${fmt(n.wynik, 3)} ${esc(n.jednostka)}</p>`).join('')}</details>` : ''}`;
}
const sumHtml = (total, okSum) => `<span>Suma udziałów</span><span><span id="sumv">${fmt(total)}</span>%${okSum ? '' : ' <button class="link" data-act="normalize">wyrównaj do 100%</button>'}</span>`;
function bilSource(v) {
  if (!v.data) return '';
  if (v.stale) return 'Tabela dla poprzednich udziałów: przeliczy ją Moja Pasza, gdy suma wyniesie 100%.';
  const scaled = v.okSum ? '' : `Suma to ${fmt(v.total)}%, więc wartości są przeliczone na kilogram tej mieszanki, tak jak po wyrównaniu do 100%. `;
  return scaled + (v.data.lokalnie ? 'Policzone na urządzeniu ze składu surowców z bazy; recepturę i oferty potwierdza Moja Pasza.' : 'Ocena z Moja Pasza.');
}
function bilActions(f, data) {
  const out = data?.poza_norma?.length || 0;
  return `${data ? `<a class="btn" href="#wynik">${out ? `Czym uzupełnić: ${out} poza normą` : 'Zobacz recepturę i koszt'}</a>` : ''}
  <button class="link" style="align-self:center" data-act="fix-auto">Popraw proporcje automatycznie</button>`;
}
// Co pokazać w tabeli: bilans bieżących udziałów, a gdy go nie ma (suma inna niż 100% i ocena tylko z API), ostatni policzony.
const shown = {};
function bilView(f) {
  const total = C.sumMix(f.mix), okSum = Math.abs(total - 100) <= 0.2, bad = badOf(f).length;
  if (bad) return { total, okSum, bad, data: null, stale: false };
  const data = balanceOf(f, !okSum);
  if (data) shown[f.id] = data;
  return { total, okSum, data: data || shown[f.id] || null, stale: !data && !!shown[f.id] };
}
const cmpBody = v => (v.bad ? '<div class="pad lo">Nie wszystkie składniki są w bazie. Popraw albo usuń te oznaczone na liście, wtedy porównamy mieszankę z normą.</div>' : v.data ? cmpHtml(v.data) : v.okSum ? '<div class="pad loading"><span class="spin"></span>Liczę porównanie z normą…</div>' : cmpHtml(null));
function fixHtml(f, nazwa) {
  const b = badOf(f).find(x => x.nazwa === nazwa); if (!b) return '';
  return `<small class="lo">${esc(b.problem || 'brak takiego surowca')}${b.kandydaci.length ? '. Zamień na:' : '. Usuń go i dodaj właściwy przez „Zmień składniki”.'}</small>${b.kandydaci.slice(0, 4).map(k => `<button class="link" data-act="fix-name" data-n="${esc(nazwa)}" data-v="${esc(k)}">${esc(k)}</button>`).join('')}`;
}
function vBilans(f) {
  if (!f.mix.length) { location.hash = '#skladniki'; return ''; }
  if (!ctxOf(f)) { kick('Pobieram normy…', () => loadCtx(f)); return head(f, 'Bilans mieszanki'); }
  // Jest świeża ocena z API (np. po doborze proporcji): skład surowców dociąga się w tle, pierwsze przesunięcie suwaka już go użyje.
  if (profMissing(f).length) { if (resOf(f)) warmProfiles(f); else { kick('Pobieram skład surowców…', () => warmProfiles(f)); return head(f, 'Bilans mieszanki'); } }
  const v = bilView(f);
  if (v.okSum && !v.bad && (!v.data || v.stale)) scheduleEval(0);
  return `
  ${head(f, 'Bilans mieszanki')}
  <div class="bil">
  <div class="stack bil-cmp">
    <div class="card">
      <div class="sum top ${v.okSum ? '' : 'bad'}" id="sum">${sumHtml(v.total, v.okSum)}</div>
      <div id="cmp" class="${v.stale ? 'stale' : ''}">${cmpBody(v)}</div>
    </div>
    <p class="m tiny" style="margin:0">Kreska to norma. Pomarańczowy: za mało, niebieski: za dużo. <span id="bil-src">${bilSource(v)}</span> ${esc(ctxOf(f).norm.normy_zrodlo || '')}</p>
  </div>
  <div class="card bil-mix">
    ${f.mix.map(x => { const lim = limitOf(f, x.nazwa), max = Math.max(5, Math.ceil(Math.max(x.procent * 1.5, Math.min(100, (lim?.maks_proc ?? 60) * 1.25)))); return `<div class="sl"><span class="name">${esc(x.nazwa)}${lim?.maks_proc != null ? `<small>zalecane do ${fmt(lim.maks_proc)}%</small>` : ''}${fixHtml(f, x.nazwa)}</span>
      <span class="unit"><input class="num" type="number" inputmode="decimal" min="0" max="100" step="0.1" data-f="pct" data-n="${esc(x.nazwa)}" value="${x.procent}" aria-label="Udział: ${esc(x.nazwa)}, procent"><span>%</span></span>
      <button class="x" data-act="rm-mix" data-n="${esc(x.nazwa)}" aria-label="Usuń ${esc(x.nazwa)}">×</button>
      <input type="range" min="0" max="${max}" step="0.5" data-f="pct-range" data-n="${esc(x.nazwa)}" value="${x.procent}" aria-label="Udział: ${esc(x.nazwa)}"></div>`; }).join('')}
    <div class="sum"><a href="#skladniki">Zmień składniki</a></div>
  </div>
  <div class="stack bil-act" id="bil-actions">${v.bad ? '' : bilActions(f, v.okSum && !v.stale ? v.data : null)}</div>
  </div>`;
}
let evalTimer = 0, evalSeq = 0;
function scheduleEval(delay = 600) {
  clearTimeout(evalTimer);
  evalTimer = setTimeout(async () => {
    const f = flock(); if (!f || route() !== 'bilans') return;
    if (badOf(f).length) { render(); return; }
    if (Math.abs(C.sumMix(f.mix) - 100) > 0.2) { paintBilans(f); return; }
    const my = ++evalSeq, box = $('#cmp');
    if (box && !resOf(f) && !box.querySelector('.loading')) box.insertAdjacentHTML('afterbegin', '<div class="pad loading" style="padding-bottom:0"><span class="spin"></span>Liczę…</div>');
    try { await evaluate(f); if (my === evalSeq && route() === 'bilans') paintBilans(f); }
    catch (e) { if (my !== evalSeq) return; if (e.popraw) render(); else if (box) box.innerHTML = `<div class="pad lo">${esc(e.message)}</div>`; }
  }, delay);
}
function paintBilans(f) {
  const v = bilView(f), sum = $('#sum'), box = $('#cmp');
  if (sum) { sum.classList.toggle('bad', !v.okSum); sum.innerHTML = sumHtml(v.total, v.okSum); }
  if (box) { box.classList.toggle('stale', v.stale); box.innerHTML = cmpBody(v); }
  if ($('#bil-actions')) $('#bil-actions').innerHTML = v.bad ? '' : bilActions(f, v.okSum && !v.stale ? v.data : null);
  if ($('#bil-src')) $('#bil-src').textContent = bilSource(v);
  return v;
}

/* ---------- ekran: receptura ---------- */
function vWynik(f) {
  if (!f.mix.length) { location.hash = '#skladniki'; return ''; }
  if (badOf(f).length) { location.hash = '#bilans'; return ''; }
  const data = resOf(f);
  if (!data) { kick('Liczę mieszankę i sprawdzam oferty…', () => evaluate(f)); return head(f, 'Receptura'); }
  const rows = C.quantityRows(data.mieszanka, f.batch, f.stock), cost = C.mixCost(data.mieszanka, prices(f));
  const dose = doseOf(f, data), ready = data.karta_mieszanki?.gotowa, out = data.poza_norma || [];
  const egg = C.isLaying(f) && dose ? C.eggCost(cost.perKg, dose, f.layPct) : null;
  const dates = data.mieszanka.map(x => x.cena_do_wyliczen?.data || x.cena_do_wyliczen?.okres?.do).filter(Boolean).sort();
  const warn = [...(data.uwagi || []), ...(data.ostrzezenia || [])].filter(x => typeof x === 'string');
  return `
  ${head(f, `Receptura na ${fmt(f.batch)} kg`)}
  <div class="print-only small">Policzono ${new Date(mem.res[f.id].at).toLocaleString('pl-PL')} · ${esc(data.policzone_dla || '')} · ${esc(data.normy_zrodlo || '')}</div>
  <div class="notice ${ready ? 'ok' : 'lo'}"><strong>${ready ? (out.length ? 'Przepis gotowy, ale nie wszystko jest w normie.' : 'Mieszanka mieści się w normie.') : 'To jeszcze nie jest gotowa pasza.'}</strong> ${ready ? `${out.length ? esc(out.map(n => `${n.parametr}: ${n.ocena}`).join(' · ')) + '. ' : ''}${f.premix ? '' : 'Bez premiksu nie potwierdzamy pokrycia witamin i mikroelementów.'}` : esc((data.karta_mieszanki?.brakuje || out.map(n => `${n.parametr}: ${n.ocena}`)).join(' · '))}</div>
  <div class="wide">
  <div class="stack">
    <label class="f no-print" style="max-width:200px">Partia paszy (kg)<input type="number" inputmode="decimal" min="1" max="100000" step="1" data-f="batch" value="${f.batch}"></label>
    <div class="card">
      <div class="tbl head"><span>Składnik</span><span>Udział</span><span>Wsyp</span><span>Dokup</span></div>
      ${rows.map(r => `<div class="tbl"><span>${esc(r.nazwa)}${r.left > 0 ? `<small>w zapasie zostanie ${fmt(r.left, 1)} kg</small>` : ''}</span><span>${fmt(r.procent)}%</span><strong>${fmt(r.needed)} kg</strong><span class="${r.buy > 0.001 ? 'buy' : 'm'}">${fmt(r.buy)} kg</span></div>`).join('')}
    </div>
    <div class="grid3">
      <div class="card stat"><div class="h">${zl(cost.perKg)}</div><div class="m tiny">za kg paszy</div></div>
      ${dose ? `<div class="card stat"><div class="h">${zl(C.birdCost30(cost.perKg, dose))}</div><div class="m tiny">na ptaka, 30 dni</div></div>` : ''}
      ${egg != null ? `<div class="card stat"><div class="h">${zl(egg)}</div><div class="m tiny">za jajko przy ${fmt(f.layPct)}%</div></div>` : ''}
    </div>
    <p class="m tiny" style="margin:0">${cost.missing.length ? `Niepełna wycena, bez ceny: ${esc(cost.missing.join(', '))}. ` : ''}Szacunek z cen w bazie${dates.length ? ` (${day(dates[0])}–${day(dates[dates.length - 1])})` : ''} i Twoich cen. Tylko pasza, bez dostawy.${dose ? ` Dawka ${fmt(dose)} g na sztukę dziennie.` : ''}</p>
  </div>
  <div class="stack">
    ${data.uzupelnienia?.length ? `<h2 class="no-print">Czym uzupełnić braki</h2><div class="card no-print">${data.uzupelnienia.map(g => { const p = (g.propozycje || [])[0], alt = (g.propozycje || []).slice(1, 3); if (!p) return ''; const o = p.najtansza_oferta; return `<div class="item"><span><strong>${esc(g.parametr)}:</strong> ${esc(p.nazwa)} ${p.dodaj_proc != null ? '+' + fmt(p.dodaj_proc) + '%' : ''}<small>${o ? offerLine(o) : p.juz_w_mieszance ? 'już w mieszance, zwiększ udział' : 'surowiec z bazy'}${alt.length ? '<br>albo: ' + alt.map(a => `${esc(a.nazwa)}${a.dodaj_proc != null ? ' ' + fmt(a.dodaj_proc) + '%' : ''}`).join(', ') : ''}</small></span>${p.dodaj_proc > 0 ? `<button class="btn ghost sm" data-act="add-sup" data-n="${esc(p.nazwa)}" data-p="${p.dodaj_proc}">Dodaj</button>` : ''}</div>`; }).join('')}</div>` : ''}
    ${data.sugestie?.length ? `<details class="no-print"><summary>Jak poprawić mieszankę</summary>${data.sugestie.map(s => `<p>${esc(s)}</p>`).join('')}</details>` : ''}
    ${warn.length ? `<details class="no-print" open><summary>Uwagi źródła</summary>${warn.map(s => `<p>${esc(s)}</p>`).join('')}</details>` : ''}
    <div class="grid2 no-print"><button class="btn ghost" data-act="print">Drukuj recepturę</button><a class="btn" href="#zakupy">Lista zakupów</a></div>
    <a class="link no-print" style="align-self:center" href="#bilans">Zmień udziały w bilansie</a>
    ${sourceNote(data)}
  </div></div>`;
}

/* ---------- ekran: sklep ---------- */
async function loadShop(more = false) {
  const s = mem.shop, f = flock();
  if (s.gatunek === null) s.gatunek = shopSpecies(f);
  const sort = (s.sort === 'zawartosc' || s.sort === 'cena_skladnika') && !s.brakuje ? 'cena_za_kg' : s.sort;
  const d = await C.callTool('pasze_szukaj_dodatkow', {
    limit: 20, sortuj: sort, ...(more && s.next != null ? { od: s.next } : {}),
    ...(s.q.trim() ? { zapytanie: s.q.trim() } : {}), ...(s.brakuje ? { brakuje: s.brakuje } : {}), ...(s.gatunek ? { gatunek: s.gatunek } : {}),
    ...(s.kategoria ? { kategoria: s.kategoria } : {}), ...(s.gmo ? { bez_gmo: true } : {}), ...(f?.woj ? { wojewodztwo: f.woj } : {}), ...(f && doseOf(f) ? { dawka_g: doseOf(f) } : {}),
  });
  s.items = more ? [...(s.items || []), ...(d.wyniki || [])] : (d.wyniki || []);
  s.found = d.znaleziono ?? s.items.length; s.next = d.dalej?.od ?? null; s.at = Date.now(); s.meta = d;
}
function prodCard(i) {
  const o = i.najtansza_oferta;
  return `<a class="card prod" href="#produkt" data-act="open-prod" data-n="${esc(i.nazwa)}"><span><strong>${esc(i.nazwa)}</strong><small>${esc(i.kategoria || '')}${i.zawartosc ? ` · ${esc(i.zawartosc.parametr)} ${fmt(i.zawartosc.wartosc)}${esc(i.zawartosc.jednostka)}` : ''}${/^bez GMO/.test(i.gmo || '') ? ' · bez GMO' : ''}</small><small>${o ? `${esc(o.sklep)}${o.sklep_miejscowosc ? ', ' + esc(o.sklep_miejscowosc) : ''} · ${esc(o.odbior || '')} · cena z ${day(o.cena_z_dnia)}` : 'brak oferty w bazie'}</small></span>${o && Number.isFinite(o.cena_za_kg_zl) ? `<span class="price"><strong>${zl(o.cena_za_kg_zl)}</strong>/kg<small class="m tiny" style="display:block">${zl(o.cena_zl)} / ${fmt(o.opakowanie_kg)} kg</small>${i.koszt_na_kure_30_dni_zl != null ? `<small class="m tiny" style="display:block">${zl(i.koszt_na_kure_30_dni_zl)} na kurę / 30 dni</small>` : ''}</span>` : ''}</a>`;
}
function vSklep() {
  const s = mem.shop;
  if (s.gatunek === null) s.gatunek = shopSpecies(flock());
  if (!s.items || Date.now() - s.at > HOUR) kick('Szukam w sklepach…', () => loadShop());
  const sorts = [['cena_za_kg', 'Cena za kg, rosnąco'], ['nazwa', 'Nazwa A–Z'], ['koszt_na_kure', 'Koszt na kurę'], ...(s.brakuje ? [['zawartosc', 'Zawartość składnika'], ['cena_skladnika', 'Cena 100 g składnika']] : [])];
  return `
  <div><h1>Sklep</h1><div class="m small">Dodatki, premiksy, surowce i gotowe pasze z polskich sklepów. Ceny z datą sprawdzenia.</div></div>
  <form class="row" data-form="shop"><input class="inp" type="search" maxlength="80" data-f="shop-q" value="${esc(s.q)}" placeholder="np. kreda, premiks, Dolfos" aria-label="Szukaj po nazwie lub producencie"><button class="btn sm" type="submit">Szukaj</button></form>
  <div class="grid2">
    <label class="f">Uzupełnia${select('shop-brakuje', s.brakuje, BRAKUJE)}</label>
    <label class="f">Dla kogo${select('shop-gatunek', s.gatunek, GATUNKI)}</label>
    <label class="f">Kategoria${select('shop-kategoria', s.kategoria, [['', 'wszystkie'], ...KATEGORIE.map(k => [k, k])])}</label>
    <label class="f">Sortuj${select('shop-sort', sorts.some(x => x[0] === s.sort) ? s.sort : 'cena_za_kg', sorts)}</label>
  </div>
  <label class="check"><input type="checkbox" data-f="shop-gmo" ${s.gmo ? 'checked' : ''}>Tylko bez GMO</label>
  ${s.items ? `<div class="m small">${fmt(s.found)} ${s.found === 1 ? 'produkt' : 'produktów'}${s.meta?.szukano ? ' · ' + esc(s.meta.szukano) : ''}</div>
    <div class="stack">${s.items.map(prodCard).join('') || '<p class="m">Nic nie znaleziono. Zmień filtry albo nazwę.</p>'}</div>
    ${s.next != null ? '<button class="btn ghost" data-act="shop-more">Pokaż więcej</button>' : ''}
    <p class="m tiny" style="margin:0">${esc(s.meta?.uwaga_o_cenach || 'To nie są ceny bieżące. Przed zakupem sprawdź cenę w sklepie.')} ${esc(s.meta?.neutralnosc || '')}</p>${sourceNote(s.meta)}` : ''}`;
}

/* ---------- ekran: produkt ---------- */
const SKLAD = { ca: 'wapń', p: 'fosfor', na: 'sód', bialko: 'białko', em: 'energia', wlokno: 'włókno', tluszcz: 'tłuszcz', lizyna: 'lizyna', metionina: 'metionina' };
const skladText = s => Object.entries(s).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => { const base = k.replace(/_(proc|mj_kg)$/, ''); return `${SKLAD[base] || base} ${fmt(v)}${k.endsWith('_mj_kg') ? ' MJ/kg' : '%'}`; }).join(' · ');
function offerBox(o, kg) {
  const cost = kg > 0 ? C.packageCost(kg, o) : null;
  return `<div class="card pad"><div class="row between"><strong>${esc(o.sklep || 'Sklep')}</strong><span><strong style="font-size:18px">${Number.isFinite(o.cena_za_kg_zl) ? zl(o.cena_za_kg_zl) : '—'}</strong>/kg</span></div>
    <div class="m small" style="margin-top:4px">${Number.isFinite(o.cena_zl) ? zl(o.cena_zl) : ''}${o.opakowanie_kg ? ` za ${fmt(o.opakowanie_kg)} kg` : ''}${o.sklep_miejscowosc ? ' · ' + esc(o.sklep_miejscowosc) : ''}${o.sklep_wojewodztwo ? ', ' + esc(o.sklep_wojewodztwo) : ''}</div>
    <div class="m small" style="margin-top:4px">${esc(o.odbior || '')}${(o.punkty_odbioru || []).map(p => `<br>${esc(p.adres)}, ${esc(p.godziny)}`).join('')}</div>
    ${cost ? `<div class="small" style="margin-top:4px">Na Twoją listę: ${cost.packages} op. (${fmt(cost.kg)} kg) = <strong>${zl(cost.total)}</strong> + dostawa</div>` : ''}
    <div class="small" style="margin-top:6px;font-weight:600">Cena z ${day(o.cena_z_dnia)}. Sprawdź w sklepie przed zakupem.</div>
    ${ext(o.url, 'Otwórz w sklepie', 'btn') ? `<div style="margin-top:10px">${ext(o.url, 'Otwórz w sklepie', 'btn')}</div>` : ''}</div>`;
}
function vProdukt() {
  const p = mem.cur, f = flock();
  if (!p) { location.hash = '#sklep'; return ''; }
  const z = mem.zam[p.nazwa];
  if (!z) kick('Szukam zamienników…', async () => { mem.zam[p.nazwa] = await C.callTool('pasze_zamienniki_dodatku', { nazwa: p.nazwa, ...(f?.woj ? { wojewodztwo: f.woj } : {}), ...(f && doseOf(f) ? { dawka_g: doseOf(f) } : {}) }).catch(e => ({ zamienniki: [], blad: e.message })); });
  const inMix = f?.mix.find(x => x.nazwa === p.nazwa), notes = p.przypisy_dla_gatunku || [];
  const sklad = z?.sklad_tego_produktu ? skladText(z.sklad_tego_produktu) : '';
  return `
  <a class="back" href="#sklep">${icon('back', 18)}Sklep</a>
  <h1 style="font-size:22px">${esc(p.nazwa)}</h1>
  <div class="row wrap" style="gap:6px"><span class="tag">${esc(p.kategoria || 'Produkt')}</span>${p.gmo ? `<span class="tag">${esc(p.gmo)}</span>` : ''}${p.eko && !/nie oceniano/.test(p.eko) ? `<span class="tag">${esc(p.eko)}</span>` : ''}</div>
  <div class="card pad stack" style="gap:6px">
    ${p.producent ? `<div><span class="eyebrow">Producent</span><br>${esc(p.producent)}</div>` : ''}
    ${p.dawkowanie ? `<div><span class="eyebrow">Dawkowanie</span><br>${esc(p.dawkowanie)}</div>` : ''}
    ${sklad ? `<div><span class="eyebrow">Skład</span><br>${esc(sklad)}</div>` : p.zawartosc ? `<div><span class="eyebrow">${esc(p.zawartosc.parametr)}</span><br>${fmt(p.zawartosc.wartosc)}${esc(p.zawartosc.jednostka)}</div>` : ''}
    ${notes.map(n => `<div><span class="eyebrow">${esc(n.dla || '')}: ${esc(n.stopien || '')}${n.ograniczenie ? ', ' + esc(n.ograniczenie) : ''}</span><br><span class="small">${esc(n.powod || '')}</span></div>`).join('')}
    ${p.sklad_sprawdzony ? `<div class="m tiny">Skład ${esc(p.zrodlo_skladu || '')}, sprawdzony ${day(p.sklad_sprawdzony)}.</div>` : ''}
  </div>
  ${p.najtansza_oferta ? offerBox(p.najtansza_oferta) : '<div class="notice">Brak datowanej oferty tego produktu w bazie.</div>'}
  ${f ? (inMix ? `<div class="notice ok">Ten produkt jest w mieszance stada „${esc(f.name)}”: ${fmt(inMix.procent)}%.</div>` : `<div class="card pad"><div class="eyebrow">Dodaj do mieszanki: ${esc(f.name)}</div><div class="row" style="margin-top:8px"><span class="unit" style="flex:0 0 110px"><input class="num" style="height:46px" type="number" inputmode="decimal" min="0.1" max="50" step="0.1" data-f="add-pct" value="${ui.addPct}" aria-label="Udział w mieszance, procent"><span>%</span></span><button class="btn ghost" style="flex:1" data-act="add-to-mix">Dodaj i przelicz</button></div><div class="m tiny" style="margin-top:6px">Pozostałe składniki zmniejszymy proporcjonalnie. Dawkę sprawdź na etykiecie.</div></div>`) : ''}
  <div><h2>Zamienniki</h2><p class="m small" style="margin:2px 0 0">${esc(z?.zastrzezenie || 'Ten sam rodzaj nie oznacza tego samego składu. Po zamianie przeliczamy mieszankę.')}</p></div>
  ${z ? (z.zamienniki?.length ? `<div class="card">${z.zamienniki.map((a, n) => { const o = a.najtansza_oferta; return `<div class="item"><span><a href="#produkt" data-act="open-zam" data-v="${n}"><strong>${esc(a.nazwa)}</strong></a><small>${o ? offerLine(o) : 'brak oferty w bazie'}${a.sklad ? '<br>' + esc(skladText(a.sklad)) : ''}</small></span>${inMix ? `<button class="btn ghost sm" data-act="swap" data-v="${n}">Zamień</button>` : ''}</div>`; }).join('')}</div>` : `<p class="m">${esc(z.blad || 'Baza nie podaje zamienników tego produktu.')}</p>`) : ''}`;
}

/* ---------- ekran: lista zakupów ---------- */
function shoppingModel(f, data) {
  const dose = doseOf(f, data), total = f.horizon === '30dni' && dose ? f.count * dose * 30 / 1000 : f.batch;
  const rows = C.quantityRows(data.mieszanka, total, f.stock);
  const buy = rows.filter(r => r.buy > 0.001).map(r => ({ ...r, offers: data.gdzie_kupic?.find(g => g.skladnik === r.nazwa)?.oferty || [] }));
  return { total, rows, own: rows.filter(r => r.used > 0.001), chosen: C.chooseOffers(buy, f.offerMode, f.woj) };
}
function vZakupy(f) {
  if (!f.mix.length) { location.hash = '#skladniki'; return ''; }
  if (badOf(f).length) { location.hash = '#bilans'; return ''; }
  const data = resOf(f);
  if (!data) { kick('Liczę mieszankę i sprawdzam oferty…', () => evaluate(f)); return head(f, 'Lista zakupów'); }
  const dose = doseOf(f, data), m = shoppingModel(f, data);
  const sum = m.chosen.reduce((s, c) => s + (c.pick?.cost.total || 0), 0), shops = new Set(m.chosen.filter(c => c.pick).map(c => c.pick.offer.sklep));
  const unpriced = m.chosen.filter(c => !c.pick);
  return `
  ${head(f, 'Lista zakupów', `<div class="m small" style="margin-top:2px">${fmt(m.total, 1)} kg paszy${f.horizon === '30dni' ? ` · 30 dni dla ${fmt(f.count)} ptaków` : ' · jedna partia'}</div>`)}
  <div class="stack no-print">
    ${seg('horizon', f.horizon, [['partia', `Partia ${fmt(f.batch)} kg`], ...(dose ? [['30dni', 'Zapas na 30 dni']] : [])], 'Na ile kupujesz')}
    ${seg('offerMode', f.offerMode, [['najtaniej', 'Najtaniej'], ['sklep', 'Jeden sklep'], ['blisko', 'Odbiór blisko']], 'Sposób doboru ofert')}
    ${f.offerMode === 'blisko' && !f.woj ? '<div class="notice lo">Podaj województwo w ustawieniach stada, żeby znaleźć sklepy z odbiorem osobistym.</div>' : ''}
  </div>
  ${m.chosen.length ? `<div class="stack">${m.chosen.map(c => { const o = c.pick?.offer, k = c.pick?.cost; return `<div class="card pad">
      <div class="row between"><strong>${esc(o?.produkt || c.nazwa)}</strong><strong>${k ? zl(k.total) : ''}</strong></div>
      <div>${k ? `${k.packages} × ${fmt(o.opakowanie_kg)} kg <span class="m">· potrzeba ${fmt(c.buy, 1)} kg, zostanie ${fmt(k.extra, 1)} kg</span>` : `<span class="m">potrzeba ${fmt(c.buy, 1)} kg</span>`}</div>
      ${o ? `<div class="m tiny" style="margin-top:2px">${offerLine(o)}${o.odbior ? ' · ' + esc(o.odbior) : ''}${c.fallback ? ` · <strong>${f.offerMode === 'blisko' ? 'brak odbioru w Twoim województwie' : 'tego sklep nie ma, najtańsza z innego'}</strong>` : ''}</div>` : `<div class="m tiny" style="margin-top:2px">Brak oferty sklepowej w bazie, pozycja bez ceny na liście.${c.cena_do_wyliczen?.opis ? ` Orientacyjnie: ${zl(c.cena_do_wyliczen.cena_za_kg_zl)}/kg (${esc(c.cena_do_wyliczen.opis)}).` : ''}</div>`}
      <div class="row wrap no-print" style="gap:4px 16px">${o ? ext(o.url, 'Otwórz ofertę', 'link') : ext(c.cena_do_wyliczen?.url, 'Źródło ceny', 'link')}<button class="link" data-act="find-sub" data-n="${esc(c.nazwa)}">Szukaj zamiennika</button></div>
      ${c.alt.length ? `<details class="no-print"><summary>Inne oferty (${c.alt.length})</summary>${c.alt.slice(0, 5).map(a => `<p>${esc(a.offer.produkt || c.nazwa)}: ${a.cost.packages} × ${fmt(a.offer.opakowanie_kg)} kg = <strong>${zl(a.cost.total)}</strong><br><span class="m tiny">${offerLine(a.offer)}</span> ${ext(a.offer.url, 'otwórz')}</p>`).join('')}</details>` : ''}
    </div>`; }).join('')}</div>` : '<div class="notice ok">Masz wystarczające zapasy na tę ilość paszy.</div>'}
  ${m.own.length ? `<div class="card pad" style="background:#E9EFE4"><div class="eyebrow">Z własnych zapasów</div><div style="margin-top:4px">${m.own.map(r => `${esc(r.nazwa)} ${fmt(r.used, 1)} kg <span class="m">z ${fmt(r.available, 1)} kg</span>`).join(' · ')}</div></div>` : ''}
  ${m.chosen.length ? `<div><div class="row between"><span style="font-weight:600">${unpriced.length ? 'Pozycje z ceną razem' : 'Towar razem'}</span><span class="h" style="font-size:24px">${zl(sum)}</span></div>
    <p class="m small" style="margin:4px 0 0">${shops.size} ${shops.size === 1 ? 'sklep' : shops.size < 5 ? 'sklepy' : 'sklepów'}${unpriced.length ? `, ${unpriced.length} poz. bez ceny` : ''}. Dostawa osobno: koszt w koszyku każdego sklepu. Nie składamy zamówień, linki prowadzą do sklepów. Ceny z dat podanych przy ofertach.</p></div>
  <div class="grid2 no-print"><button class="btn ghost" data-act="print">Drukuj listę</button><button class="btn" data-act="share">Wyślij listę</button></div>` : ''}
  ${data.sprawdz_tez?.length ? `<details class="no-print"><summary>Sklepy, których nie przeszukaliśmy</summary><p>${esc(data.sprawdz_tez_uwaga || '')}</p>${data.sprawdz_tez.map(s => `<p>${esc(s.skladnik)}: ${ext(s.url, s.sklep)}</p>`).join('')}</details>` : ''}
  ${sourceNote(data)}`;
}
function shareText(f, data) {
  const m = shoppingModel(f, data);
  return [`Lista zakupów: ${f.name} (${fmt(m.total, 1)} kg paszy)`, ...m.chosen.map(c => c.pick ? `- ${c.pick.offer.produkt || c.nazwa}: ${c.pick.cost.packages} × ${fmt(c.pick.offer.opakowanie_kg)} kg, ${c.pick.offer.sklep}, ${zl(c.pick.cost.total)} (cena z ${day(c.pick.offer.cena_z_dnia)})` : `- ${c.nazwa}: ${fmt(c.buy, 1)} kg`), 'Ceny sprawdź w sklepie. Źródło: Dane Rolne / Moja Pasza.'].join('\n');
}

/* ---------- render i nawigacja ---------- */
const route = () => location.hash.replace(/^#/, '').split('/')[0];
function render() {
  const r = route(), f = flock(), needs = ['skladniki', 'bilans', 'wynik', 'zakupy'].includes(r);
  let html = '';
  if (needs && !f) { location.hash = ''; return; }
  if (r === 'stado') html = vStado(); else if (r === 'skladniki') html = vSkladniki(f); else if (r === 'bilans') html = vBilans(f);
  else if (r === 'wynik') html = vWynik(f); else if (r === 'sklep') html = vSklep(); else if (r === 'produkt') html = vProdukt(); else if (r === 'zakupy') html = vZakupy(f);
  else html = vStart();
  const top = `${ui.error ? `<div class="notice err" role="alert"><span>${esc(ui.error)}</span><button class="link" data-act="dismiss">Zamknij</button></div>` : ''}${ui.busy ? `<div class="loading" role="status"><span class="spin"></span>${esc(ui.busy)}</div>` : ''}${guest && (needs || r === '') ? '<div class="notice row between no-print"><span>Mieszanka z linku, jeszcze niezapisana.</span><button class="link" data-act="keep-guest">Zapisz</button></div>' : ''}`;
  $('#main').innerHTML = top + html;
  const mixHref = f?.mix.length ? '#bilans' : f ? '#skladniki' : '#';
  const tab = { '': 0, stado: 0, skladniki: 1, bilans: 1, wynik: 1, sklep: 2, produkt: 2, zakupy: 3 }[r] ?? 0;
  $('#nav').innerHTML = [['#', 'home', 'Stada'], [mixHref, 'mix', 'Mieszanka'], ['#sklep', 'shop', 'Sklep'], [f?.mix.length ? '#zakupy' : mixHref, 'list', 'Zakupy']].map(([h, i, t], n) => `<a href="${h}" ${n === tab ? 'aria-current="page"' : ''}>${icon(i)}${t}</a>`).join('');
}
let lastRoute = null;
// #praca=KOD: mieszanka od czatu. Kod od razu znika z adresu, zapisanych stad nie ruszamy.
function openLink() {
  const m = location.hash.match(/^#praca=(.*)$/s); if (!m) return false;
  const go = hash => { history.replaceState(null, '', location.pathname + location.search + hash); lastRoute = route(); scrollTo(0, 0); };
  const fail = msg => { guest = null; go(''); run('Pobieram gatunki i okresy chowu…', async () => { if (!mem.species) await loadSpecies(); throw new Error(msg); }); };
  let p;
  try { p = C.readPraca(m[1]); } catch (e) { fail(e.message); return true; }
  const b = BIRDS.find(x => x.id === p.bird);
  if (!b) { fail('Mieszanka z linku jest dla ptaków, których Obrok nie obsługuje.'); return true; }
  if (!WOJ.some(([k]) => k === p.woj)) p.woj = '';
  const { ekran, ...pola } = p;
  const f = guest = newFlock({ ...pola, name: p.name || `${b.name} ${b.sub}${p.count ? `, ${p.count} szt.` : ''}` });
  go(!f.mix.length ? '#skladniki' : ekran === 'zakupy' ? '#zakupy' : '#bilans');
  run('Otwieram mieszankę z linku…', async () => {
    if (!mem.species) await loadSpecies();
    if (guest !== f) return; // w międzyczasie otwarto inny link albo stado
    if (!periodsOf(f.bird).includes(f.period)) { guest = null; go(''); throw new Error('Mieszanka z linku ma etap chowu, którego nie ma w bazie. Wybierz go tutaj.'); }
    await loadCtx(f);
    if (f.mix.length) await evaluate(f).catch(e => { if (!e.popraw) throw e; }); // nieznane surowce pokazuje lista na ekranie
  });
  return true;
}
addEventListener('hashchange', () => { if (openLink()) return; ui.error = ''; if (route() !== 'skladniki') ui.search = null; render(); if (route() !== lastRoute) scrollTo(0, 0); lastRoute = route(); });

/* ---------- zdarzenia ---------- */
// Cena wpisana przy jednym stadzie podpowiada się w pozostałych, dopóki hodowca jej nie zmieni.
function applyPriceBook(f) {
  let changed = false;
  for (const n of f.picked || []) if (db.prices[n] > 0 && !(f.limits[n]?.cena > 0)) { setLimit(f, n, 'cena', db.prices[n]); changed = true; }
  if (changed) save();
}
const setLimit = (f, n, k, v) => { f.limits[n] = { ...(f.limits[n] || {}), [k]: v > 0 ? v : undefined }; };
function onField(el, commit) {
  const k = el.dataset.f, n = el.dataset.n, f = flock(), v = el.value;
  switch (k) {
    case 'd-count': ui.draft.count = Math.round(num(v)); break;
    case 'd-batch': ui.draft.batch = num(v); break;
    case 's-name': ui.form.name = v; break;
    case 's-bird': ui.form.bird = v; ui.form.period = defaultPeriod(v); render(); break;
    case 's-period': ui.form.period = v; render(); break;
    case 's-count': ui.form.count = Math.round(num(v)); if (commit) render(); break;
    case 's-dose': ui.form.doseG = num(v) > 0 ? num(v) : null; if (commit) render(); break;
    case 's-lay': ui.form.layPct = num(v); break;
    case 's-woj': ui.form.woj = v; break;
    case 'pick': f.picked = el.checked ? [...new Set([...f.picked, n])] : f.picked.filter(x => x !== n); save(); render(); break;
    case 'stock': {
      const kg = num(v); if (kg > 0) f.stock[n] = kg; else delete f.stock[n];
      // Wpisany zapas znaczy „mam to": surowiec zaznacza się sam (bez przerysowania, żeby nie zgubić kursora).
      if (kg > 0 && !f.picked.includes(n)) {
        f.picked.push(n);
        const row = el.closest('.ing'); row.querySelector('[data-f=pick]').checked = true; row.querySelector('[data-f=lim-cena]').disabled = false;
        const cnt = $('#picked-n'); if (cnt) cnt.textContent = 'Wybrane: ' + f.picked.length;
      }
      const sm = el.closest('.ing')?.querySelector('label small'); if (sm && f.picked.includes(n)) sm.textContent = kg > 0 ? 'własny zapas' : 'do kupienia';
      save(); break;
    }
    case 'lim-min': setLimit(f, n, 'min', num(v)); save(); break;
    case 'lim-max': setLimit(f, n, 'max', num(v)); save(); break;
    case 'lim-cena': { const c = num(v); setLimit(f, n, 'cena', c); if (c > 0) db.prices[n] = c; else delete db.prices[n]; save(); break; }
    case 'buy': f.buyMissing = el.checked; save(); break;
    case 'premix': f.premix = v; save(); render(); break;
    case 'pct': case 'pct-range': {
      const x = f.mix.find(m => m.nazwa === n); if (!x) break;
      x.procent = Math.max(0, Math.min(100, num(v) || 0)); save();
      const row = el.closest('.sl'), other = $(k === 'pct' ? '[data-f=pct-range]' : '[data-f=pct]', row);
      if (other) other.value = x.procent;
      const bv = paintBilans(f);
      if (bv.okSum && !bv.bad && (!bv.data || bv.stale)) scheduleEval(k === 'pct' && !commit ? 1200 : 800);
      break;
    }
    case 'batch': if (num(v) >= 1) { f.batch = num(v); save(); if (commit) render(); } break;
    case 'shop-q': mem.shop.q = v; break;
    case 'shop-brakuje': mem.shop.brakuje = v; if (v) mem.shop.sort = 'zawartosc'; reloadShop(); break;
    case 'shop-gatunek': mem.shop.gatunek = v; reloadShop(); break;
    case 'shop-kategoria': mem.shop.kategoria = v; reloadShop(); break;
    case 'shop-sort': mem.shop.sort = v; reloadShop(); break;
    case 'shop-gmo': mem.shop.gmo = el.checked; reloadShop(); break;
    case 'add-pct': ui.addPct = num(v); break;
  }
}
const reloadShop = () => run('Szukam w sklepach…', () => loadShop());
document.addEventListener('input', e => { if (e.target.dataset.f && !['checkbox', 'select-one'].includes(e.target.type)) onField(e.target, false); });
document.addEventListener('change', e => { if (e.target.dataset.f) onField(e.target, true); });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.form === 'shop') reloadShop(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.f === 'q-ing') { e.preventDefault(); act('search-ing', e.target); } });

function validFlock(s) {
  if (!Number.isInteger(s.count) || s.count < 1 || s.count > 100000) throw new Error('Podaj liczbę ptaków od 1 do 100 000.');
  if (!periodsOf(s.bird).includes(s.period)) throw new Error('Wybierz etap chowu z listy.');
  if (!(s.batch >= 1 && s.batch <= 100000)) throw new Error('Podaj partię paszy od 1 do 100 000 kg.');
  if (s.doseG != null && !(s.doseG >= 5 && s.doseG <= 1000)) throw new Error('Dawka na sztukę: od 5 do 1000 g.');
  if (!(s.layPct >= 1 && s.layPct <= 100)) s.layPct = 80;
}
async function act(a, el) {
  const f = flock(), v = el.dataset.v, n = el.dataset.n;
  switch (a) {
    case 'dismiss': ui.error = ''; render(); break;
    case 'pick-bird': ui.draft.bird = v; ui.draft.period = defaultPeriod(v); render(); break;
    case 'pick-period': ui.draft.period = v; render(); break;
    case 'quick-start': {
      const d = ui.draft, b = birdOf(d.bird), s = newFlock({ bird: d.bird, period: d.period, count: d.count, batch: d.batch, name: `${b.name} ${b.sub}, ${d.count} szt.` });
      validFlock(s); guest = null; db.flocks.unshift(s); db.active = s.id; save(); location.hash = '#skladniki'; break;
    }
    case 'new-flock': ui.form = newFlock({ bird: ui.draft.bird, period: ui.draft.period || defaultPeriod(ui.draft.bird), count: ui.draft.count, batch: ui.draft.batch }); location.hash = '#stado'; break;
    case 'edit-flock': ui.form = structuredClone(db.flocks.find(x => x.id === v)); location.hash = '#stado'; break;
    case 'keep-guest': db.flocks.unshift(guest); db.active = guest.id; guest = null; save(); toast('Stado zapisane na urządzeniu.'); render(); break;
    case 'open-flock': guest = null; db.active = v; save(); location.hash = db.flocks.find(x => x.id === v).mix.length ? '#bilans' : '#skladniki'; break;
    case 'save-flock': {
      const s = ui.form; s.name = s.name.trim() || `${birdOf(s.bird).name} ${birdOf(s.bird).sub}, ${s.count} szt.`;
      validFlock(s);
      const i = db.flocks.findIndex(x => x.id === s.id), changed = i >= 0 && ctxKey(db.flocks[i]) !== ctxKey(s);
      if (changed) s.picked = null;
      if (i >= 0) db.flocks[i] = s; else db.flocks.unshift(s);
      guest = null; db.active = s.id; ui.form = null; save(); toast('Stado zapisane na urządzeniu.');
      location.hash = i >= 0 && s.mix.length ? '#bilans' : '#skladniki'; break;
    }
    case 'del-flock': if (confirm(`Usunąć stado „${ui.form.name}” z tego urządzenia?`)) { db.flocks = db.flocks.filter(x => x.id !== ui.form.id); if (db.active === ui.form.id) db.active = db.flocks[0]?.id || null; ui.form = null; save(); location.hash = ''; } break;
    case 'seg': {
      const k = el.dataset.k, target = route() === 'stado' ? ui.form : f; target[k] = v; if (target === f) save();
      if (k === 'system' || k === 'sex' || k === 'direction') { /* norma zależy od wyboru */ }
      render(); break;
    }
    case 'toggle-ex': f.exclude = f.exclude.includes(v) ? f.exclude.filter(x => x !== v) : [...f.exclude, v]; save(); render(); break;
    case 'search-ing': {
      const q = $('[data-f=q-ing]')?.value.trim() || ''; if (q.length < 2) { toast('Wpisz co najmniej 2 znaki.'); break; }
      await run('Szukam surowca w bazie…', async () => { ui.search = (await C.callTool('pasze_skladniki_paszy', { zapytanie: q, limit: 20 })).surowce || []; }); break;
    }
    case 'add-ing': {
      const i = ui.search[Number(v)];
      { const c = i.najtansza_oferta?.cena_za_kg_zl ?? i.cena_do_wyliczen?.cena_za_kg_zl; if (c > 0) mem.price[i.nazwa] = c; } // cena tylko w pamięci karty, do podpowiedzi w polu
      if (/Premiksy|Koncentraty|Gotowe mieszanki/.test(i.kategoria || '')) { toast('Premiks wybierz z listy niżej, a koncentraty i gotowe pasze znajdziesz w Sklepie.'); break; }
      if (!f.extra.some(x => x.nazwa === i.nazwa)) f.extra.push({ nazwa: i.nazwa, kategoria: i.kategoria });
      if (i.cena_do_wyliczen?.cena_za_kg_zl > 0) mem.price[i.nazwa] = i.cena_do_wyliczen.cena_za_kg_zl;
      f.picked = [...new Set([...f.picked, i.nazwa])]; ui.search = null; save(); render(); break;
    }
    case 'auto': await run('Dobieram proporcje i sprawdzam oferty…', async () => { await autoMix(f); location.hash = '#wynik'; }); break;
    case 'manual': {
      const c = ctxOf(f), cand = C.buildCandidates(f, c.starter, c.norm), ref = c.starter.sprawdzenie?.mieszanka || [];
      const keep = new Map(f.mix.map(x => [x.nazwa, x.procent]));
      f.mix = cand.map(x => ({ nazwa: x.nazwa, procent: keep.get(x.nazwa) ?? x.min_procent ?? ref.find(r => r.nazwa === x.nazwa)?.procent ?? 0 }));
      save(); location.hash = '#bilans'; break;
    }
    case 'fix-name': {
      const x = f.mix.find(m => m.nazwa === n), juz = f.mix.find(m => m.nazwa === v);
      if (juz) { juz.procent = Math.round((juz.procent + x.procent) * 100) / 100; f.mix = f.mix.filter(m => m !== x); } else x.nazwa = v;
      if (f.limits[n]) { f.limits[v] ||= f.limits[n]; delete f.limits[n]; }
      f.picked = [...new Set((f.picked || []).map(p => (p === n ? v : p)))];
      f.extra = f.extra.filter(e => e.nazwa !== n); if (!f.extra.some(e => e.nazwa === v)) f.extra.push({ nazwa: v });
      save(); render(); break;
    }
    case 'rm-mix': f.mix = f.mix.filter(x => x.nazwa !== n); save(); render(); break;
    case 'normalize': f.mix = C.normalizeMix(f.mix); save(); render(); break;
    case 'fix-auto': await run('Poprawiam proporcje…', async () => { await autoMix(f, f.mix.map(x => x.nazwa)); }); break;
    case 'add-sup': f.mix = C.addSupplement(f.mix, n, Number(el.dataset.p)); save(); toast(`Dodano: ${n}. Przeliczam.`); render(); break;
    case 'print': window.print(); break;
    case 'shop-more': await run('Wczytuję kolejne…', () => loadShop(true)); break;
    case 'open-prod': mem.cur = mem.shop.items.find(i => i.nazwa === n) || null; break;
    case 'open-zam': mem.cur = mem.zam[mem.cur.nazwa].zamienniki[Number(v)]; render(); scrollTo(0, 0); break;
    case 'add-to-mix': f.mix = C.addSupplement(f.mix.length ? f.mix : [], mem.cur.nazwa, ui.addPct); save(); toast('Dodano do mieszanki.'); location.hash = '#bilans'; break;
    case 'swap': {
      const z = mem.zam[mem.cur.nazwa].zamienniki[Number(v)], x = f.mix.find(m => m.nazwa === mem.cur.nazwa);
      if (f.mix.some(m => m.nazwa === z.nazwa)) { toast('Ten produkt już jest w mieszance.'); break; }
      x.nazwa = z.nazwa; save(); toast('Zamieniono. Przeliczam mieszankę.'); location.hash = '#bilans'; break;
    }
    case 'find-sub': Object.assign(mem.shop, { q: n, brakuje: '', kategoria: '', items: null, sort: 'cena_za_kg' }); location.hash = '#sklep'; break;
    case 'share': {
      const text = shareText(f, resOf(f));
      if (navigator.share) await navigator.share({ title: 'Lista zakupów', text }).catch(() => {});
      else { await navigator.clipboard.writeText(text); toast('Lista skopiowana do schowka.'); }
      break;
    }
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || ui.busy) return;
  if (el.tagName === 'BUTTON') e.preventDefault();
  act(el.dataset.act, el).catch(err => { ui.error = err.message || String(err); render(); });
});

// Wyniki z cenami wygasają po godzinie także przy otwartej karcie.
setInterval(() => { const f = flock(); if (f && mem.res[f.id] && Date.now() - mem.res[f.id].at > HOUR && ['wynik', 'zakupy', 'bilans'].includes(route())) render(); }, 60000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
lastRoute = route();
if (!openLink()) render();
