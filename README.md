# LegalPulse-data

Rautatieliikenteen sääntelyrekisteri ja sen muutokset. Raspberry Pi hakee lainsäädännön muutokset
avoimista rajapinnoista (Finlex, EUR-Lex/CELLAR, Hankeikkuna, Traficom) ja julkaisee ne tähän repoon.
Rekisteri ja muutosloki päivitetään tekoälyavusteisesti Claude Code -skillillä `/saantelypaivitys`,
ja ihminen hyväksyy jokaisen muutoksen. Git-historia on muutoshistoria.

Sivu: GitHub Pages (kansio `docs/`).

| Polku | Kirjoittaja | Sisältö |
|---|---|---|
| `register/rekisteri.csv` | tekoälyvaihe | Seurattavat säädökset |
| `register/muutosloki.csv` | tekoälyvaihe | Säädösten muutokset |
| `processed/ledger.jsonl` | tekoälyvaihe | Käsitellyt havainnot |
| `docs/index.html`, `docs/register.json` | tekoälyvaihe | Sivu ja sen rekisteridata |
| `runs/YYYY/<ajo>.json` ja `.md` | Pi | Ajon lähteet, tarkastelujaksot, virheet ja uudet havainnot |
| `docs/runs.json` | Pi | Sivun ajodata |

Tiedot ovat julkisista lähteistä. Tarkista sitovat tiedot aina alkuperäisestä lähteestä.
