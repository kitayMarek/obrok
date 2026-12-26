// Transport do publicznego API Dane Rolne i arytmetyka aplikacji.
// Model żywieniowy (normy, skład surowców, dobór proporcji) jest po stronie API;
// tutaj liczymy tylko kilogramy, koszty, opakowania i wybór ofert.
// Znacznik ?z= liczy użycie. Własne próby (lokalny serwer albo adres z ?test-marek) idą osobno, żeby nie psuły liczników.
export function znacznik(loc) {
  return loc && (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname) || /test-marek/.test(loc.search)) ? '/aplikacja/test-marek-obrok' : '/aplikacja/obrok';
}
export const ENDPOINT = 'https://danerolne.com/mcp?z=' + znacznik(globalThis.location);

const ALLOWED = new Set([
  'pasze_normy_drobiu', 'pasze_skladniki_paszy', 'pasze_zestaw_startowy',
  'pasze_dobierz_proporcje', 'pasze_policz_mieszanke', 'pasze_szukaj_dodatkow',
  'pasze_zamienniki_dodatku',
]);
let sequence = 0, blockedUntil = 0;

export function parseRpc(text, id) {
  let envelopes = [];
  try { envelopes = [JSON.parse(text.trim())]; } catch {
    for (const block of text.split(/\r?\n\r?\n/)) {
      const data = block.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
      if (data) { try { envelopes.push(JSON.parse(data)); } catch { /* pomijamy nieczytelny blok */ } }
    }
  }
  const rpc = envelopes.find(x => x.id === id);
  if (!rpc) throw new Error('Dane Rolne zwróciły nieczytelną odpowiedź. Spróbuj ponownie.');
  if (rpc.error) throw new Error(rpc.error.message || 'Błąd usługi Dane Rolne.');
  const result = rpc.result;
  if (!result || result.isError) {
    const text = result?.content?.find(c => c.type === 'text')?.text;
    throw withFixes(refusal(text) || 'Nie udało się wykonać obliczenia.', embedded(text));
  }
  let data = result.structuredContent;
  if (!data) for (const item of result.content || []) {
    if (item.type === 'text') { try { data = JSON.parse(item.text); break; } catch { /* nie JSON */ } }
  }
  if (!data || typeof data !== 'object') throw new Error('Brak danych w odpowiedzi Dane Rolne.');
  const bad = data.blad || data.error;
  if (bad) throw withFixes(data.problem || (typeof bad === 'string' ? bad : 'Dane Rolne odrzuciły zapytanie.'), data);
  return data;
}

// Odmowa modułu przychodzi jako tekst z osadzonym JSON-em; hodowcy pokazujemy samo pole „problem".
function embedded(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch { /* zwykły tekst */ } }
  return null;
}
// Nazwy, których baza nie zna, jadą z błędem jako e.popraw: [{nazwa, problem, kandydaci}], żeby ekran mógł je dać do poprawienia.
function withFixes(message, data) {
  const list = (Array.isArray(data?.skladniki_do_poprawy) ? data.skladniki_do_poprawy : []).filter(x => typeof x?.podano === 'string')
    .map(x => ({ nazwa: x.podano, problem: String(x.problem || ''), kandydaci: (Array.isArray(x.kandydaci) ? x.kandydaci : []).filter(k => typeof k === 'string') }));
  const e = new Error(list.length ? `${message.replace(/\.$/, '')}: ${list.map(x => x.nazwa).join(', ')}.` : message);
  if (list.length) e.popraw = list;
  return e;
}
export function refusal(text) {
  if (!text) return '';
  const d = embedded(text);
  if (typeof d?.problem === 'string') return d.problem.charAt(0).toUpperCase() + d.problem.slice(1) + '.';
  return text.length > 300 ? text.slice(0, 300) + '…' : text;
}

