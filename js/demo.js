// Exempeldata som används i demoläget (när apiUrl i config.js är tom, eller med ?demo=1).
// svara() efterliknar Power Automate-flödet, så att webbsidan kan testas utan SharePoint.

const g = (m, s, gen = "") => ({ m, s, g: gen });

const grupper = [
  { id: 1, namn: "7A spanska", skolaId: 10, skola: "Demoskolan", sprak: "es", aktiv: true },
  { id: 2, namn: "8B tyska", skolaId: 10, skola: "Demoskolan", sprak: "de", aktiv: true },
  { id: 3, namn: "9C engelska", skolaId: 11, skola: "Exempelskolan", sprak: "en", aktiv: true },
  { id: 4, namn: "9A franska", skolaId: 11, skola: "Exempelskolan", sprak: "fr", aktiv: true },
];

const listor = [
  {
    id: 1,
    gruppId: 1,
    titel: "Kapitel 1 – Familjen",
    beskrivning: "Prov fredag v. 12",
    aktiv: true,
    sprak: "es",
    glosor: [
      g("la familia", "familjen", "f"),
      g("el padre", "pappan", "m"),
      g("la madre", "mamman", "f"),
      g("el hermano", "brodern", "m"),
      g("la hermana", "systern", "f"),
      g("el abuelo", "farfadern, morfadern", "m"),
      g("la abuela", "farmodern, mormodern", "f"),
      g("el hijo", "sonen", "m"),
      g("la hija", "dottern", "f"),
      g("el perro", "hunden", "m"),
      g("la casa", "huset", "f"),
      g("vivir", "att bo"),
    ],
  },
  {
    id: 5,
    gruppId: 1,
    titel: "Repetition – familjen",
    beskrivning: "",
    aktiv: false,
    sprak: "es",
    glosor: [
      g("la familia", "familjen", "f"),
      g("el padre", "pappan", "m"),
      g("la madre", "mamman", "f"),
      g("el hermano", "brodern", "m"),
      g("la hermana", "systern", "f"),
      g("el abuelo", "farfadern, morfadern", "m"),
    ],
  },
  {
    id: 2,
    gruppId: 2,
    titel: "Tiere",
    beskrivning: "",
    aktiv: true,
    sprak: "de",
    glosor: [
      g("der Hund", "hunden", "m"),
      g("die Katze", "katten", "f"),
      g("das Pferd", "hästen", "n"),
      g("der Vogel", "fågeln", "m"),
      g("die Maus", "musen", "f"),
      g("das Schwein", "grisen", "n"),
      g("die Kuh", "kon", "f"),
      g("das Kaninchen", "kaninen", "n"),
    ],
  },
  {
    id: 3,
    gruppId: 3,
    titel: "Weather",
    beskrivning: "",
    aktiv: true,
    sprak: "en",
    glosor: [
      g("weather", "väder"),
      g("rain", "regn"),
      g("snow", "snö"),
      g("cloudy", "molnig"),
      g("sunny", "solig"),
      g("windy", "blåsig"),
      g("cold", "kall"),
      g("warm", "varm"),
      g("thunderstorm", "åskväder"),
      g("forecast", "väderprognos"),
    ],
  },
  {
    id: 4,
    gruppId: 4,
    titel: "Dans la classe",
    beskrivning: "",
    aktiv: true,
    sprak: "fr",
    glosor: [
      g("le livre", "boken", "m"),
      g("la table", "bordet", "f"),
      g("le stylo", "pennan", "m"),
      g("la chaise", "stolen", "f"),
      g("l'école", "skolan", "f"),
      g("le cahier", "skrivboken", "m"),
    ],
  },
];

// Flödet skickar glosorna som JSON-text, precis som de ligger i SharePoint.
const somText = (l) => ({ ...l, glosor: JSON.stringify(l.glosor) });

export async function svara(kropp) {
  await new Promise((r) => setTimeout(r, 150));
  switch (kropp.action) {
    case "grupper":
      return { grupper: grupper.filter((x) => x.aktiv) };
    case "grupp": {
      const grupp = grupper.find((x) => x.id === Number(kropp.id)) ?? null;
      return { grupp, listor: grupp ? listor.filter((l) => l.gruppId === grupp.id).map(somText) : [] };
    }
    case "listor": {
      const ids = (kropp.ids ?? []).map(Number);
      return { listor: listor.filter((l) => ids.includes(l.id)).map(somText) };
    }
    default:
      throw new Error("Okänd action");
  }
}
