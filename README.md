# Glosträning

Glosträning med matchning, skrivövningar, adaptiv repetition och spaced repetition. Systemet har två delar:

```
 Lärare                                                     Elever
 ┌──────────────────┐   ┌─────────────────────┐   ┌─────────────────────┐   ┌──────────────────────┐
 │ Power Apps       │──▶│ SharePoint-listor   │◀──│ Power Automate-flöde │◀──│ Webbsida (det här    │
 │ (grupper, listor │   │ glosor_grupper, …   │   │ "När en HTTP-begäran │   │ repot, GitHub Pages) │
 │ och glosbank)    │   │ glosor_gloslistor   │   │ tas emot" → JSON     │   │ statistik i webbläs. │
 └──────────────────┘   └─────────────────────┘   └─────────────────────┘   └──────────────────────┘
```

| Del | Instruktion |
| --- | --- |
| SharePoint-listorna | [docs/1-sharepoint.md](docs/1-sharepoint.md) |
| Power Automate-flödet (API) | [docs/2-power-automate.md](docs/2-power-automate.md) |
| Lärarappen i Power Apps (YAML) | [docs/3-power-apps.md](docs/3-power-apps.md), koden i [powerapps/](powerapps) |
| Elevernas webbsida | den här filen |

Bygg i den ordningen. Webbsidan fungerar redan nu i **demoläge** med exempelglosor, så länge `apiUrl` i [`js/config.js`](js/config.js) är tom.

## Elevernas webbsida

### Hitta listor

- **Gruppens länk** från läraren: `https://fjellandermedia.github.io/glosor/?grupp=4`. Länken är fast och visar gruppens
  aktiva listor överst (nyaste först) och *Visa äldre och dolda listor* under. *Visa orden* fäller ut alla ord i en lista.
- **Hitta din grupp** → välj skola → välj grupp. Det går inte att bläddra per lärare.
- **Mina grupper**: grupper eleven har besökt, för snabb åtkomst.
- **Mina gloslistor**: listor som eleven lagt till. Listor med nya ord visas först, sedan listor med ord att repetera och sist de som är klara för idag. Varje lista har en egen *Öva*-knapp.
  Under ⋯ kan en lista pausas, markeras som avslutad (arkiveras), tas bort eller öppnas i sin grupp.
- Gamla länkar till en enskild lista (`?lista=17`) fungerar fortfarande.

- **Lägg till på hemskärmen**: sidan kan installeras som en app (iPhone: *Dela → Lägg till på hemskärmen*, Android: *Installera app*).
  Längst ner på startsidan finns en utfällbar instruktion. På iPhone gäller då inte Safaris regel att sidans data raderas efter 7 dagar utan besök.
  Appen på hemskärmen har eget minne, så listor och framsteg från Safari följer inte med.

Elevens statistik sparas per lista och glosa (lista + språk + målord + svenska). Glosorna kopieras in i varje lista, så en ny lista börjar alltid med alla ord som nya, även om samma ord finns i en annan lista.
Varje glosa sparas så fort den är klar i repetitionen, så ett avbrutet pass behåller det eleven hunnit klara.

### Ett träningspass

1. **Introduktion** av nya ord i grupper om fem, med *Introduktion: fas 2 av 4* och en stapel:
   - **Matcha:** para ihop målspråk (i genusfärg) med svenska.
   - **Skriv:** svenska visas, eleven skriver på målspråket. *Ledtråd* bygger vidare på det eleven skrivit: stämmer allt fylls en bokstav på, annars rättas lika många bokstäver som var fel. Artikeln (le, der, el …) ges gratis och räknas inte, och ledtråden ger högst halva ordet. *Jag vet inte* visar rätt svar direkt (räknas som fel) och eleven skriver av ordet. Vid fel svar står elevens svar kvar markerat i rutan (skriv direkt för att börja om, eller tryck i ordet och rätta) och rätt svar visas under. Rätt svar visas fetstilt i genusfärg med en grön bock.
     Vid fel visas rätt svar (i genusfärg) och eleven skriver av det tills det blir rätt.
   - **Repetera:** ord som inte satt direkt skrivs en gång till.
   - Sista gruppen fylls ut till fem med ord som eleven redan gjort fel på.
2. **Översikt:** nästa steg överst, sedan varje ord på en röd, gul eller grön platta med försök, fel och ledtrådar (svåraste först).
3. **Stor matchning** (frivillig) med alla ord. Högst sex par syns samtidigt, nya fylls på när par klaras.
4. **Repetition** med den adaptiva algoritmen tills alla ord är klara (*12 av 30 ord avklarade*).
5. **Avslut:** "Bra gjort! Nu har du övat klart för denna gång." och *Kom tillbaka i morgon* eller *Nästa repetition: 7 december*. Under det en sammanfattning av hela passet med plattor för alla ord, svåraste först, och när varje ord kommer tillbaka.