export async function callTool(name, args, fetcher = fetch) {
  if (!ALLOWED.has(name)) throw new Error('Nieobsługiwana operacja.');
  if (Date.now() < blockedUntil) throw new Error(`Limit zapytań. Spróbuj za ${Math.ceil((blockedUntil - Date.now()) / 1000)} s.`);
  const id = ++sequence, controller = new AbortController(), timer = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetcher(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } }),
      signal: controller.signal, cache: 'no-store', credentials: 'omit',
    });
    if (response.status === 429) {
      const seconds = Math.max(60, Number(response.headers.get('retry-after')) || 60);
      blockedUntil = Date.now() + seconds * 1000;
      throw new Error(`Dane Rolne osiągnęły limit zapytań. Spróbuj za ${seconds} s.`);
    }
    if (!response.ok) throw new Error(`Dane Rolne są chwilowo niedostępne (HTTP ${response.status}). Spróbuj ponownie.`);
    return parseRpc(await response.text(), id);
  } catch (e) {
    // Moduł ma limit 30 zapytań na minutę z jednego adresu i zgłasza go w treści odpowiedzi.
    if (/limit zapyta/i.test(e.message || '') && !/Spróbuj za/.test(e.message)) {
      blockedUntil = Date.now() + 60000;
      throw new Error('Dane Rolne przyjmują do 30 zapytań na minutę. Odczekaj minutę i spróbuj ponownie.');
    }
    if (e.name === 'AbortError') throw new Error('Odpowiedź trwała zbyt długo. Spróbuj ponownie.');
    if (e instanceof TypeError) throw new Error('Nie można połączyć się z Dane Rolne. Sprawdź internet i spróbuj ponownie.');
    throw e;
  } finally { clearTimeout(timer); }
}

export function safeUrl(url) {
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? url : null; } catch { return null; }
}

export const isLaying = f => f.bird.includes('nioski') && /^Niesienie/.test(f.period || '');

// Parametry normy zależne od gatunku: system chowu, płeć, kierunek.
export function baseArgs(f) {
  return {
    drob: f.bird, okres: f.period,
    ...(f.bird.includes('nioski') ? { system_chowu: f.system || 'sciolka' } : {}),
    ...(f.bird === 'indyki' ? { plec: f.sex || 'indory' } : {}),
    ...(f.bird === 'gesi' ? { kierunek: f.direction || 'mieso' } : {}),
  };
}

export const sumMix = mix => Math.round(mix.reduce((s, x) => s + (Number(x.procent) || 0), 0) * 100) / 100;

// Skaluje udziały tak, żeby suma wyniosła 100%.
export function normalizeMix(mix) {
  const total = sumMix(mix);
  if (!(total > 0)) return mix.map(x => ({ ...x }));
  const out = mix.map(x => ({ ...x, procent: Math.round(x.procent / total * 1000) / 10 }));
  const drift = Math.round((100 - sumMix(out)) * 10) / 10;
  if (drift) { const big = out.reduce((a, b) => (b.procent > a.procent ? b : a)); big.procent = Math.round((big.procent + drift) * 10) / 10; }
  return out;
}

// Dodaje składnik o udziale pct; pozostałe zmniejsza proporcjonalnie, suma zostaje 100%.
export function addSupplement(mix, nazwa, pct) {
  if (!(pct > 0 && pct < 100)) throw new Error('Udział dodatku musi być większy od 0 i mniejszy od 100%.');
  const present = mix.find(x => x.nazwa === nazwa);
  const rest = mix.filter(x => x.nazwa !== nazwa);
  const restTotal = sumMix(rest);
  const target = (present?.procent || 0) + pct;
  if (target >= 100) throw new Error('Po dodaniu nie zostaje miejsce na pozostałe składniki.');
  const scaled = rest.map(x => ({ ...x, procent: restTotal > 0 ? x.procent / restTotal * (100 - target) : 0 }));
  return normalizeMix([...scaled, { nazwa, procent: target }]);
}

// Ile kg każdego składnika na partię, ile z zapasu, ile dokupić.
export function quantityRows(mix, totalKg, stock = {}) {
  return mix.filter(x => x.procent > 0).map(x => {
    const needed = x.procent * totalKg / 100, available = Number(stock[x.nazwa]) || 0;
    return { ...x, needed, available, used: Math.min(needed, available), buy: Math.max(0, needed - available), left: Math.max(0, available - needed) };
  });
}

// Koszt kg mieszanki: cena hodowcy ma pierwszeństwo przed ceną z bazy.
export function mixCost(mix, own = {}) {
  let perKg = 0; const missing = [];
  for (const x of mix) {
    if (!(x.procent > 0)) continue;
    const mine = Number(own[x.nazwa]);
    const price = mine > 0 ? mine : (Number.isFinite(x.cena_zl_kg) ? x.cena_zl_kg : x.cena_do_wyliczen?.cena_za_kg_zl);
    if (Number.isFinite(price)) perKg += price * x.procent / 100; else missing.push(x.nazwa);
  }
  return { perKg, missing };
}

