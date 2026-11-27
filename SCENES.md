# Szenen-Struktur (V2) – Wimmelbuch

Dieses Dokument beschreibt, wie Szenen im Wimmelbuch strukturiert sind. Jede
Szene ist ein **eigener Ordner**, der aus einer **Meta-Datei (JSON)** und einem
**Bild** besteht. Aus der Meta-Datei lassen sich später optional auch eine
**Geschichte** und **Aufgaben** generieren.

## Zielstruktur

Szenen liegen unter `public/scenes/` (statisch ausgeliefert und zur Laufzeit
geladen):

```
public/scenes/
└── schloss-weihnachtsmarkt/          ← eine Szene = ein Ordner
    ├── meta.json                     ← Pflicht: Bild + Overlays + Geschichten
    ├── scene.png                     ← Pflicht: das Szenenbild
    └── task.json                     ← optional: Such-Aufgaben (wird generiert)
```

- **`meta.json`** – das Herzstück. Enthält Bild-Metadaten, alle Overlays
  (Annotationen mit Polygonen) sowie – direkt in jeder Annotation – deren
  **Geschichte** (`story`).
- **Bild** – das Szenenbild in Pixelgröße, die in `meta.json.image` steht.
- **`task.json`** – optional. Vorgesehen für automatisch aus der Meta-Datei
  generierte Such-Aufgaben.

> **Wichtig:** Geschichten liegen **ausschließlich** in `meta.json` (Feld
> `story` je Annotation). Eine separate `story.json` gibt es **nicht** mehr.

## Eine neue Szene hinzufügen

1. Ordner anlegen: `public/scenes/<sceneId>/`
2. Bild ablegen (z. B. `scene.png`) und Größe feststellen.
3. `meta.json` erstellen (Schema unten, Root-Szene + Annotationen).
4. Im Index `src/data/sceneIndex.ts` einen Eintrag ergänzen.

Die App lädt alle Szenen aus `sceneIndex.ts`, parst die `meta.json` und legt
die Overlays als klickbare Polygone über das Bild.

## Schema von `meta.json`

```jsonc
{
  "schemaVersion": "1.0",
  // Bildinformationen – immer Pflicht
  "image": {
    "fileName": "scene.png",   // Dateiname im Szenenordner
    "width": 1536,             // Bildbreite in Pixeln
    "height": 1024,            // Bildhöhe in Pixeln
    "format": "png",           // z. B. png | jpeg | webp
    "theme": "Weihnachtsmarkt-Szene auf einem Schloss-Weihnachtsmarkt",
    "description": "Detailreiche ... Szene"
  },
  // Alle Overlays der Szene
  "annotations": [ /* siehe unten */ ]
}
```

### Annotation (Overlay)

Jede Annotation beschreibt einen klickbaren Bereich auf dem Bild:

```jsonc
{
  "id": "gebaeude-burgtor",            // eindeutig innerhalb der Szene
  "title": "Beleuchtetes Burgtor",     // Anzeigename
  "description": "Großer Rundbogen ...", // Kurzbeschreibung (auch für Aufgaben)
  "story": "Großer Rundbogen ...",     // optionale Geschichte dieser Zone/Annotation
  "category": "building",              // scene|architecture|building|sign|plant|
                                       // natural-object|person|group|animal|
                                       // furniture|toy|tool|food|other
  "level": "object",                   // scene|object|detail
  "subcategory": "building",
  "polygon": [[807,250],[1038,250], "...", [795,262]],   // Pixelkoordinaten
  "normalizedPolygon": [[0.5254,0.2441], "..."],          // auf [0,1] normalisiert
  "boundingBox": { "x": 795, "y": 250, "width": 255, "height": 215 },
  "center": { "x": 922, "y": 357 },
  "occluded": false,                   // wird das Objekt teilweise verdeckt?
  "truncated": false,                  // am Bildrand abgeschnitten?
  "parentId": "szene-schloss-weihnachtsmarkt", // optional: übergeordnete Annotation
  "relatedIds": [],
  "tags": [],
  "confidenceLevel": "high",           // low|medium|high
  "annotationNotes": ""
}
```

**Konventionen:**

- **Eine** Annotation mit `level: "scene"` und `category: "scene"` beschreibt
  die gesamte Bildfläche („Root“). Alle anderen Annotationen liegen darauf.
- `polygon` (Pixel) ist die maßgebliche Kontur; `normalizedPolygon` muss
  `x/width` und `y/height` entsprechen. Beispiele in diesem Ordner sind
  konsistent generiert.
