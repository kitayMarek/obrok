import assert from 'node:assert/strict';
import * as C from './core.mjs';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

// parseRpc: JSON i SSE
const body = { jsonrpc: '2.0', id: 7, result: { structuredContent: { ok: 1 } } };
assert.deepEqual(C.parseRpc(JSON.stringify(body), 7), { ok: 1 });
assert.deepEqual(C.parseRpc(`event: message\ndata: ${JSON.stringify(body)}\n\n`, 7), { ok: 1 });
assert.throws(() => C.parseRpc(JSON.stringify({ id: 7, result: { isError: true, content: [{ type: 'text', text: 'zle' }] } }), 7), /zle/);
assert.throws(() => C.parseRpc(JSON.stringify({ id: 7, result: { structuredContent: { blad: 'brak' } } }), 7), /brak/);

// callTool: biała lista i 429
await assert.rejects(() => C.callTool('cos_innego', {}), /Nieobsługiwana/);
const ok = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ jsonrpc: '2.0', id: 1, result: { structuredContent: { a: 1 } } }) });
assert.deepEqual(await C.callTool('pasze_normy_drobiu', {}, ok), { a: 1 });

// baseArgs
assert.deepEqual(C.baseArgs({ bird: 'kury-nioski-lekkie', period: 'X' }), { drob: 'kury-nioski-lekkie', okres: 'X', system_chowu: 'sciolka' });
assert.deepEqual(C.baseArgs({ bird: 'indyki', period: 'X', sex: 'indyczki' }), { drob: 'indyki', okres: 'X', plec: 'indyczki' });
assert.deepEqual(C.baseArgs({ bird: 'brojlery', period: 'X' }), { drob: 'brojlery', okres: 'X' });

// mieszanka z ekranu projektu
const mix = [
  { nazwa: 'Pszenica', procent: 45, cena_do_wyliczen: { cena_za_kg_zl: 0.95 } },
  { nazwa: 'Kukurydza', procent: 20, cena_do_wyliczen: { cena_za_kg_zl: 1.35 } },
  { nazwa: 'Śruta sojowa', procent: 18, cena_do_wyliczen: { cena_za_kg_zl: 2.4 } },
  { nazwa: 'Groch', procent: 10, cena_do_wyliczen: { cena_za_kg_zl: 2.84 } },
  { nazwa: 'Kreda pastewna', procent: 7, cena_do_wyliczen: { cena_za_kg_zl: 1 } },
];
assert.equal(C.sumMix(mix), 100);
const cost = C.mixCost(mix);
near(cost.perKg, 1.4835); assert.deepEqual(cost.missing, []);
near(C.birdCost30(cost.perKg, 111), 4.940055);
near(C.eggCost(cost.perKg, 111, 80), 0.2058356, 1e-5);
assert.equal(C.eggCost(1, 111, 0), null);
near(C.mixCost(mix, { Pszenica: 0.5 }).perKg, 1.4835 - 0.45 * 0.45);
assert.deepEqual(C.mixCost([{ nazwa: 'X', procent: 100 }]).missing, ['X']);

// kilogramy i zapasy
const rows = C.quantityRows(mix, 333, { Pszenica: 500, Groch: 20 });
near(rows[0].needed, 149.85); assert.equal(rows[0].buy, 0); near(rows[0].left, 350.15);
near(rows[3].buy, 13.3); near(rows[1].buy, 66.6);

// opakowania
assert.deepEqual(C.packageCost(66.6, { opakowanie_kg: 20, cena_zl: 27 }), { packages: 4, kg: 80, total: 108, extra: 80 - 66.6 });
assert.equal(C.packageCost(25, { opakowanie_kg: 25, cena_zl: 10 }).packages, 1);
assert.equal(C.packageCost(5, { opakowanie_kg: 0, cena_zl: 10 }), null);

