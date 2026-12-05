// Möbel-Baukasten für den Dartraum: was es gibt, wo es steht, ob es passt.
// Reine Daten und Rechenregeln, ohne 3D. Gebaut werden die Möbel in components/dartraum/three/items.ts.

/** Raumgrößen: hinten ist die Wand mit den Boards (z = 0), links die zweite sichtbare Wand (x = 0). Maße in Metern. */
export interface RoomSize { id: number; name: string; w: number; d: number; price: number; desc: string }
export const ROOM_SIZES: RoomSize[] = [
  { id: 0, name: "Kellerraum", w: 6, d: 6, price: 0, desc: "6 × 6 m. Platz für ein, zwei Boards und eine kleine Ecke." },
  { id: 1, name: "Hobbyraum", w: 8, d: 8, price: 1500, desc: "8 × 8 m. Zwei, drei Boards und eine Sitzecke." },
  { id: 2, name: "Clubraum", w: 16, d: 16, price: 5000, desc: "16 × 16 m. Vereinsabend: bis zu acht Boards, Bar, Lounge und Bühne." },
];
export const roomDims = (size: number) => ROOM_SIZES[Math.min(ROOM_SIZES.length - 1, Math.max(0, size | 0))];
/** Alt: feste Raumgröße (Hobbyraum) */
export const ROOM_SIZE = 8;

// ---------------- Raum gestalten ----------------
export interface FloorDef { id: string; name: string; price: number; kind: "concrete" | "wood" | "tile" | "carpet" | "checker"; a: string; b?: string; gloss?: number }
export const FLOORS: FloorDef[] = [
  { id: "concrete", name: "Beton", price: 0, kind: "concrete", a: "#8b8781" },
  { id: "wood_light", name: "Holz hell", price: 200, kind: "wood", a: "#b9844c" },
  { id: "wood_dark", name: "Holz dunkel", price: 250, kind: "wood", a: "#6e4428" },
  { id: "carpet_red", name: "Teppich rot", price: 200, kind: "carpet", a: "#6a1f2b" },
  { id: "carpet_grey", name: "Teppich grau", price: 200, kind: "carpet", a: "#4a4a52" },
  { id: "checker", name: "Schachbrett", price: 300, kind: "checker", a: "#ece8e0", b: "#17151c", gloss: 0.35 },
  { id: "tile_dark", name: "Fliesen dunkel", price: 300, kind: "tile", a: "#2a2838", b: "#32304a", gloss: 0.35 },
  { id: "tile_black", name: "Fliesen schwarz", price: 400, kind: "tile", a: "#17141f", b: "#1f1b29", gloss: 0.4 },
];
export interface WallDef { id: string; name: string; price: number; kind: "brick" | "plaster" | "panel" | "wainscot" | "concrete"; color: string; trim: string }
export const WALLS: WallDef[] = [
  { id: "brick", name: "Ziegel", price: 0, kind: "brick", color: "#8e8a84", trim: "#5b5751" },
  { id: "concrete", name: "Sichtbeton", price: 100, kind: "concrete", color: "#9a968f", trim: "#5b5751" },
  { id: "white", name: "Weiß verputzt", price: 100, kind: "plaster", color: "#e9e5dc", trim: "#8a8378" },
  { id: "wainscot", name: "Holzvertäfelung", price: 300, kind: "wainscot", color: "#e3d6bf", trim: "#6b4424" },
  { id: "green", name: "Pub-Grün", price: 250, kind: "wainscot", color: "#2f4a3a", trim: "#3d2614" },
  { id: "purple", name: "Lila Paneele", price: 300, kind: "panel", color: "#4b2756", trim: "#2c1533" },
  { id: "navy", name: "Nachtblau", price: 250, kind: "plaster", color: "#24223a", trim: "#15131f" },
  { id: "black", name: "Schwarz", price: 300, kind: "plaster", color: "#15121d", trim: "#0b0a10" },
];
export interface LightDef { id: string; name: string; price: number; desc: string; sky: string; ground: string; hemi: number; key: string; keyI: number; lamp: "bulb" | "pendant" | "panel" | "neon"; spot: string; spotI: number; exposure: number }
export const LIGHTS: LightDef[] = [
  { id: "bulb", name: "Glühbirne", price: 0, desc: "Warm, ein bisschen schummrig.", sky: "#fff4e6", ground: "#3a2a20", hemi: 1.5, key: "#ffe9cc", keyI: 1.9, lamp: "bulb", spot: "#ffd9a0", spotI: 4, exposure: 1.2 },
  { id: "warm", name: "Gemütlich", price: 150, desc: "Pendelleuchten, warmes Licht.", sky: "#ffe8cc", ground: "#3a2418", hemi: 1.45, key: "#ffd9a8", keyI: 1.6, lamp: "pendant", spot: "#ffe2b8", spotI: 2.2, exposure: 1.15 },
  { id: "day", name: "Tageslicht", price: 150, desc: "Hell und klar wie am Tag.", sky: "#ffffff", ground: "#4a4440", hemi: 1.8, key: "#ffffff", keyI: 2.3, lamp: "panel", spot: "#ffffff", spotI: 1.6, exposure: 1.25 },
  { id: "cool", name: "Studio kühl", price: 250, desc: "Kühles, modernes Licht.", sky: "#8a7bff", ground: "#1a1030", hemi: 1.6, key: "#d8d0ff", keyI: 1.3, lamp: "panel", spot: "#ffffff", spotI: 1.6, exposure: 1.2 },
  { id: "neon", name: "Neon-Party", price: 400, desc: "Pink und Türkis, wie im Club.", sky: "#d07bff", ground: "#101830", hemi: 1.3, key: "#c8b8ff", keyI: 1.0, lamp: "neon", spot: "#ffffff", spotI: 1.8, exposure: 1.2 },
];

