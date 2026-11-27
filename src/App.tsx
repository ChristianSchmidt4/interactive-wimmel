import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { Scene, Annotation, SceneStory, SearchTask } from './types';
import { useSceneData } from './hooks/useSceneData';
import { useSpeech } from './hooks/useSpeech';
import { SceneOverlay } from './components/SceneOverlay';
import { generateSearchTasks, sceneDisplayName, storyFor } from './lib/scenes';
import './App.css';

/* ─── tiny confetti burst component ─── */
function Confetti({ active }: { active: boolean }) {
  if (!active) return null;
  const particles = Array.from({ length: 20 }, (_, i) => {
    const angle = (i / 20) * 360;
    const dist = 40 + Math.random() * 60;
    const x = Math.cos((angle * Math.PI) / 180) * dist;
    const y = Math.sin((angle * Math.PI) / 180) * dist - 20;
    const colors = ['#FF6347', '#FFD700', '#FF69B4', '#4169E1', '#32CD32', '#FF4500', '#9370DB'];
    const color = colors[i % colors.length];
    const size = 6 + Math.random() * 6;
    return (
      <div
        key={i}
        className="confetti-particle"
        style={{
          '--x': `${x}px`,
          '--y': `${y}px`,
          '--color': color,
          '--size': `${size}px`,
          '--delay': `${Math.random() * 0.3}s`,
        } as React.CSSProperties}
      />
    );
  });
  return <div className="confetti">{particles}</div>;
}

