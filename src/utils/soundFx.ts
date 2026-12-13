import type { HostTtsProvider, HostVoiceName, LiveEventType } from '../types/game';

export type HostSpeechTone = 'acc' | 'celebrate' | 'reject' | 'temperamen' | 'tour' | 'chat';

let audioCtx: AudioContext | null = null;
let currentAbortController: AbortController | null = null;
let isFetchingHostSpeech = false;
let activeSource: AudioBufferSourceNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeHtmlAudioUrl: string | null = null;
let activeSpeechSessionId = 0;

const clientAudioCache = new Map<string, { buffer: ArrayBuffer; mimeType: string }>();
const MAX_CLIENT_AUDIO_CACHE = 48;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType,
  volume: number,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playGameSound(eventType: LiveEventType): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (eventType === 'buy') {
    playTone(523.25, now, 0.14, 'triangle', 0.12);
    playTone(659.25, now + 0.08, 0.14, 'triangle', 0.12);
    playTone(783.99, now + 0.16, 0.24, 'triangle', 0.14);
  } else if (eventType === 'build') {
    playTone(440, now, 0.1, 'sine', 0.1);
    playTone(587.33, now + 0.09, 0.2, 'triangle', 0.12);
  } else if (eventType === 'upgrade' || eventType === 'gift') {
    playTone(587.33, now, 0.12, 'triangle', 0.11);
    playTone(739.99, now + 0.07, 0.12, 'triangle', 0.11);
    playTone(880.0, now + 0.14, 0.14, 'triangle', 0.12);
    playTone(1174.66, now + 0.22, 0.26, 'sine', 0.13);
  } else if (eventType === 'locate') {
    playTone(587.33, now, 0.1, 'sine', 0.1);
    playTone(880.0, now + 0.08, 0.18, 'triangle', 0.11);
  } else if (eventType === 'reject') {
    playTone(330, now, 0.11, 'triangle', 0.08);
    playTone(246.94, now + 0.09, 0.16, 'triangle', 0.08);
  } else {
    playTone(660, now, 0.08, 'sine', 0.06);
  }
}

export function isHostSpeechActive(): boolean {
  return isFetchingHostSpeech || activeSource !== null || activeHtmlAudio !== null;
}

export function stopHostSpeech(): void {
  activeSpeechSessionId += 1;
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }
  isFetchingHostSpeech = false;

  if (activeSource) {
    try {
      activeSource.onended = null;
      activeSource.stop();
      activeSource.disconnect();
    } catch {
      // Ignore already-stopped node
    }
    activeSource = null;
  }

  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.src = '';
    } catch {
      // Ignore cleanup error
    }
    activeHtmlAudio = null;
  }

  if (activeHtmlAudioUrl) {
    URL.revokeObjectURL(activeHtmlAudioUrl);
    activeHtmlAudioUrl = null;
  }
}

function isSupportedAudioHeader(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 64) return false;
  const bytes = new Uint8Array(buf, 0, 12);
  const isRiffWav =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45;
  const isMp3Sync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  const isMp3Id3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
  return isRiffWav || isMp3Sync || isMp3Id3;
}

async function playAudioBuffer(
  audioBuffer: ArrayBuffer,
  mimeType: string,
  sessionId: number,
  onPlayStart?: () => void,
  onPlayEnd?: () => void,
): Promise<boolean> {
  if (sessionId !== activeSpeechSessionId) return false;
  if (!isSupportedAudioHeader(audioBuffer)) return false;

  const ctx = getAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const decoded = await ctx.decodeAudioData(audioBuffer.slice(0));
      if (sessionId !== activeSpeechSessionId) return false;

      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.connect(ctx.destination);
      activeSource = source;

      source.onended = () => {
        if (activeSource === source) {
          activeSource = null;
        }
        if (sessionId === activeSpeechSessionId) {
          onPlayEnd?.();
        }
      };

      onPlayStart?.();
      source.start(0);
      return true;
    } catch {
      // Fall back to native HTMLAudioElement below
    }
  }

  if (sessionId !== activeSpeechSessionId) return false;

  try {
    const blob = new Blob([audioBuffer], { type: mimeType || 'audio/mpeg' });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeHtmlAudio = audio;
    activeHtmlAudioUrl = url;

    audio.onended = () => {
      if (activeHtmlAudio === audio) {
        activeHtmlAudio = null;
      }
      if (activeHtmlAudioUrl === url) {
        URL.revokeObjectURL(url);
        activeHtmlAudioUrl = null;
      }
      if (sessionId === activeSpeechSessionId) {
        onPlayEnd?.();
      }
    };

    audio.onerror = () => {
      if (activeHtmlAudio === audio) {
        activeHtmlAudio = null;
      }
      if (activeHtmlAudioUrl === url) {
        URL.revokeObjectURL(url);
        activeHtmlAudioUrl = null;
      }
      if (sessionId === activeSpeechSessionId) {
        onPlayEnd?.();
      }
    };

    await audio.play();
    onPlayStart?.();
    return true;
  } catch {
    return false;
  }
}