export interface RoomCfg { size: number; floor: string; wall: string; light: string }
/** Alte Raum-Stile (0 Keller bis 4 Arena) in die neue Gestaltung übersetzen */
export function cfgFromStyle(style: number, size = 1): RoomCfg {
  const s = [["concrete", "brick", "bulb"], ["wood_light", "wainscot", "warm"], ["wood_dark", "purple", "warm"], ["tile_dark", "navy", "cool"], ["tile_black", "black", "neon"]][Math.min(4, Math.max(0, style | 0))];
  return { size, floor: s[0], wall: s[1], light: s[2] };
}
export function normalizeCfg(c: Partial<RoomCfg> | undefined, legacyStyle = 0): RoomCfg {
  const base = cfgFromStyle(legacyStyle, 1);
  if (!c || typeof c !== "object") return base;
  return {
    size: typeof c.size === "number" ? roomDims(c.size).id : base.size,
    floor: FLOORS.some((f) => f.id === c.floor) ? c.floor! : base.floor,
    wall: WALLS.some((f) => f.id === c.wall) ? c.wall! : base.wall,
    light: LIGHTS.some((f) => f.id === c.light) ? c.light! : base.light,
  };
}
/** Dunkle Räume bekommen leuchtende Akzente (Abwurflinie, Bar-Licht) */
export const isDarkRoom = (c: RoomCfg) => ["navy", "black"].includes(c.wall) || c.light === "cool" || c.light === "neon";

/** Wurfbahn vor dem Haupt-Board im Hobbyraum (alt) */
export const LANE = { x0: 3.1, x1: 4.9, z0: 0, z1: 3.25 };

export type FurniturePath = "fluencer" | "profi";
export type FurnitureCat = "dart" | "lounge" | "bar" | "deko" | "wand" | "fluencer" | "profi" | "board" | "boards" | "fenster";

/** Was die Figur an einem Möbel tun kann. dx/dz: Standpunkt relativ zum Möbel (vor der Drehung), face: Blickrichtung relativ */
/** approach: Punkt (relativ), über den die Figur hinläuft, damit sie nicht durchs Möbel geht */
export interface FurnitureUse { kind: "sit" | "desk" | "drink"; dx: number; dz: number; face: number; lift: number; approach: [number, number] }

export interface FurnitureDef {
  id: string;
  name: string;
  cat: FurnitureCat;
  /** Preis in Coins, gilt erst außerhalb des Testmodus */
  price: number;
  path?: FurniturePath;
  desc?: string;
  /** Grundfläche in Metern, Breite (x) und Tiefe (z), vor der Drehung */
  w: number;
  d: number;
  /** Hängt an der Wand statt auf dem Boden zu stehen */
  wall?: boolean;
  /** Flach am Boden (Teppich): darf unter anderen Möbeln liegen */
  flat?: boolean;
  /** Gehört fest zum Board, wird nur an- oder abgeschaltet */
  fixed?: boolean;
  /** Ein Board, auf das geworfen wird: Steeldart an der Wand oder E-Dart-Automat. Nur an der hinteren Wand. */
  board?: "steel" | "edart";
  /** Mehrere Sitzplätze (z. B. Couch): zusätzliche Plätze links und rechts */
  seats?: number[];
  use?: FurnitureUse;
}

