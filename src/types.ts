/**
 * Typdefinitionen für die neue, dateibasierte Szenen-Struktur (V2).
 *
 * Jede Szene ist ein eigener Ordner unter `public/scenes/<sceneId>/`:
 *
 *   public/scenes/<sceneId>/
 *     meta.json   – Pflicht: beschreibt das Bild und alle Overlays (Annotationen)
 *                  inklusive der Geschichte (story) je Zone/Objekt
 *     <bild>      – Pflicht: das Szenenbild (z.B. scene.png)
 *     task.json   – optional: Aufgaben/Suchspiel (wird später generiert)
 */

/** Punkt im Bildkoordinatensystem (Pixel) */
export type Point = [number, number];

/**
 * Eine einzelne Annotation: beschreibt ein Overlay (Polygon) auf dem Bild.
 * `polygon` sind Pixelkoordinaten, `normalizedPolygon` dieselben Punkte
 * normalisiert auf [0,1]. Per Konvention gehört immer eine Annotation mit
 * `category === "scene"` und `level === "scene"` zur gesamten Szene (burn-out
 * der Bildfläche); die übrigen Annotationen sind Objekte/Details auf dieser.
 */
export interface Annotation {
  /** Eindeutiger Bezeichner innerhalb der Szene */
  id: string;
  /** Anzeigename (z.B. "Schloss-Weihnachtsmarkt") */
  title: string;
  /** Kurzbeschreibung, die auch für Geschichten/Aufgaben genutzt wird */
  description: string;
  /** Geschichte zu dieser Zone/Annotation (optional, eingebettet in meta.json) */
  story?: string;
  /**
   * Semantische Kategorie:
   * "scene" | "architecture" | "building" | "sign" | "plant" | "natural-object" |
   * "person" | "group" | "animal" | "furniture" | "toy" | "tool" | "food" | "other"
   */
  category: AnnotationCategory;
  /** Hierarchie-Ebene: "scene" | "object" | "detail" */
  level: AnnotationLevel;
  /** Unterkategorie, frei wählbar (z.B. "christmas-market", "castle", "market-stall") */
  subcategory: string;
  /** Pixelkoordinaten der Overlay-Kontur (mind. 3 Punkte) */
  polygon: Point[];
  /** Normalisierte Koordinaten (x/width, y/height), jeweils [0,1] */
  normalizedPolygon: Point[];
  /** Achsenparallele Bounding Box in Pixeln */
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  /** Mittelpunkt der Annotation in Pixeln */
  center: { x: number; y: number };
  /** true, wenn das Objekt teilweise von anderen verdeckt wird */
  occluded: boolean;
  /** true, wenn das Objekt am Bildrand abgeschnitten ist */
  truncated: boolean;
  /** Referenz auf die übergeordnete Annotation (id), sofern vorhanden */
  parentId?: string;
  /** Referenzen auf verwandte Annotationen (ids) */
  relatedIds: string[];
  /** Freie Schlagwörter */
  tags: string[];
  /** Konfidenz der Annotation: "low" | "medium" | "high" */
  confidenceLevel: 'low' | 'medium' | 'high';
  /** Freitext-Anmerkungen des Annotators */
  annotationNotes: string;
}

export type AnnotationCategory =
  | 'scene'
  | 'architecture'
  | 'building'
  | 'sign'
  | 'plant'
  | 'natural-object'
  | 'person'
  | 'group'
  | 'animal'
  | 'furniture'
  | 'toy'
  | 'tool'
  | 'food'
  | 'other';

export type AnnotationLevel = 'scene' | 'object' | 'detail';

/** Bild-Metadaten innerhalb von meta.json */
export interface SceneImageMeta {
  /** Dateiname des Bildes innerhalb des Szenenordners */
  fileName: string;
  /** Breite in Pixeln */
  width: number;
  /** Höhe in Pixeln */
  height: number;
  /** Bildformat, z.B. "png" | "jpeg" | "webp" */
  format: string;
  /** Thema der Szene (z.B. "Weihnachtsmarkt-Szene auf einem Schloss-Weihnachtsmarkt") */
  theme: string;
  /** Beschreibung der Szene */
  description: string;
}

/** Inhalt der `meta.json` einer Szene (Version 1.0) */
export interface SceneMeta {
  /** Schema-Version dieser Datei */
  schemaVersion: string;
  /** Bild-Metadaten */
  image: SceneImageMeta;
  /** Alle Overlays der Szene */
  annotations: Annotation[];
}

/** Zur Laufzeit angereicherte Szene (meta.json + aufgelöste Bild-URL) */
export interface Scene {
  /** Ordner-/Szenenname = <sceneId> (z.B. "schloss-weihnachtsmarkt") */
  id: string;
  /** Die unveränderten Metadaten aus meta.json */
  meta: SceneMeta;
  /** Relativer URL-Pfad zum Bild (z.B. "scenes/schloss-weihnachtsmarkt/scene.png") */
  imageSrc: string;
  /** Nicht-scene-Annotationen, die als Overlays klickbar sind */
  hotspots: Annotation[];
  /** Die scene-Annotation (burn-out) der gesamten Szene, falls vorhanden */
  root: Annotation | null;
  /**
   * Geschichten je Annotation (aus der optionalen story.json).
   * Schlüssel = Annotation-<id>. Leeres Objekt, wenn keine story.json vorhanden ist.
   */
  stories: Record<string, SceneStory>;
  /**
   * Kuratierte Such-Aufgaben aus der optionalen task.json.
   * Gesetzt, wenn eine task.json mit Aufgaben vorhanden ist – sonst fallen
   * die Aufgaben auf die automatische Generierung (generateSearchTasks) zurück.
   */
  searchTasks?: SearchTask[];
}

/** Eine Geschichte zu einer Zone/Annotation. Wird zur Laufzeit aus der
 * `story`-Eigenschaft der jeweiligen Annotation in `meta.json` abgeleitet. */
export interface SceneStory {
  title: string;
  text: string;
}

/**
 * Eine generierte Such-Aufgabe, die später automatisch aus den Annotationen
 * erzeugt werden kann (derzeit Minimal-Version).
 */
export interface SearchTask {
  id: string;
  /** Text, der das Gesuchte beschreibt */
  instruction: string;
  /** id der Ziel-Annotation */
  targetId: string;
  /** Hinweis für das Kind */
  hint: string;
  /** Lob beim erfolgreichen Finden */
  praise: string;
  /** Anzeigename des gesuchten Objekts */
  targetName: string;
}

/** Einstiegspunkt der Szene-Metadateien (für ein Catalog-Index, siehe data/sceneIndex.ts) */
export interface SceneEntry {
  id: string;
  /** Pfad zur meta.json relativ zu public/ */
  metaPath: string;
  name?: string;
}