// normalizacja i dodawanie uzupełnienia
assert.equal(C.sumMix(C.normalizeMix([{ nazwa: 'a', procent: 33 }, { nazwa: 'b', procent: 33 }, { nazwa: 'c', procent: 33 }])), 100);
const added = C.addSupplement(mix, 'Fosforan', 0.5);
assert.equal(C.sumMix(added), 100);
near(added.find(x => x.nazwa === 'Fosforan').procent, 0.5);
const more = C.addSupplement(mix, 'Kreda pastewna', 2.6);
near(more.find(x => x.nazwa === 'Kreda pastewna').procent, 9.6); assert.equal(C.sumMix(more), 100);
assert.throws(() => C.addSupplement(mix, 'X', 100));

// wybór ofert
const o = (sklep, kg, zl, woj, odbior = 'sklep stacjonarny') => ({ sklep, opakowanie_kg: kg, cena_zl: zl, cena_z_dnia: '2026-11-27', url: 'https://x.pl/' + sklep, sklep_wojewodztwo: woj, odbior });
const items = [
  { nazwa: 'Kukurydza', buy: 66.6, offers: [o('A', 25, 47, 'małopolskie'), o('B', 20, 27, 'wielkopolskie')] },
  { nazwa: 'Soja', buy: 59.9, offers: [o('A', 25, 70, 'małopolskie'), o('C', 25, 60, 'warmińsko-mazurskie')] },
  { nazwa: 'Bez ofert', buy: 5, offers: [] },
  { nazwa: 'Zły link', buy: 5, offers: [{ ...o('D', 25, 1, 'x'), url: 'javascript:alert(1)' }] },
];
const cheap = C.chooseOffers(items, 'najtaniej');
assert.equal(cheap[0].pick.offer.sklep, 'B'); assert.equal(cheap[0].pick.cost.total, 108);
assert.equal(cheap[1].pick.offer.sklep, 'C'); assert.equal(cheap[2].pick, null); assert.equal(cheap[3].pick, null);
const one = C.chooseOffers(items, 'sklep');
assert.equal(one[0].pick.offer.sklep, 'A'); assert.equal(one[1].pick.offer.sklep, 'A');
const close = C.chooseOffers(items, 'blisko', 'warminsko-mazurskie');
assert.equal(close[1].pick.offer.sklep, 'C'); assert.equal(close[1].fallback, false);
assert.equal(close[0].fallback, true); assert.equal(close[0].pick.offer.sklep, 'B');
assert.ok(C.sameRegion('łódzkie', 'lodzkie'));

// kandydaci do doboru
const starter = { premiks: { do_wyboru: [{ nazwa: 'P', dawka_proc: 2.5, sol_kuchenna_z_tym_premiksem_proc: 0.2 }] } };
const norm = { zalecane_udzialy: { surowce: [{ nazwy_w_bazie: ['Żyto'], maks_proc: 0, powod: 'nie' }, { nazwy_w_bazie: ['Groch'], maks_proc: 20 }] } };
const f = { batch: 100, buyMissing: true, picked: ['Pszenica', 'Groch'], premix: 'P', stock: {}, limits: { Pszenica: { min: 40, cena: 0.8 } } };
const cand = C.buildCandidates(f, starter, norm);
assert.deepEqual(cand.find(x => x.nazwa === 'P'), { nazwa: 'P', min_procent: 2.5, max_procent: 2.5 });
assert.deepEqual(cand.find(x => x.nazwa === 'Sól kuchenna'), { nazwa: 'Sól kuchenna', min_procent: 0.2, max_procent: 0.2 });
assert.deepEqual(cand.find(x => x.nazwa === 'Pszenica'), { nazwa: 'Pszenica', min_procent: 40, cena: 0.8 });
assert.throws(() => C.buildCandidates({ ...f, picked: ['Żyto'] }, starter, norm), /nie dopuszcza/);
assert.throws(() => C.buildCandidates({ ...f, picked: [], premix: '' }, starter, norm), /przynajmniej/);
const stockOnly = C.buildCandidates({ ...f, premix: '', buyMissing: false, limits: {}, stock: { Pszenica: 50, Groch: 80 } }, starter, norm);
assert.equal(stockOnly.find(x => x.nazwa === 'Pszenica').max_procent, 50);
assert.equal(stockOnly.find(x => x.nazwa === 'Groch').max_procent, 20);