export const birdCost30 = (perKg, doseG) => perKg * doseG * 30 / 1000;
export function eggCost(perKg, doseG, layPct) {
  if (!(layPct > 0 && layPct <= 100)) return null;
  return perKg * doseG / 1000 / (layPct / 100);
}

export function packageCost(kg, offer) {
  if (!Number.isFinite(kg) || kg < 0) return null;
  if (!(Number.isFinite(offer.opakowanie_kg) && offer.opakowanie_kg > 0 && Number.isFinite(offer.cena_zl) && offer.cena_zl >= 0)) return null;
  const packages = Math.max(1, Math.ceil(kg / offer.opakowanie_kg - 1e-10));
  return { packages, kg: packages * offer.opakowanie_kg, total: packages * offer.cena_zl, extra: Math.max(0, packages * offer.opakowanie_kg - kg) };
}

const plain = s => String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');
export const sameRegion = (a, b) => !!a && !!b && plain(a) === plain(b);

// Wybór oferty dla każdej pozycji listy zakupów.
// mode: 'najtaniej' | 'sklep' (jak najwięcej z jednego sklepu) | 'blisko' (odbiór w województwie).
export function chooseOffers(items, mode = 'najtaniej', woj = '') {
  const priced = items.map(it => ({
    ...it,
    options: (it.offers || [])
      .filter(o => o.cena_z_dnia && safeUrl(o.url) && !o.brak_w_magazynie_z_dnia)
      .map(o => ({ offer: o, cost: packageCost(it.buy, o) }))
      .filter(x => x.cost)
      .sort((a, b) => a.cost.total - b.cost.total),
  }));
  let favourite = null;
  if (mode === 'sklep') {
    const shops = new Map();
    for (const it of priced) {
      const seen = new Set();
      for (const o of it.options) {
        if (seen.has(o.offer.sklep)) continue; seen.add(o.offer.sklep);
        const s = shops.get(o.offer.sklep) || { n: 0, total: 0 };
        s.n++; s.total += o.cost.total; shops.set(o.offer.sklep, s);
      }
    }
    favourite = [...shops.entries()].sort((a, b) => b[1].n - a[1].n || a[1].total - b[1].total)[0]?.[0] || null;
  }
  return priced.map(it => {
    let pick = it.options[0] || null, fallback = false;
    if (mode === 'sklep' && favourite) {
      const own = it.options.find(o => o.offer.sklep === favourite);
      if (own) pick = own; else fallback = !!pick;
    }
    if (mode === 'blisko') {
      const near = it.options.find(o => o.offer.odbior !== 'tylko wysyłka' && (sameRegion(o.offer.sklep_wojewodztwo, woj) || (o.offer.punkty_odbioru || []).some(p => sameRegion(p.wojewodztwo, woj))));
      if (near) pick = near; else fallback = !!pick;
    }
    return { ...it, pick, fallback, alt: it.options.filter(o => o !== pick) };
  });
}

// Lista składników dla dobierz_proporcje: limity hodowcy, stała dawka premiksu, zapasy.
export function buildCandidates(f, starter, norm) {
  const names = new Set(f.picked || []);
  const premix = f.premix ? starter?.premiks?.do_wyboru?.find(p => p.nazwa === f.premix) : null;
  if (f.premix && !premix) throw new Error('Wybrany premiks nie występuje w aktualnym zestawie. Wybierz go ponownie.');
  if (premix) {
    names.add(premix.nazwa);
    const salt = premix.sol_kuchenna_z_tym_premiksem_proc;
    if (Number.isFinite(salt)) { if (salt === 0) names.delete('Sól kuchenna'); else names.add('Sól kuchenna'); }
  }
  if (!names.size) throw new Error('Zaznacz przynajmniej jeden składnik.');
  if (names.size > 20) throw new Error('Wybierz najwyżej 20 składników, łącznie z premiksem.');
  const limits = norm?.zalecane_udzialy?.surowce || [];
  return [...names].map(nazwa => {
    const item = { nazwa }, own = f.limits?.[nazwa] || {};
    const lim = limits.find(l => l.nazwy_w_bazie?.includes(nazwa));
    if (lim?.maks_proc === 0) throw new Error(`${nazwa}: źródło nie dopuszcza tego składnika dla tego stada. ${lim.powod || ''}`);
    let fixed = null;
    if (premix && nazwa === premix.nazwa) fixed = premix.dawka_proc;
    if (premix && nazwa === 'Sól kuchenna' && Number.isFinite(premix.sol_kuchenna_z_tym_premiksem_proc)) fixed = premix.sol_kuchenna_z_tym_premiksem_proc;
    // API nie przyjmuje maksimum poniżej 0,1%: przy bardzo małej dawce (np. sól 0,05% z premiksem) zostawiamy widełki do 0,1%.
    if (fixed !== null) { item.min_procent = fixed; item.max_procent = Math.max(fixed, 0.1); }
    else {
      if (own.min > 0) item.min_procent = own.min;
      if (own.max > 0) item.max_procent = own.max;
      if (!f.buyMissing) {
        const cap = (Number(f.stock?.[nazwa]) || 0) / f.batch * 100;
        item.max_procent = Math.min(100, cap, item.max_procent ?? 100, lim?.maks_proc ?? 100);
        if (item.max_procent < 0.1) throw new Error(`Za mało: ${nazwa}. Wpisz zapas albo pozwól dokupić braki.`);
      }
      if (item.min_procent > item.max_procent) throw new Error(`${nazwa}: minimum jest większe niż maksimum.`);
    }
    if (own.cena > 0) item.cena = own.cena;
    return item;
  });
}

