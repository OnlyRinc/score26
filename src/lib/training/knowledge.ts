// Wissensbasis Darttraining. Inhalte aus Studien, Aussagen von Profis und Coaches.
// Vollständige Fassung mit Erklärungen: Claude-Doc "Score26 Wissensbasis Darttraining".
import type { TrainingGame } from "./training";

export type TipTopic = "plan" | "scoring" | "doubles" | "technique" | "mental" | "basics";

export const TOPIC_LABEL: Record<TipTopic, string> = {
  plan: "Training aufbauen",
  scoring: "Scoring",
  doubles: "Doppel & Finish",
  technique: "Technik & Routine",
  mental: "Mentales & Wettkampf",
  basics: "Grundlagen",
};

export interface Source { name: string; url: string }

export interface Tip {
  id: string;
  topic: TipTopic;
  title: string;
  text: string;
  source: Source;
  /** Passendes Trainingsspiel, das direkt gestartet werden kann */
  game?: TrainingGame;
}

const S = {
  tibshirani: { name: "Tibshirani u. a., A Statistician Plays Darts (2011)", url: "https://stat.cmu.edu/~ryantibs/darts/" },
  haugh: { name: "Haugh & Wang, Skill Models for Pro Darts Players (2024)", url: "https://arxiv.org/html/2302.10750v3" },
  oetting: { name: "Ötting u. a., PLOS ONE (2020)", url: "https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0228870" },
  furley: { name: "Furley u. a., Scientific Reports (2021)", url: "https://www.nature.com/articles/s41598-021-99729-4" },
  nasu: { name: "Nasu u. a., PLOS ONE (2014)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3922883" },
  neugebauer: { name: "Neugebauer u. a., Frontiers (2020)", url: "https://frontiersin.org/article/10.3389/fspor.2020.00079/full" },
  sherwood: { name: "Sherwood & Duffell, IJES (2010)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4738900" },
  littler: { name: "Luke Littler, dartsnews (2024)", url: "https://dartsnews.com/pdc/practicing-on-my-own-gets-boring-naturally-talented-luke-littler-reveals-he-trains-less-than-an-hour-a-day" },
  greaves: { name: "Beau Greaves, dartsnews (2025)", url: "https://dartsnews.com/pdc/around-30-minutes-beau-greaves-raises-eyebrows-with-surprise-admission-over-pre-pdc-world-darts-championship-practice-routine" },
  noppert: { name: "Danny Noppert, dartsnews (2025)", url: "https://dartsnews.com/pdc/everyone-can-play-well-at-home-but-you-need-to-play-matches-danny-nopperts-advice-to-darting-stars-of-the-future" },
  nicholsonPractice: { name: "Paul Nicholson, Sporting Life (2026)", url: "https://www.sportinglife.com/darts/news/darts-practice-how-much-practice-do-the-professionals-do-and/231392" },
  nicholsonBoard: { name: "Paul Nicholson, Sporting Life (2024)", url: "https://www.sportinglife.com/darts/news/the-importance-of-board-management-in-darts-why-players-are-still-costing-themselves-legs-because-of-bad-counting/204856" },
  orakel: { name: "Darts Orakel, Doppel-Statistik der Profis", url: "https://dartsorakel.com/blog/?p=4580" },
  tizzard: { name: "Matt Tizzard, Darts-Coach", url: "https://www.dartsmatt.com/post/how-to-get-better-at-darts-the-complete-guide-to-improving-your-game" },
  tizzardMistakes: { name: "Matt Tizzard, Common Darts Mistakes (2026)", url: "https://dartsmatt.substack.com/p/common-darts-mistakes-i-see-as-a" },
  smithMental: { name: "Raymond Smith, Shot Darts (2019)", url: "https://www.shotdarts.com/blog/darts-coach-mental-game-training-part-3" },
  smithPrepared: { name: "Raymond Smith, Shot Darts", url: "https://shotdarts.co.nz/blogs/practise/darts-coach-be-prepared" },
  bdv: { name: "Bayerischer Dart-Verband, Fortbildung Mentaltraining (2023)", url: "https://bdv-dart.liga.nu/pdfuploads/2023/2023-06-04-17-14-12/2023-007_Ausschreibung_Mentalcoaching.pdf" },
  godarts: { name: "GoDartsPro, Trainingstipps", url: "https://www.godartspro.com/practice/" },
  wessendorf: { name: "Guido Wessendorf, Checkout-Tabelle (2021)", url: "https://www.uni-muenster.de/IT.GuidoWessendorf/checkout.html" },
  pdc: { name: "PDC-Regeln", url: "https://pdc-europe.tv/rules" },
} satisfies Record<string, Source>;

