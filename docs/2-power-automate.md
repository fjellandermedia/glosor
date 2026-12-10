# 2. Power Automate-flödet (API:t till webbsidan)

Webbsidan anropar **ett** flöde med `POST` och JSON. Flödet läser SharePoint med *din* anslutning och svarar med JSON.
Eleverna loggar alltså inte in. De kommer bara åt det flödet lämnar ut: grupper och deras gloslistor.

> Triggern *När en HTTP-begäran tas emot* kräver en Premium-licens för Power Automate.

## Enklast: importera färdigt paket

Jag har byggt om ditt exporterade flöde (`glosor_API_grupper.zip`). Ladda inte upp paketet på GitHub, för det innehåller webbplatsens adress.

1. *Power Automate → Mina flöden → Importera → Importera paket (äldre)* → välj zip-filen.
2. Under **Importinställningar** för flödet: välj **Uppdatera** (*Update*) och välj ditt befintliga flöde `glosor_API`.
   Då behåller flödet sin URL och webbsidan behöver inte ändras.
   (Väljer du *Skapa som ny* får flödet en ny URL. Skicka den till mig eller lägg in den i [`js/config.js`](../js/config.js).)
3. Välj din SharePoint-anslutning under *Relaterade resurser* och klicka på **Importera**.
4. Öppna flödet och kontrollera de tre åtgärderna som läser **`glosor_grupper`** (*Hamta_grupper* och *Hamta_grupp*).
   I paketet står listans namn. Om åtgärden visar ett fel: välj `glosor_grupper` i rullistan *Listnamn* och spara.
5. Kontrollera att flödet är **aktiverat**.

## API:t

| Anrop (body) | Svar |
| --- | --- |
| `{"action": "grupper"}` | Alla **aktiva** grupper: `{"grupper": [{"id": 4, "namn": "8B spanska", "skolaId": 12, "skola": "Västra skolan", "sprak": "es", "aktiv": true}]}` |
| `{"action": "grupp", "id": 4}` | En grupp med **alla** dess listor, även dolda: `{"grupp": {…}, "listor": [lista, …]}`. Finns inte gruppen blir `grupp` = `null` |
| `{"action": "listor", "ids": [7, 9]}` | Vissa listor (för elevens sparade listor och `?lista=`-länkar): `{"listor": [lista, …]}`. Högst 100 ID |

`lista` = `{"id": 7, "titel": "Kapitel 3", "beskrivning": "", "aktiv": true, "sprak": "es", "gruppId": 4, "glosor": "[{\"m\":\"la casa\",\"s\":\"huset\",\"g\":\"f\",\"b\":12}]"}`

`glosor` skickas som text, precis som den ligger i SharePoint. Webbsidan tolkar den.

## Så är flödet byggt

Om du hellre bygger för hand, eller vill förstå paketet. Åtgärdernas namn används i uttrycken, så de måste stämma.

### Trigger: När en HTTP-begäran tas emot

- **Vem kan utlösa flödet:** *Vem som helst* (Anyone)
- **Metod:** `POST`
- **JSON-schema för begärandetext:**

```json
{
  "type": "object",
  "properties": {
    "action": { "type": "string" },
    "id": { "type": "integer" },
    "ids": { "type": "array", "items": { "type": "integer" } }
  }
}
```

### Växel (Switch): **Vaxel**, på uttrycket `triggerBody()?['action']`

Alla **Svar**-åtgärder har statuskod `200` och rubrikerna `Content-Type` = `application/json` och `Access-Control-Allow-Origin` = `*`.

Mappningen för en grupp (**G**) och en lista (**L**), i *Välj*-åtgärderna nedan:

| G: nyckel | värde (uttryck) | | L: nyckel | värde (uttryck) |
| --- | --- | --- | --- | --- |
| `id` | `item()?['ID']` | | `id` | `item()?['ID']` |
| `namn` | `item()?['Title']` | | `titel` | `item()?['Title']` |
| `skolaId` | `item()?['SkolaID']` | | `beskrivning` | `item()?['Beskrivning']` |
| `skola` | `item()?['SkolaNamn']` | | `aktiv` | `item()?['Aktiv']` |
| `sprak` | `item()?['Sprak']` | | `sprak` | `item()?['Sprak']` |
| `aktiv` | `item()?['Aktiv']` | | `gruppId` | `item()?['GruppID']` |
| | | | `glosor` | `item()?['Glosor']` |

#### Fall `grupper`

1. **SharePoint → Hämta objekt**, **Hamta_grupper**: lista `glosor_grupper`, filterfråga `Aktiv eq 1`, högsta antal `5000`.
2. **Välj**, **Valj_grupper**: från `body('Hamta_grupper')?['value']`, mappning **G**.
3. **Svar**, **Svar_grupper**: brödtext `{"grupper": @{body('Valj_grupper')}}`.

#### Fall `grupp`

1. **Hamta_grupp**: lista `glosor_grupper`, filterfråga `ID eq @{int(coalesce(triggerBody()?['id'], 0))}`, högsta antal `1`.
2. **Valj_grupp**: från `body('Hamta_grupp')?['value']`, mappning **G**.
3. **Hamta_gruppens_listor** (parallellt med 1–2): lista `glosor_gloslistor`, filterfråga `GruppID eq @{int(coalesce(triggerBody()?['id'], 0))}`, högsta antal `5000`.
4. **Valj_gruppens_listor**: från `body('Hamta_gruppens_listor')?['value']`, mappning **L**.
5. **Svar_grupp** (efter både 2 och 4): brödtext `{"grupp": @{first(body('Valj_grupp'))}, "listor": @{body('Valj_gruppens_listor')}}`.

#### Fall `listor`

1. **Välj**, **Valj_filter**: från `take(coalesce(triggerBody()?['ids'], json('[]')), 100)`.
   Växla till textläge och skriv uttrycket `concat('ID eq ', string(item()))`.
2. **Hamta_listor**: lista `glosor_gloslistor`, filterfråga (uttryck) `if(empty(body('Valj_filter')), 'ID eq 0', join(body('Valj_filter'), ' or '))`, högsta antal `100`.
3. **Valj_listor**: från `body('Hamta_listor')?['value']`, mappning **L**.
4. **Svar_listor**: brödtext `{"listor": @{body('Valj_listor')}}`.

#### Standard (Default)

**Svar** med statuskod `400` och brödtext `{"fel": "Okänd action. Använd grupper, grupp eller listor."}`.

## Testa

```bash
curl -s -X POST -H "Content-Type: application/json" -d '{"action":"grupper"}' "DIN_FLÖDES_URL"
```

```bash
curl -s -X POST -H "Content-Type: application/json" -d '{"action":"grupp","id":1}' "DIN_FLÖDES_URL"
```

## Bra att veta

- **Säkerhet:** URL:en innehåller en nyckel (`sig=`) och syns i webbsidans kod. Den som har den kan läsa grupper och gloslistor, men inget annat.
  Lärarnas e-post (`LarareEpost`, `glosor_gruppagare`) skickas aldrig ut.
- **Fart och storlek:** varje anrop läser bara det som behövs, med indexerade filter (`Aktiv`, `GruppID`, `ID`).
  *grupper* hämtar alla aktiva grupper i kommunen (högst 5 000). Arkivera gamla grupper i appen vid läsårsslut, så räcker det länge.
- **Glosbanken** (`glosor_glosor`, `glosor_bocker`, `glosor_kapitel`) läses inte av flödet. Den används bara i lärarappen.
