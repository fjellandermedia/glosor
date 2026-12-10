# 1. SharePoint-listorna

Allt material ligger i SharePoint-listor på **en** webbplats, till exempel språklärarnas Teams-webbplats.
Lärarna behöver redigeringsrätt (medlem) på webbplatsen. Eleverna behöver ingen behörighet alls: de hämtar listorna via Power Automate-flödet.

```
info_instanser (skolor, finns redan)
      │ SkolaID
      ▼
glosor_grupper ──< glosor_gruppagare        (vilka lärare som har gruppen)
      │ GruppID
      ▼
glosor_gloslistor   Glosor = [{"m":"la casa","s":"huset","g":"f","b":12}, …]   (kopior)
      ┆ BokID, KapitelID (valfritt)
      ▼
glosor_bocker ──< glosor_kapitel ──< glosor_glosor   (glosbanken: kapitlens glosor)
```

- En **grupp** (t.ex. *8B spanska*) hör till en **skola** och har ett **språk**. Gruppen är det eleverna letar upp och har en fast länk.
- En grupp kan ha flera **lärare** (rader i `glosor_gruppagare`). Alla lärare i gruppen kan arbeta med gruppens listor.
- En **gloslista** hör till en grupp. Den *kan* kopplas till en bok och ett kapitel, men måste inte.
- Listans glosor **kopieras in** i listan, i kolumnen `Glosor`. Ingen annan lärare kan alltså ändra en glosa i din lista.
- **Glosbanken** (`glosor_glosor`) samlar glosorna per bok och kapitel. När en lista kopplad till ett kapitel sparas, läggs nya glosor till i kapitlets bank.
  Nästa lärare som skapar en lista för samma kapitel ser dem och kan bocka för de glosor hen vill ha.
  Rättar någon en glosa i banken påverkas bara banken, inte listor som redan är sparade.

### Varför glosorna sparas som text i listan

Du föreslog en kommaseparerad lista i ett fält med flera rader. Jag har gjort så, men med **JSON** i stället för kommatecken:

```json
[{"m":"la casa","s":"huset","g":"f","b":12},{"m":"vivir","s":"att bo","g":"","b":0}]
```

`m` = målspråk, `s` = svenska, `g` = genus, `b` = glosans ID i banken (0 om den bara finns i listan).
JSON klarar kommatecken och snedstreck inne i glosorna (*farfadern, morfadern*, *la casa / el hogar*). Power Apps kan skriva och läsa formatet (`JSON()` och `ParseJSON()`).

Fördelarna jämfört med en egen lista med en rad per glosa:

- **Kopiera** en lista till en annan grupp är en enda rad.
- **Webbsidan** får en hel grupp med alla glosor i ett enda anrop.
- Inga extra listor som växer till hundratusentals rader.

Nackdelen är att man inte kan söka på enskilda glosor i listorna. Det gör man i glosbanken i stället.
Ett fält rymmer ungefär 60 000 tecken, alltså över 1 000 glosor per lista.

## Viktigt innan du börjar

1. **Skriv kolumnnamnen exakt som här**, utan å, ä och ö, med samma stora och små bokstäver.
   Power Apps och flödet använder namnen.
2. **Titelkolumnen ska heta `Title`.** På en svenskspråkig webbplats heter den ofta *Rubrik*.
   Byt namn på den till `Title` i varje ny lista: *Listinställningar → klicka på Rubrik → Kolumnnamn: Title*.
3. Skapa kolumnerna via **Listinställningar → Skapa kolumn**. Då blir det interna namnet samma som namnet du skriver.
4. **Indexera** de kolumner som står nedan: *Listinställningar → Indexerade kolumner → Skapa nytt index*, ett index per kolumn.
   Då fungerar filtren även när listorna växer förbi 5 000 rader.

## Skolor: `info_instanser` (finns redan)

Appen använder `ID` och `Title` (skolans namn). Inget behöver ändras.
Ligger listan på en annan webbplats än glosorna, behöver lärarna **läsrätt** där.

## Ny lista: `glosor_grupper`

| Kolumn | Typ | Obligatorisk | Kommentar |
| --- | --- | --- | --- |
| `Title` | (finns redan) | Ja | Gruppens namn, t.ex. *8B spanska* |
| `SkolaID` | Tal, 0 decimaler | Ja | ID för skolan i `info_instanser` |
| `SkolaNamn` | En textrad | Ja | Skolans namn. Appen fyller i det, så att flödet slipper slå upp skolan |
| `Sprak` | En textrad | Ja | Språkkod: `es`, `de`, `fr`, `en`, `it`, `pt`, `la`, `fi` |
| `Aktiv` | Ja/Nej | – | Standardvärde **Ja**. Arkiverade grupper (Nej) visas inte för eleverna |