export const TIPS: Tip[] = [
  // Training aufbauen
  { id: "daily", topic: "plan", title: "Lieber täglich kurz als einmal lang", text: "Eine Stunde am Tag bringt mehr als sieben Stunden am Sonntag. Plane lieber 30 Minuten an vier Tagen als einen langen Block.", source: S.godarts },
  { id: "pros-short", topic: "plan", title: "Profis trainieren oft kürzer als gedacht", text: "Luke Littler sagte 2024, er trainiere 30 bis 45 Minuten am Tag, Beau Greaves etwa 30 Minuten. Danny Noppert spielt abends rund 2 Stunden.", source: S.littler },
  { id: "intention", topic: "plan", title: "Mit Absicht werfen", text: "Für Amateure reichen 60 Minuten, wenn jeder Dart ein Ziel hat. Planloses Werfen bringt wenig.", source: S.nicholsonPractice },
  { id: "measure", topic: "plan", title: "Erst messen, dann üben", text: "Messen, größte Schwäche finden, gezielt üben, erneut testen, anpassen. Wiederhole das alle vier Wochen.", source: S.tizzard },
  { id: "session30", topic: "plan", title: "Die 30-Minuten-Einheit", text: "5 Minuten aufwärmen, 10 Minuten Scoring, 10 Minuten Finishing, 5 Minuten Finish unter Druck.", source: S.tizzard },
  { id: "warmup", topic: "plan", title: "Richtig aufwärmen", text: "5 bis 10 Minuten locker ohne festes Ziel werfen, danach 5 bis 10 Minuten zwischen T20, T19 und T18 wechseln.", source: S.godarts },
  { id: "no501", topic: "plan", title: "501 ist ein Test, kein Training", text: "Spiele 501 um zu sehen, wo du stehst. Trainiere aber gezielt: Gruppierung, Zielwechsel, Finishes.", source: S.godarts },
  { id: "variety", topic: "plan", title: "Ziele abwechseln", text: "Wer zwischen Zielen wechselt, kann das Gelernte besser auf neue Situationen übertragen als mit langen Blöcken aufs gleiche Ziel. Das zeigen Studien zu Zielbewegungen (nicht speziell Darts).", source: S.sherwood },
  { id: "matches", topic: "plan", title: "Matches spielen", text: "„Zu Hause spielt jeder gut, du musst Matches spielen.“ Fang klein an, zum Beispiel mit Kneipenturnieren.", source: S.noppert },
  { id: "format", topic: "plan", title: "Das Format üben, das du spielst", text: "Wer Best of 11 spielt, sollte auch elf Legs am Stück trainieren und nicht nur kurze Matches.", source: S.smithPrepared },
  // Scoring
  { id: "pro-rates", topic: "scoring", title: "Auch Profis treffen nicht immer", text: "Die 16 besten PDC-Spieler trafen 2019 die T20 in 41 % der Versuche, T19 in 42 %, T18 in 37 %. Doppel im Schnitt 40 %.", source: S.haugh, game: "d99" },
  { id: "aim", topic: "scoring", title: "Nicht jeder sollte auf T20 zielen", text: "Wer stark streut, macht im Schnitt mehr Punkte, wenn er weiter Richtung Mitte zielt. Die beste Zielstelle hängt von deiner eigenen Streuung ab.", source: S.tibshirani },
  { id: "first-dart", topic: "scoring", title: "Der erste Dart ist der schwerste", text: "Bei Profis trifft der erste Dart einer Aufnahme seltener als der zweite und dritte. Nimm dir für den ersten Dart bewusst Zeit.", source: S.haugh },
  { id: "switch", topic: "scoring", title: "Ausweichen üben", text: "Ist die T20 blockiert, wechsle auf T19 oder T18. Rob Cross beginnt bewusst auf der 18.", source: S.nicholsonBoard, game: "scoring" },
  // Doppel & Finish
  { id: "double-measure", topic: "doubles", title: "Doppel-Training messbar machen", text: "Nicht einfach 15 Minuten auf D16 werfen, sondern zählen: Wie viele Darts brauchst du für eine Runde, wie viele Treffer aus 50?", source: S.tizzard, game: "bobs27" },
  { id: "d16", topic: "doubles", title: "D16 statt D20", text: "Profis wie Jonny Clayton treffen D16 in rund 48 % der Versuche. Wer auf 32 checkt, war in der Auswertung sauberer als wer auf 40 checkt.", source: S.orakel, game: "bobs27" },
  { id: "halving", topic: "doubles", title: "Halbieren-Wege nutzen", text: "Ein Fehlwurf ins Einzelfeld lässt wieder ein Doppel: 32, 16, 8, 4, 2 oder 40, 20, 10, 5.", source: S.godarts },
  { id: "two-darts", topic: "doubles", title: "Zwei Darts aufs Doppel", text: "Lass lieber einen Rest stehen, der mit einem Dart vorbereitet wird. 128 ist besser als 133, 131 und 133 sind die schlechtesten Reste.", source: S.nicholsonBoard, game: "checkout" },
  { id: "bogey", topic: "doubles", title: "Keine Bogey-Zahlen", text: "169, 168, 166, 165, 163, 162 und 159 sind mit drei Darts nicht zu checken. Lass lieber 161, 164, 167 oder 170 stehen.", source: S.nicholsonBoard },
  { id: "routes", topic: "doubles", title: "Checkout-Wege lernen", text: "5 bis 10 Minuten mehrmals pro Woche Wege lernen, zum Beispiel 170: T20, T20, Bull. 100: T20, D20.", source: S.wessendorf, game: "c121" },
  { id: "pressure-myth", topic: "doubles", title: "Druck macht Profis nicht schlechter", text: "Eine Auswertung von über 32.000 Aufnahmen von 122 PDC-Profis fand kein messbares „Choken“. Die Quote hängt am Können, nicht an der Situation.", source: S.oetting },
  // Technik
  { id: "two-ways", topic: "technique", title: "Es gibt nicht die eine Technik", text: "Manche Experten treffen den Loslass-Moment auf etwa eine Millisekunde genau, andere führen die Hand so, dass Timing-Fehler weniger ausmachen. Beides funktioniert.", source: S.nasu },
  { id: "set-first", topic: "technique", title: "Erst hinstellen, dann werfen", text: "Füße, Ausrichtung und Kopf festlegen, bevor der Dart gehoben wird. Laut Coach der häufigste Fehler.", source: S.tizzardMistakes },
  { id: "dont-rush", topic: "technique", title: "Nicht hetzen", text: "Bei WM-Profis gingen schlechten Aufnahmen kürzere Vorbereitungszeiten voraus. Der Effekt ist klein, aber messbar.", source: S.furley },
  { id: "pause", topic: "technique", title: "Pause zwischen den Aufnahmen", text: "Drei Darts werfen, zurücktreten, Rest lesen, entscheiden, atmen. Kein Maschinengewehr-Training.", source: S.tizzard },
  { id: "loose", topic: "technique", title: "Arm locker halten", text: "„Den Arm locker halten“ nennt Beau Greaves als ihren wichtigsten Ansatz.", source: S.greaves },
  { id: "no-rebuild", topic: "technique", title: "Nach schlechten Tagen nichts umbauen", text: "Drei Fehlwürfe auf D20 sind kein Grund, den Wurf neu zu erfinden.", source: S.tizzard },
  { id: "body", topic: "technique", title: "Schulter und Hüfte ruhig", text: "Etwa 5 Minuten bewusst nur auf Schulter oder Hüfte achten, egal wo der Dart landet.", source: S.tizzardMistakes },
  { id: "quiet-eye", topic: "technique", title: "Ruhiger Blick aufs Ziel", text: "Ein längerer, ruhiger Blick aufs Ziel lässt sich trainieren. In einer Studie mit Anfängern stieg die Trefferquote nach einer Woche aber noch nicht messbar.", source: S.neugebauer },
  // Mentales
  { id: "routine", topic: "mental", title: "Feste Routine für jeden Wurf", text: "Atmen, Stand, ein kurzer Satz im Kopf, Blick aufs Ziel. Jedes Mal gleich.", source: S.smithMental },
  { id: "process", topic: "mental", title: "Auf den Ablauf achten", text: "Wer auf 41 schon an den Sieg denkt, verliert oft das Leg. Denk nur an den nächsten Dart.", source: S.smithMental },
  { id: "practice-play", topic: "mental", title: "Im Training verbessern, im Match einfach werfen", text: "Technik im Training bewusst ändern. Im Match nicht mehr darüber nachdenken.", source: S.smithMental },
  { id: "distractions", topic: "mental", title: "Ablenkungen vorher planen", text: "Überlege dir vorher, wie du auf Lärm, Gegner oder Pech reagierst.", source: S.smithPrepared },
  { id: "break", topic: "mental", title: "Pause statt durchziehen", text: "Bei Stress, Krankheit oder schlechten Bedingungen lieber kurz unterbrechen.", source: S.smithPrepared },
  { id: "pressure-end", topic: "mental", title: "Druck ins Training einbauen", text: "Beende jedes Training mit einem Teil unter Druck, zum Beispiel einem Finish mit Strafe bei Fehlwurf.", source: S.tizzard, game: "checkout" },
  { id: "flow", topic: "mental", title: "Trainingsform ins Match bringen", text: "Nervosität nutzen, Konzentration halten, mit Niederlagen umgehen: Das sind Themen, zu denen Dart-Verbände eigene Mentaltrainer ausbilden.", source: S.bdv },
  // Grundlagen
  { id: "board", topic: "basics", title: "Board richtig aufhängen", text: "Mitte des Bulls 1,73 m über dem Boden, Abwurflinie 2,37 m von der Board-Vorderseite.", source: S.pdc },
  { id: "finish-rule", topic: "basics", title: "Mit Doppel beenden", text: "Ein Leg endet auf einem Doppel oder dem Bull. Höchstes Finish ist 170: T20, T20, Bull.", source: S.pdc },
];