const P = Math.PI;
const SIT = (dz = 0.52): FurnitureUse => ({ kind: "sit", dx: 0, dz, face: 0, lift: 0.09, approach: [0, 1.15] });
export const FURNITURE: FurnitureDef[] = [
  // Boards
  { id: "board", name: "Steeldart-Board", cat: "boards", price: 300, w: 2.2, d: 0.1, wall: true, board: "steel", desc: "Mit eigener Abwurflinie und Anzeigetafel." },
  { id: "edart", name: "E-Dart-Automat", cat: "boards", price: 1200, w: 0.9, d: 0.62, wall: true, board: "edart", desc: "Wie in der Kneipe: Soft-Tip, Bildschirm, zählt selbst." },
  // Board-Zubehör (gilt für alle Steeldart-Boards)
  { id: "surround", name: "Auffangring", cat: "board", price: 80, w: 0, d: 0, fixed: true, desc: "Schwarzer Ring ums Board." },
  { id: "mat", name: "Dartmatte", cat: "board", price: 120, w: 0, d: 0, fixed: true, desc: "Matte bis zur Abwurflinie." },
  { id: "cabinet", name: "Dartkabinett", cat: "board", price: 250, w: 0, d: 0, fixed: true, desc: "Holzschrank mit Kreidetafeln." },
  { id: "ledring", name: "LED-Ring", cat: "board", price: 350, w: 0, d: 0, fixed: true, desc: "Schattenfreies Licht wie bei den Profis." },
  // Dart-Ecke
  { id: "dartstand", name: "Pfeilständer", cat: "dart", price: 90, w: 0.5, d: 0.5, desc: "Ständer mit drei Sätzen Darts, Spitze nach unten im Halter." },
  { id: "boardtable", name: "Dartboard-Tisch", cat: "dart", price: 350, w: 1.2, d: 1.2, desc: "Couchtisch: echtes Board unter einer Glasplatte." },
  { id: "vitrine", name: "Dart-Vitrine", cat: "dart", price: 400, w: 1.1, d: 0.5, desc: "Beleuchteter Glasschrank: Dart-Koffer, Darts im Ständer, Flights und Schäfte." },
  { id: "trophycase", name: "Pokal-Vitrine", cat: "dart", price: 500, w: 0.8, d: 0.55, desc: "Hoher Glasschrank mit Sockeln für deine Pokale und Medaillen." },
  { id: "trophies", name: "Pokalregal", cat: "dart", price: 0, w: 1.9, d: 0.28, wall: true, desc: "Pokale und Medaillen, die du gewonnen hast." },
  { id: "dartrack", name: "Dart-Wandhalter", cat: "dart", price: 120, w: 0.8, d: 0.12, wall: true, desc: "Sechs Sätze Darts stecken mit der Spitze im Halter." },
  { id: "checkoutchart", name: "Checkout-Tabelle", cat: "dart", price: 60, w: 0.7, d: 0.04, wall: true, desc: "Alle Wege von 170 bis 2." },
  { id: "jerseyframe", name: "Trikot im Rahmen", cat: "dart", price: 250, w: 0.8, d: 0.08, wall: true, desc: "Dein Trikot mit Namen hinter Glas." },
  { id: "chalkboard", name: "Kreidetafel", cat: "dart", price: 0, w: 1.2, d: 0.1, wall: true },
  // Sitzen & Lounge
  { id: "couch", name: "Couch", cat: "lounge", price: 400, w: 2.25, d: 1.2, use: SIT(), seats: [-0.6, 0.6] },
  { id: "armchair", name: "Sessel", cat: "lounge", price: 220, w: 1.35, d: 1.2, use: SIT() },
  { id: "chair", name: "Holzstuhl", cat: "lounge", price: 60, w: 0.6, d: 0.65, use: { kind: "desk", dx: 0, dz: 0.2, face: 0, lift: 0.02, approach: [0, 0.8] } },
  { id: "stool", name: "Alter Hocker", cat: "lounge", price: 0, w: 0.45, d: 0.45 },
  { id: "coffeetable", name: "Couchtisch", cat: "lounge", price: 120, w: 1.44, d: 0.9 },
  { id: "sidetable", name: "Kommode", cat: "lounge", price: 140, w: 0.6, d: 0.6 },
  { id: "sideboard", name: "Sideboard", cat: "lounge", price: 220, w: 1.5, d: 0.75 },
  { id: "rug", name: "Teppich gestreift", cat: "lounge", price: 100, w: 2.7, d: 1.8, flat: true },
  { id: "rug_oval", name: "Teppich oval", cat: "lounge", price: 100, w: 2.5, d: 1.7, flat: true },
  { id: "rug_blue", name: "Teppich blau", cat: "lounge", price: 100, w: 2.7, d: 1.8, flat: true },
  { id: "rug_board", name: "Teppich Dartboard", cat: "lounge", price: 180, w: 2.0, d: 2.0, flat: true, desc: "Runder Teppich im Dartboard-Look." },
  // Bar & Getränke
  { id: "bar", name: "Bar", cat: "bar", price: 600, w: 1.4, d: 1.55, desc: "Mit Getränken. Hier holt man sich was.", use: { kind: "drink", dx: 0, dz: 1.15, face: P, lift: 0, approach: [0, 1.5] } },
  { id: "barstool", name: "Barhocker", cat: "bar", price: 80, w: 0.45, d: 0.45 },
  { id: "bistro", name: "Bistrotisch", cat: "bar", price: 180, w: 1.1, d: 1.1, desc: "Runder Stehtisch mit Gläsern." },
  { id: "barrel", name: "Fass-Stehtisch", cat: "bar", price: 220, w: 0.8, d: 0.8, desc: "Altes Bierfass als Stehtisch, mit Gläsern." },
  { id: "fridge", name: "Bierkühlschrank", cat: "bar", price: 350, w: 1.1, d: 1.25, desc: "Gut gefüllt. Hier holt man sich was.", use: { kind: "drink", dx: 0, dz: 1.05, face: P, lift: 0, approach: [0, 1.4] } },
  { id: "jukebox", name: "Musikbox", cat: "bar", price: 600, w: 0.9, d: 0.6, desc: "Leuchtende Jukebox für den Walk-on-Song." },
  // Deko & Licht
  { id: "plant", name: "Kaktus groß", cat: "deko", price: 0, w: 0.7, d: 0.7 },
  { id: "plant_small", name: "Kaktus klein", cat: "deko", price: 30, w: 0.4, d: 0.4 },
  { id: "lamp", name: "Stehlampe", cat: "deko", price: 90, w: 0.6, d: 0.6 },
  { id: "crates", name: "Kisten", cat: "deko", price: 0, w: 0.9, d: 0.9 },
  // Wand & Bilder
  { id: "poster", name: "Poster 180", cat: "wand", price: 40, w: 0.6, d: 0.05, wall: true },
  { id: "neon", name: "Club26-Neon", cat: "wand", price: 300, w: 2.1, d: 0.1, wall: true },
  { id: "neon180", name: "Neon 180", cat: "wand", price: 250, w: 1.2, d: 0.1, wall: true },
  { id: "shelf", name: "Wandregal", cat: "wand", price: 90, w: 1.5, d: 0.4, wall: true },
  { id: "tv", name: "Großbildschirm", cat: "wand", price: 500, w: 2.3, d: 0.1, wall: true },
  { id: "clock", name: "Wanduhr", cat: "wand", price: 50, w: 0.5, d: 0.06, wall: true },
  // Fenster (im Raum-Menü)
  { id: "window", name: "Kellerfenster", cat: "fenster", price: 0, w: 1.0, d: 0.05, wall: true, desc: "Schmal, oben an der Wand." },
  { id: "window_big", name: "Fenster", cat: "fenster", price: 200, w: 1.2, d: 0.08, wall: true, desc: "Normales Sprossenfenster." },
  { id: "window_wide", name: "Fensterfront", cat: "fenster", price: 600, w: 2.6, d: 0.08, wall: true, desc: "Große Glasfront mit Blick nach draußen." },
  // Dartfluencer
  { id: "streamdesk", name: "Streaming-Schreibtisch", cat: "fluencer", path: "fluencer", price: 900, w: 1.9, d: 1.9, desc: "Zwei Monitore, Tastatur, Mikro und Stuhl.", use: { kind: "desk", dx: 0, dz: 0.52, face: P, lift: 0.02, approach: [0.8, 0.52] } },
  { id: "camera", name: "Kamera mit Stativ", cat: "fluencer", path: "fluencer", price: 400, w: 0.6, d: 0.6 },
  { id: "ringlight", name: "Ringlicht", cat: "fluencer", path: "fluencer", price: 250, w: 0.5, d: 0.5 },
  { id: "foam", name: "Akustikschaum", cat: "fluencer", path: "fluencer", price: 150, w: 2.0, d: 0.1, wall: true },
  { id: "onair", name: "ON-AIR-Schild", cat: "fluencer", path: "fluencer", price: 120, w: 0.9, d: 0.05, wall: true },
  { id: "led", name: "LED-Leisten", cat: "fluencer", path: "fluencer", price: 200, w: 0, d: 0, fixed: true, desc: "Leuchtleisten an Boden und Decke." },
  // Profi
  { id: "stage", name: "Trainingsbühne", cat: "profi", path: "profi", price: 1500, w: 0, d: 0, fixed: true, desc: "Podest mit Stufe und Leuchtkante am Haupt-Board, mit eigener Abwurflinie." },
  { id: "spots", name: "Scheinwerfer", cat: "profi", path: "profi", price: 600, w: 0, d: 0, fixed: true, desc: "Traverse an der Decke mit zwei Bühnenscheinwerfern pro Steeldart-Board." },
  { id: "sponsorwall", name: "Sponsorenwand", cat: "profi", path: "profi", price: 700, w: 0, d: 0, fixed: true, desc: "Logo-Wand hinter jedem Steeldart-Board." },
  { id: "scoreboard", name: "Score-Anzeige", cat: "profi", path: "profi", price: 450, w: 1.4, d: 0.08, wall: true },
];
export const FURNITURE_BY_ID = new Map(FURNITURE.map((f) => [f.id, f]));

