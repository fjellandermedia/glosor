import * as api from "./api.js";
import * as lager from "./lagring.js";
import * as M from "./motor.js";

// ---------- Språk ----------

const SPRAK = {
  en: { namn: "engelska", tecken: [] },
  es: { namn: "spanska", tecken: ["á", "é", "í", "ó", "ú", "ü", "ñ", "¿", "¡"] },
  fr: { namn: "franska", tecken: ["à", "â", "æ", "ç", "é", "è", "ê", "ë", "î", "ï", "ô", "œ", "ù", "û", "ü"] },
  de: { namn: "tyska", tecken: ["ä", "ö", "ü", "ß"] },
  it: { namn: "italienska", tecken: ["à", "è", "é", "ì", "ò", "ù"] },
  pt: { namn: "portugisiska", tecken: ["á", "â", "ã", "à", "ç", "é", "ê", "í", "ó", "ô", "õ", "ú"] },
  la: { namn: "latin", tecken: [] },
  fi: { namn: "finska", tecken: ["ä", "ö"] },
  sv: { namn: "svenska", tecken: ["å", "ä", "ö"] },
};

function sprakKod(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (SPRAK[s]) return s;
  return Object.keys(SPRAK).find((k) => SPRAK[k].namn === s || (s.length > 2 && SPRAK[k].namn.startsWith(s))) ?? s;
}
const sprakNamn = (v) => SPRAK[sprakKod(v)]?.namn ?? (v ? String(v) : "");

const GENUS = { m: "maskulinum", f: "femininum", n: "neutrum" };
const BEROM = ["Rätt!", "Snyggt!", "Bra jobbat!", "Helt rätt!", "Perfekt!", "Toppen!", "Kanon!"];
const slumpa = (lista) => lista[Math.floor(Math.random() * lista.length)];

// ---------- DOM-hjälp ----------

const app = document.getElementById("app");

function h(tag, attrs, ...barn) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const b of barn.flat(Infinity)) {
    if (b == null || b === false) continue;
    el.append(b instanceof Node ? b : document.createTextNode(String(b)));
  }
  return el;
}

function visa(...noder) {
  app.replaceChildren(...noder.flat().filter(Boolean));
  window.scrollTo(0, 0);
  const fokus = app.querySelector("[data-fokus]");
  if (fokus) fokus.focus();
}

// Genus som ska visas för en glosa: bara genus som finns i glosans språk (inget alls på engelska).
const visatGenus = (g) => api.tillatetGenus(sprakKod(g.sprak), g.genus);

// Ordet på målspråket, i genusfärg.
function malOrd(g, extraKlass = "") {
  return h("span", { class: `mal genus-${visatGenus(g) || "x"} ${extraKlass}`.trim(), lang: sprakKod(g.sprak) || null }, g.mal);
}

function datumFint(d) {
  const [y, m, dag] = d.split("-").map(Number);
  return new Date(y, m - 1, dag).toLocaleDateString("sv-SE", { day: "numeric", month: "long" });
}

function laddar(text = "Hämtar…") {
  visa(h("div", { class: "laddar" }, h("div", { class: "snurra", "aria-hidden": "true" }), text));
}

function felruta(fel, tillbaka) {
  visa(
    sidhuvud(),
    h(
      "div",
      { class: "kort fel-kort" },
      h("h2", {}, "Något gick fel"),
      h("p", {}, fel.message || String(fel)),
      h("button", { class: "knapp", onclick: tillbaka, "data-fokus": true }, "Tillbaka"),
    ),
  );
}

function sidhuvud(...hoger) {
  return h(
    "header",
    { class: "sidhuvud" },
    h("a", { class: "logga", href: "./", onclick: (e) => (e.preventDefault(), lamnaPass(visaStart)) }, "Glosträning"),
    api.demolage ? h("span", { class: "demo", title: "Ingen API-adress är inställd. Sidan visar exempelglosor." }, "Demoläge") : null,
    h("span", { class: "fyll" }),
    ...hoger,
  );
}

// ---------- Lägg till på hemskärmen ----------

const ua = navigator.userAgent;
const arIos = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const arMobil = arIos || /Android/.test(ua);
const pahemskarmen = () => navigator.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches;

// Android/Chrome: webbläsaren erbjuder installation, som vi visar som en knapp.
let installera = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installera = e;
});
window.addEventListener("appinstalled", () => (installera = null));

// Utfällbar instruktion längst ner på startsidan (inte när sidan redan körs från hemskärmen).
function hemskarmTips() {
  if (pahemskarmen() || (!arMobil && !installera)) return null;
  return h(
    "details",
    { class: "grupp hemskarm" },
    h("summary", {}, "Lägg till på hemskärmen"),
    h(
      "div",
      { class: "kort" },
      h("p", {}, "Då öppnas glosträningen som en egen app, och dina framsteg sparas säkrare."),
      installera
        ? h(
            "button",
            {
              class: "knapp",
              onclick: async () => {
                installera.prompt();
                await installera.userChoice.catch(() => {});
                installera = null;
              },
            },
            "Installera appen",
          )
        : arIos
          ? h(
              "ol",
              {},
              h("li", {}, "Öppna sidan i Safari."),
              h("li", {}, "Tryck på dela-knappen (fyrkanten med en pil uppåt)."),
              h("li", {}, "Välj ", h("strong", {}, "Lägg till på hemskärmen"), " och tryck på Lägg till."),
            )
          : h("ol", {}, h("li", {}, "Tryck på ⋮ uppe till höger i webbläsaren."), h("li", {}, "Välj ", h("strong", {}, "Lägg till på startskärmen"), " eller ", h("strong", {}, "Installera app"), ".")),
      arIos &&
        h(
          "p",
          { class: "tips" },
          "Appen på hemskärmen har sitt eget minne. Listor och framsteg från Safari följer inte med – lägg till din grupp igen i appen.",
        ),
    ),
  );
}

// ---------- Adressraden ----------

