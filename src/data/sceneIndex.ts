import type { SceneEntry } from '../types';

/**
 * Zentrale Registrierung aller Szenenordner unter `public/scenes/`.
 *
 * Eine neue Szene wird angelegt, indem man einen Ordner
 *   public/scenes/<id>/   mit meta.json (+ Bild) erstellt
 * und hier einen Eintrag ergänzt:
 *
 *   export const sceneIndex: SceneEntry[] = [
 *     { id: 'meine-szene', metaPath: '/scenes/meine-szene/meta.json' },
 *     ...
 *   ];
 *
 * `metaPath` ist relativ zu public/ und wird per fetch geladen.
 */
export const sceneIndex: SceneEntry[] = [
  {
    id: 'schloss-weihnachtsmarkt',
    metaPath: 'scenes/schloss-weihnachtsmarkt/meta.json',
  },
  {
    id: 'wald-szene',
    metaPath: 'scenes/wald-szene/meta.json',
  },
];
