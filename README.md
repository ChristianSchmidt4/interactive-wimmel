# Wimmelbuch

Eine interaktive „Wimmelbuch“-Web-App: Bilder mit klickbaren Overlays, bei denen
Kinder nach Objekten suchen und so spielerisch entdecken.

Die App läuft mit **React + TypeScript + Vite**.

## Szenen

Jede Szene ist ein eigener Ordner unter `public/scenes/` mit einer `meta.json`
und einem Bild – daraus werden die klickbaren Overlays (Polygone) und die
Such-Aufgaben abgeleitet. Details zur Struktur und zum Schema findest du in
**[SCENES.md](./SCENES.md)**.

## Entwicklung

```bash
npm install      # Abhängigkeiten installieren
npm run dev      # Dev-Server mit Hot Reload
npm run build    # Produktions-Build (TypeScript-Check + Vite)
npm run preview  # Build lokal ansehen
npm run lint     # Code-Linting
```

## Projektordner

```
public/scenes/            Szenenordner (meta.json + Bild)
src/types.ts              Typdefinitionen (Scene, Annotation, …)
src/data/sceneIndex.ts    Registrierung der Szenen
src/lib/scenes.ts         Laden der Meta-Dateien + Aufgabengenerierung
src/components/           UI-Komponenten (u. a. SceneOverlay)
src/App.tsx               Start- und Spielansicht
```