const startParams = new URLSearchParams(location.search);

// Bygger en adress som behåller ?demo=1 i demoläget.
function adress(q = {}) {
  const p = new URLSearchParams(q);
  if (api.demolage && startParams.has("demo")) p.set("demo", "1");
  const s = p.toString();
  return location.pathname + (s ? `?${s}` : "");
}

// ---------- Status för en lista (lokalt) ----------

const glosaIds = (l) => (l.glosor ?? []).map((g) => g.id);
const antalOrd = (n) => `${n} ord`;
const nyaOrd = (n) => `${n} ${n === 1 ? "nytt" : "nya"} ord`;

function listStatus(ids) {
  const dag = M.idag();
  let nya = 0;
  let dags = 0;
  let nasta = null;
  for (const id of ids) {
    const s = lager.ordStat(id);
    if (M.arNytt(s)) nya++;
    else if (M.arDags(s, dag)) dags++;
    else if (!nasta || s.nasta < nasta) nasta = s.nasta;
  }
  return { nya, dags, nasta };
}

function statusText(st) {
  // Ord att repetera visas som en ifylld etikett så att den syns, nya ord som en ljusare.
  if (st.nya || st.dags)
    return h(
      "span",
      { class: "etiketter" },
      st.dags > 0 && h("span", { class: "etikett repetera" }, h("span", { class: "flagga", "aria-hidden": "true" }), `${st.dags} ord att repetera`),
      st.nya > 0 && h("span", { class: "etikett nya" }, nyaOrd(st.nya)),
    );
  if (st.nasta) return h("span", { class: "klar-idag" }, `✓ Klar för idag – nästa repetition ${datumFint(st.nasta)}`);
  return h("span", {}, "Inga ord i listan");
}

// Utfällbar lista med alla ord, så att eleven kan se att det är rätt lista.
function ordlista(l) {
  if (!l.glosor?.length) return null;
  return h(
    "details",
    { class: "ordlista" },
    h("summary", {}, `Visa orden (${l.glosor.length})`),
    h(
      "ul",
      {},
      l.glosor.map((g) => h("li", {}, malOrd(g), h("span", { class: "sv" }, ` – ${g.sv}`))),
    ),
  );
}

// ---------- Startsidan: mina listor ----------

function visaStart() {
  history.replaceState(null, "", adress());
  const listor = lager.minaListor();
  const grupper = lager.minaGrupper();
  const kort = (l) => {
    const st = listStatus(glosaIds(l));
    const aktiv = l.status === "aktiv";
    const meny = h(
      "details",
      { class: "meny" },
      h("summary", { "aria-label": "Fler val" }, "⋯"),
      h(
        "div",
        { class: "meny-val" },
        l.status !== "aktiv" && h("button", { onclick: () => (lager.sattStatus(l.id, "aktiv"), visaStart()) }, "Aktivera igen"),
        l.status === "aktiv" && h("button", { onclick: () => (lager.sattStatus(l.id, "pausad"), visaStart()) }, "Pausa listan"),
        l.status !== "arkiverad" &&
          h("button", { onclick: () => (lager.sattStatus(l.id, "arkiverad"), visaStart()) }, "Markera som avslutad (arkivera)"),
        l.gruppId && h("button", { onclick: () => visaGrupp(l.gruppId) }, "Visa gruppens alla listor"),
        h(
          "button",
          {
            class: "farlig",
            onclick: () => {
              if (confirm(`Ta bort "${l.titel}" från dina listor? Statistiken för orden finns kvar om du lägger till listan igen.`)) {
                lager.taBortLista(l.id);
                visaStart();
              }
            },
          },
          "Ta bort från mina listor",
        ),
      ),
    );
    return h(
      "div",
      { class: `kort lista-kort ${aktiv ? "" : "inaktiv"}` },
      h(
        "div",
        { class: "lista-info" },
        h("h3", {}, l.titel),
        h("div", { class: "meta" }, [l.gruppNamn, sprakNamn(l.sprak), antalOrd(glosaIds(l).length)].filter(Boolean).join(" · ")),
        h("div", { class: "status" }, aktiv ? statusText(st) : lager.STATUS[l.status]),
      ),
      h("div", { class: "lista-knappar" }, aktiv && h("button", { class: "knapp liten", "aria-label": `Öva ${l.titel}`, onclick: () => visaForbered([l.id]) }, "Öva"), meny),
    );
  };

  // Listor med nya ord först, sedan listor med ord att repetera, sist de som är klara för idag.
  // Inom varje grupp behålls ordningen.
  const prio = (l) => {
    const st = listStatus(glosaIds(l));
    return st.nya > 0 ? 0 : st.dags > 0 ? 1 : 2;
  };
  const aktiva = listor
    .filter((l) => l.status === "aktiv")
    .map((l, i) => ({ l, i, p: prio(l) }))
    .sort((a, b) => a.p - b.p || a.i - b.i)
    .map((x) => x.l);
  const pausade = listor.filter((l) => l.status === "pausad");
  const arkiv = listor.filter((l) => l.status === "arkiverad");

  visa(
    sidhuvud(),
    h("h1", {}, "Mina gloslistor"),
    listor.length === 0 &&
      h(
        "div",
        { class: "kort tom" },
        h("p", {}, "Du har inga gloslistor än."),
        h("p", {}, "Öppna länken som din lärare har delat, eller leta upp din grupp här:"),
      ),
    aktiva.map(kort),
    grupper.length > 0 && h("h2", {}, "Mina grupper"),
    grupper.length > 0 &&
      h(
        "div",
        { class: "rutnat" },
        grupper.map((g) =>
          h(
            "button",
            { class: "kort larare-knapp", onclick: () => visaGrupp(g.id) },
            h("strong", {}, g.namn),
            h("span", { class: "meta" }, [g.skola, sprakNamn(g.sprak)].filter(Boolean).join(" · ")),
          ),
        ),
      ),
    h(
      "div",
      { class: "knapprad" },
      h("button", { class: "knapp sekundar", onclick: visaSkolor, "data-fokus": listor.length === 0 || null }, "Hitta din grupp"),
    ),
    pausade.length > 0 && h("details", { class: "grupp" }, h("summary", {}, `Pausade listor (${pausade.length})`), pausade.map(kort)),
    arkiv.length > 0 && h("details", { class: "grupp" }, h("summary", {}, `Avslutade listor (${arkiv.length})`), arkiv.map(kort)),

    hemskarmTips(),
  );
}