/** Möbel-Themen im Einrichten-Menü */
export const FURNITURE_CATS: { id: FurnitureCat; name: string; desc: string }[] = [
  { id: "dart", name: "Dart-Ecke", desc: "Alles rund um deine Darts: Ständer, Vitrinen, Tisch mit Board." },
  { id: "lounge", name: "Sitzen & Lounge", desc: "Couch, Sessel, Tische und Teppiche zum Zuschauen." },
  { id: "bar", name: "Bar & Getränke", desc: "Theke, Hocker, Kühlschrank und Musikbox." },
  { id: "deko", name: "Deko & Licht", desc: "Pflanzen, Lampen und Kram." },
  { id: "wand", name: "Wand & Bilder", desc: "Poster, Neon, Regale und Bildschirm." },
  { id: "fluencer", name: "Dartfluencer", desc: "Werde Dartfluencer: Streaming-Setup mit Kamera, Licht und Monitoren." },
  { id: "profi", name: "Profi", desc: "Geh Richtung Profi: Bühne, Scheinwerfer und Sponsorenwand wie auf der Tour." },
];

/**
 * Ein aufgestelltes Möbel. Boden: x/z ist die Mitte, rot sind Vierteldrehungen (0 = Vorderseite zeigt in den Raum nach +z).
 * Wand: rot 0 = hintere Wand (x ist die Position), rot 1 = linke Wand (z ist die Position).
 */
