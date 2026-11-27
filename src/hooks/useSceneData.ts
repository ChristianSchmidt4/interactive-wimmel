import { useEffect, useState } from 'react';
import type { Scene } from '../types';
import { loadAllScenes } from '../lib/scenes';
import { sceneIndex } from '../data/sceneIndex';

interface SceneDataState {
  scenes: Scene[];
  loading: boolean;
  error: string | null;
}

/**
 * Lädt beim Mount alle registrierten Szenen aus `public/scenes/`.
 */
export function useSceneData(): SceneDataState {
  const [state, setState] = useState<SceneDataState>({
    scenes: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;

    loadAllScenes(sceneIndex)
      .then((scenes) => {
        if (!cancelled) setState({ scenes, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            scenes: [],
            loading: false,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