// ---------- Hitta grupp: skola -> grupp ----------

let grupperCache = null;

async function visaSkolor() {
  laddar("Hämtar skolor…");
  try {
    grupperCache ??= await api.hamtaGrupper();
  } catch (e) {
    return felruta(e, visaStart);
  }
  const grupper = grupperCache;
  const skolor = new Map();
  for (const g of grupper) {
    const nyckel = g.skolaId || g.skola;
    const s = skolor.get(nyckel) ?? { nyckel, namn: g.skola, antal: 0 };
    s.antal++;
    skolor.set(nyckel, s);
  }
  const lista = [...skolor.values()].sort((a, b) => a.namn.localeCompare(b.namn, "sv"));
  visa(
    sidhuvud(h("button", { class: "knapp sekundar liten", onclick: visaStart }, "← Mina listor")),
    h("h1", {}, "Välj skola"),
    lista.length === 0 && h("p", {}, "Det finns inga grupper att visa just nu."),
    h(
      "div",
      { class: "rutnat" },
      lista.map((s) =>
        h(
          "button",
          { class: "kort larare-knapp", onclick: () => visaSkola(s, grupper) },
          h("strong", {}, s.namn),
          h("span", { class: "meta" }, `${s.antal} ${s.antal === 1 ? "grupp" : "grupper"}`),
        ),
      ),
    ),
  );
}

function visaSkola(skola, allaGrupper) {
  const grupper = allaGrupper
    .filter((g) => (g.skolaId || g.skola) === skola.nyckel)
    .sort((a, b) => a.namn.localeCompare(b.namn, "sv", { numeric: true }));
  visa(
    sidhuvud(h("button", { class: "knapp sekundar liten", onclick: visaSkolor }, "← Skolor")),
    h("h1", {}, skola.namn),
    h("p", { class: "tips" }, "Välj din grupp. Fråga din lärare om du inte vet vilken det är."),
    h(
      "div",
      { class: "rutnat" },
      grupper.map((g) =>
        h(
          "button",
          { class: "kort larare-knapp", onclick: () => visaGrupp(g.id) },
          h("strong", {}, g.namn),
          h("span", { class: "meta" }, sprakNamn(g.sprak)),
        ),
      ),
    ),
  );
}

// ---------- Gruppsidan (fast länk: ?grupp=ID) ----------

async function visaGrupp(id) {
  laddar("Hämtar gruppens gloslistor…");
  let svar;
  try {
    svar = await api.hamtaGrupp(id);
  } catch (e) {
    return felruta(e, visaStart);
  }
  if (!svar) {
    lager.glomGrupp(String(id));
    return felruta(new Error("Gruppen finns inte längre. Fråga din lärare efter en ny länk."), visaStart);
  }
  const { grupp, listor } = svar;
  history.replaceState(null, "", adress({ grupp: grupp.id }));
  lager.sparaGrupp(grupp);
  // Uppdatera innehållet i listor eleven redan har, om läraren ändrat dem.
  for (const l of listor) if (lager.lista(l.id)) lager.sparaLista(l);

  const nyast = (a, b) => Number(b.id) - Number(a.id);
  const aktiva = listor.filter((l) => l.aktiv).sort(nyast);
  const dolda = listor.filter((l) => !l.aktiv).sort(nyast);
  // Att öva på en lista lägger också till den i Mina listor.
  const ova = (l) => {
    lager.sparaLista(l, { aktivera: true });
    visaForbered([l.id]);
  };

  const kort = (l) => {
    const sparad = lager.lista(l.id);
    return h(
      "div",
      { class: `kort lista-kort ${l.aktiv ? "" : "inaktiv"}` },
      h(
        "div",
        { class: "lista-info" },
        h("h3", {}, l.titel),
        l.beskrivning && h("div", { class: "beskrivning" }, l.beskrivning),
        h("div", { class: "meta" }, [sprakNamn(l.sprak), antalOrd(l.glosor.length)].filter(Boolean).join(" · ")),
        sparad && h("div", { class: "status" }, "I dina listor · ", statusText(listStatus(glosaIds(l)))),
        ordlista(l),
      ),
      h("div", { class: "lista-knappar" }, h("button", { class: "knapp liten", "aria-label": `Öva ${l.titel}`, onclick: () => ova(l) }, "Öva")),
    );
  };

  visa(
    sidhuvud(h("button", { class: "knapp sekundar liten", onclick: visaStart }, "← Mina listor")),
    h("h1", {}, grupp.namn),
    h("p", { class: "meta" }, [grupp.skola, sprakNamn(grupp.sprak)].filter(Boolean).join(" · ")),
    !grupp.aktiv && h("p", { class: "tips" }, "Läraren har arkiverat gruppen, men du kan fortfarande öva på listorna."),
    aktiva.length === 0 && h("div", { class: "kort tom" }, h("p", {}, "Det finns inga aktuella gloslistor i gruppen just nu.")),
    aktiva.map(kort),
    dolda.length > 0 &&
      h(
        "details",
        { class: "grupp" },
        h("summary", {}, `Visa äldre och dolda listor (${dolda.length})`),
        dolda.map(kort),
      ),
    h("p", { class: "tips" }, "Tips: spara sidan som bokmärke. Länken leder alltid till gruppens listor."),
  );
}

// ---------- Direktlänk till listor (?lista=ID) ----------

