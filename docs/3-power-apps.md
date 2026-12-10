# 3. Lärarappen i Power Apps

Appen är en arbetsyteapp (canvas app) med fyra skärmar, i samma stil som skärmarna ni själva justerat:
blått sidhuvud med tillbakaknapp och stor rubrik, vita kort, moderna kontroller och containrar med automatisk layout.
Alla färger hämtas från den namngivna formeln `Tema` (se [Färgschema](#färgschema)).

```
scrGrupper ──► scrGrupp ──► scrLista
    │             │
    └──► scrGruppInst ◄┘
```

| Skärm | Fil | Gör |
| --- | --- | --- |
| `scrGrupper` | [`1-scrGrupper.yaml`](../powerapps/1-scrGrupper.yaml) | Startskärm: dina grupper, *Ny grupp*, visa arkiverade grupper |
| `scrGruppInst` | [`2-scrGruppInst.yaml`](../powerapps/2-scrGruppInst.yaml) | Skapa grupp (namn, skola, språk) eller ändra den. Lägg till och ta bort lärare, eller lämna gruppen |
| `scrGrupp` | [`3-scrGrupp.yaml`](../powerapps/3-scrGrupp.yaml) | Gruppens gloslistor: *Ny gloslista*, *Redigera*, *Kopiera…* (till samma eller annan grupp), *Dölj/Visa*, *Ta bort*. Kopiera elevlänken |
| `scrLista` | [`4-scrLista.yaml`](../powerapps/4-scrLista.yaml) | Skapa eller redigera en lista. Valfri bok och kapitel. Bocka för glosor ur kapitlet och lägg till nya |

## Steg för steg

1. **Ta bort de gamla skärmarna** `scrStart`, `scrGlosor`, `scrNyLista` och `scrListor` (lägg först till en tom skärm, en app måste ha minst en).
   Annars krockar kontrollnamnen, Studio döper om de nya kontrollerna (t.ex. `cmbBok_1`) och formlerna slutar fungera.
2. **Uppdatera data.** *Data* i vänstermenyn:
   - Ta bort och lägg till `glosor_gloslistor` igen, så att appen ser de nya kolumnerna.
   - Lägg till **SharePoint** → din webbplats → `glosor_grupper` och `glosor_gruppagare`.
   - Lägg till `info_instanser` från den webbplats där den ligger.
   - Lägg till **Office 365-användare** (*Office 365 Users*). Den används för att söka upp kollegor.
   - `glosor_bocker`, `glosor_kapitel` och `glosor_glosor` ska finnas kvar.

   Kontrollera namnen i datapanelen. De ska vara exakt `glosor_grupper`, `glosor_gruppagare`, `glosor_gloslistor`, `glosor_glosor`, `glosor_bocker`,
   `glosor_kapitel`, `info_instanser` och `Office365Users`. I din app hette glosorna tidigare `glosor_glosor_1`.
   Ta bort den och lägg till `glosor_glosor` igen, så att den får rätt namn. Får något namn `_1` på slutet, säg till så ändrar jag.
3. **Named formulas.** Markera **App** i trädvyn, välj egenskapen **Formulas** och ersätt allt med [`App.Formulas.txt`](../powerapps/App.Formulas.txt)
   (eller [`App.Formulas.sv.txt`](../powerapps/App.Formulas.sv.txt) med svensk syntax). Nytt är `MinEpost`.
4. **Klistra in skärmarna.** Öppna YAML-filerna på GitHub, en i taget, i ordning 1–4. Kopiera med *Copy raw file*.
   I Studio: högerklicka i **trädvyn** → **Klistra in** → **Klistra in kod**.
5. Ta bort den tomma skärmen och dra `scrGrupper` överst, så att appen startar där.
6. Kontrollera att inga formler är röda (*App checker*, stetoskopet uppe till höger). Spara och publicera.
7. Dela appen med lärarna. De behöver redigeringsrätt på SharePoint-webbplatsen och läsrätt på `info_instanser`.

### Om skärmen inte går att klistra in

Vissa versioner av Studio tar bara emot kontroller, inte hela skärmar. Gör då så här för varje skärm:

1. Lägg till en tom skärm och döp om den till exakt namnet ovan, till exempel `scrGrupp`.
2. Sätt skärmens **Fill** till `Tema.Bakgrund` och egenskapen **OnVisible**. Den står överst i skärmens YAML-fil.
3. Kopiera motsvarande fil i [`powerapps/kontroller/`](../powerapps/kontroller). Högerklicka på skärmen i trädvyn → **Klistra in kod**.

### Svenska eller engelska formler?

YAML-koden använder engelsk formelsyntax (`,` mellan argument och `;` mellan formler). Studio översätter den när du klistrar in.

## Så fungerar det för lärarna

**Grupper (`scrGrupper`).** Här visas grupperna du är med i. Klicka på en grupp för att arbeta med den, eller på **Ny grupp**.

**Ny grupp / Gruppinställningar (`scrGruppInst`).**

- Ny grupp: namn (t.ex. *8B spanska*), skola och språk. Skola och språk är förvalda efter din senast skapade grupp.
- Språket går inte att ändra efteråt, eftersom listorna och glosbanken hör till språket.
- **Lärare i gruppen:** sök upp en kollega på namn eller e-post och klicka på *Lägg till*. Alla lärare i gruppen kan arbeta med gruppens listor.
  Du kan ta bort andra lärare eller *Lämna gruppen* själv. Den sista läraren kan inte lämna.
- **Aktiv:** avmarkera när gruppen är klar. Den försvinner då för eleverna och hamnar under *Visa arkiverade grupper*.

**Gruppen (`scrGrupp`).**

- **Kopiera elevlänk** ger gruppens fasta länk, till exempel `…/glosor/?grupp=4`. Den ändras aldrig. Lägg den i Classroom, Teams eller på lärplattformen.
- Listorna visas med nyaste överst. *Dölj* flyttar en lista till *äldre och dolda listor* på webbsidan. Den syns fortfarande där, men längre ner.
- **Kopiera…** gör en fristående kopia av listan i valfri grupp med samma språk, till exempel en parallellklass.
  Kopierar du till samma grupp heter kopian *Kopia av …*.

**Gloslistan (`scrLista`).**

1. **Bok och kapitel (valfritt).** Boken är förvald efter gruppens senaste lista. Saknas boken eller kapitlet, skriv namnet och klicka på *Skapa bok* eller *Skapa kapitel*.
   När ett kapitel är valt föreslås listans namn (*Bok – Kapitel*).
2. **Glosor i kapitlet.** Alla glosor som lärare tidigare lagt in för kapitlet. Bocka för de du vill ha med, eller *Markera alla*.
   Rättar du en glosa här ändras den för alla, men inte i listor som redan är sparade.
3. **Nya glosor.** Skriv en i taget, eller klistra in många (en per rad, tabb, `;` eller ` - ` mellan orden) och klicka på *Lägg till raderna*.
   Hamnade språken åt fel håll, klicka på **⇄ Byt plats på språken**. Det påverkar bara nya rader, inte glosor från kapitlet.
4. **Glosor i listan** är listans egna kopior. Rätta direkt i rutorna. Genusknappen växlar *genus → mask. → fem. → neutr.*
   Appen föreslår genus utifrån artikeln (el/la, le/la, der/die/das, il/la, o/a).
5. **Spara.** Är listan kopplad till ett kapitel, sparas de nya glosorna också i kapitlets glosbank, så att kollegorna hittar dem.
   Glosor som redan finns i kapitlet (samma målord och svenska) läggs inte till en gång till.

## Färgschema

Överst i `App.Formulas` finns `Tema = { Primar: ColorValue("#2F5BD3"), … }`. Ändra en färgkod där, så ändras färgen i hela appen.
Knapparna får sin färg via `BasePaletteColor: =Tema.Primar`. Textrutor och kombinationsrutor följer appens tema (*Teman* i vänstermenyn).

## Layout

Varje skärm är en lodrät container som fyller skärmen: sidhuvud överst, sedan innehållet.
Innehållet består av vita kort som delar på bredden med *FillPortions* och har en minsta bredd (*LayoutMinWidth*).
Raderna i gallerierna placeras i förhållande till galleriets bredd (`Parent.TemplateWidth`).
Dialogrutan *Kopiera gloslistan* på `scrGrupp` ligger utanför huvudcontainern, ovanpå allt annat, och visas bara när `varKopiera` har ett värde.

## Bra att veta

- Listans glosor sparas som JSON i kolumnen `Glosor` (se [SharePoint-listorna](1-sharepoint.md)). Appen skriver med `JSON()` och läser med `ParseJSON()`.
- Grupperna hittas via `glosor_gruppagare`, där inloggningen (`User().Email`) sparas med små bokstäver.
  Kollegor läggs till med sin inloggning (*UserPrincipalName*) från Office 365. Då matchar det alltid.
- Bara den som lagt in en glosa i glosbanken kan ta bort den. Alla kan rätta stavning och genus.
- YAML-filerna genereras av [`tools/generera_powerapps.py`](../tools/generera_powerapps.py). Ändra där och kör `python3 tools/generera_powerapps.py` för större ändringar.
