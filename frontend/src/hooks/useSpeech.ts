'use client';

import { useCallback, useEffect, useRef } from 'react';

function pickVoiceForLang(lang: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const normalized = lang.toLowerCase();
  const prefix = normalized.split('-')[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === normalized && v.localService) ??
    voices.find((v) => v.lang.toLowerCase() === normalized) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ??
    null
  );
}

export function useSpeech(ttsEnabled = true, sfxEnabled = true) {
  const speakTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceListenerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    // Warm up voices list early so first exercise speaks reliably
    window.speechSynthesis.getVoices();
    return () => {
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
      if (voiceListenerRef.current) {
        window.speechSynthesis.removeEventListener('voiceschanged', voiceListenerRef.current);
      }
      window.speechSynthesis.cancel();
    };
  }, []);

  const speak = useCallback(
    (text: string, lang = 'es-ES', rate = 0.95) => {
      if (
        !ttsEnabled ||
        !text.trim() ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        return false;
      }

      try {
        if (speakTimerRef.current) {
          clearTimeout(speakTimerRef.current);
          speakTimerRef.current = null;
        }
        if (voiceListenerRef.current) {
          window.speechSynthesis.removeEventListener('voiceschanged', voiceListenerRef.current);
          voiceListenerRef.current = null;
        }

        const synth = window.speechSynthesis;
        const wasBusy = synth.speaking || synth.pending;
        if (wasBusy) {
          synth.cancel();
        }

        const runSpeak = () => {
          try {
            if (synth.paused) {
              synth.resume();
            }
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = lang;
            utterance.rate = rate;
            const voice = pickVoiceForLang(lang);
            if (
              voice &&
              (typeof SpeechSynthesisVoice === 'undefined' || voice instanceof SpeechSynthesisVoice)
            ) {
              utterance.voice = voice;
            }
            synth.speak(utterance);
          } catch {
            // Ignore synthesis errors from restrictive browser policies
          }
        };

        const dispatchSpeak = () => {
          if (synth.getVoices().length === 0) {
            const onVoices = () => {
              synth.removeEventListener('voiceschanged', onVoices);
              voiceListenerRef.current = null;
              runSpeak();
            };
            voiceListenerRef.current = onVoices;
            synth.addEventListener('voiceschanged', onVoices);
            // Fallback in case browser fires speech without populating voices list
            speakTimerRef.current = setTimeout(() => {
              if (voiceListenerRef.current === onVoices) {
                synth.removeEventListener('voiceschanged', onVoices);
                voiceListenerRef.current = null;
                runSpeak();
              }
            }, 120);
          } else {
            runSpeak();
          }
        };

        if (wasBusy) {
          speakTimerRef.current = setTimeout(dispatchSpeak, 50);
        } else {
          dispatchSpeak();
        }

        return true;
      } catch {
        return false;
      }
    },
    [ttsEnabled]
  );

  const playChime = useCallback(
    (type: 'correct' | 'wrong' | 'complete') => {
      if (!sfxEnabled || typeof window === 'undefined') return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const playTone = (freq: number, start: number, duration: number, gainPeak = 0.08) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type === 'wrong' ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now + start);
          gain.gain.setValueAtTime(0.001, now + start);
          gain.gain.exponentialRampToValueAtTime(gainPeak, now + start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + start);
          osc.stop(now + start + duration + 0.02);
        };

        if (type === 'correct') {
          playTone(523.25, 0, 0.14);
          playTone(659.25, 0.09, 0.18);
        } else if (type === 'wrong') {
          playTone(260, 0, 0.14, 0.07);
          playTone(210, 0.1, 0.18, 0.07);
        } else {
          playTone(523.25, 0, 0.12);
          playTone(659.25, 0.09, 0.12);
          playTone(783.99, 0.18, 0.16);
          playTone(1046.5, 0.28, 0.28);
        }
      } catch {
        // Ignore audio context autoplay blocks
      }
    },
    [sfxEnabled]
  );

  return { speak, playChime };
}