// różnica do normy
assert.deepEqual(C.diffLabel({ ocena: 'za nisko', procent_normy: 75 }), { text: '−25%', kind: 'lo' });
assert.deepEqual(C.diffLabel({ ocena: 'za wysoko', procent_normy: 128 }), { text: '+28%', kind: 'hi' });
assert.deepEqual(C.diffLabel({ ocena: 'w normie', procent_normy: 97 }), { text: 'w normie', kind: 'ok' });
assert.equal(C.isLaying({ bird: 'kury-nioski-lekkie', period: 'Niesienie (do 45%)' }), true);
assert.equal(C.isLaying({ bird: 'brojlery', period: 'Niesienie' }), false);

console.log('core: wszystkie testy przeszły');

// odmowa modułu: pokazujemy samo pole „problem"
assert.equal(C.refusal('Moduł odmówił: {"blad":true,"problem":"cel wymaga ceny"} Następny krok'), 'Cel wymaga ceny.');
assert.equal(C.refusal('zwykły tekst'), 'zwykły tekst');
assert.throws(() => C.parseRpc(JSON.stringify({ id: 7, result: { structuredContent: { blad: true, problem: 'zła nazwa' } } }), 7), /zła nazwa/);
console.log('core: testy odmów przeszły');

// limit modułu zgłoszony w treści: przyjazny komunikat i blokada kolejnych zapytań
const limited = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ jsonrpc: '2.0', id: 2, result: { isError: true, content: [{ type: 'text', text: 'Moduł odmówił: przekroczony limit zapytań po jego stronie.' }] } }) });
await assert.rejects(() => C.callTool('pasze_normy_drobiu', {}, limited), /30 zapytań na minutę/);
await assert.rejects(() => C.callTool('pasze_normy_drobiu', {}, ok), /Limit zapytań\. Spróbuj za/);
console.log('core: test limitu przeszedł');

// lokalny bilans: ten sam wynik co API Moja Pasza dla mieszanki kontrolnej
const { readFileSync } = await import('node:fs');
const fx = JSON.parse(readFileSync(new URL('./core.fixture.json', import.meta.url), 'utf8'));
const fxMix = fx.mix.map(([nazwa, procent]) => ({ nazwa, procent }));
const bal = C.localBalance(fxMix, fx.profile, fx.norma);
assert.ok(bal.lokalnie);
const mine = [...bal.poza_norma, ...bal.w_normie];
for (const api of fx.api.oceny) {
  const m = mine.find(x => x.parametr === api.parametr);
  assert.ok(m, 'brak parametru ' + api.parametr);
  near(m.wynik, api.wynik, 0.011);
  assert.ok(Math.abs(m.procent_normy - api.procent_normy) <= 1, `${api.parametr}: ${m.procent_normy}% vs ${api.procent_normy}%`);
  assert.equal(m.ocena, api.ocena, api.parametr);
}
for (const api of fx.api.bez_normy) near(bal.bez_normy.find(x => x.parametr === api.parametr).wynik, api.wynik, 0.0011);
assert.equal(C.localBalance([{ nazwa: 'Nieznany', procent: 100 }], fx.profile, fx.norma), null);
assert.equal(C.localBalance(fxMix, fx.profile, null), null);
assert.deepEqual(C.slimProfile({ em: 12.5, bialko: 11.9, nazwa: 'x', witA: 5 }), { em: 12.5, bialko: 11.9 });
console.log('core: lokalny bilans zgodny z API');