async function oppnaDirektlank(ids) {
  laddar("Hämtar gloslistan…");
  let listor;
  try {
    listor = await api.hamtaListor(ids);
  } catch (e) {
    return felruta(e, visaStart);
  }
  if (!listor.length) return felruta(new Error("Gloslistan finns inte längre. Fråga din lärare efter en ny länk."), visaStart);
  for (const l of listor) lager.sparaLista(l, { aktivera: true });
  visaForbered(listor.map((l) => l.id));
}

// ---------- Före passet ----------

async function visaForbered(listIds) {
  laddar("Hämtar glosor…");
  // Hämta listornas aktuella innehåll, om läraren ändrat dem. Går det inte används sparad version.
  try {
    for (const l of await api.hamtaListor(listIds)) if (lager.lista(l.id)) lager.sparaLista(l);
  } catch {
    // Använd sparad version av listan.
  }
  const listor = listIds.map(lager.lista).filter(Boolean);
  const sedda = new Set();
  const glosor = listor.flatMap((l) => l.glosor ?? []).filter((g) => !sedda.has(g.id) && sedda.add(g.id));

  const dag = M.idag();
  const nya = glosor.filter((g) => M.arNytt(lager.ordStat(g.id))).map((g) => g.id);
  const dags = glosor.filter((g) => !nya.includes(g.id) && M.arDags(lager.ordStat(g.id), dag)).map((g) => g.id);
  const vila = glosor.filter((g) => !nya.includes(g.id) && !dags.includes(g.id)).map((g) => g.id);
  const nasta = vila.map((id) => lager.ordStat(id).nasta).sort()[0];
  const titel = listor.map((l) => l.titel).join(" + ");

  const start = (repetera) => startaPass({ glosor, nya, repetera, listIds });

  visa(
    sidhuvud(h("button", { class: "knapp sekundar liten", onclick: visaStart }, "← Mina listor")),
    h("h1", {}, titel),
    h(
      "div",
      { class: "kort" },
      glosor.length === 0
        ? h("p", {}, "Listan innehåller inga glosor ännu.")
        : h(
            "ul",
            { class: "sammanfattning" },
            h("li", {}, h("strong", {}, nya.length), ` ${nya.length === 1 ? "nytt" : "nya"} ord`),
            h("li", {}, h("strong", {}, dags.length), " ord att repetera idag"),
            vila.length > 0 && h("li", {}, h("strong", {}, vila.length), ` ord som vilar (nästa repetition ${datumFint(nasta)})`),
          ),
      nya.length > 0 &&
        h(
          "ol",
          { class: "flode" },
          h("li", {}, h("strong", {}, "Introduktion: "), "nya ord i grupper om fem. Först matchar du, sedan skriver du."),
          h("li", {}, h("strong", {}, "Matchning: "), "en frivillig matchningsövning med alla ord."),
          h("li", {}, h("strong", {}, "Repetition: "), "du skriver alla ord tills du kan dem. Svåra ord kommer tillbaka oftare."),
        ),
      nya.length === 0 && dags.length > 0 && h("p", {}, "Dags att repetera! Skriv orden tills du kan dem."),
      nya.length === 0 && dags.length === 0 && glosor.length > 0 && h("p", {}, `Du har inget att öva idag. Nästa repetition: ${datumFint(nasta)}.`),
    ),
    h(
      "div",
      { class: "knapprad" },
      nya.length + dags.length > 0 && h("button", { class: "knapp", onclick: () => start(dags), "data-fokus": true }, "Starta"),
      vila.length > 0 &&
        h(
          "button",
          { class: `knapp ${nya.length + dags.length > 0 ? "sekundar" : ""}`, onclick: () => start(dags.concat(vila)) },
          nya.length + dags.length > 0 ? "Öva alla ord" : "Öva ändå",
        ),
    ),
  );
}

// ---------- Träningspasset ----------

let aktivtPass = null;

window.addEventListener("beforeunload", (e) => {
  if (aktivtPass) {
    e.preventDefault();
    e.returnValue = "";
  }
});

function lamnaPass(dit) {
  if (aktivtPass && !confirm("Vill du avsluta passet? Ord som du redan klarat i repetitionen är sparade. Resten övar du nästa gång.")) return;
  aktivtPass = null;
  dit();
}

function startaPass({ glosor, nya, repetera, listIds }) {
  const P = {
    ord: new Map(glosor.map((g) => [g.id, g])),
    nya: M.blanda(nya),
    repetera,
    listIds,
    loggar: {},
    repLogg: {},
    genus: new Set(glosor.map(visatGenus).filter(Boolean)), // genus som förekommer i passet
    faser: [],
    sparade: new Set(), // ord som redan schemalagts och sparats under passet
  };
  P.grupper = M.delaIGrupper(P.nya);
  if (P.nya.length) P.faser.push("intro", "matchning");
  P.faser.push("repetition");
  aktivtPass = P;
  if (P.grupper.length) introGrupp(P, 0);
  else repetition(P);
}

function logg(P, id) {
  return (P.loggar[id] ??= { forsok: 0, fel: 0, ledtradar: 0, repriser: 0, valkant: undefined });
}

const FASNAMN = { intro: "Introduktion", matchning: "Matchning", repetition: "Repetition" };

// Översta delen under passet: vilka delar som finns och var eleven är.
function passHuvud(P, fas, ...under) {
  const nu = P.faser.indexOf(fas);
  return [
    sidhuvud(h("button", { class: "knapp sekundar liten", onclick: () => lamnaPass(visaStart) }, "Avsluta")),
    P.faser.length > 1 &&
      h(
        "ol",
        { class: "stegvisare", "aria-label": "Passets delar" },
        P.faser.map((f, i) =>
          h("li", { class: i < nu ? "gjord" : i === nu ? "nu" : "", "aria-current": i === nu ? "step" : null }, i < nu ? "✓ " : "", FASNAMN[f]),
        ),
      ),
    ...under,
  ];
}

