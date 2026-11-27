# AGENT.md – Projektanforderungen & Konventionen

Dieses Dokument hält die bisherigen Anforderungen an das Projekt **Wimmelbuch**
fest. Lies es, bevor du Code änderst, damit Änderungen zur etablierten Struktur
passen.

## Was ist das Projekt?

Eine interaktive „Wimmelbuch“-Web-App (React + TypeScript + Vite). Kinder suchen
auf Bildern nach Objekten und lassen sich Geschichten zu Zonen/Objekten erzählen.
Die App lädt alle Szenen zur Laufzeit aus statischen Dateien – **keine in Code
hartcodierten Szenen**.

## Szenen-Struktur (zentrale Anforderung)

**Jede Szene ist ein eigener Ordner** unter `public/scenes/`:

```
public/scenes/<sceneId>/
├── meta.json   Pflicht: beschreibt Bild + alle Overlays (Annotationen mit Polygonen)
├── <bild>      Pflicht: das Szenenbild (z. B. scene.png)
├── story.json  optional: Geschichten je Annotation
└── task.json   optional: kuratierte Such-Aufgaben (noch nicht implementiert)
```

- Die App wurde **komplett umgestellt** auf diese dateibasierte Struktur
  (keine alten SVG-/`InteractiveElement`-Szenen mehr, diese wurden entfernt).
- Ablageort ist **`public/scenes/`** (statisch, per `fetch` zur Laufzeit geladen).
- Szenen werden in `src/data/sceneIndex.ts` registriert (`metaPath`).

### `meta.json`-Konventionen

- `schemaVersion`, `image` (fileName, width, height, format, theme, description)
  und `annotations`.
- Genau **eine** Annotation mit `level: "scene"`, `category: "scene"` und ohne
  `parentId` ist die **Root-Szene** (gesamte Bildfläche, wird nicht als
  Overlay geklickt).
- Weitere Annotationen mit `level: "scene"` sind **Zonen** (z. B. Karussell,
  Streichelzoo). Diese SIND klickbare Overlays, damit man ihre Geschichte
  abrufen kann.
- `polygon` = Pixelkoordinaten; `boundingBox` = Pixel; `center` = Pixel;
  `normalizedPolygon` = auf [0,1] normalisiert (x/width, y/height) und muss
  konsistent dazu sein.

### Klick-Priorität bei überlappenden Overlays (wichtig!)

Polygone können sich überlappen (z. B. Ziege hinter Holzzaun). Die
Zeichenreihenfolge (`byInteractionPriority` in `src/lib/scenes.ts`) sorgt dafür,
dass das **vorrangige Overlay oben liegt** und den Klick abfängt. Regel:

1. **Niedrigere Struktur schlägt höhere:** tiefer in der `parentId`-Hierarchie
   = mehr Vorrang (Kind gewinnt gegen Elternteil).
2. **Kleineres Element schlägt größeres:** bei gleicher Tiefe gewinnt die
   kleinere Bounding-Box-Fläche.
3. **Tie-Break:** die `id` (stabil, deterministisch).

Wenn du neue Annotationen/Szenen anlegst, halte dich an diese Regel – sie ist
verhaltensrelevant (alle überlappenden Elemente sollen erreichbar bleiben).

## Geschichten (umgesetzt)

- `story.json` pro Szene, Struktur:
  `{ "schemaVersion", "sceneId", "stories": { "<annotationId>": { "title", "text" } } }`.
- **Jede Annotation** (Objekte, Details und Zonen) hat eine eigene Geschichte.
- Beim **Klick auf ein Overlay** in der App wird die Geschichte eingeblendet und
  per `useSpeech` vorgelesen (deutsch).
- Fehlt `story.json`, funktioniert das Spiel weiterhin (nur Hinweis + Lob).

## Aufgaben (Stand)

- `generateSearchTasks(scene)` in `src/lib/scenes.ts` erzeugt **automatisch**
  Such-Aufgaben aus den Objekt-Annotationen (`level: "object"`).
- Später optional: `task.json` (kuratierte Aufgaben) mit Vorrang.

## Zuordnung im Code

| Datei | Zweck |
|-------|-------|
| `src/types.ts` | Typen `SceneMeta`, `Annotation`, `Scene`, `SceneStory`, `SearchTask` |
| `src/data/sceneIndex.ts` | Registrierung aller Szenenordner |
| `src/lib/scenes.ts` | Laden von `meta.json` + `story.json`, Aufgabengenerierung, Klick-Priorität |
| `src/hooks/useSceneData.ts` | Lädt alle Szenen beim App-Start |
| `src/components/SceneOverlay.tsx` | Zeichnet Bild + klickbare Overlays |
| `src/App.tsx` | Start-/Spielansicht, Story-Panel |

Weitere Details & Schema-Beschreibung: **`SCENES.md`**.

## Build / Checks

```bash
npm install
npm run dev        # Dev-Server
npm run build      # TypeScript-Check + Vite-Build (muss grün bleiben)
npm run lint       # Oxlint
```
