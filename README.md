# Studentský kompas bydlení

Přehled kolejí, spolubydlení, nájmu 1+kk a vlastního bytu. Kalkulačka je na samostatné stránce, bez přihlášení a bez nabídky hypotéky.

Vznikl jako funkční prototyp do hackathonu **Domov můj** (Kancelář prezidenta republiky, JIC, Sociologický ústav AV ČR).

Úvodní stránka je přehled měst a zdrojů. Kalkulačka je na `/kompas`.

## Co dělá

- Porovná čtyři cesty v Brně, Praze, Ostravě, Olomouci a Plzni.
- Z měsíčního rozpočtu a úspor hned spočítá, jestli je varianta zvládnutelná, napjatá, nebo nedostupná.
- Rozloží náraz prvního dne a horizont na to, co se nevrátí, a na to, co zůstává (kauce nebo úmor).
- U vlastního bydlení ukáže akontaci 20 %, nebo 10 % pro lidi do 36 let, a anuitu ze zveřejněné nabídkové sazby.

Nástroj je 100% nezávislý na bankách, realitních kancelářích i developerech. Nedoporučuje úvěr, hypotéku ani realitní portál.

## Proč běží hned po otevření

Žádná registrace a žádná databáze. Koleje, nájmy a Hypoindex jsou citované snímky v `src/data/housingData.ts`, protože k nim není veřejné API. Ceny bytů za m² se berou ze sady ČSÚ CEN0402 přes DataStat (`src/lib/csuPrices.ts`). Když API neodpoví, zůstane ověřený snímek stejné tabulky. Vzorce jsou v `src/lib/calculate.ts`.

## Spuštění

Potřebuješ Node.js 20 nebo novější.

```bash
npm install
npm run dev
```

Otevři [http://localhost:3000](http://localhost:3000).

Ověření produkčního buildu:

```bash
npm run build
npm start
```

## Odkud jsou čísla

- Koleje: srovnatelný dvoulůžkový pokoj při plném obsazení, víc kolejí a škol v každém městě. Škola s počtem lůžek má medián lůžek, škola jen s řádky ceníku má medián řádků, zveřejněný měsíc se nenásobí třiceti. Číslo města je medián škol, rozsah je nejlevnější a nejdražší nabídka. Kauce se mezi školami nemíchá.
- Spolubydlení: medián podílu na velkém bytě, Sreality.cz, 2. čtvrtletí 2026, bez energií.
- 1+kk: nabídkové nájemné UlovDomov, model 30 m², 3. čtvrtletí 2026, bez energií.
- Koupě: realizované ceny bytů ČSÚ za rok 2025, tabulka zveřejněná 15. 7. 2026, krát 38 m². Není to prodej jedné garsonky.
- Sazba: Swiss Life Hypoindex, listopad 2026. 5,96 % je průměr všech fixací a do anuity nejde. Anuita používá pětiletou fixaci: 6,03 % při LTV do 80 % a 6,34 % nad 80 %. Splatnost 30 let je délka úvěru ve vzorci, ne délka fixace.
- Kauce 2× u 1+kk a 1× u spolubydlení a provize ve výši jednoho nájmu plus DPH jsou označené předpoklady. Zákonný strop jistoty je 3× nájem. Energie a fond oprav model nedoplňuje, protože je použitá řada neměří.

## Stack

Next.js (App Router), React, TypeScript, Tailwind CSS, Radix UI (posuvník a dialog), Plus Jakarta Sans, lucide-react. Srovnávací pruhy jsou vlastní, bez další vizualizační knihovny.