function introHuvud(P, gi, delsteg) {
  const n = P.grupper.length;
  const DELAR = ["Matcha", "Skriv", "Repetera"];
  return passHuvud(
    P,
    "intro",
    h(
      "div",
      { class: "fasinfo" },
      h("div", { class: "fastext" }, `Introduktion: fas ${gi + 1} av ${n}`),
      h(
        "div",
        { class: "segment", role: "progressbar", "aria-valuemin": 1, "aria-valuemax": n, "aria-valuenow": gi + 1 },
        Array.from({ length: n }, (_, i) => h("span", { class: i < gi ? "gjord" : i === gi ? "nu" : "" })),
      ),
      h(
        "div",
        { class: "delsteg" },
        DELAR.map((d, i) => h("span", { class: i < delsteg ? "gjord" : i === delsteg ? "nu" : "" }, d)),
      ),
    ),
  );
}

// ---------- Introduktion ----------

function introGrupp(P, gi) {
  const tidigare = P.grupper.slice(0, gi).flat();
  const { grupp, fyllnad } = M.fyllGrupp(P.grupper[gi], tidigare, P.loggar);
  const nasta = () => (gi + 1 < P.grupper.length ? introGrupp(P, gi + 1) : oversikt(P));

  matchning(P, grupp, { huvud: () => introHuvud(P, gi, 0) }, () => {
    skrivSerie(P, grupp, { huvud: () => introHuvud(P, gi, 1), rubrik: "Skriv orden" }, (id, res) => {
      const l = logg(P, id);
      l.forsok += res.forsok;
      l.fel += res.fel;
      l.ledtradar += res.ledtradar;
      if (fyllnad.includes(id) || l.valkant !== undefined) l.repriser++;
      else l.valkant = M.valkant(res);
    }, () => {
      const svara = M.blanda(grupp.filter((id) => !fyllnad.includes(id) && !P.loggar[id].valkant));
      if (!svara.length) return nasta();
      skrivSerie(P, svara, { huvud: () => introHuvud(P, gi, 2), rubrik: "Repetera de ord som var svåra" }, (id, res) => {
        const l = logg(P, id);
        l.forsok += res.forsok;
        l.fel += res.fel;
        l.ledtradar += res.ledtradar;
        l.repriser++;
      }, nasta);
    });
  });
}

function skrivSerie(P, ids, ram, efterOrd, klar) {
  let i = 0;
  const nasta = () => {
    if (i >= ids.length) return klar();
    const id = ids[i];
    const nr = i + 1;
    skrivFraga(P, id, { huvud: ram.huvud, rubrik: `${ram.rubrik} – ord ${nr} av ${ids.length}` }, (res) => {
      efterOrd(id, res);
      i++;
      nasta();
    });
  };
  nasta();
}

// ---------- Matchning ----------

function matchning(P, ids, { huvud, stor = false, rubrik }, klar) {
  const antalPlatser = stor ? Math.min(6, ids.length) : ids.length;
  const ko = M.blanda(ids);
  const vanster = ko.splice(0, antalPlatser);
  const hoger = M.blanda(vanster);
  let valdV = null;
  let valdH = null;
  let klara = 0;
  let upptagen = false;
  const klaraV = new Set();
  const klaraH = new Set();
  // Två glosor med samma svenska ord (eller samma målord) får paras ihop åt båda hållen.
  const passar = (a, b) => {
    const ga = P.ord.get(a);
    const gb = P.ord.get(b);
    return a === b || ga.sv === gb.sv || ga.mal === gb.mal;
  };

  const bradet = h("div", { class: "matchning" });
  const raknare = h("div", { class: "raknare", "aria-live": "polite" });
  const meddelande = h("div", { class: "meddelande", "aria-live": "polite" });

  function rita() {
    raknare.textContent = `${klara} av ${ids.length} par`;
    const knapp = (sida, id, i) => {
      if (id === null) return h("div", { class: "match-tom" });
      const g = P.ord.get(id);
      const klarad = !stor && (sida === "v" ? klaraV : klaraH).has(id);
      const vald = sida === "v" ? valdV?.i === i : valdH?.i === i;
      return h(
        "button",
        {
          class: `match ${vald ? "vald" : ""} ${klarad ? "klarad" : ""}`,
          disabled: klarad,
          "data-sida": sida,
          "data-i": i,
          onclick: () => klick(sida, id, i),
        },
        sida === "v" ? malOrd(g) : h("span", { lang: "sv" }, g.sv),
      );
    };
    // Svenska till vänster och målspråket till höger: läs det svenska ordet och leta upp översättningen.
    bradet.replaceChildren(
      h("div", { class: "kolumn" }, hoger.map((id, i) => knapp("h", id, i))),
      h("div", { class: "kolumn" }, vanster.map((id, i) => knapp("v", id, i))),
    );
  }

  function klick(sida, id, i) {
    if (upptagen) return;
    if (sida === "v") valdV = valdV?.i === i ? null : { id, i };
    else valdH = valdH?.i === i ? null : { id, i };
    if (valdV && valdH) {
      if (passar(valdV.id, valdH.id)) return paratRatt();
      upptagen = true;
      for (const [s, v] of [["v", valdV], ["h", valdH]]) bradet.querySelector(`[data-sida="${s}"][data-i="${v.i}"]`)?.classList.add("skaka");
      setTimeout(() => {
        valdV = valdH = null;
        upptagen = false;
        rita();
      }, 550);
      return;
    }
    rita();
  }

  function paratRatt() {
    klara++;
    klaraV.add(valdV.id);
    klaraH.add(valdH.id);
    if (stor) {
      const iv = valdV.i;
      const ih = valdH.i;
      const ny = ko.shift();
      if (ny !== undefined) {
        vanster[iv] = ny;
        // Lägg det nya svenska ordet på en slumpad plats så att paret inte syns direkt.
        const andra = hoger.map((x, j) => j).filter((j) => j !== ih && hoger[j] !== null);
        if (andra.length) {
          const j = andra[Math.floor(Math.random() * andra.length)];
          hoger[ih] = hoger[j];
          hoger[j] = ny;
        } else hoger[ih] = ny;
      } else {
        vanster[iv] = null;
        hoger[ih] = null;
      }
    }
    valdV = valdH = null;
    rita();
    if (klara === ids.length) {
      meddelande.textContent = slumpa(["Snyggt! Alla par är klara.", "Bra! Alla par hittade.", "Perfekt matchat!"]);
      upptagen = true;
      setTimeout(klar, 900);
    }
  }

  rita();
  visa(
    huvud(),
    h(
      "section",
      { class: "kort ovning" },
      h("h2", {}, rubrik ?? "Para ihop orden"),
      h("p", { class: "tips" }, "Klicka på ett ord i varje kolumn som betyder samma sak."),
      raknare,
      bradet,
      meddelande,
      genusForklaring(P.genus),
    ),
    stor && h("div", { class: "knapprad" }, h("button", { class: "knapp sekundar", onclick: klar }, "Hoppa över matchningen")),
  );
}