Indexera `SkolaID` och `Aktiv`.

## Ny lista: `glosor_gruppagare`

En rad per lärare och grupp. Den som skapar gruppen läggs till automatiskt. Fler lärare läggs till under *Gruppinställningar* i appen.

| Kolumn | Typ | Obligatorisk | Kommentar |
| --- | --- | --- | --- |
| `Title` | (finns redan) | Ja | Lärarens inloggning (e-post) med **små bokstäver**, t.ex. *anna.andersson@skola.se* |
| `GruppID` | Tal, 0 decimaler | Ja | ID för gruppen i `glosor_grupper` |
| `Namn` | En textrad | Nej | Lärarens namn, visas i appen |

Indexera `Title` och `GruppID`.

## Ändrad lista: `glosor_gloslistor`

| Kolumn | Typ | Obligatorisk | Kommentar |
| --- | --- | --- | --- |
| `Title` | (finns redan) | Ja | Listans namn, t.ex. *Kapitel 3 – Familjen* |
| `Beskrivning` | En textrad | Nej | Visas för eleverna |
| **`GruppID`** | Tal, 0 decimaler | Ja | **Ny.** ID för gruppen i `glosor_grupper` |
| **`BokID`** | Tal, 0 decimaler | Nej | **Ny.** Standardvärde **0** = ingen bok |
| **`KapitelID`** | Tal, 0 decimaler | Nej | **Ny.** Standardvärde **0** = inget kapitel |
| **`Glosor`** | **Flera textrader**, *oformaterad text* | Nej | **Ny.** Glosorna som JSON (se ovan). Välj **Oformaterad text** och **Nej** på *Lägg till ändringar i befintlig text* |
| `Sprak` | En textrad | Nej | Språkkod, sätts av appen |
| `LarareNamn` | En textrad | Nej | Vem som skapade listan. Visas i appen, inte för eleverna |
| `LarareEpost` | En textrad | Nej | Vem som skapade listan. Visas aldrig för eleverna |
| `Aktiv` | Ja/Nej | – | Standardvärde **Ja**. Aktiva listor visas överst för eleverna, inaktiva under *Visa äldre och dolda listor* |

- **Ta bort** kolumnen `GlosaIDs`. Den används inte längre.
- Indexera `GruppID`.
- **Töm listan** på gamla testlistor, eller fyll i `GruppID` och `Glosor` på dem. Listor utan grupp syns inte någonstans.

## Oförändrade: `glosor_bocker`, `glosor_kapitel`, `glosor_glosor`

De används nu bara för glosbanken (bok → kapitel → glosor). Kolumnerna är desamma som förut:

**`glosor_bocker`**: `Title` (bokens namn), `Sprak` (språkkod).

**`glosor_kapitel`**: `Title` (kapitlets namn), `BokID` (tal), `Ordning` (tal).

**`glosor_glosor`**:

| Kolumn | Typ | Kommentar |
| --- | --- | --- |
| `Title` | (finns redan) | Ordet på målspråket, t.ex. *la casa* |
| `Svenska` | En textrad | Översättningen, t.ex. *huset* |
| `Genus` | En textrad | `m`, `f`, `n` eller tom |
| `Sprak` | En textrad | Språkkod |
| `BokID` | Tal, 0 decimaler | Boken |
| `KapitelID` | Tal, 0 decimaler | Kapitlet |
| `SkapadAv` | En textrad | Lärarens namn, fylls i av appen |
| `SkapadAvEpost` | En textrad | Lärarens e-post. Bara den som lagt in glosan kan ta bort den ur banken |

Indexera `KapitelID`, `BokID` och `Sprak` (om du inte redan gjort det).

Fristående glosor (`BokID = 0`) används inte längre. Listor utan bok har sina glosor bara i listan, så att de inte hamnar i en stor hög.
Du kan ta bort de fristående glosorna när du vill.

## Snabbtest utan appen

1. Lägg in en rad i `glosor_grupper`: Title *Testgrupp*, SkolaID = ID för en skola, SkolaNamn = skolans namn, Sprak `es`, Aktiv Ja.
2. Lägg in en rad i `glosor_gloslistor`: Title *Test*, GruppID = gruppens ID, Aktiv Ja, Glosor:
   `[{"m":"la casa","s":"huset","g":"f"},{"m":"el perro","s":"hunden","g":"m"}]`
3. Öppna `https://fjellandermedia.github.io/glosor/?grupp=GRUPPENS_ID`.

Kolumnen ID visar du via *Redigera aktuell vy → bocka för ID*.