// bardzo mała dawka soli z premiksem: maksimum nie schodzi poniżej 0,1% (wymóg API)
const tiny = C.buildCandidates({ ...f, limits: {} }, { premiks: { do_wyboru: [{ nazwa: 'P', dawka_proc: 2, sol_kuchenna_z_tym_premiksem_proc: 0.05 }] } }, norm);
assert.deepEqual(tiny.find(x => x.nazwa === 'Sól kuchenna'), { nazwa: 'Sól kuchenna', min_procent: 0.05, max_procent: 0.1 });
console.log('core: mała dawka soli przeszła');

// mieszanka z linku #praca=KOD
const kod = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o), 'utf8').toString('base64url');
const praca = (c = {}, r = [{ n: 'Śruta sojowa', p: '100' }], d = {}) => ({ v: 1, k: 'moja', c: { drob: 'kury-nioski-lekkie', okres: 'Niesienie (powyżej 45%)', ...c }, r, ...d });
const czyta = (...a) => C.readPraca(kod(praca(...a)));
const odrzuca = (x, wzor = /uszkodzony/) => assert.throws(() => C.readPraca(typeof x === 'string' ? x : kod(x)), wzor);

// polskie znaki, przecinek i kropka, udziały bez zaokrągleń i bez wyrównywania
const zLinku = czyta({ sztuk: '30', dawka_g: '112,5' }, [{ n: 'Śruta sojowa', p: '22,3', c: '2,55' }, { n: 'Żyto', p: '0.58' }, { n: 'Pszenżyto', p: '77' }], { n: 'Kury zażółć' });
assert.deepEqual(zLinku.mix, [{ nazwa: 'Śruta sojowa', procent: 22.3 }, { nazwa: 'Żyto', procent: 0.58 }, { nazwa: 'Pszenżyto', procent: 77 }]);
assert.deepEqual([zLinku.name, zLinku.count, zLinku.doseG, zLinku.period], ['Kury zażółć', 30, 112.5, 'Niesienie (powyżej 45%)']);
assert.deepEqual(zLinku.limits, { 'Śruta sojowa': { cena: 2.55 } });
assert.deepEqual(zLinku.picked, ['Śruta sojowa', 'Żyto', 'Pszenżyto']);

// 20 składników przechodzi, 21 nie; powtórzony surowiec się sumuje; cena z oferty sklepu nie zostaje
const wiele = n => Array.from({ length: n }, (_, i) => ({ n: 'Surowiec ' + i, p: '5' }));
assert.equal(czyta({}, wiele(20)).mix.length, 20);
odrzuca(praca({}, wiele(21)));
assert.deepEqual(czyta({}, [{ n: 'Owies', p: '0,1' }, { n: 'Owies', p: '0,2' }]).mix, [{ nazwa: 'Owies', procent: 0.3 }]);
assert.deepEqual(czyta({}, [{ n: 'Owies', p: '100', c: '1', s: 'Sklep', t: '2026-12-01T10:00:00Z' }]).limits, {});
assert.deepEqual(czyta({}, [{ n: 'Owies' }]).mix, []); // same nazwy: idziemy do wyboru składników

// wybór normy trafia do zapytania; dla innego gatunku albo wieku nie obowiązuje
const nor = (drob, okres, parametr, wartosc, okresy = [okres]) => C.baseArgs(czyta({ drob, okres, wyborNormy: { drob, parametr, wartosc, okresy } }));
assert.equal(nor('kury-nioski-lekkie', 'Niesienie (do 45%)', 'system_chowu', 'klatki').system_chowu, 'klatki');
assert.equal(nor('indyki', '1-4 tygodnie', 'plec', 'indyczki').plec, 'indyczki');
assert.equal(nor('gesi', '5-8 tygodni', 'kierunek', 'rozrod').kierunek, 'rozrod');
assert.equal(nor('indyki', '1-4 tygodnie', 'plec', 'indyczki', ['5-8 tygodni']).plec, 'indory');
odrzuca(praca({ wyborNormy: { drob: 'kury-nioski-lekkie', parametr: 'system_chowu', wartosc: 'kosmos', okresy: ['Niesienie (powyżej 45%)'] } }));
odrzuca(praca({ wyborNormy: { drob: 'kury-nioski-lekkie', parametr: 'constructor', wartosc: 'x', okresy: ['Niesienie (powyżej 45%)'] } }));