// Förklaring av färgerna, bara för de genus som faktiskt förekommer bland orden.
function genusForklaring(genus) {
  if (!genus.size) return null;
  return h(
    "p",
    { class: "genusforklaring" },
    ["f", "m", "n"].filter((x) => genus.has(x)).map((x) => h("span", { class: `genus-${x}` }, `■ ${GENUS[x]}`)),
  );
}

// ---------- Skrivfråga ----------

// Visar ett svenskt ord och låter eleven skriva det på målspråket.
// klar(res) anropas med { forsok, fel, ledtradar, forstaRatt }.
function skrivFraga(P, id, { huvud, rubrik, extra }, klar) {
  const g = P.ord.get(id);
  const kod = sprakKod(g.sprak);
  const res = { forsok: 0, fel: 0, ledtradar: 0, forstaRatt: null };
  let lage = "fraga"; // fraga | skrivAv | klar
  let fardig = false;

  const input = h("input", {
    type: "text",
    class: "svar",
    autocomplete: "off",
    autocapitalize: "off",
    autocorrect: "off",
    spellcheck: "false",
    lang: kod || null,
    "aria-label": `Skriv ordet på ${sprakNamn(kod) || "målspråket"}`,
    "data-fokus": true,
  });
  const feedback = h("div", { class: "feedback", "aria-live": "polite" });
  const facit = h("div", { class: "facit", hidden: true });
  const ledtradKnapp = h("button", { type: "button", class: "knapp sekundar" }, "Ledtråd");
  const svaraKnapp = h("button", { type: "submit", class: "knapp" }, "Svara");
  const vetInteKnapp = h("button", { type: "button", class: "vet-inte" }, "Jag vet inte");
  const tecken = SPRAK[kod]?.tecken ?? [];

  // Ledtråden utgår från det eleven redan skrivit och går inte att använda
  // när eleven skrivit fler bokstäver än ledtråden kan ge.
  const uppdateraLedtrad = () => {
    ledtradKnapp.disabled = lage !== "fraga" || M.nastaLedtrad(g.mal, input.value, kod) === null;
    vetInteKnapp.hidden = lage !== "fraga";
  };
  input.addEventListener("input", uppdateraLedtrad);
  uppdateraLedtrad();

  ledtradKnapp.onclick = () => {
    if (lage !== "fraga") return;
    const text = M.nastaLedtrad(g.mal, input.value, kod);
    if (text === null) return uppdateraLedtrad();
    res.ledtradar++;
    input.value = text;
    feedback.className = "feedback info";
    feedback.textContent = `Ledtråd: ${text}…`;
    uppdateraLedtrad();
    input.focus();
    input.setSelectionRange(text.length, text.length);
  };

  // Visar rätt svar direkt. Räknas som ett fel, och sedan skriver eleven av ordet.
  vetInteKnapp.onclick = () => {
    if (lage !== "fraga") return;
    res.forsok++;
    res.fel++;
    res.forstaRatt = false;
    visaFacit();
    feedback.className = "feedback info";
    feedback.textContent = "Ingen fara – skriv av ordet så lär du dig det.";
    input.focus();
    input.select();
  };

  // Rätt svar under rutan. Det eleven skrivit står kvar så att det går att rätta.
  // Meddelandet om felet ("Nästan! …") ligger överst i rutan, ovanför rätt svar.
  const facitTips = h("span", { class: "facit-tips", "aria-live": "polite" });
  const sattTips = (text) => {
    facitTips.textContent = text;
    facitTips.hidden = !text;
  };
  sattTips("");

  function visaFacit() {
    lage = "skrivAv";
    uppdateraLedtrad();
    facit.hidden = false;
    facit.replaceChildren(
      facitTips,
      h("span", { class: "facit-etikett" }, "Rätt svar:"),
      malOrd(g, "stor"),
      h("span", { class: "facit-uppmaning" }, "Skriv rätt svar i rutan."),
    );
  }

  const fortsatt = () => {
    if (fardig) return;
    fardig = true;
    document.removeEventListener("keydown", enterFortsatt);
    klar(res);
  };
  const enterFortsatt = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      fortsatt();
    }
  };

  function visaRatt() {
    lage = "klar";
    // Svaret står kvar i rutan, fetstilt i genusfärg med en grön bock.
    input.readOnly = true;
    input.classList.remove("skaka");
    input.classList.add("ratt", `genus-${visatGenus(g) || "x"}`);
    feedback.className = "feedback ratt";
    feedback.replaceChildren(h("strong", {}, slumpa(BEROM)));
    facit.hidden = true;
    uppdateraLedtrad();
    svaraKnapp.textContent = "Nästa →";
    svaraKnapp.onclick = (e) => (e.preventDefault(), fortsatt());
    svaraKnapp.focus();
    setTimeout(() => document.addEventListener("keydown", enterFortsatt), 60);
    setTimeout(fortsatt, res.fel === 0 ? 1100 : 1600);
  }

  function svara(e) {
    e.preventDefault();
    if (lage === "klar") return fortsatt();
    const varde = input.value;
    if (!varde.trim()) return input.focus();
    res.forsok++;
    const r = M.ratta(varde, g.mal);
    if (r.ratt) {
      if (res.forstaRatt === null) res.forstaRatt = res.ledtradar === 0;
      return visaRatt();
    }
    res.fel++;
    res.forstaRatt = false;
    input.classList.remove("skaka");
    void input.offsetWidth;
    input.classList.add("skaka");
    // Svaret står kvar och markeras: skriv direkt för att börja om, eller tryck i ordet och rätta.
    if (lage === "fraga") visaFacit();
    feedback.className = "feedback";
    feedback.textContent = "";
    sattTips(r.nastan ? "Nästan! Kolla accenter och stora/små bokstäver." : res.fel > 1 ? "Inte riktigt än – jämför med rätt svar." : "");
    input.focus();
    input.select();
  }

  const infoga = (t) => {
    if (input.readOnly) return;
    const a = input.selectionStart ?? input.value.length;
    const b = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, a) + t + input.value.slice(b);
    input.focus();
    input.setSelectionRange(a + t.length, a + t.length);
    uppdateraLedtrad();
  };

  visa(
    huvud(),
    extra,
    h(
      "section",
      { class: "kort ovning" },
      h("h2", { class: "rubrik-liten" }, rubrik),
      h("div", { class: "fraga" }, h("span", { class: "uppmaning" }, `Skriv på ${sprakNamn(kod) || "målspråket"}:`), h("span", { class: "svenska", lang: "sv" }, g.sv)),
      h(
        "form",
        { class: "svarform", onsubmit: svara },
        h("div", { class: "svar-ruta" }, input, h("span", { class: "bock", "aria-hidden": "true" })),
        tecken.length > 0 &&
          h(
            "div",
            { class: "tecken" },
            tecken.map((t) => h("button", { type: "button", tabindex: "-1", onmousedown: (e) => e.preventDefault(), onclick: () => infoga(t) }, t)),
          ),
        facit,
        feedback,
        h("div", { class: "knapprad" }, ledtradKnapp, svaraKnapp),
        vetInteKnapp,
      ),
    ),
  );
}

