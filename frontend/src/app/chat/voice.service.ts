import { Injectable } from '@angular/core';

interface SpeechRecognitionResult {
  transcript: string;
  isFinal: boolean;
}

type RecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: any) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: any) => void) | null;
};

@Injectable({ providedIn: 'root' })
export class VoiceService {
  readonly recognitionSupported: boolean;
  readonly synthesisSupported: boolean;
  private recognition: RecognitionInstance | null = null;

  constructor() {
    const w = window as unknown as {
      SpeechRecognition?: new () => RecognitionInstance;
      webkitSpeechRecognition?: new () => RecognitionInstance;
    };
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    this.recognitionSupported = !!SR;
    if (SR) {
      this.recognition = new SR();
      this.recognition.lang = 'pt-PT';
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
    }
    this.synthesisSupported =
      typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  startRecognition(handlers: {
    onResult: (result: SpeechRecognitionResult) => void;
    onEnd: () => void;
    onError?: (event: unknown) => void;
  }): void {
    if (!this.recognition) return;
    this.recognition.onresult = (event) => {
      const results = event.results;
      const last = results[results.length - 1];
      handlers.onResult({
        transcript: last[0].transcript,
        isFinal: last.isFinal,
      });
    };
    this.recognition.onend = handlers.onEnd;
    this.recognition.onerror = handlers.onError ?? null;
    try {
      this.recognition.start();
    } catch {
      handlers.onEnd();
    }
  }

  stopRecognition(): void {
    this.recognition?.stop();
  }

  speak(text: string, onEnd?: () => void): void {
    if (!this.synthesisSupported) return;
    this.stopSpeaking();
    const cleaned = stripMarkdown(text);
    if (!cleaned) return;
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'pt-PT';
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  }

  stopSpeaking(): void {
    if (this.synthesisSupported) {
      window.speechSynthesis.cancel();
    }
  }
}

function stripMarkdown(text: string): string {
  return text
    .replace(/```followups[\s\S]*?```/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/_(.+?)_/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^>\s+/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