// Procent normy → opis różnicy do tabeli „dajesz / norma".
export function diffLabel(n) {
  if (n.ocena === 'w normie') return { text: 'w normie', kind: 'ok' };
  const d = Math.round((Number(n.procent_normy) || 0) - 100);
  return { text: `${d > 0 ? '+' : '−'}${Math.abs(d)}%`, kind: d > 0 ? 'hi' : 'lo' };
}

/* ---------- mieszanka z linku #praca=KOD ---------- */
// Format v1 wspólny z łącznikiem Mojej Paszy: base64url z JSON-a UTF-8, wszystkie wartości to teksty.
// Link jest niezaufany: jedno błędne pole odrzuca całość. Nieznanych pól nie czytamy.
const KOD_MAKS = 6000, SKLADNIKOW_MAKS = 20;
const WYBOR = { system_chowu: ['system', ['sciolka', 'klatki']], plec: ['sex', ['indory', 'indyczki']], kierunek: ['direction', ['mieso', 'rozrod']] };
const zly = () => new Error('Ten link z mieszanką jest uszkodzony albo niepełny. Skopiuj go jeszcze raz w całości.');
function tekst(v, max) {
  if (v === undefined) return '';
  if (typeof v !== 'string' || v.length > max) throw zly();
  return v.trim();
}
function liczba(v, min, max) {
  const t = tekst(v, 24); if (!t) return null;
  const n = /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
  if (!(n >= min && n <= max)) throw zly();
  return n;
}
// Zwraca pola stada gotowe dla newFlock(); udziały dokładnie takie, jak w linku.
export function readPraca(kod) {
  if (kod.length > KOD_MAKS) throw new Error('Ten link z mieszanką jest za długi, więc go nie otwieramy.');
  let d;
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(kod)) throw zly();
    const bin = atob(kod.replace(/-/g, '+').replace(/_/g, '/'));
    d = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  } catch { throw zly(); }
  const c = d?.c;
  if (d?.v !== 1 || !c || typeof c !== 'object' || !Array.isArray(d.r) || !d.r.length || d.r.length > SKLADNIKOW_MAKS) throw zly();
  const bird = tekst(c.drob, 60), period = tekst(c.okres, 80), count = liczba(c.sztuk, 1, 100000), doseG = liczba(c.dawka_g, 5, 1000), batch = liczba(c.partiaKg, 1, 100000);
  if (!bird || !period) throw zly();
  const out = { name: tekst(d.n, 120), bird, period, woj: tekst(c.wojewodztwo, 40), mix: [], picked: [], extra: [], limits: {} };
  if (count) out.count = Math.round(count);
  if (doseG) out.doseG = doseG;
  if (batch) out.batch = batch;
  if (tekst(c.rodzajPaszy, 20) === 'bez_gmo') out.exclude = ['gmo'];
  const ekran = tekst(c.ekran, 20);
  // Bez tego wyboru mieszanka byłaby oceniona według innej normy. Wybór dla innego gatunku albo wieku nas nie dotyczy.
  const w = c.wyborNormy;
  if (w !== undefined) {
    if (!w || typeof w !== 'object' || !Array.isArray(w.okresy)) throw zly();
    if (w.drob === bird && w.okresy.includes(period)) {
      const [pole, wartosci] = Object.hasOwn(WYBOR, w.parametr) ? WYBOR[w.parametr] : [];
      if (!pole || !wartosci.includes(w.wartosc)) throw zly();
      out[pole] = w.wartosc;
    }
  }
  for (const r of d.r) {
    const nazwa = tekst(r?.n, 200), procent = liczba(r?.p, 0, 100) ?? 0, min = liczba(r?.mi, 0, 100), max = liczba(r?.ma, 0, 100), cena = liczba(r?.c, 0, 1000);
    if (!nazwa || nazwa in {}) throw zly();
    const juz = out.mix.find(x => x.nazwa === nazwa);
    if (juz) juz.procent = Math.round((juz.procent + procent) * 1e6) / 1e6;
    else { out.mix.push({ nazwa, procent }); out.picked.push(nazwa); out.extra.push({ nazwa }); }
    // Cena z oferty sklepu (pole t) wygasa po dobie i nie wolno jej zapisać: aktualną weźmiemy z bazy.
    const lim = { ...(min > 0 ? { min } : {}), ...(max > 0 ? { max } : {}), ...(cena > 0 && !tekst(r.t, 40) ? { cena } : {}) };
    if (Object.keys(lim).length) out.limits[nazwa] = lim;
  }
  if (!out.mix.some(x => x.procent > 0)) out.mix = []; // sama lista surowców bez udziałów
  // Link prosto do listy zakupów: przy znanej liczbie ptaków od razu na 30 dni. Nieznany ekran pomijamy (otworzy się Bilans).
  if (ekran === 'zakupy' && out.mix.length) { out.ekran = 'zakupy'; if (out.count) out.horizon = '30dni'; }
  return out;
}