// ---------- Översikt efter introduktionen ----------

// Färgade plattor för en sammanfattning. resultat(id) ger { fel, ledtradar } och info(id) en rad text.
// Svåraste orden först: röda, sedan gula, sist gröna. Inom varje färg flest fel och ledtrådar först.
function ordPlattor(P, ids, resultat, info) {
  const antal = { gron: 0, gul: 0, rod: 0 };
  const ordning = { rod: 0, gul: 1, gron: 2 };
  const problem = (l) => l.fel + l.ledtradar;
  const rader = ids.map((id) => ({ id, l: resultat(id) })).map((r) => ({ ...r, farg: M.platta(r.l) }));
  rader.sort((a, b) => ordning[a.farg] - ordning[b.farg] || problem(b.l) - problem(a.l) || b.l.fel - a.l.fel);
  const plattor = rader.map(({ id, farg }) => {
    const g = P.ord.get(id);
    antal[farg]++;
    // Ingen genusfärg här: den skulle krocka med plattans färg, och sammanfattningen är ingen övning.
    return h(
      "div",
      { class: `platta ${farg}` },
      h("span", { class: "mal", lang: sprakKod(g.sprak) || null }, g.mal),
      h("span", { class: "sv" }, g.sv),
      h("span", { class: "plattstat" }, info(id)),
    );
  });
  return { antal, plattor: h("div", { class: "plattor" }, plattor) };
}

// Antal ord per färg. texter: { rod: [ental, flertal], gul: [...], gron: [...] }
function sammanfattning(antal, totalt, texter) {
  return h(
    "div",
    { class: "kort" },
    h(
      "ul",
      { class: "sammanfattning" },
      ["rod", "gul", "gron"].map((f) =>
        h("li", { class: `${f}-text` }, h("strong", {}, antal[f]), ` ${antal[f] === 1 ? texter[f][0] : texter[f][1]}`),
      ),
    ),
    h("p", { class: "meta" }, totalt),
  );
}

function oversikt(P) {
  const ids = P.nya;
  const { antal, plattor } = ordPlattor(
    P,
    ids,
    (id) => logg(P, id),
    (id) => {
      const l = logg(P, id);
      return `Försök ${l.forsok} · Fel ${l.fel} · Ledtrådar ${l.ledtradar}`;
    },
  );
  const summa = (k) => ids.reduce((s, id) => s + (P.loggar[id]?.[k] ?? 0), 0);

  visa(
    passHuvud(P, "matchning"),
    h("h1", {}, "Introduktionen är klar!"),
    h(
      "section",
      { class: "kort nasta-steg" },
      h("h2", {}, "Nästa steg: stor matchning"),
      h("p", {}, "Alla ord blandas. Det är frivilligt – du kan också gå direkt till repetitionen."),
      h(
        "div",
        { class: "knapprad" },
        h(
          "button",
          {
            class: "knapp",
            "data-fokus": true,
            onclick: () =>
              matchning(P, ids, { huvud: () => passHuvud(P, "matchning"), stor: true, rubrik: "Stor matchning" }, () => repetition(P)),
          },
          "Matcha alla ord",
        ),
        h("button", { class: "knapp sekundar", onclick: () => repetition(P) }, "Hoppa till repetitionen"),
      ),
    ),
    h("h2", {}, "Så gick introduktionen"),
    sammanfattning(antal, `Totalt: ${summa("forsok")} försök · ${summa("fel")} fel · ${summa("ledtradar")} ledtrådar`, {
      rod: ["ord var svårt", "ord var svåra"],
      gul: ["ord var lite klurigt", "ord var lite kluriga"],
      gron: ["ord kunde du direkt", "ord kunde du direkt"],
    }),
    plattor,
  );
}

// ---------- Slutlig repetition ----------