export interface Placed { uid: string; id: string; x: number; z: number; rot: number }

/** Alte Raum-Stile (vor den frei wählbaren Böden und Wänden) */
export const ROOM_STYLES = [
  { id: 0, name: "Keller" }, { id: 1, name: "Hobbyraum" }, { id: 2, name: "Lounge" }, { id: 3, name: "Studio" }, { id: 4, name: "Arena" },
] as const;

let uidCounter = 0;
export const newUid = () => `f${Date.now().toString(36)}${(uidCounter++).toString(36)}`;
const item = (id: string, x: number, z: number, rot = 0): Placed => ({ uid: newUid(), id, x, z, rot });

/** Vorlagen: der Grundraum zum Start und Beispiele. Jede Vorlage bringt Raumgröße und Gestaltung mit. */
export const LAYOUT_PRESETS: { id: string; name: string; cfg: RoomCfg; desc: string; make: () => Placed[] }[] = [
  {
    id: "start", name: "Grundraum", cfg: { size: 0, floor: "concrete", wall: "brick", light: "bulb" }, desc: "Kellerraum mit einem Board. Damit fängt jeder an.",
    make: () => [item("board", 3.6, 0), item("trophies", 1.3, 0), item("plant", 5.55, 0.45), item("stool", 1.4, 4.2), item("crates", 5.3, 5.3),
      item("chalkboard", 0, 1.9, 1), item("window", 0, 4.3, 1)],
  },
  {
    id: "lounge", name: "Lounge", cfg: { size: 1, floor: "wood_dark", wall: "purple", light: "warm" }, desc: "Hobbyraum: zwei Boards, Couch, Bar und Neon.",
    make: () => [item("board", 4, 0), item("edart", 6.9, 0), item("trophies", 1.8, 0), item("surround", 0, 0), item("mat", 0, 0), item("ledring", 0, 0),
      item("rug_board", 1.6, 5.6), item("couch", 0.62, 5.6, 1), item("boardtable", 2.0, 5.6), item("lamp", 0.4, 7.45), item("bar", 7.05, 6.1, 3),
      item("barstool", 6.05, 5.5), item("barstool", 6.05, 6.7), item("neon", 0, 3.1, 1), item("dartrack", 0, 1.5, 1), item("fridge", 7.3, 4.45, 3), item("bistro", 4.4, 6.9),
      item("vitrine", 0.3, 3.7, 1), item("window_big", 0, 7.0, 1)],
  },
  {
    id: "club", name: "Vereinsheim", cfg: { size: 2, floor: "wood_light", wall: "green", light: "warm" }, desc: "Großer Clubraum mit fünf Boards, E-Dart, Theke, Lounge und Vitrinen.",
    make: () => [item("board", 2.2, 0), item("board", 4.4, 0), item("board", 6.6, 0), item("board", 8.8, 0), item("board", 11.0, 0), item("edart", 13.6, 0),
      item("surround", 0, 0), item("mat", 0, 0), item("cabinet", 0, 0), item("clock", 15.2, 0),
      item("checkoutchart", 0, 0.9, 1), item("trophies", 0, 2.3, 1), item("dartrack", 0, 3.75, 1), item("jerseyframe", 0, 4.75, 1),
      item("trophycase", 0.45, 5.8, 1), item("vitrine", 0.3, 7.0, 1), item("window_wide", 0, 9.5, 1),
      item("rug_board", 2.1, 12.6), item("couch", 0.62, 12.6, 1), item("boardtable", 2.1, 12.6), item("armchair", 3.7, 12.6, 3), item("lamp", 0.4, 14.3),
      item("barrel", 4.4, 5.6), item("barrel", 7.7, 5.6), item("barrel", 11.0, 5.6), item("dartstand", 15.3, 2.4), item("plant", 15.5, 0.45),
      item("bistro", 8.0, 9.5), item("bistro", 11.5, 10.5),
      item("rug", 8.0, 13.6), item("coffeetable", 8.0, 13.6), item("armchair", 6.4, 13.6, 1), item("armchair", 9.6, 13.6, 3),
      item("jukebox", 15.65, 4.6, 3), item("fridge", 15.35, 6.6, 3), item("bar", 15.2, 9.4, 3), item("barstool", 14.2, 8.8), item("barstool", 14.2, 10.0),
      item("plant", 15.5, 15.5), item("plant_small", 0.3, 15.6)],
  },
  {
    id: "fluencer", name: "Dartfluencer", cfg: { size: 1, floor: "tile_dark", wall: "navy", light: "cool" }, desc: "Streaming-Setup mit Kamera und Ringlicht.",
    make: () => [item("board", 4, 0), item("trophies", 1.8, 0), item("surround", 0, 0), item("mat", 0, 0), item("ledring", 0, 0), item("led", 0, 0), item("streamdesk", 6.9, 1.4, 0),
      item("camera", 1.5, 2.4), item("ringlight", 5.6, 3.0), item("foam", 0, 1.2, 1), item("onair", 0, 5.4, 1), item("tv", 0, 3.6, 1),
      item("rug_blue", 2.35, 5.6, 1), item("couch", 0.62, 5.6, 1), item("coffeetable", 2.25, 5.6, 1), item("neon", 6.6, 0)],
  },
  {
    id: "profi", name: "Profi", cfg: { size: 1, floor: "tile_black", wall: "black", light: "neon" }, desc: "Eigene Bühne mit Scheinwerfern.",
    make: () => [item("board", 4, 0), item("surround", 0, 0), item("ledring", 0, 0), item("stage", 0, 0), item("spots", 0, 0), item("sponsorwall", 0, 0), item("scoreboard", 1.4, 0),
      item("trophycase", 0.45, 1.2, 1), item("tv", 0, 3.0, 1), item("armchair", 0.75, 6.2, 1), item("sidetable", 0.5, 7.4, 1), item("bar", 7.05, 5.95, 3), item("barstool", 5.8, 5.6)],
  },
];

