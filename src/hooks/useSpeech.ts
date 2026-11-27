import { useCallback, useEffect, useRef, useState } from 'react';

/* ──────────────────────────────────────────────────────────────
 *  useSpeech – iOS-sichere Web Speech API (speechSynthesis)
 *
 *  Bekannte iOS-Safari-Probleme & Abhilfe:
 *
 *  1. getVoices() → [] initially
 *     => voices werden in React State gehalten, onvoiceschanged
 *        speichert sie dauerhaft.
 *
 *  2. Autoplay-Blockade auf iOS
 *     => speak() wird NUR innerhalb von click/touch-Handlern
 *        aufgerufen (handleOverlayClick in App.tsx Zeile 126).
 *
 *  3. Nach Page-Reload leeres voices Array
 *     => voices werden bei Mount sofort geholt + onvoiceschanged
 *        registriert.
 *
 *  4. Pufferung / Queuing durch speechSynthesis
 *     => cancel() vor speak() räumt den Puffer auf.
 * ────────────────────────────────────────────────────────────── */

type VoiceInfo = { voice: SpeechSynthesisVoice; label: string };

const DEBUG = true; // Auf iOS in Safari: DevTools → Console anzeigen

function log(...args: unknown[]) {
  if (!DEBUG) return;
  // eslint-disable-next-line no-console
  console.log('[useSpeech]', ...args);
}

function logErr(...args: unknown[]) {
  if (!DEBUG) return;
  // eslint-disable-next-line no-console
  console.error('[useSpeech]', ...args);
}

/** Prüft, ob der Browser speechSynthesis unterstützt */
function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Filtert deutsche Stimmen (de-DE, de-AT, de-CH, de*).
 * Gibt eine leere Liste zurück, wenn keine gefunden – dann
 * wird die Standard-Stimme des Browsers verwendet.
 */
function findGermanVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const preferredOrder = ['de-DE', 'de-AT', 'de-CH', 'de'];
  for (const lang of preferredOrder) {
    const found = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    if (found) {
      log('Deutsche Präferenz-Stimme gefunden:', found.name, found.lang);
      return found;
    }
  }
  // Fallback: irgendeine Stimme, deren Sprache mit 'de' beginnt
  const fallback = voices.find((v) => v.lang.toLowerCase().startsWith('de'));
  if (fallback) {
    log('Deutsche Fallback-Stimme:', fallback.name, fallback.lang);
    return fallback;
  }
  return null;
}

export function useSpeech() {
  /* ── State ─────────────────────────────────────────────── */
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const voicesReadyRef = useRef(false);

  /* ── Stimmen initialisieren ────────────────────────────── */
  useEffect(() => {
    if (!isSpeechSupported()) {
      logErr('speechSynthesis nicht verfügbar');
      return;
    }

    const synth = window.speechSynthesis;

    /** Stimmen holen und im State speichern */
    const loadVoices = () => {
      const loaded = synth.getVoices();
      log('Stimmen geladen:', loaded.length, loaded.map((v) => `${v.name} (${v.lang})`));
      setVoices(loaded);
      if (loaded.length > 0) {
        voicesReadyRef.current = true;
      }
    };

    // Direkter Aufruf – funktioniert auf den meisten Browsern sofort
    loadVoices();

    // iOS Safari: Stimmen werden asynchron nachgeladen
    // onvoiceschanged feuert typischerweise ~100ms nach Seite laden
    const handleVoicesChanged = () => {
      log('onvoiceschanged Event');
      loadVoices();
    };

    // Listener registrieren (nicht direkt zuweisen, um Kollisionen zu vermeiden)
    if (synth.onvoiceschanged !== undefined) {
      synth.addEventListener('voiceschanged', handleVoicesChanged);
    }

    // Cleanup beim Unmount
    return () => {
      synth.removeEventListener('voiceschanged', handleVoicesChanged);
    };
  }, []);

  /* ── Sprech-Funktion ───────────────────────────────────── */
  const speak = useCallback(
    (text: string, rate: number = 0.85) => {
      if (!isSpeechSupported()) {
        logErr('speechSynthesis nicht unterstützt – kann nicht sprechen');
        return;
      }

      if (!text || !text.trim()) {
        log('Kein Text zum Sprechen');
        return;
      }

      const synth = window.speechSynthesis;

      // Vorherige Jobs bereinigen – wichtig auf iOS, wo Pufferung passieren kann
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);

      // Sprache explizit setzen
      utterance.lang = 'de-DE';
      utterance.rate = rate;
      utterance.pitch = 1.15;

      /* ── Stimme wählen ─────────────────────────────────── */
      const currentVoices = synth.getVoices();

      // Wenn voicesReady noch nicht, nochmals laden (iOS-Fallback)
      if (currentVoices.length === 0 && !voicesReadyRef.current) {
        log('Voices noch leer, versuche Nachladen...');
        const refreshed = synth.getVoices();
        if (refreshed.length > 0) {
          setVoices(refreshed);
          voicesReadyRef.current = true;
        }
      }

      const germanVoice = findGermanVoice(currentVoices);
      if (germanVoice) {
        utterance.voice = germanVoice;
        log('Voice zugewiesen:', germanVoice.name);
      } else {
        log('Keine deutsche Stimme gefunden – verwende Browser-Standard');
      }

      /* ── Event-Handler ─────────────────────────────────── */
      utterance.onstart = () => {
        log('Speech started');
      };

      utterance.onend = () => {
        log('Speech ended');
      };

      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        logErr('SpeechSynthesisError:', event.error, 'detail:', event);
        // Auf iOS kann "interrupted" auftreten, wenn gleichzeitig
        // eine neue Utterance gestartet wird – das ist normal.
        if (event.error !== 'interrupted' && event.error !== 'canceled') {
          logErr('Kritischer Speech-Fehler:', event.error);
        }
      };

      utterance.onboundary = (event: SpeechSynthesisEvent) => {
        log(`Boundary: ${event.name} at char ${event.charIndex}`);
      };

      /* ── Aussprechen ───────────────────────────────────── */
      try {
        synth.speak(utterance);
        log('speak() aufgerufen für:', text.substring(0, 60) + '...');
      } catch (err) {
        logErr('Fehler beim Aufruf von speak():', err);
      }
    },
    [], // speak hat keine React-Abhängigkeiten, nur synth-Methoden
  );

  /* ── Stop-Funktion ─────────────────────────────────────── */
  const stop = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
      log('Speech stopped');
    } catch (err) {
      logErr('Fehler beim Stoppen:', err);
    }
  }, []);

  /* ── Debug-Info für die Konsole ────────────────────────── */
  useEffect(() => {
    if (!isSpeechSupported()) return;

    const synth = window.speechSynthesis;
    const v = synth.getVoices();

    log('=== Speech Debug Info ===');
    log('voiceschanged auf synth?:', 'onvoiceschanged' in synth);
    log('Anzahl Stimmen (initial):', v.length);
    log('Voices:', v.map((v) => `${v.name} [${v.lang}] (${v.localService})`));
    log('voicesReady:', voicesReadyRef.current);
    log('========================');
  }, []);

  return { speak, stop };
}
