import type {
  Scene,
  SceneEntry,
  SceneMeta,
  SceneStory,
  Annotation,
  SearchTask,
} from '../types';
/** Basis-URL unter der die Szenenordner liegen (relative zu public/). */
const SCENES_BASE = 'scenes';

/**
 * Lädt die meta.json einer Szene und reichert sie zur Laufzeit an.
 * Wirft einen Fehler, wenn die Meta-Datei nicht gefunden/gültig ist.
 */
export async function loadScene(entry: SceneEntry): Promise<Scene> {
  const res = await fetch(entry.metaPath);
  if (!res.ok) {
    throw new Error(`Szenen-Meta nicht gefunden (${entry.metaPath}) – HTTP ${res.status}`);
  }
  const meta = (await res.json()) as SceneMeta;

  // Basis-Pfad des Szenenordners: /scenes/<id>/
  const dir = `${SCENES_BASE}/${entry.id}`;

  // Root = die äußerste Scene-Annotation (ganzes Bild, kein parentId).
  const root =
    meta.annotations.find(
      (a) => a.level === 'scene' && a.category === 'scene' && !a.parentId,
    ) ?? null;

  // Klickbare Overlays: ALLE übrigen Annotationen – einschließlich der
  // verschachtelten (sub-)<scene>-Zonen (z.B. Karussell, Streichelzoo), damit
  // auch deren Geschichten abrufbar sind. Sortiert nach Klick-Priorität, sodass
  // das vorrangige Element oben liegt (siehe byInteractionPriority).
  const byId = new Map(meta.annotations.map((a) => [a.id, a]));
  const hotspots = meta.annotations
    .filter((a) => a.id !== root?.id)
    .sort(byInteractionPriority(byId));

  const searchTasks = await loadTasks(entry.id);

  return {
    id: entry.id,
    meta,
    imageSrc: `${dir}/${meta.image.fileName}`,
    hotspots,
    root,
    searchTasks: searchTasks ?? undefined,
  };
}

/** Gibt die Geschichte für eine Annotation zurück. Quelle ist die in `meta.json`
 * eingebettete `story`-Eigenschaft der Annotation; `title` wird aus der
 * Annotation selbst übernommen. Liefert `undefined`, wenn keine Geschichte
 * hinterlegt ist. */
export function storyFor(scene: Scene, annotationId: string): SceneStory | undefined {
  const annotation = scene.meta.annotations.find((a) => a.id === annotationId);
  if (!annotation?.story) return undefined;
  return { title: annotation.title, text: annotation.story };
}

/**
 * Lädt die optionale task.json eines Szenenordners.
 * Struktur: { "tasks": [ { "id", "targetId", "targetName", "instruction",
 * "hint", "praise" }, ... ] }
 * Gibt null zurück, wenn keine task.json vorhanden ist oder sie keine
 * Aufgaben enthält (dann greift die automatische Generierung).
 */
async function loadTasks(sceneId: string): Promise<SearchTask[] | null> {
  try {
    const res = await fetch(`${SCENES_BASE}/${sceneId}/task.json`);
    if (!res.ok) return null;
    const data = (await res.json()) as { tasks?: SearchTask[] };
    return data.tasks && data.tasks.length ? data.tasks : null;
  } catch {
    return null;
  }
}

/**
 * Gibt die Such-Aufgaben einer Szene zurück. Kuratierte Aufgaben aus der
 * task.json (falls vorhanden) haben Vorrang; sonst werden Aufgaben
 * automatisch aus den Annotationen generiert.
 */
export function tasksFor(scene: Scene): SearchTask[] {
  return scene.searchTasks ?? generateSearchTasks(scene);
}

/** Lädt alle registrierten Szenen parallel. */
export async function loadAllScenes(entries: SceneEntry[]): Promise<Scene[]> {
  return Promise.all(entries.map(loadScene));
}

/** Aus dem Theme der Meta einen kurzen Anzeigenamen ableiten (Fallback). */
export function sceneDisplayName(scene: Scene): string {
  return scene.root?.title ?? scene.meta.image.theme ?? scene.id;
}

/**
 * Erzeugt automatisch Such-Aufgaben aus den Annotationen einer Szene.
 * Nur Annotationen auf Objekt-Ebene (keine reinen details/scene) werden als
 * Ziele verwendet. Dies ist der Standardweg, solange noch keine `task.json`
 * im Szenenordner hinterlegt ist.
 *
 * Später soll `task.json` die vorrangige Quelle sein; sobald diese existiert,
 * wird `generateSearchTasks` durch das Laden jener Datei abgelöst.
 */
export function generateSearchTasks(scene: Scene): SearchTask[] {
  const candidates = scene.hotspots
    // Details sind oft kleine Reste; priorisiere Objekte und benannte Elemente
    .filter((a) => a.level === 'object' && !a.id.endsWith('-0') && !a.id.endsWith('-250'))
    // Pro "natürlichem" Zieltyp immer mindestens eines behalten
    .map((a) => {
      const name = a.title;
      const hint = buildHint(a);
      const praise = `Super gemacht! Du hast „${name.toLowerCase()}“ gefunden! 🎉`;
      return {
        id: `task-${a.id}`,
        instruction: buildInstruction(a),
        targetId: a.id,
        hint,
        praise,
        targetName: name,
      } satisfies SearchTask;
    });

  return candidates;
}

function buildInstruction(a: Annotation): string {
  return `Finde: ${a.title}`;
}

function buildHint(a: Annotation): string {
  const where = a.parentId ? ' in der Szene' : '';
  return `${a.description}${where} 👀`;
}

/**
 * Sortiert Annotationen nach Klick-Priorität für die Zeichenreihenfolge.
 * Beim Überlappen fängt das zuletzt gezeichnete (oberste) Element den Klick ab,
 * daher ordnen wir aufsteigend nach Priorität – das höchstpriorisierte Element
 * landet am Ende und liegt oben.
 *
 * Prioritätsregel (niedrigere Struktur = mehr Vorrang):
 *   1. Je TIEFER ein Element in der Hierarchie (parentId-Kette) liegt, desto
 *      höher ist seine Priorität (ein Kind schlägt seinen Elternteil).
 *   2. Liegen zwei Elemente auf gleicher Tiefe, gewinnt das KLEINERE
 *      (geringere Bounding-Box-Fläche).
 *   3. Bleibt es gleich, entscheidet die id (stabiler Tie-Break).
 */
function byInteractionPriority(byId: Map<string, Annotation>) {
  return (a: Annotation, b: Annotation): number => {
    const da = annotationDepth(a, byId);
    const db = annotationDepth(b, byId);
    if (da !== db) return da - db;

    const diff = areaOf(b) - areaOf(a);
    if (diff !== 0) return diff;

    return a.id.localeCompare(b.id);
  };
}

/** Tiefe eines Elements in der parentId-Hierarchie (Root=0, Kind=1, …). */
function annotationDepth(a: Annotation, byId: Map<string, Annotation>): number {
  let depth = 0;
  let current: Annotation | undefined = a;
  while (current?.parentId && byId.has(current.parentId)) {
    depth += 1;
    current = byId.get(current.parentId);
  }
  return depth;
}

/** Fläche der Bounding Box – Grundlage für die „kleiner gewinnt“-Regel. */
function areaOf(a: Annotation): number {
  return a.boundingBox.width * a.boundingBox.height;
}
