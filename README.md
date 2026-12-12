# LegalPulse-data

Raspberry Pi kerää lainsäädännön muutoksia ja julkaisee ne tähän repoon.
Sääntelyrekisterin (Google Sheets) päivitys tehdään erikseen tekoälyavusteisesti
Claude Code -skillillä `/saantelypaivitys`, ja ihminen hyväksyy jokaisen muutoksen.

| Polku | Kirjoittaja | Sisältö |
|---|---|---|
| `runs/YYYY/<ajo>.json` ja `.md` | Pi | Ajon lähteet, tarkastelujaksot, virheet ja uudet havainnot |
| `processed/ledger.jsonl` | tekoälyvaihe | Käsitellyt havainnot (kirjattu, hylätty, jo kirjattu) ja ajot |
| `register/rekisteri.csv` | tekoälyvaihe | Rekisteri-välilehti, jota Pi käyttää seurattavien säädösten listana |

Käsittelemättömät havainnot: `legalpulse pending --repo <tämä kansio>`.