// link prosto do listy zakupów: zapas na 30 dni tylko przy znanej liczbie ptaków
const doZakupow = (c, r) => { const { ekran, horizon } = czyta(c, r); return [ekran, horizon]; };
assert.deepEqual(doZakupow({ ekran: 'zakupy', sztuk: '30' }), ['zakupy', '30dni']);
assert.deepEqual(doZakupow({ ekran: 'zakupy' }), ['zakupy', undefined]);
assert.deepEqual(doZakupow({ sztuk: '30' }), [undefined, undefined]);
assert.deepEqual(doZakupow({ ekran: 'nieznany', sztuk: '30' }), [undefined, undefined]);
assert.deepEqual(doZakupow({ ekran: 'zakupy', sztuk: '30' }, [{ n: 'Owies' }]), [undefined, undefined]);
odrzuca(praca({ ekran: 7 }));

// błędne i za długie kody, złe typy i zakresy
odrzuca(''); odrzuca('%%%'); odrzuca('abc'); odrzuca(kod('nie json')); odrzuca(kod('null')); odrzuca(Buffer.from([0xff, 0xfe, 0x41]).toString('base64url'));
odrzuca('A'.repeat(6001), /za długi/);
odrzuca({ ...praca(), v: 2 }); odrzuca({ v: 1, r: [] }); odrzuca(praca({}, [])); odrzuca(praca({ drob: undefined })); odrzuca(praca({ okres: 5 }));
for (const p of [50, '101', '-1', '1e3', 'NaN', '5%', ' , ', {}]) odrzuca(praca({}, [{ n: 'Owies', p }]));
for (const n of [undefined, '', 7, 'x'.repeat(201), 'constructor', '__proto__']) odrzuca(praca({}, [{ n, p: '10' }]));
odrzuca(praca({ sztuk: '0' })); odrzuca(praca({ sztuk: '100001' })); odrzuca(praca({ dawka_g: '1' })); odrzuca(praca({}, [null]));
// znaczniki HTML zostają zwykłym tekstem (ekran przepuszcza je przez esc)
assert.equal(czyta({}, [{ n: '<script>alert(1)</script>', p: '10' }]).mix[0].nazwa, '<script>alert(1)</script>');

// nieznany surowiec: błąd niesie nazwę i kandydatów
const odmowa = { blad: true, problem: 'nie rozpoznałem części składników', skladniki_do_poprawy: [{ podano: 'Pszenicaa', problem: 'brak takiego surowca', kandydaci: ['Pszenica'] }] };
const wynikOdmowy = r => JSON.stringify({ id: 7, result: r });
for (const r of [{ isError: true, content: [{ type: 'text', text: `Moduł odmówił: ${JSON.stringify(odmowa)} Następny krok` }] }, { structuredContent: odmowa }]) {
  assert.throws(() => C.parseRpc(wynikOdmowy(r), 7), e => /składników: Pszenicaa\./.test(e.message) && e.popraw[0].nazwa === 'Pszenicaa' && e.popraw[0].kandydaci[0] === 'Pszenica');
}

// własne próby nie liczą się jako użycie aplikacji
assert.equal(C.znacznik({ hostname: 'obrok.mojapasza.com', search: '' }), '/aplikacja/obrok');
assert.equal(C.znacznik({ hostname: 'localhost', search: '' }), '/aplikacja/test-marek-obrok');
assert.equal(C.znacznik({ hostname: 'obrok.mojapasza.com', search: '?test-marek' }), '/aplikacja/test-marek-obrok');
console.log('core: mieszanka z linku przeszła');
