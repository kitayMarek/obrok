# Obrok — pasza dla drobiu

Aplikacja webowa na telefon i komputer: układa i bilansuje paszę dla kur niosek, brojlerów, kaczek, gęsi i indyków, porównuje mieszankę z normą, liczy koszt i układa listę zakupów z ofert sklepów.

## Adres

Na żywo: https://obrok.mojapasza.com (od 17.12.2026, część Mojej Paszy). Worker `mojapasza-obrok`: pliki z `app/` i mały skrypt licznika wejść (konfiguracja w `wrangler.jsonc`, pliki testów pominięte w `app/.assetsignore`). Wdrożenie z tego katalogu: `npx wrangler deploy` z tokenem Cloudflare konta mojapasza.com. Kopia na GitHub Pages (https://kitaymarek.github.io/obrok/) zostaje jako zapas.

### Licznik wejść

`worker/index.js` działa tylko dla adresu `/` (`run_worker_first`), pozostałe pliki idą bez niego. Zapisuje sumy dnia pod nazwą `obrok.mojapasza.com`: bez adresu IP, podpisu przeglądarki i ciasteczek. Awaria licznika nie zatrzymuje strony.

- **Zależność wdrożenia:** licznik jest importowany z repo Serowarni (`C:/Moje/Serowarnia/mojaserowarnia-21198/worker/wejscia-ludzi.js`, alias w `wrangler.jsonc`). Bez tego katalogu `npx wrangler deploy` się nie uda. Zmiana w tamtym pliku trafia tu dopiero przy następnym wdrożeniu.
- **Sekret:** `SUPABASE_SERVICE_KEY`, wpisywany raz, po pierwszym wdrożeniu: `npx wrangler secret put SUPABASE_SERVICE_KEY`. Bez niego strona działa, tylko nic się nie liczy.
- **Service worker:** `app/sw.js` pobiera stronę przez navigation preload. Zwykłe `fetch` z service workera nie ma nagłówka `Sec-Fetch-Dest: document` i licznik pomijałby osoby, które wracają.
- **Kopia na GitHub Pages** nie jest liczona.

## Mieszanka z linku

`https://obrok.mojapasza.com/#praca=KOD` otwiera na Bilansie mieszankę z czatu, z dokładnie tymi udziałami i tą samą normą. Kod z polem `c.ekran: "zakupy"` otwiera od razu listę zakupów, przy podanej liczbie ptaków na 30 dni. Format v1 jak w łączniku Mojej Paszy (`docs/osa/FORMAT-przejscie-do-planera.md` i `polePoliczIKup` w repo Mojej Paszy): do 20 surowców i 6000 znaków kodu, odczyt w `readPraca` (`core.mjs`). Kod znika z paska adresu. Mieszanka żyje tylko w otwartej karcie, dopóki hodowca nie kliknie „Zapisz”; zapisanych stad nie rusza. Surowiec, którego baza nie zna, jest oznaczony na liście razem z propozycjami zamiany.

## Uruchomienie

Najprościej: dwuklik na `Uruchom-Obrok.bat` (otwiera przeglądarkę i startuje serwer). Albo ręcznie:

```powershell
python serve.py
```

Potem otwórz http://127.0.0.1:8765. `serve.py` wyłącza pamięć podręczną przeglądarki, więc po zmianie plików wystarczy odświeżyć stronę. Wymaga internetu. Nie otwieraj `index.html` przez `file://`, bo aplikacja używa modułów JavaScript. Bez instalacji bibliotek, kont i kluczy API.

Testy: `node app/core.test.mjs` (rdzeń i link) oraz `node worker/index.test.mjs` (licznik, wymaga repo Serowarni).

Własne próby nie liczą się jako użycie: z `localhost` zapytania idą ze znacznikiem `test-marek-obrok`, a na żywej stronie to samo daje adres z `?test-marek`. Samo otwarcie żywej strony licznik wejść pomija tylko przy `test-marek` w podpisie przeglądarki.

## Ekrany

- **Stada**: wybór gatunku i etapu chowu, zapisane stada (tylko na urządzeniu).
- **Składniki**: hodowca zaznacza surowce, z których miesza (na start nic nie jest zaznaczone); stan magazynu (kg) i cena (zł/kg) przy każdym surowcu, premiks, wykluczenia (soja, GMO); tryb Ekspert dodaje limity min/max i cel „najtaniej”. Cena wpisana raz podpowiada się w kolejnych stadach; w pustym polu widać cenę z bazy.
- **Bilans**: suwaki udziałów i tabela „Dajesz / Norma / Różnica” z licznikiem sumy na górze. Tabela jest widoczna także przy sumie innej niż 100% (wartości przeliczone na kilogram mieszanki).
- **Receptura**: kilogramy na partię, koszt kg paszy, koszt na ptaka i jajko, propozycje uzupełnienia braków, wydruk.
- **Sklep**: asortyment po nazwie, brakującym składniku, gatunku, kategorii; sortowanie po cenie, nazwie, zawartości; karta produktu z zamiennikami.
- **Zakupy**: braki przeliczone na całe opakowania; warianty „najtaniej”, „jeden sklep”, „odbiór blisko”.

## Dane

Źródło: Dane Rolne / Moja Pasza (https://danerolne.com, https://mojapasza.com), publiczne API `https://danerolne.com/mcp?z=/aplikacja/obrok`.

Normy, skład surowców, dobór proporcji, ocena mieszanki i oferty pochodzą z API. Aplikacja sama liczy: kilogramy na partię, wykorzystanie zapasów, koszt z cen w bazie lub cen hodowcy, liczbę opakowań, wybór oferty oraz bilans na ekranie Bilans.

Bilans przy suwakach liczy się na urządzeniu (`localBalance` w `core.mjs`): średnia ważona składu surowców porównana z normą, bez zapytań do API. Skład surowców (bez cen, CC BY 4.0) pobiera się raz, jednym zapytaniem o trzy kategorie (z zapasem: po kategorii ze stronicowaniem), i zostaje w `localStorage` na tydzień. Test w `core.test.mjs` pilnuje zgodności z oceną API dla mieszanki kontrolnej. Recepturę, propozycje uzupełnień i oferty zawsze potwierdza API; gdy surowca nie ma w pobranym składzie, bilans też liczy API.

Limit API to 30 zapytań na minutę z jednego adresu użytkownika (brama danerolne.com). Do 7.12.2026 odmowa przychodziła już po ok. 15, bo moduł Moja Pasza liczył cały ruch bramy jako jeden adres; po poprawce seria 24 zapytań w 15 s przechodzi bez odmowy.

Ceny i oferty są trzymane tylko w pamięci otwartej karty, najwyżej godzinę, zawsze z datą ceny i linkiem do sklepu (warunki licencji: najwyżej 24 godziny). W `localStorage` zapisują się wyłącznie stada, zapasy, udziały, własne ceny hodowcy i skład surowców.

## Pliki

- `app/core.mjs` — transport API i arytmetyka (testowane w `core.test.mjs`)
- `app/app.mjs` — ekrany i obsługa zdarzeń
- `worker/index.js` — licznik wejść przed plikami aplikacji
- `app/art.mjs` — ilustracje ptaków z aplikacji Policz i Kup
- `app/style.css`, `app/index.html`, `app/manifest.webmanifest`, `app/sw.js`, `app/icon.svg`