// ---------------- Boards ----------------
export interface BoardSpot {
  uid: string; kind: "steel" | "edart";
  /** Mitte des Boards (x), Höhe des Bulls, Vorderseite des Boards (z) */
  x: number; y: number; face: number;
  /** Abwurflinie (z) */
  oche: number;
  main: boolean;
}
/** Alle Boards im Raum, das erste ist das Haupt-Board (für Bühne, Scheinwerfer, Sponsorenwand) */
export function boardsOf(layout: Placed[]): BoardSpot[] {
  return layout.filter((p) => FURNITURE_BY_ID.get(p.id)?.board).map((p, i) => {
    const kind = FURNITURE_BY_ID.get(p.id)!.board!;
    // Steeldart: 2,37 m ab Board-Vorderseite; E-Dart (Soft-Tip): 2,44 m
    const face = kind === "steel" ? 0.08 : 0.42;
    return { uid: p.uid, kind, x: p.x, y: 1.73, face, oche: face + (kind === "steel" ? 2.29 : 2.44), main: i === 0 };
  });
}
/** Wurfbahn vor einem Board: dort darf nichts stehen */
export function laneOf(b: BoardSpot | Placed): Rect {
  const x = b.x, kind = "kind" in b ? b.kind : FURNITURE_BY_ID.get(b.id)?.board;
  return { x0: x - 0.9, x1: x + 0.9, z0: 0, z1: kind === "edart" ? 3.75 : 3.3 };
}
/** Wie weit Bühne/Sponsorenwand an einem Board nach links und rechts reichen: höchstens max, mit 20 cm Lücke zum Nachbar-Board (jedes Board für sich), nicht durch die linke Wand */
export function boardSpans(layout: Placed[], max: number): { spot: BoardSpot; l: number; r: number; endL: boolean; endR: boolean }[] {
  const all = boardsOf(layout), steel = all.filter((b) => b.kind === "steel");
  const list = (steel.length ? steel : all.slice(0, 1)).sort((a, b) => a.x - b.x);
  return list.map((spot, i) => {
    const prev = list[i - 1]?.x, next = list[i + 1]?.x;
    return {
      spot,
      l: Math.min(max, spot.x, prev !== undefined ? (spot.x - prev) / 2 - 0.1 : 99), r: Math.min(max, next !== undefined ? (next - spot.x) / 2 - 0.1 : 99),
      endL: true, endR: true,
    };
  });
}
/** Höhe des Podests zwischen Board und Abwurflinie auf der Bühne */
export const RISER_H = 0.07;
/** Bühnen: eine eigene an jedem Steeldart-Board */
export function stageRects(layout: Placed[]) {
  return boardSpans(layout, 1.2).map(({ spot, l, r }) => ({
    x0: spot.x - l, x1: spot.x + r, z0: 0, z1: 3.9, h: 0.1,
    /** Podest von 0,5 m vor der Wand bis zur Abwurflinie: wer Pfeile holt, läuft darüber */
    riser: { x0: spot.x - 0.5, x1: spot.x + 0.5, z0: 0.5, z1: spot.oche, h: RISER_H },
  }));
}

