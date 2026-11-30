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
├── meta.json   Pflicht: beschreibt Bild + alle Overlays (Annotationen).
│               Jede Annotation enthält optional ihre Geschichte (`story`).
├── <bild>      Pflicht: das Szenenbild (z. B. scene.png)
└── task.json   optional: kuratierte Such-Aufgaben (Vorrang vor Generierung)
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
- **Geschichten liegen ausschließlich in `meta.json`** als optionales Feld
  `story` an jeder Annotation (kein separates `story.json`). `storyFor` in
  `src/lib/scenes.ts` liest diesen Wert aus.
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

- Geschichten sind **in `meta.json`** als `story`-Feld an jeder Annotation
  hinterlegt (es gibt **kein** separates `story.json` mehr).
- Beim **Klick auf ein Overlay** in der App wird die Geschichte eingeblendet und
  per `useSpeech` vorgelesen (deutsch). `storyFor(scene, id)` in
  `src/lib/scenes.ts` liest `title` und `story` aus der Annotation.
- Fehlt `story`, funktioniert das Spiel weiterhin (nur Hinweis + Lob).

### Qualitätskriterien für Geschichten

Geschichten in `meta.json` müssen **einzigartig und fantasievoll** sein.
Insbesondere gilt:

1. **Keine Duplikate**: Jede Annotation bekommt eine eigene, individuelle
   Geschichte. Identische oder fast identische Texte (wie der generische
   Platzhalter *"gehört zu einem kleinen Abenteuer im Wichtelwald."*) sind
   **unzulässig** – sie wirken langweilig und enttäuschen die Nutzer:innen.
2. **Je 6–7 Sätze** pro Story – lang genug für eine kleine Geschichte,
   kurz genug, um vorgelesen zu werden.
3. **Kreativ & kindgerecht**: Magische Elemente, sprechende Tiere,
   charakterstarke Figuren. Vermeide generische Beschreibungen.
4. **Objektspezifisch**: Die Story muss zum konkreten Objekt passen
   (z. B. der Bär hat eine andere Geschichte als der Frosch).
5. **Sprachlich abwechslungsreich**: Verschiedene Satzanfänge, Synonyme,
   lebendige Verben. Nicht immer mit "Dieses Objekt ist …" beginnen.

**Checkliste beim Überarbeiten gleicher Stories:**

```
[ ] Alle Geschichten sind eindeutig voneinander verschieden
[ ] Keine generischen Platzhalter-Texte mehr vorhanden
[ ] Je Story 6–7 Sätze
[ ] Fantasievolle, kindgerechte Inhalte
[ ] Jedes Objekt bekommt seine eigene Identität
```

Wenn du in `meta.json` Szenen mit zu ähnlichen oder identischen Stories
findest, überarbeite sie nach obenstehenden Kriterien.

## Aufgaben (Stand)

- `tasksFor(scene)` in `src/lib/scenes.ts`: Hat eine Szene eine **`task.json`**,
  werden deren kuratierte Aufgaben verwendet (Vorrang).
- Ohne `task.json` erzeugt `generateSearchTasks(scene)` die Such-Aufgaben
  automatisch aus den Objekt-Annotationen (`level: "object"`).

## Zuordnung im Code

| Datei | Zweck |
|-------|-------|
| `src/types.ts` | Typen `SceneMeta`, `Annotation` (inkl. `story`), `Scene`, `SceneStory`, `SearchTask` |
| `src/data/sceneIndex.ts` | Registrierung aller Szenenordner |
| `src/lib/scenes.ts` | Laden von `meta.json`, Story-Quelle (`storyFor`), Aufgaben (`tasksFor`/`generateSearchTasks`), Klick-Priorität |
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
