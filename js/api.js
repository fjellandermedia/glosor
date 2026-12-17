// Hämtar grupper och gloslistor från Power Automate-flödet (eller demodata).
//
// API:t (POST, JSON):
//   { "action": "grupper" }                 -> { grupper: [{ id, namn, skolaId, skola, sprak }] }   (aktiva grupper)
//   { "action": "grupp", "id": 12 }          -> { grupp: { id, namn, skola, sprak, aktiv }, listor: [lista] }
//   { "action": "listor", "ids": [3, 7] }    -> { listor: [lista] }
// lista = { id, titel, beskrivning, aktiv, sprak, gruppId, glosor }
// glosor = JSON-text (eller lista) med [{ "m": målspråk, "s": svenska, "g": genus }]
import config from "./config.js";
import * as demo from "./demo.js";

const params = new URLSearchParams(globalThis.location?.search ?? "");
export const demolage = !config.apiUrl || params.has("demo");

async function anropa(kropp) {
  if (demolage) return demo.svara(kropp);
  let svar;
  try {
    svar = await fetch(config.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(kropp),
    });
  } catch {
    throw new Error("Kunde inte nå servern. Kontrollera internetuppkopplingen och försök igen.");
  }
  if (!svar.ok) throw new Error(`Servern svarade med felkod ${svar.status}.`);
  try {
    return await svar.json();
  } catch {
    throw new Error("Servern skickade ett svar som inte gick att läsa.");
  }
}

// "12;15" eller [12, 15] -> ["12", "15"]
export function tolkaIds(v) {
  const delar = Array.isArray(v) ? v : String(v ?? "").split(/[;,\s]+/);
  return [...new Set(delar.map((x) => String(x).trim()).filter(Boolean))];
}

const sant = (v) => v === true || v === 1 || /^(true|1|ja|yes)$/i.test(String(v ?? ""));

export function tolkaGenus(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (s.startsWith("m")) return "m";
  if (s.startsWith("f")) return "f";
  if (s.startsWith("n")) return "n";
  return "";
}

// Vilka genus som finns i varje språk. Genus som språket saknar visas inte, även om läraren
// råkat markera dem (t.ex. neutrum på franska). Okända språk visar alla genus.
export const GENUS_PER_SPRAK = { en: "", fi: "", sv: "", es: "mf", fr: "mf", it: "mf", pt: "mf", de: "mfn", la: "mfn" };

export function tillatetGenus(sprak, genus) {
  const finns = GENUS_PER_SPRAK[String(sprak ?? "").trim().toLowerCase()];
  return genus && (finns === undefined || finns.includes(genus)) ? genus : "";
}

// En glosa identifieras av listan och sitt innehåll. Glosorna kopieras in i varje lista,
// så varje lista har egen statistik även om samma ord finns i en annan lista.
// En rättad stavning räknas som en ny glosa.
export const glosId = (listId, sprak, mal, sv) => `${listId}#${sprak}|${mal}|${sv}`;

export function tolkaGlosor(v, sprak, listId = "") {
  let rader = v;
  if (typeof v === "string") {
    try {
      rader = JSON.parse(v || "[]");
    } catch {
      rader = [];
    }
  }
  if (!Array.isArray(rader)) return [];
  const sedda = new Set();
  const ut = [];
  for (const r of rader) {
    const mal = String(r?.m ?? r?.mal ?? "").trim();
    const sv = String(r?.s ?? r?.sv ?? "").trim();
    if (!mal || !sv) continue;
    const id = glosId(listId, sprak, mal, sv);
    if (sedda.has(id)) continue;
    sedda.add(id);
    ut.push({ id, mal, sv, genus: tillatetGenus(sprak, tolkaGenus(r?.g ?? r?.genus)), sprak });
  }
  return ut;
}

function tolkaLista(l) {
  const sprak = String(l.sprak ?? "").trim();
  return {
    id: String(l.id),
    titel: l.titel || "Namnlös lista",
    beskrivning: l.beskrivning ?? "",
    aktiv: sant(l.aktiv ?? true),
    sprak,
    gruppId: l.gruppId == null ? "" : String(l.gruppId),
    glosor: tolkaGlosor(l.glosor, sprak, String(l.id)),
  };
}

function tolkaGrupp(g) {
  return {
    id: String(g.id),
    namn: g.namn || "Namnlös grupp",
    skolaId: g.skolaId == null ? "" : String(g.skolaId),
    skola: g.skola || "Okänd skola",
    sprak: String(g.sprak ?? "").trim(),
    aktiv: sant(g.aktiv ?? true),
  };
}

// Alla aktiva grupper (för att bläddra skola -> grupp).
export async function hamtaGrupper() {
  const data = await anropa({ action: "grupper" });
  return (data.grupper ?? []).map(tolkaGrupp);
}

// En grupp med alla dess listor (även inaktiva). null om gruppen inte finns.
export async function hamtaGrupp(id) {
  const data = await anropa({ action: "grupp", id: Number(id) });
  if (!data.grupp) return null;
  const grupp = tolkaGrupp(data.grupp);
  const listor = (data.listor ?? []).map(tolkaLista);
  for (const l of listor) l.gruppNamn = grupp.namn;
  return { grupp, listor };
}

// Flödet tar högst 100 ID per anrop.
export const LISTOR_PER_ANROP = 50;

export async function hamtaListor(ids) {
  const nummer = ids.map(Number).filter((x) => Number.isInteger(x) && x > 0);
  if (!nummer.length) return [];
  const omgangar = [];
  for (let i = 0; i < nummer.length; i += LISTOR_PER_ANROP) omgangar.push(nummer.slice(i, i + LISTOR_PER_ANROP));
  const svar = await Promise.all(omgangar.map((del) => anropa({ action: "listor", ids: del })));
  return svar.flatMap((d) => d.listor ?? []).map(tolkaLista);
}