/* ─── main app ─── */
function App() {
  const { scenes, loading, error } = useSceneData();
  const { speak, stop } = useSpeech();

  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [completedTasks, setCompletedTasks] = useState<Set<string>>(new Set());
  const [foundIds, setFoundIds] = useState<Set<string>>(new Set());
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(new Set());
  const [showPraise, setShowPraise] = useState(false);
  const [showStart, setShowStart] = useState(true);
  const [praiseText, setPraiseText] = useState('');
  const [activeStory, setActiveStory] = useState<SceneStory | null>(null);
  const completedRef = useRef<Set<string>>(new Set());

  const scene: Scene | undefined = scenes[currentSceneIndex];

  // Aufgaben pro Szene werden aus den Annotationen generiert (bis task.json existiert).
  const tasksByScene = useMemo(() => {
    const map = new Map<string, SearchTask[]>();
    for (const s of scenes) map.set(s.id, generateSearchTasks(s));
    return map;
  }, [scenes]);

  const tasks = scene ? (tasksByScene.get(scene.id) ?? []) : [];
  const currentTask: SearchTask | null = tasks[currentTaskIndex] ?? null;

  useEffect(() => {
    completedRef.current = completedTasks;
  }, [completedTasks]);

  const handleSceneChange = useCallback(
    (idx: number) => {
      setCurrentSceneIndex(idx);
      setCurrentTaskIndex(0);
      setCompletedTasks(new Set());
      setFoundIds(new Set());
      setHighlightedIds(new Set());
      setActiveStory(null);
      stop();
      setShowPraise(false);
    },
    [stop],
  );

  const handleTaskComplete = useCallback((targetId: string, praise: string) => {
    if (completedRef.current.has(targetId)) return;
    setCompletedTasks((prev) => {
      const next = new Set(prev);
      next.add(targetId);
      return next;
    });
    setFoundIds((prev) => new Set(prev).add(targetId));
    setPraiseText(praise);
    setShowPraise(true);
    setTimeout(() => setShowPraise(false), 3000);
  }, []);

  const handleTaskClick = useCallback(
    (targetId: string, praise: string) => {
      handleTaskComplete(targetId, praise);
      const idx = currentTaskIndex;
      const total = tasks.length;
      setTimeout(() => {
        if (idx < total - 1) {
          setCurrentTaskIndex((prev) => prev + 1);
        }
      }, 2500);
    },
    [currentTaskIndex, tasks.length, handleTaskComplete],
  );

  const startSearch = useCallback(
    (sceneIdx: number) => {
      handleSceneChange(sceneIdx);
      setShowStart(false);
    },
    [handleSceneChange],
  );

  // Klick auf ein Overlay im Bild: öffnet dessen Geschichte und prüft,
  // ob es zugleich das aktuelle Suchziel ist.
  const handleOverlayClick = useCallback(
    (annotation: Annotation) => {
      if (!scene) return;
      const story = storyFor(scene, annotation.id);
      if (story) {
        setActiveStory(story);
        speak(story.text);
      }
      if (currentTask && annotation.id === currentTask.targetId && !completedTasks.has(annotation.id)) {
        handleTaskClick(annotation.id, currentTask.praise);
      }
    },
    [scene, currentTask, completedTasks, handleTaskClick, speak],
  );

  const closeStory = useCallback(() => {
    setActiveStory(null);
    stop();
  }, [stop]);

  // "Tipp geben": kurzes Hervorheben des Ziels.
  const highlightTarget = useCallback(() => {
    if (!currentTask) return;
    const next = new Set(highlightedIds);
    next.add(currentTask.targetId);
    setHighlightedIds(next);
    setTimeout(() => {
      setHighlightedIds((prev) => {
        const cleared = new Set(prev);
        cleared.delete(currentTask.targetId);
        return cleared;
      });
    }, 2000);
  }, [currentTask, highlightedIds]);

  const nextScene = useCallback(() => {
    if (currentSceneIndex < scenes.length - 1) {
      handleSceneChange(currentSceneIndex + 1);
    }
  }, [currentSceneIndex, scenes.length, handleSceneChange]);

  const allDone = tasks.length > 0 && completedTasks.size === tasks.length;

  /* ─── Ladezustand ─── */
  if (loading) {
    return (
      <div className="app-container start-screen">
        <div className="start-content">
          <h1 className="start-title">Wimmelbuch</h1>
          <p className="start-subtitle">Lade Szenen …</p>
        </div>
      </div>
    );
  }

  /* ─── Fehlerzustand ─── */
  if (error) {
    return (
      <div className="app-container start-screen">
        <div className="start-content">
          <h1 className="start-title">Wimmelbuch</h1>
          <p className="start-subtitle">Fehler beim Laden der Szenen.</p>
          <pre style={{ color: '#b00', background: '#ffe' , padding: 16, borderRadius: 8 }}>{error}</pre>
        </div>
      </div>
    );
  }

  /* ─── START SCREEN ─── */
  if (showStart) {
    return (
      <div className="app-container start-screen">
        <div className="start-content">
          <h1 className="start-title">Wimmelbuch</h1>
          <p className="start-subtitle">Entdecke die Geheimnisse der Bilder!</p>

          <div className="scene-cards">
            {scenes.map((s, idx) => {
              const taskCount = tasksByScene.get(s.id)?.length ?? 0;
              const name = sceneDisplayName(s);
              return (
                <button
                  key={s.id}
                  className="scene-card"
                  onClick={() => startSearch(idx)}
                >
                  <img
                    className="scene-card-img"
                    src={s.imageSrc}
                    alt={s.meta.image.description}
                    loading="lazy"
                  />
                  <div className="scene-card-name">{name}</div>
                  <div className="scene-card-desc">{s.meta.image.description}</div>
                  <div className="scene-card-tasks">{taskCount} Aufgaben</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  /* ─── GAME SCREEN ─── */
  if (!scene) return null;

  return (
    <div className="app-container game-screen">
      <Confetti active={showPraise} />

      {/* Top bar */}
      <div className="top-bar">
        <button
          className="nav-btn back-btn"
          onClick={() => currentSceneIndex > 0 && handleSceneChange(currentSceneIndex - 1)}
          disabled={currentSceneIndex === 0}
        >
          ◀
        </button>
        <div className="scene-tabs">
          {scenes.map((s, idx) => (
            <button
              key={s.id}
              className={`scene-tab ${idx === currentSceneIndex ? 'active' : ''}`}
              onClick={() => handleSceneChange(idx)}
            >
              {sceneDisplayName(s)}
            </button>
          ))}
        </div>
        <button
          className="nav-btn next-btn"
          onClick={nextScene}
          disabled={currentSceneIndex === scenes.length - 1}
        >
          ▶
        </button>
      </div>

      {/* Progress bar */}
      <div className="progress-container">
        <div className="progress-bar">
          {tasks.map((task, idx) => (
            <div
              key={task.id}
              className={`progress-dot ${completedTasks.has(task.targetId) ? 'completed' : ''} ${idx === currentTaskIndex ? 'current' : ''}`}
            />
          ))}
        </div>
        <div className="progress-text">
          {completedTasks.size} / {tasks.length} gefunden
        </div>
      </div>

      {/* Search task card */}
      {currentTask && !allDone && (
        <div className="task-card">
          <div className="task-instruction">{currentTask.instruction}</div>
          {!completedTasks.has(currentTask.targetId) && (
            <button className="hint-btn" onClick={highlightTarget}>
              Tipp geben
            </button>
          )}
          <button className="close-task-btn" onClick={() => setShowStart(true)}>
            ✕
          </button>
        </div>
      )}

      {/* Hint area */}
      {currentTask && !completedTasks.has(currentTask.targetId) && (
        <div className="hint-area">{currentTask.hint}</div>
      )}

      {/* Main scene: Bild + Overlays */}
      <div className="scene-wrapper">
        <SceneOverlay
          scene={scene}
          highlightedIds={highlightedIds}
          foundIds={foundIds}
          onOverlayClick={handleOverlayClick}
          disabled={!currentTask}
        />
      </div>

      {/* All-done celebration */}
      {allDone && (
        <div className="all-done-banner">
          <div className="all-done-content">
            <div className="all-done-title">Alles geschafft!</div>
            <div className="all-done-text">
              Du hast alle {tasks.length} Aufgaben in &ldquo;{sceneDisplayName(scene)}&rdquo; gemeistert!
            </div>
            {currentSceneIndex < scenes.length - 1 ? (
              <button className="done-btn next-scene-btn" onClick={nextScene}>
                Weiter zur nächsten Szene ▶
              </button>
            ) : (
              <button className="done-btn next-scene-btn" onClick={() => setShowStart(true)}>
                Zur Übersicht
              </button>
            )}
            <button className="done-btn home-btn" onClick={() => setShowStart(true)}>
              Zurück zum Start
            </button>
          </div>
        </div>
      )}

      {/* Story panel für das angeklickte Objekt/Zone */}
      {activeStory && (
        <div className="story-panel">
          <h3>{activeStory.title}</h3>
          <p>{activeStory.text}</p>
          <button className="close-btn" aria-label="Geschichte schließen" onClick={closeStory}>
            ✕
          </button>
        </div>
      )}

      {/* Praise toast */}
      {showPraise && (
        <div className="praise-toast">
          <div className="praise-text">{praiseText}</div>
        </div>
      )}
    </div>
  );
}

export default App;
