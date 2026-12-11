import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type SpeechModule = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

/**
 * The speech module needs native code. Expo Go does not ship it, and importing
 * it there throws, so it is loaded lazily and treated as unavailable on failure.
 */
function loadSpeechModule(): SpeechModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-speech-recognition').ExpoSpeechRecognitionModule as SpeechModule;
  } catch {
    return null;
  }
}

export type VoiceInput = {
  listening: boolean;
  error: string | null;
  toggle: () => Promise<void>;
};

/**
 * Push-to-talk speech input. Interim transcripts stream into `onTranscript`
 * while the user speaks, so the search box fills in live.
 */
export function useVoiceInput(onTranscript: (text: string) => void): VoiceInput {
  const speech = useMemo(() => loadSpeechModule(), []);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    if (!speech) return;
    const subscriptions = [
      speech.addListener('start', () => {
        setError(null);
        setListening(true);
      }),
      speech.addListener('end', () => setListening(false)),
      speech.addListener('result', (event) => {
        const transcript = event.results[0]?.transcript?.trim();
        if (transcript) onTranscriptRef.current(transcript);
      }),
      speech.addListener('nomatch', () => setError("Didn't catch that. Try again.")),
      speech.addListener('error', (event) => {
        setListening(false);
        if (event.error === 'aborted') return;
        if (event.error === 'no-speech' || event.error === 'speech-timeout') {
          setError("Didn't hear anything. Tap the mic and try again.");
        } else if (event.error === 'not-allowed') {
          setError('Microphone or speech permission is off. Enable it in Settings.');
        } else {
          setError('Voice search failed. Please try again.');
        }
      }),
    ];
    return () => {
      subscriptions.forEach((subscription) => subscription.remove());
    };
  }, [speech]);

  const toggle = useCallback(async () => {
    if (!speech) {
      setError('Voice search needs the development build of the app.');
      return;
    }
    if (listening) {
      speech.stop();
      return;
    }
    try {
      const permission = await speech.requestPermissionsAsync();
      if (!permission.granted) {
        setError('Microphone or speech permission is off. Enable it in Settings.');
        return;
      }
      speech.start({ lang: 'en-IN', interimResults: true, continuous: false });
    } catch {
      setError('Voice search could not start. Please try again.');
    }
  }, [listening, speech]);

  return { listening, error, toggle };
}
