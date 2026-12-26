// node worker/index.test.mjs (wymaga repo Serowarni pod ścieżką z aliasu w wrangler.jsonc)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const licznik = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').match(/"wejscia-ludzi":\s*"([^"]+)"/)[1];
registerHooks({ resolve: (s, c, next) => next(s === 'wejscia-ludzi' ? pathToFileURL(licznik).href : s, c) });
const { default: worker } = await import('./index.js');

const LUDZKI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
let zapisy = [], awaria = false;
globalThis.fetch = async (url, init) => {
  if (!String(url).includes('supabase')) return new Response('{"prefixes":[]}'); // listy adresów botów
  if (awaria) throw new Error('baza nie działa');
  zapisy.push({ url: String(url), body: init.body }); return new Response(null, { status: 204 });
};
console.error = () => {};
async function wejscie({ dest = 'document', ua = LUDZKI, status = 200, klucz = 'atrapa', ctx } = {}) {
  zapisy = []; const czeka = [];
  const req = new Request('https://obrok.mojapasza.com/', { headers: { 'user-agent': ua, 'accept-language': 'pl', 'sec-fetch-dest': dest, 'cf-connecting-ip': '203.0.113.7' } });
  const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_KEY: klucz, ASSETS: { fetch: async () => new Response(status === 304 ? null : 'strona', { status }) } };
  const odp = await worker.fetch(req, env, ctx || { waitUntil: p => czeka.push(p) });
  await Promise.all(czeka);
  return odp;
}

assert.equal(await (await wejscie()).text(), 'strona');
assert.equal(zapisy.length, 1);
const w = JSON.parse(zapisy[0].body);
assert.equal(w._serwis, 'obrok.mojapasza.com'); assert.equal(w._sciezka, '/'); assert.equal(w._wlasne, false);
assert.ok(!zapisy[0].body.includes('203.0.113.7') && !zapisy[0].body.includes('AppleWebKit'), 'bez adresu IP i podpisu');
await wejscie({ status: 304 }); assert.equal(zapisy.length, 1);
await wejscie({ dest: 'empty' }); assert.equal(zapisy.length, 0);
await wejscie({ ua: 'Mozilla/5.0 (compatible; GPTBot/1.2)' }); assert.equal(zapisy.length, 0);
await wejscie({ ua: LUDZKI + ' test-marek' }); assert.equal(JSON.parse(zapisy[0].body)._wlasne, true);
// awaria licznika, brak sekretu, odmowa waitUntil: strona i tak się otwiera
awaria = true; assert.equal((await wejscie()).status, 200); awaria = false;
assert.equal((await wejscie({ klucz: null })).status, 200); assert.equal(zapisy.length, 0);
assert.equal((await wejscie({ ctx: { waitUntil() { throw new Error('nie'); } } })).status, 200);
console.log('worker: licznik wejść przeszedł');
