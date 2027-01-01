# LegalPulse-data

Rautatieliikenteen sääntelyrekisteri ja sen muutokset. Rekisteriä päivitetään viikoittain
seuraamalla rautatieliikenteen sääntelyyn liittyviä virallisia julkisia tietolähteitä.
Git-historia toimii muutoshistoriana.

Sivu: GitHub Pages (`https://b4tmanai.github.io/legalpulse-data/`, kansio `docs/`). Tiedostot `docs/index.html`, `docs/favicon.svg` ja `docs/assets/` tuotetaan automaattisesti — älä muokkaa niitä käsin.

## Tietolähteet

- **Finlex** (oikeusministeriö / Finlexin avoin data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) — kansalliset säädökset, ajantasainen lainsäädäntö ja Traficomin määräykset
- **EUR-Lex** (© Euroopan unioni, Euroopan unionin julkaisutoimisto, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) — EU-asetukset, direktiivit ja niihin kohdistuvat muutokset
- **Valtioneuvoston Hankeikkuna** (valtioneuvoston kanslia / LVM, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) — käynnissä olevat säädöshankkeet
- **Liikenne- ja viestintävirasto Traficom** — rautatieliikenteen määräykset ja tiedotteet
- **Euroopan unionin rautatievirasto (ERA)** — yhteentoimivuuden tekniset eritelmät (YTE/TSI)
- **Lausuntopalvelu.fi** ja **OTIF** — yksittäisten rekisterimerkintöjen viitelähteinä

## Tiedostot

| Polku | Sisältö |
|---|---|
| `register/rekisteri.csv` | Seurattavat säädökset |
| `register/muutosloki.csv` | Säädösten muutokset |
| `processed/ledger.jsonl` | Käsitellyt havainnot |
| `docs/index.html`, `docs/favicon.svg`, `docs/assets/`, `docs/register.json` | Julkinen sivu ja sen rekisteridata |
| `runs/YYYY/<ajo>.json` ja `.md` | Seuranta-ajon lähteet, tarkastelujaksot, virheet ja uudet havainnot |
| `docs/runs.json` | Sivun päivitys- ja havaintodata |

Tiedot ovat epävirallisia koosteita julkisista viranomaislähteistä. Tarkista sitova säädösteksti, ajantasaisuus ja voimassaolo aina alkuperäisestä virallisesta lähteestä.