Stegvisaren överst visar *Introduktion → Matchning → Repetition*. Vid senare tillfällen repeteras bara ord som är dags att repetera, plus nya ord som läraren lagt till.

### Repetitionsalgoritmen ([`js/motor.js`](js/motor.js))

| Regel | Implementation |
| --- | --- |
| Nivåer −1, 0, 1, 2 | `Repetition.niva`. Klar vid nivå 2 |
| Startnivå | Avgör hur många gånger i rad ordet ska skrivas rätt: nivå 1 = en gång, 0 = två, −1 = tre. Nya ord: 1 om skrivet direkt utan fel, ledtråd eller extraförsök i introduktionen, 0 vid 1–2 fel/ledtrådar, −1 vid fler. Ord som repeteras från tidigare dagar: samma gränser utifrån fel och ledtrådar förra gången ordet övades (inga = 1, 1–2 = 0, fler = −1) |
| Rätt svar | +1 |
| Fel svar **eller ledtråd** | −1, aldrig under −1. Eleven får ändå beröm om ordet till slut blir rätt |
| Felkö | Ord som når −1 läggs sist i felkön. Var tredje fråga tas från felkön. Felkö-ord som klaras får nivå 0 och går tillbaka till huvudlistan |
| Ordning | Slumpad. Nivå 1-ord sprids jämnt bland nivå 0-ord. Samma ord kommer aldrig två gånger i rad (om andra ord finns kvar). Listan börjar om från början, och klara ord hoppas över |

### Spaced repetition

All statistik sparas i webbläsaren (`localStorage`, nyckeln `glosor.v2`, dataversion 3), per lista och glosa. Äldre data (version 2, statistik per glosa) flyttas automatiskt: framsteg följer med till en lista bara om ordet övats efter att listan lades till.
För varje ord sparas antal pass, rätt, fel, ledtrådar, senast tränad, nästa repetition, intervallsteg och hur många frågor ordet behövde för att nå nivå 2.

Intervall: **1 → 3 → 7 → 14 → 30 → 60 dagar.** Ett pass utan fel och ledtrådar tar ordet ett steg upp.
1–2 fel eller ledtrådar tar det ett steg ned, fler än så börjar om på 1 dag. Nya ord repeteras alltid dagen efter.

Statistiken följer webbläsaren, inte eleven. Byter eleven dator börjar statistiken om.

### Rättning

- Mellanslag och skiljetecken (`.,!?¿¡`) spelar ingen roll.
- Accenter räknas (`é` ≠ `e`). Om bara accenter eller stora/små bokstäver skiljer får eleven tipset *Kolla accenter och stora/små bokstäver*.
- Versaler räknas, eftersom läraren bara skriver versal där den ska vara. Undantag: stor första bokstav godkänns om facit börjar med liten, eftersom mobiler gör så automatiskt.
- `la casa / el hogar` godkänner båda. `(se) llamar` godkänner både *llamar* och *se llamar*.
- Knappar för specialtecken visas för spanska, franska, tyska, italienska, portugisiska och finska.

## Filer

```
index.html            sidan
manifest.webmanifest  gör att sidan kan läggas till på hemskärmen
icons/                appikoner
css/style.css         utseende (ljust och mörkt läge)
js/config.js          API-adress (tom = demoläge)
js/app.js             skärmar och övningsflöde
js/motor.js           rättning, ledtrådar, repetitionsalgoritm, spaced repetition (utan DOM)
js/api.js             anrop till Power Automate (grupper, grupp, listor)
js/lagring.js         elevens data i localStorage
js/demo.js            exempeldata i samma format som flödet svarar med
tests/                tester för motor.js
powerapps/            YAML till Power Apps (genereras av tools/generera_powerapps.py)
docs/                 instruktioner för SharePoint, Power Automate och Power Apps
```

## Köra lokalt och testa

```bash
python3 -m http.server 8000
```

Öppna http://localhost:8000. Sidan använder JavaScript-moduler och måste därför köras via en webbserver, inte som fil.

```bash
node --test tests/*.test.mjs
```

## Publicera

*Settings → Pages → Deploy from a branch → `main` / `(root)`*. Sidan hamnar på `https://fjellandermedia.github.io/glosor/`.
Samma adress står som `WebbAdress` i Power Apps ([`powerapps/App.Formulas.txt`](powerapps/App.Formulas.txt)), och därifrån bygger appen länkarna.