function repetition(P) {
  const start = {};
  for (const id of P.nya) start[id] = M.startniva(P.loggar[id]);
  for (const id of P.repetera) start[id] = M.repetitionsniva(lager.ordStat(id));
  const R = new M.Repetition(start);
  P.R = R;

  const huvud = () => {
    const klara = R.antalKlara;
    return passHuvud(
      P,
      "repetition",
      h(
        "div",
        { class: "fasinfo" },
        h("div", { class: "fastext" }, `Repetition: ${klara} av ${R.antal} ord avklarade`),
        h(
          "div",
          { class: "stapel", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": R.antal, "aria-valuenow": klara },
          h("span", { style: `width:${(100 * klara) / R.antal}%` }),
        ),
      ),
    );
  };

  const nasta = () => {
    const id = R.nasta();
    if (id === null) return slut(P);
    const niva = R.niva[id];
    const prickar = h(
      "div",
      { class: "nivaprickar", title: "Två rätt i rad så är ordet klart", "aria-label": `Nivå ${niva}` },
      h("span", { class: niva >= 1 ? "fylld" : niva < 0 ? "svar-ord" : "" }),
      h("span", { class: niva >= 2 ? "fylld" : "" }),
    );
    skrivFraga(P, id, { huvud, rubrik: "Skriv ordet", extra: null }, (res) => {
      const l = (P.repLogg[id] ??= { ratt: 0, fel: 0, ledtradar: 0 });
      if (res.forstaRatt) l.ratt++;
      l.fel += res.fel;
      l.ledtradar += res.ledtradar;
      R.svara(id, res.forstaRatt);
      // Spara ordet direkt när det är klart. Avbryts passet (t.ex. när Safari laddar om
      // en flik i bakgrunden) finns det eleven redan klarat kvar.
      if (R.niva[id] >= 2) sparaOrd(P, id);
      nasta();
    });
    app.querySelector(".fraga")?.append(prickar);
  };
  nasta();
}

// ---------- Avslut ----------

// Hur det gick för ett ord under hela passet (introduktion + repetition).
function passResultat(P, id) {
  const i = P.loggar[id] ?? { fel: 0, ledtradar: 0, forsok: 0 };
  const r = P.repLogg[id] ?? { ratt: 0, fel: 0, ledtradar: 0 };
  return {
    ratt: (i.valkant ? 1 : 0) + r.ratt,
    fel: i.fel + r.fel,
    ledtradar: i.ledtradar + r.ledtradar,
    tillNiva2: P.R?.klarEfter[id],
    fragor: (P.R?.fragorPerOrd[id] ?? 0) + (i.forsok ?? 0),
  };
}

// Schemalägger och sparar ett ord, högst en gång per pass.
function sparaOrd(P, id) {
  if (P.sparade.has(id)) return;
  P.sparade.add(id);
  lager.sparaOrdStat(id, M.schemalagg(lager.ordStat(id), passResultat(P, id), M.idag()));
  if (P.sparade.size === 1) lager.markeraOvad(P.listIds);
}

function slut(P) {
  aktivtPass = null;
  const dag = M.idag();
  const ids = [...new Set([...P.nya, ...P.repetera])];
  let totFel = 0;
  let totLed = 0;
  let totFragor = 0;
  for (const id of ids) {
    const res = passResultat(P, id);
    totFel += res.fel;
    totLed += res.ledtradar;
    totFragor += res.fragor;
    sparaOrd(P, id);
  }
  lager.markeraOvad(P.listIds);

  // Nästa repetitionsdatum för listorna som övades.
  const allaIds = [...new Set(P.listIds.flatMap((lid) => glosaIds(lager.lista(lid) ?? {})))];
  const datum = allaIds
    .map((id) => lager.ordStat(id))
    .filter((s) => s && s.nasta)
    .map((s) => s.nasta)
    .sort()[0];
  const imorgon = M.plusDagar(dag, 1);
  // Plattor för alla ord i passet (introduktion och repetition), svåraste först.
  const { antal, plattor } = ordPlattor(
    P,
    ids,
    (id) => passResultat(P, id),
    (id) => {
      const r = passResultat(P, id);
      const nasta = lager.ordStat(id)?.nasta;
      return [`Fel ${r.fel} · Ledtrådar ${r.ledtradar}`, nasta && `Nästa gång: ${nasta <= imorgon ? "i morgon" : datumFint(nasta)}`]
        .filter(Boolean)
        .join(" · ");
    },
  );
  const nastaText = !datum
    ? null
    : datum <= imorgon
      ? "Kom tillbaka i morgon och öva igen."
      : `Nästa repetition: ${datumFint(datum)}.`;

  visa(
    sidhuvud(),
    h(
      "div",
      { class: "kort klart" },
      h("div", { class: "konfetti", "aria-hidden": "true" }, "🎉"),
      h("h1", {}, "Bra gjort! Nu har du övat klart för denna gång."),
      nastaText && h("p", { class: "nasta" }, nastaText),
      h("div", { class: "knapprad" }, h("button", { class: "knapp", onclick: visaStart, "data-fokus": true }, "Till mina listor")),
    ),
    ids.length > 0 && h("h2", {}, "Så gick passet"),
    ids.length > 0 &&
      sammanfattning(antal, `${ids.length} ord · ${totFragor} svar · ${totFel} fel · ${totLed} ledtrådar`, {
        rod: ["ord var svårt – det kommer tillbaka snart", "ord var svåra – de kommer tillbaka snart"],
        gul: ["ord var lite klurigt", "ord var lite kluriga"],
        gron: ["ord satt direkt", "ord satt direkt"],
      }),
    ids.length > 0 && plattor,
  );
}

// ---------- Start ----------

const direktGrupp = startParams.get("grupp");
const direkt = api.tolkaIds(startParams.get("lista") ?? startParams.get("listor") ?? "");
if (direktGrupp) visaGrupp(direktGrupp);
else if (direkt.length) oppnaDirektlank(direkt);
else visaStart();