/* ---------- lokalne liczenie bilansu ---------- */
// Parametry oceniane względem normy i tolerancje (w % normy) takie, jakie zwraca API Moja Pasza.
export const NORM_PARAMS = [
  { key: 'em', parametr: 'Energia metaboliczna', jednostka: 'MJ/kg', tol: 5 },
  { key: 'bialko', parametr: 'Białko ogólne', jednostka: '%', tol: 5 },
  { key: 'ca', parametr: 'Wapń', jednostka: '%', tol: 10 },
  { key: 'p', parametr: 'Fosfor', jednostka: '%', tol: 10 },
  { key: 'wlokno', parametr: 'Włókno', jednostka: '%', tol: 15 },
  { key: 'na', parametr: 'Sód', jednostka: '%', tol: 10 },
];
const EXTRA_PARAMS = [['tluszcz', 'Tłuszcz'], ['lys', 'Lizyna'], ['met', 'Metionina'], ['metCys', 'Metionina + cystyna'], ['trp', 'Tryptofan'], ['thr', 'Treonina']];

// Z pełnego składu surowca zostawiamy tylko liczby potrzebne do bilansu.
export function slimProfile(sklad) {
  const out = {};
  for (const k of [...NORM_PARAMS.map(p => p.key), ...EXTRA_PARAMS.map(p => p[0])]) if (Number.isFinite(sklad?.[k])) out[k] = sklad[k];
  return out;
}

// Średnia ważona składu surowców wobec normy. Zwraca null, gdy brakuje składu któregoś surowca
// albo normy: wtedy bilans musi policzyć API. tolerances: {parametr: %} z ostatniej odpowiedzi API.
export function localBalance(mix, profiles, norma, tolerances = {}) {
  const used = mix.filter(x => x.procent > 0);
  if (!norma || !used.length || used.some(x => !profiles[x.nazwa])) return null;
  const total = key => used.reduce((s, x) => s + (profiles[x.nazwa][key] || 0) * x.procent / 100, 0);
  const poza_norma = [], w_normie = [];
  for (const p of NORM_PARAMS) {
    const norm = norma[p.key];
    if (!(norm > 0)) continue;
    const raw = total(p.key), pct = raw / norm * 100, tol = tolerances[p.parametr] ?? p.tol;
    const ocena = pct < 100 - tol ? 'za nisko' : pct > 100 + tol ? 'za wysoko' : 'w normie';
    (ocena === 'w normie' ? w_normie : poza_norma).push({ parametr: p.parametr, jednostka: p.jednostka, wynik: Math.round(raw * 100) / 100, norma: norm, procent_normy: Math.round(pct), ocena, tolerancja_proc: tol });
  }
  const bez_normy = EXTRA_PARAMS.map(([key, parametr]) => ({ parametr, jednostka: '%', wynik: Math.round(total(key) * 1000) / 1000 }));
  return { poza_norma, w_normie, bez_normy, lokalnie: true };
}
