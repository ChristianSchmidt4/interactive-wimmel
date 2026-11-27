import { useCallback } from 'react';
import type { Annotation, Scene } from '../types';

interface SceneOverlayProps {
  scene: Scene;
  /** ids der Overlays, die gerade hervorgehoben werden sollen (gefunden/Hint) */
  highlightedIds: Set<string>;
  /** ids der Overlays, die permanent als "gefunden" markiert sind */
  foundIds: Set<string>;
  /** Klick auf ein Overlay (annotation.id) */
  onOverlayClick: (annotation: Annotation) => void;
  /** true, wenn Overlays gar nicht (deaktiviert) dargestellt werden sollen */
  disabled?: boolean;
}

/**
 * Zeichnet das Szenenbild mit darüberliegenden, klickbaren Overlay-Polygonen.
 * Das SVG nutzt `viewBox="0 0 width height"` (Pixelkoordinaten der Meta-Datei),
 * sodass die Polygone exakt auf dem Bild liegen – skaliert mit dem Container.
 */
export function SceneOverlay({
  scene,
  highlightedIds,
  foundIds,
  onOverlayClick,
  disabled = false,
}: SceneOverlayProps) {
  const { image } = scene.meta;

  const toPoints = useCallback((a: Annotation) => {
    return a.polygon.map(([x, y]) => `${x},${y}`).join(' ');
  }, []);

  const fillFor = useCallback(
    (a: Annotation): string => {
      if (foundIds.has(a.id)) return 'rgba(34, 197, 94, 0.35)';
      if (highlightedIds.has(a.id)) return 'rgba(250, 204, 21, 0.45)';
      return 'rgba(59, 130, 246, 0.0)'; // unsichtbar, aber treffbar
    },
    [foundIds, highlightedIds],
  );

  const strokeFor = useCallback(
    (a: Annotation): string => {
      if (foundIds.has(a.id)) return '#22c55e';
      if (highlightedIds.has(a.id)) return '#eab308';
      return 'rgba(59, 130, 246, 0.0)';
    },
    [foundIds, highlightedIds],
  );

  return (
    <div
      className="scene-overlay"
      style={{ aspectRatio: `${image.width} / ${image.height}` }}
    >
      <img
        className="scene-overlay__image"
        src={scene.imageSrc}
        alt={image.description}
        width={image.width}
        height={image.height}
        draggable={false}
      />
      <svg
        className="scene-overlay__svg"
        viewBox={`0 0 ${image.width} ${image.height}`}
        preserveAspectRatio="none"
        aria-hidden={disabled}
      >
        {!disabled &&
          scene.hotspots.map((a) => (
            <polygon
              key={a.id}
              className="scene-overlay__poly"
              points={toPoints(a)}
              fill={fillFor(a)}
              stroke={strokeFor(a)}
              strokeWidth={foundIds.has(a.id) || highlightedIds.has(a.id) ? 3 : 0}
              style={{ cursor: 'pointer', pointerEvents: 'all' }}
              onClick={(e) => {
                e.stopPropagation();
                onOverlayClick(a);
              }}
              role="button"
              aria-label={a.title}
            >
              <title>{a.title}</title>
            </polygon>
          ))}
      </svg>
    </div>
  );
}
