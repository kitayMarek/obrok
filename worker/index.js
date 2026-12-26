/**
 * obrok.mojapasza.com: cienka warstwa przed plikami z app/, tylko po to, żeby policzyć wejścia.
 *
 * Działa wyłącznie dla adresu „/" (run_worker_first w wrangler.jsonc). Style, moduły i obrazki
 * podaje sama warstwa plików, bez tego skryptu.
 *
 * Licznik jest wspólny z Moją Serowarnią i Moją Paszą i jest importowany z repo Serowarni
 * (alias „wejscia-ludzi" w wrangler.jsonc), nie skopiowany. Bez tego katalogu na dysku wdrożenie
 * się nie uda i tak ma być. Zapisuje sumy dnia, bez adresu IP i podpisu przeglądarki.
 *
 * Awaria licznika nie zatrzymuje strony: zapis idzie po odesłaniu odpowiedzi, a funkcja połyka
 * własne błędy. Bez sekretu SUPABASE_SERVICE_KEY po prostu nic nie zapisuje.
 */
import { zapiszWejscieCzlowieka } from 'wejscia-ludzi';

export default {
  async fetch(request, env, ctx) {
    const odp = await env.ASSETS.fetch(request);
    // Powrót do strony już otwartej (304) to też wejście, a licznik zna tylko kod 200.
    const status = odp.status === 304 ? 200 : odp.status;
    try {
      ctx.waitUntil(zapiszWejscieCzlowieka(request, { status, serwis: 'obrok.mojapasza.com' }, env));
    } catch (blad) {
      console.error('licznik wejść:', blad?.message);
    }
    return odp;
  },
};