// ---------------- Platz-Regeln ----------------
export interface Rect { x0: number; x1: number; z0: number; z1: number }

/** Grundfläche eines Bodenmöbels im Raum (bei Wandmöbeln: Strecke an der Wand) */
export function footprint(p: Placed): Rect {
  const def = FURNITURE_BY_ID.get(p.id);
  if (!def || def.fixed) return { x0: 0, x1: 0, z0: 0, z1: 0 };
  if (def.wall) {
    return p.rot % 2 === 0 ? { x0: p.x - def.w / 2, x1: p.x + def.w / 2, z0: 0, z1: def.d } : { x0: 0, x1: def.d, z0: p.z - def.w / 2, z1: p.z + def.w / 2 };
  }
  const odd = p.rot % 2 === 1;
  const hw = (odd ? def.d : def.w) / 2, hd = (odd ? def.w : def.d) / 2;
  return { x0: p.x - hw, x1: p.x + hw, z0: p.z - hd, z1: p.z + hd };
}

const overlap = (a: Rect, b: Rect, pad = 0) => a.x0 < b.x1 - pad && a.x1 > b.x0 + pad && a.z0 < b.z1 - pad && a.z1 > b.z0 + pad;
const isFloor = (d: FurnitureDef | undefined) => !!d && !d.wall && !d.flat && !d.fixed;

/** Darf das Möbel hier stehen? size = Raumgröße (0 Keller, 1 Hobbyraum, 2 Clubraum) */
export function canPlace(p: Placed, layout: Placed[], size = 1): boolean {
  const def = FURNITURE_BY_ID.get(p.id);
  if (!def) return false;
  if (def.fixed) return true;
  const { w: W, d: D } = roomDims(size);
  const r = footprint(p);
  if (r.x0 < 0 || r.z0 < 0 || r.x1 > W || r.z1 > D) return false;
  const others = layout.filter((o) => o.uid !== p.uid);
  if (def.board) {
    if (p.rot % 2 !== 0) return false;
    const lane = laneOf(p);
    if (lane.x0 < 0 || lane.x1 > W || lane.z1 > D) return false;
    // keine andere Wurfbahn, kein Bodenmöbel in der Bahn
    for (const o of others) {
      const od = FURNITURE_BY_ID.get(o.id);
      if (od?.board && overlap(lane, laneOf(o), 0.01)) return false;
      if (isFloor(od) && overlap(lane, footprint(o), 0.02)) return false;
    }
  }
  if (def.wall) {
    // nicht über andere Wandsachen an derselben Wand
    return !others.some((o) => {
      const od = FURNITURE_BY_ID.get(o.id);
      return od?.wall && o.rot % 2 === p.rot % 2 && overlap(r, footprint(o), 0.02);
    });
  }
  // Bodenmöbel: nicht in eine Wurfbahn, nicht auf die Bühne
  for (const o of others) if (FURNITURE_BY_ID.get(o.id)?.board && overlap(r, laneOf(o))) return false;
  // Bühne samt Stufe vorne (35 cm) freihalten
  if (layout.some((o) => o.id === "stage") && stageRects(layout).some((st) => overlap(r, { ...st, z1: st.z1 + 0.35 }))) return false;
  if (def.flat) return true;
  return !others.some((o) => isFloor(FURNITURE_BY_ID.get(o.id)) && overlap(r, footprint(o), 0.02));
}

/** Auf ein 25-cm-Raster einrasten */
export const snap = (v: number) => Math.round(v * 4) / 4;