/** Tipp des Tages: ändert sich täglich, für alle gleich. */
export function tipOfDay(day: string, pool: Tip[] = TIPS): Tip {
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}

/** Trainingsspiele aus der Recherche, die noch gebaut werden (Priorität A zuerst). */
export const PLANNED_GAMES: { name: string; skill: string; rules: string; prio: "A" | "B" | "C" }[] = [
  { name: "JDC Challenge", skill: "Alles (Test)", rules: "Shanghai 10–15, je 1 Dart auf D1–D20 + Bull, Shanghai 15–20. Ergebnis ergibt eine Stufe von Weiß bis Schwarz.", prio: "A" },
  { name: "Doppel-Runde", skill: "Doppel", rules: "D1 bis D20 und Bull, weiter nur bei Treffer. Ziel: wenigste Darts.", prio: "A" },
  { name: "Lieblingsdoppel", skill: "Doppel", rules: "50 Darts auf ein Doppel deiner Wahl, Trefferquote zählt.", prio: "A" },
  { name: "Catch 40", skill: "Finish", rules: "Jede Zahl von 61 bis 100 in max. 6 Darts checken.", prio: "A" },
  { name: "167", skill: "Zielwechsel", rules: "10 Runden: je 1 Dart auf T20, T19, Bull.", prio: "A" },
  { name: "Priestley Trebles", skill: "Trebles", rules: "3 Darts auf jedes Triple von T10 bis T20.", prio: "A" },
  { name: "Halve-It", skill: "Druck", rules: "Jede Runde ein Ziel. Alle 3 Darts daneben halbiert den Punktestand.", prio: "A" },
  { name: "Bull-Training / Ziel-Check", skill: "Bull", rules: "30 bis 50 Darts aufs Bull. Zeigt, ob du besser auf T20 oder T19 zielst.", prio: "A" },
  { name: "201 Challenge", skill: "Finish-Tempo", rules: "201 mit Doppel-Out in so wenig Darts wie möglich.", prio: "A" },
  { name: "Count-Up", skill: "Scoring (Test)", rules: "8 Aufnahmen, alle Punkte zählen.", prio: "A" },
  { name: "Checkout-Leiter", skill: "Finish", rules: "Start bei 21. Gecheckt +10, verfehlt −1.", prio: "B" },
  { name: "Hubbe", skill: "Hohe Finishes", rules: "Jede Zahl von 101 bis 130 mit 3 Darts checken.", prio: "B" },
  { name: "420", skill: "Doppel", rules: "Start 420, je 3 Darts auf jedes Doppel, Treffer ziehen ab.", prio: "B" },
  { name: "Big Trebles", skill: "Trebles", rules: "Je 9 Darts auf T20, T19, T18, T17.", prio: "B" },
  { name: "Shanghai", skill: "Alle Felder", rules: "Runde 1 bis 20, nur die Rundenzahl zählt.", prio: "B" },
  { name: "Doppel-Leiter", skill: "Doppel, Druck", rules: "D1 bis Bull, 3 Fehlwürfe = zwei Stufen zurück.", prio: "B" },
  { name: "Bull Score", skill: "Bull, Druck", rules: "Erst Bull treffen, dann scoren. Rotes Bull verdoppelt.", prio: "B" },
  { name: "Frustration", skill: "Scoring + Doppel", rules: "2 Darts mindestens 80 Punkte, dritter aufs aktuelle Doppel.", prio: "B" },
  { name: "Cricket", skill: "Taktik", rules: "15 bis 20 und Bull je dreimal treffen, dann punkten.", prio: "C" },
  { name: "A1-Routine", skill: "Konstanz", rules: "Auf 20 bis 15 und Bull je 2 von 3 Darts im Feld.", prio: "C" },
];
