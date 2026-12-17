// All elevdata sparas lokalt i webbläsaren (localStorage).
const NYCKEL = "glosor.v2";

// Version 3: statistik per lista i stället för per glosa. Glosornas id får listans id först.
// Framsteg flyttas med bara om ordet övats efter att listan lades till, alltså troligen
// i just den listan. Ord som bara övats i en annan lista blir nya i den här.
const VERSION = 3;

export function migrera(d) {
  if (d.version >= VERSION) return d;
  const ord = {};
  for (const [id, s] of Object.entries(d.ord)) if (id.includes("#")) ord[id] = s;
  for (const l of Object.values(d.listor)) {
    const tillagd = String(l.tillagd ?? "").slice(0, 10);
    l.glosor = (l.glosor ?? []).map((g) => {
      if (String(g.id).includes("#")) return g;
      const nyttId = `${l.id}#${g.id}`;
      const s = d.ord[g.id];
      if (s && String(s.senast ?? "") >= tillagd) ord[nyttId] = { ...s };
      return { ...g, id: nyttId };
    });
  }
  return { ...d, ord, version: VERSION, migrerad: true };
}

let data = las();

// Be webbläsaren att inte rensa sidans data när utrymmet blir trångt.
try {
  navigator.storage?.persist?.().catch(() => {});
} catch {
  // Stöds inte – inget att göra.
}

function las() {
  try {
    const d = JSON.parse(localStorage.getItem(NYCKEL) || "{}");
    return migrera({ ord: d.ord ?? {}, listor: d.listor ?? {}, grupper: d.grupper ?? {}, version: d.version ?? 2 });
  } catch {
    return { ord: {}, listor: {}, grupper: {}, version: VERSION };
  }
}

// Spara direkt om datan just flyttats till nytt format.
if (data.migrerad) {
  delete data.migrerad;
  spara();
}

function spara() {
  try {
    localStorage.setItem(NYCKEL, JSON.stringify(data));
  } catch {
    // Privat läge eller full lagring: träningen fungerar ändå, men sparas inte.
  }
}

// ---------- Grupper eleven har besökt ----------

export function minaGrupper() {
  return Object.values(data.grupper).sort((a, b) => b.besokt.localeCompare(a.besokt));
}

export function sparaGrupp(g) {
  data.grupper[g.id] = { id: g.id, namn: g.namn, skola: g.skola, sprak: g.sprak, besokt: new Date().toISOString() };
  spara();
}

export function glomGrupp(id) {
  delete data.grupper[id];
  spara();
}

// ---------- Listor ----------

export const STATUS = { aktiv: "Aktiv", pausad: "Pausad", arkiverad: "Arkiverad" };

export function minaListor() {
  return Object.values(data.listor).sort((a, b) => (b.senastOvad ?? b.tillagd).localeCompare(a.senastOvad ?? a.tillagd));
}

export function lista(id) {
  return data.listor[id];
}

// Lägger till eller uppdaterar en lista. Status behålls om listan redan finns,
// men en arkiverad eller pausad lista som läggs till igen blir aktiv.
export function sparaLista(info, { aktivera = false } = {}) {
  const fore = data.listor[info.id];
  data.listor[info.id] = {
    ...fore,
    id: info.id,
    titel: info.titel,
    beskrivning: info.beskrivning,
    sprak: info.sprak,
    gruppId: info.gruppId || fore?.gruppId || "",
    gruppNamn: info.gruppNamn || fore?.gruppNamn || "",
    glosor: info.glosor,
    status: aktivera || !fore ? "aktiv" : fore.status,
    tillagd: fore?.tillagd ?? new Date().toISOString(),
  };
  spara();
}

export function sattStatus(id, status) {
  if (!data.listor[id]) return;
  data.listor[id].status = status;
  spara();
}

export function taBortLista(id) {
  delete data.listor[id];
  spara();
}

export function markeraOvad(ids) {
  const nu = new Date().toISOString();
  for (const id of ids) if (data.listor[id]) data.listor[id].senastOvad = nu;
  spara();
}

// ---------- Ord ----------

export function ordStat(id) {
  return data.ord[id];
}

export function sparaOrdStat(id, stat) {
  data.ord[id] = stat;
  spara();
}

export function sparaAllaOrd(stats) {
  Object.assign(data.ord, stats);
  spara();
}

export function rensaAllt() {
  data = { ord: {}, listor: {}, grupper: {}, version: VERSION };
  spara();
}