/** Freien Platz für ein neues Möbel suchen, möglichst nah an einer Wunschstelle */
export function findSpot(id: string, layout: Placed[], size = 1, near?: [number, number]): Placed | null {
  const def = FURNITURE_BY_ID.get(id);
  if (!def) return null;
  const { w: W, d: D } = roomDims(size);
  const uid = newUid();
  if (def.fixed) return { uid, id, x: 0, z: 0, rot: 0 };
  if (def.wall) {
    // Boards: von der Mitte der hinteren Wand nach außen; andere Wandsachen: erst hinten, dann links
    if (def.board) {
      const xs: number[] = [];
      for (let t = 0; t <= W; t += 0.25) xs.push(t);
      xs.sort((a, b) => Math.abs(a - W / 2) - Math.abs(b - W / 2));
      for (const x of xs) { const p: Placed = { uid, id, x, z: 0, rot: 0 }; if (canPlace(p, layout, size)) return p; }
      return null;
    }
    for (const rot of [0, 1]) for (let t = 0.75; t <= (rot ? D : W) - 0.5; t += 0.25) {
      const p: Placed = rot === 0 ? { uid, id, x: t, z: 0, rot } : { uid, id, x: 0, z: t, rot };
      if (canPlace(p, layout, size)) return p;
    }
    return null;
  }
  const c = near ?? [W * 0.3, D * 0.68];
  // Spirale um die Wunschstelle
  for (let r = 0; r <= Math.max(W, D); r += 0.25) {
    for (let a = 0; a < Math.PI * 2; a += r ? 0.25 / r : 7) {
      for (const rot of [0, 1]) {
        const p: Placed = { uid, id, x: snap(c[0] + Math.cos(a) * r), z: snap(c[1] + Math.sin(a) * r), rot };
        if (canPlace(p, layout, size)) return p;
      }
    }
  }
  return null;
}

/** Nach einem Wechsel der Raumgröße: was nicht mehr passt, wird umgestellt oder (wenn gar kein Platz ist) weggeräumt */
export function fitLayout(layout: Placed[], size: number): { layout: Placed[]; removed: string[] } {
  const out: Placed[] = [], removed: string[] = [];
  // Boards zuerst, dann Wand, dann große Möbel
  const order = [...layout].sort((a, b) => rank(a) - rank(b));
  for (const p of order) {
    if (canPlace(p, out, size)) { out.push(p); continue; }
    const q = findSpot(p.id, out, size, [p.x, p.z]);
    if (q) out.push({ ...q, uid: p.uid }); else removed.push(p.id);
  }
  return { layout: out, removed };
}
const rank = (p: Placed) => { const d = FURNITURE_BY_ID.get(p.id); return d?.fixed ? 0 : d?.board ? 1 : d?.wall ? 2 : d?.flat ? 4 : 3; };

/** Ein Punkt relativ zum Möbel in Raumkoordinaten (Drehung um Vierteldrehungen) */
export function localToRoom(p: Placed, dx: number, dz: number): [number, number] {
  const a = (p.rot % 4) * (Math.PI / 2);
  return [p.x + dx * Math.cos(a) + dz * Math.sin(a), p.z - dx * Math.sin(a) + dz * Math.cos(a)];
}

/** Gespeicherten Aufbau prüfen und aufräumen. Alte Aufbauten (vor den aufstellbaren Boards) bekommen ihr Board und das Pokalregal an den alten Platz. */
export function normalizeLayout(l: unknown): Placed[] | undefined {
  if (!Array.isArray(l)) return undefined;
  const out = l.filter((p): p is Placed => !!p && typeof p === "object" && typeof (p as Placed).id === "string" && FURNITURE_BY_ID.has((p as Placed).id))
    .map((p) => ({ uid: typeof p.uid === "string" ? p.uid : newUid(), id: p.id, x: Number(p.x) || 0, z: Number(p.z) || 0, rot: ((Number(p.rot) || 0) % 4 + 4) % 4 }));
  if (!out.some((p) => FURNITURE_BY_ID.get(p.id)?.board)) {
    out.unshift({ uid: "board-main", id: "board", x: 4, z: 0, rot: 0 });
    if (!out.some((p) => p.id === "trophies")) out.push({ uid: "trophies-main", id: "trophies", x: 1.82, z: 0, rot: 0 });
  }
  return out;
}

// ---------------- Leute im Raum ----------------
/** Weitere Figuren im Raum (später echte Freunde aus der App) */
export interface Guest { id: string; name: string; look: unknown }
export const GUEST_NAMES = ["Kalle", "Jenny", "Mo", "Sabine", "Dirk", "Lena", "Atze", "Tanja", "Ole", "Bärbel", "Ivo", "Nadine"];
export const MAX_GUESTS = 7;