export async function speakAutoReply(
  text: string,
  options?: {
    interrupt?: boolean;
    tone?: HostSpeechTone;
    voiceName?: HostVoiceName;
    provider?: HostTtsProvider;
    onPlayStart?: () => void;
    onPlayEnd?: () => void;
  },
): Promise<{ ok: boolean; isQuotaError?: boolean; error?: string }> {
  if (typeof window === 'undefined') return { ok: false };
  const cleanText = text.trim();
  if (!cleanText) return { ok: false };

  const interrupt = options?.interrupt ?? true;
  if (!interrupt && isHostSpeechActive()) {
    return { ok: true };
  }

  if (interrupt) {
    stopHostSpeech();
  }

  const tone: HostSpeechTone = options?.tone ?? 'chat';
  const voiceName: HostVoiceName = options?.voiceName ?? 'Fenrir';
  const provider: HostTtsProvider = options?.provider ?? 'free-neural';
  const cacheKey = `${provider}:${voiceName}:${tone}:${cleanText}`;
  const sessionId = ++activeSpeechSessionId;

  const cached = clientAudioCache.get(cacheKey);
  if (cached) {
    const played = await playAudioBuffer(
      cached.buffer,
      cached.mimeType,
      sessionId,
      options?.onPlayStart,
      options?.onPlayEnd,
    );
    if (!played && sessionId === activeSpeechSessionId) {
      options?.onPlayStart?.();
      options?.onPlayEnd?.();
    }
    return { ok: true };
  }

  const controller = new AbortController();
  currentAbortController = controller;
  isFetchingHostSpeech = true;

  try {
    const res = await fetch('/api/tts/wav', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, tone, voiceName, provider }),
      signal: controller.signal,
    });

    if (sessionId !== activeSpeechSessionId || controller.signal.aborted) {
      return { ok: true };
    }

    if (!res.ok) {
      let errMessage = 'Gagal memuat suara Host real dari server.';
      try {
        const errJson = (await res.json()) as { error?: string };
        if (errJson.error) errMessage = errJson.error;
      } catch {
        // Ignore parse failure
      }
      options?.onPlayStart?.();
      options?.onPlayEnd?.();
      return {
        ok: false,
        isQuotaError: res.status === 429 || errMessage.includes('429') || errMessage.includes('Kuota'),
        error: errMessage,
      };
    }

    const mimeType = res.headers.get('content-type') || 'audio/mpeg';
    const audioBuffer = await res.arrayBuffer();
    if (sessionId !== activeSpeechSessionId || controller.signal.aborted) {
      return { ok: true };
    }

    if (!isSupportedAudioHeader(audioBuffer)) {
      options?.onPlayStart?.();
      options?.onPlayEnd?.();
      return { ok: false, error: 'Format audio dari server tidak valid.' };
    }

    if (clientAudioCache.size >= MAX_CLIENT_AUDIO_CACHE) {
      const oldest = clientAudioCache.keys().next().value;
      if (oldest) clientAudioCache.delete(oldest);
    }
    clientAudioCache.set(cacheKey, { buffer: audioBuffer, mimeType });

    isFetchingHostSpeech = false;
    const played = await playAudioBuffer(
      audioBuffer,
      mimeType,
      sessionId,
      options?.onPlayStart,
      options?.onPlayEnd,
    );
    if (!played && sessionId === activeSpeechSessionId) {
      options?.onPlayStart?.();
      options?.onPlayEnd?.();
      return {
        ok: false,
        error: 'Browser memblokir pemutaran audio otomatis. Klik halaman sekali lalu coba lagi.',
      };
    }

    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: true };
    }
    options?.onPlayStart?.();
    options?.onPlayEnd?.();
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg };
  } finally {
    if (currentAbortController === controller) {
      currentAbortController = null;
    }
    isFetchingHostSpeech = false;
  }
}