- `level: "object"` – eigenständig auffindbare Objekte (gut als Suchziel).
- `level: "detail"` – kleine Details (z. B. Schilder, Lichter, Sterne).

## Aufgabengenerierung (aktueller Stand)

`src/lib/scenes.ts` → `tasksFor(scene)` liefert die Such-Aufgaben einer Szene:

- Liegt eine **`task.json`** im Szenenordner vor, haben diese **kuratierten**
  Aufgaben Vorrang (Laden per `loadTasks`).
- Sonst erzeugt `generateSearchTasks(scene)` die Aufgaben **automatisch** aus
  den Objekt-Annotationen (eine Aufgabe je Objekt-Overlay, mit Instruktion,
  Hinweis und Lob).

`task.json`-Struktur:

```jsonc
{
  "schemaVersion": "1.0",
  "sceneId": "wald-szene",
  "tasks": [
    {
      "id": "task-<annotationId>",
      "targetId": "<annotationId>",
      "targetName": "Eule auf dem Ast",
      "instruction": "Finde: Eule auf dem Ast",
      "hint": "Eule auf dem Ast ... 👀",
      "praise": "Super gemacht! Du hast „eule auf dem ast“ gefunden! 🎉"
    }
  ]
}
```

## Geschichten je Zone / Objekt (umgesetzt)

Die Geschichte jeder Zone/Annotation wird **direkt in `meta.json`** als Feld
`story` an der jeweiligen Annotation hinterlegt (kein separates `story.json`).
Beim **Klick auf ein Overlay** (Bild) im Spiel wird die Geschichte des
angeklickten Objekts/Bereichs eingeblendet und vorgelesen.

In `src/lib/scenes.ts` liest `storyFor(scene, annotationId)` das Feld:
`title` wird aus der Annotation übernommen, `text` ist der Feldwert `story`.

- **Jede Annotation** (Objekte wie Burgtor, Weihnachtsbaum, Marktstände,
  Personen, Tiere – aber auch die **Zonen** mit `level: "scene"`, z. B.
  Karussell/Streichelzoo) erhält ihre eigene Geschichte.
- Zonen (`scene`-Level, außer der Root-Szene) werden zusätzlich als klickbare
  Overlays dargestellt, damit auch ihre Geschichte abrufbar ist.
- Fehlt `story` an einer Annotation, bleibt das Spiel funktionsfähig und zeigt
  nur Hinweis + Lob an.

## Klick-Priorität bei überlappenden Overlays

Da sich Polygone überlagern können (z. B. liegt eine Ziege hinter dem
Streichelzoo-Holzzaun und wird teilweise verdeckt), wird die **Zeichenreihenfolge**
beim Laden so sortiert, dass das vorrangige Overlay oben liegt und Klicks abfängt.

Die Regel (in `src/lib/scenes.ts` → `byInteractionPriority`):

1. **Niedrigere Struktur schlägt höhere:** Je tiefer ein Element in der
   `parentId`-Hierarchie liegt, desto mehr Klick-Vorrang hat es (ein Kind
   gewinnt gegen seinen Elternteil).
2. **Kleineres Element schlägt größeres:** Liegen zwei Elemente auf gleicher
   Tiefe, gewinnt das mit der kleineren Bounding-Box-Fläche.
3. **Tie-Break:** Bei genau gleicher Priorität entscheidet die `id`
   (stabil, deterministisch).

Beispiel: `tier-ziege-streichelzoo` (klein) liegt im Bild hinter
`moebel-zaun-streichelzoo` (groß). Durch Regel 2 wird die Ziege oben gezeichnet
und bleibt klickbar, ohne dass der Zaun seine Geschichte verliert.

## Zuordnung im Code

| Datei | Zweck |
|-------|-------|
| `src/types.ts` | Typen: `SceneMeta`, `Annotation` (inkl. `story`), `Scene`, `SearchTask` |
| `src/data/sceneIndex.ts` | Registrierung aller Szenenordner |
| `src/lib/scenes.ts` | Laden der Meta-Dateien, Story-Quelle (`storyFor`), Aufgabengenerierung (`tasksFor`) |
| `src/hooks/useSceneData.ts` | Lädt alle Szenen beim App-Start |
| `src/components/SceneOverlay.tsx` | Zeichnet Bild + klickbare Overlays |
| `src/App.tsx` | Start-/Spielansicht |
