import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  MAX_BUILDING_LEVEL,
  type BuildingType,
  type HostTtsProvider,
  type HostVoiceName,
  type Plot,
} from '../src/types/game.ts';

let cachedAiClient: GoogleGenAI | null = null;
let cachedTtsClient: GoogleGenAI | null = null;

function getValidApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return apiKey;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = getValidApiKey();
  if (!apiKey) return null;
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function getTtsClient(): GoogleGenAI | null {
  const apiKey = getValidApiKey();
  if (!apiKey) return null;
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsClient;
}

export type HostSpeechTone = 'acc' | 'celebrate' | 'reject' | 'temperamen' | 'tour' | 'chat';

const VALID_HOST_VOICES = new Set<HostVoiceName>(['Puck', 'Fenrir', 'Charon', 'Kore', 'Zephyr']);

interface CachedSpeechEntry {
  audioBuffer: Buffer;
  mimeType: string;
}

const ttsCache = new Map<string, CachedSpeechEntry>();
const MAX_TTS_CACHE = 80;
const TTS_DISK_CACHE_DIR = path.resolve(process.cwd(), '.data', 'tts-cache');
const MAX_DISK_TTS_FILES = 180;

function ensureTtsCacheDir(): void {
  if (!fs.existsSync(TTS_DISK_CACHE_DIR)) {
    fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
  }
}

function getDiskCachePath(cacheKey: string, ext: 'wav' | 'mp3'): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex').slice(0, 24);
  return path.join(TTS_DISK_CACHE_DIR, `${hash}.${ext}`);
}

function readDiskCachedAudio(cacheKey: string, ext: 'wav' | 'mp3'): Buffer | null {
  try {
    const filePath = getDiskCachePath(cacheKey, ext);
    if (!fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    if (ext === 'wav') {
      if (validateWavSpeechBuffer(buf).valid) return buf;
    } else if (buf.length > 512) {
      return buf;
    }
    fs.unlinkSync(filePath);
    return null;
  } catch {
    return null;
  }
}

function writeDiskCachedAudio(cacheKey: string, ext: 'wav' | 'mp3', audioBuffer: Buffer): void {
  try {
    ensureTtsCacheDir();
    const filePath = getDiskCachePath(cacheKey, ext);
    fs.writeFileSync(filePath, audioBuffer);

    const files = fs
      .readdirSync(TTS_DISK_CACHE_DIR)
      .filter((f) => f.endsWith('.wav') || f.endsWith('.mp3'));
    if (files.length > MAX_DISK_TTS_FILES) {
      const sorted = files
        .map((name) => {
          const full = path.join(TTS_DISK_CACHE_DIR, name);
          return { full, mtimeMs: fs.statSync(full).mtimeMs };
        })
        .sort((a, b) => a.mtimeMs - b.mtimeMs);
      for (let i = 0; i < sorted.length - MAX_DISK_TTS_FILES; i++) {
        fs.unlinkSync(sorted[i].full);
      }
    }
  } catch {
    // Non-fatal disk cache write failure
  }
}

function findWavDataSlice(wavBuffer: Buffer): { offset: number; length: number; bitsPerSample: number } | null {
  if (wavBuffer.length < 44) return null;
  if (wavBuffer.subarray(0, 4).toString('ascii') !== 'RIFF') return null;
  if (wavBuffer.subarray(8, 12).toString('ascii') !== 'WAVE') return null;

  let bitsPerSample = 16;
  let pos = 12;
  while (pos + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.subarray(pos, pos + 4).toString('ascii');
    const chunkSize = wavBuffer.readUInt32LE(pos + 4);
    const bodyStart = pos + 8;
    if (chunkId === 'fmt ' && bodyStart + 16 <= wavBuffer.length) {
      bitsPerSample = wavBuffer.readUInt16LE(bodyStart + 14);
    }
    if (chunkId === 'data') {
      const available = Math.min(chunkSize, wavBuffer.length - bodyStart);
      return { offset: bodyStart, length: available, bitsPerSample };
    }
    pos = bodyStart + chunkSize + (chunkSize % 2);
  }
  return null;
}

export function validateWavSpeechBuffer(wavBuffer: Buffer): { valid: boolean; reason?: string } {
  const dataInfo = findWavDataSlice(wavBuffer);
  if (!dataInfo || dataInfo.length < 1600 || dataInfo.bitsPerSample !== 16) {
    return { valid: false, reason: 'Format audio WAV tidak valid atau terlalu pendek.' };
  }

  const sampleCount = Math.floor(dataInfo.length / 2);
  let sumSq = 0;
  let diffSq = 0;
  let prev = 0;

  for (let i = 0; i < sampleCount; i++) {
    const s = wavBuffer.readInt16LE(dataInfo.offset + i * 2) / 32768;
    sumSq += s * s;
    if (i > 0) {
      const d = s - prev;
      diffSq += d * d;
    }
    prev = s;
  }

  const rms = Math.sqrt(sumSq / sampleCount);
  if (rms < 0.002) {
    return { valid: false, reason: 'Audio yang dihasilkan kosong/hening.' };
  }

  const diffRms = Math.sqrt(diffSq / sampleCount);
  const ratio = diffRms / rms;
  // Uncorrelated static noise / hiss has diffRms/rms around 1.2 - 1.9; real speech is ~0.12 - 0.55.
  if (ratio > 0.95) {
    return { valid: false, reason: `Audio terdeteksi berupa noise/desis (rasio ${ratio.toFixed(2)}).` };
  }

  return { valid: true };
}

function formatTextForNaturalIndonesianSpeech(raw: string): string {
  return raw
    .replace(/@/g, '')
    .replace(/!/g, '')
    .replace(/[<>&·#*[\]]/g, ', ')
    .replace(/\bLv\.(\d+)/gi, 'Level $1')
    .replace(/([a-zA-Z0-9])_([a-zA-Z0-9])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 360);
}

function getSpeechStyleForTone(tone: HostSpeechTone): string {
  switch (tone) {
    case 'temperamen':
      return 'Natural Indonesian live streamer host speaking Bahasa Indonesia. Slightly hot-tempered, annoyed, sharp, fast and expressive Jakarta street accent, sounding like a real human reacting spontaneously.';
    case 'reject':
      return 'Natural Indonesian live streamer host speaking Bahasa Indonesia. Firm, blunt, slightly sarcastic conversational Jakarta Indonesian accent, sounding completely human.';
    case 'celebrate':
      return 'Natural Indonesian live streamer host speaking Bahasa Indonesia. Super excited, energetic, warm, lively Jakarta Indonesian accent, genuine human enthusiasm.';
    case 'tour':
      return 'Natural Indonesian live streamer host speaking Bahasa Indonesia. Friendly, upbeat, engaging presenter with natural pauses and conversational Jakarta Indonesian intonation.';
    case 'acc':
    case 'chat':
    default:
      return 'Natural Indonesian live streamer host speaking Bahasa Indonesia. Warm, expressive, spontaneous conversational Jakarta Indonesian accent, sounding like a real person.';
  }
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.toLowerCase().includes('quota');
}

function buildFriendlyTtsError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (isQuotaError(err)) {
    return 'Kuota harian Suara Host Gemini (Free Tier) habis sementara (429 RESOURCE_EXHAUSTED). Gunakan API key berbayar di Settings > Secrets untuk kuota suara tak terbatas.';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return 'Kunci GEMINI_API_KEY tidak valid atau belum memiliki izin. Periksa di Settings > Secrets.';
  }
  return `Gagal menghasilkan suara Host real (${raw.slice(0, 180)}).`;
}

async function generateUnaryWavWithModel(
  ttsAi: GoogleGenAI,
  model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts',
  spokenText: string,
  tone: HostSpeechTone,
  voiceName: HostVoiceName,
): Promise<{ wavBuffer: Buffer; mimeType: string }> {
  const response = await ttsAi.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: spokenText,
            speechMetadata: {
              style: getSpeechStyleForTone(tone),
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  const base64Audio = inlineData?.data;
  if (!base64Audio) {
    throw new Error(`Model ${model} tidak mengembalikan data audio.`);
  }
  const wavBuffer = Buffer.from(base64Audio, 'base64');
  const check = validateWavSpeechBuffer(wavBuffer);
  if (!check.valid) {
    throw new Error(check.reason || 'Audio tidak valid.');
  }
  return {
    wavBuffer,
    mimeType: inlineData.mimeType || 'audio/wav',
  };
}

const TTS_LITE_COOLDOWN_MS = 10 * 60 * 1000;
let liteQuotaBlockedUntil = 0;

const NEURAL_VOICE_PROFILES: Record<
  HostVoiceName,
  { edgeVoice: 'id-ID-ArdiNeural' | 'id-ID-GadisNeural'; baseRatePct: number; basePitchHz: number }
> = {
  Fenrir: { edgeVoice: 'id-ID-ArdiNeural', baseRatePct: 6, basePitchHz: -2 },
  Puck: { edgeVoice: 'id-ID-ArdiNeural', baseRatePct: 14, basePitchHz: 6 },
  Charon: { edgeVoice: 'id-ID-ArdiNeural', baseRatePct: 0, basePitchHz: -7 },
  Kore: { edgeVoice: 'id-ID-GadisNeural', baseRatePct: 8, basePitchHz: 2 },
  Zephyr: { edgeVoice: 'id-ID-GadisNeural', baseRatePct: 12, basePitchHz: 7 },
};

function getNeuralProsody(
  voiceName: HostVoiceName,
  tone: HostSpeechTone,
): { edgeVoice: string; rate: string; pitch: string } {
  const profile = NEURAL_VOICE_PROFILES[voiceName] ?? NEURAL_VOICE_PROFILES.Fenrir;
  let rateDelta = 0;
  let pitchDelta = 0;

  if (tone === 'temperamen') {
    rateDelta = 8;
    pitchDelta = 4;
  } else if (tone === 'reject') {
    rateDelta = 4;
    pitchDelta = -2;
  } else if (tone === 'celebrate') {
    rateDelta = 5;
    pitchDelta = 3;
  } else if (tone === 'tour') {
    rateDelta = 2;
    pitchDelta = 1;
  }

  const rateVal = Math.max(-20, Math.min(35, profile.baseRatePct + rateDelta));
  const pitchVal = Math.max(-20, Math.min(20, profile.basePitchHz + pitchDelta));
  return {
    edgeVoice: profile.edgeVoice,
    rate: `${rateVal >= 0 ? '+' : ''}${rateVal}%`,
    pitch: `${pitchVal >= 0 ? '+' : ''}${pitchVal}Hz`,
  };
}

export async function synthesizeFreeNeuralSpeech(input: {
  text: string;
  tone?: HostSpeechTone;
  voiceName?: HostVoiceName;
}): Promise<
  | { ok: true; audioBuffer: Buffer; mimeType: string }
  | { ok: false; statusCode: number; error: string }
> {
  const spokenText = formatTextForNaturalIndonesianSpeech(input.text);
  if (!spokenText) {
    return { ok: false, statusCode: 400, error: 'Teks suara tidak boleh kosong.' };
  }

  const tone: HostSpeechTone = input.tone ?? 'chat';
  const voiceName: HostVoiceName =
    input.voiceName && VALID_HOST_VOICES.has(input.voiceName) ? input.voiceName : 'Fenrir';

  const cacheKey = `edge-v1:${voiceName}:${tone}:${spokenText}`;
  const memCached = ttsCache.get(cacheKey);
  if (memCached) {
    return { ok: true, audioBuffer: memCached.audioBuffer, mimeType: memCached.mimeType };
  }

  const diskCached = readDiskCachedAudio(cacheKey, 'mp3');
  if (diskCached) {
    if (ttsCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, { audioBuffer: diskCached, mimeType: 'audio/mpeg' });
    return { ok: true, audioBuffer: diskCached, mimeType: 'audio/mpeg' };
  }

  const { edgeVoice, rate, pitch } = getNeuralProsody(voiceName, tone);
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 12000 });

  try {
    await tts.setMetadata(edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const audioBuffer = await new Promise<Buffer>((resolve, reject) => {
      const { audioStream } = tts.toStream(spokenText, { rate, pitch });
      const chunks: Buffer[] = [];
      let settled = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Timeout saat menghasilkan suara Neural gratis.'));
        }
      }, 12000);

      audioStream.on('data', (chunk: Buffer) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      audioStream.on('error', (err: Error) => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          reject(err);
        }
      });
      audioStream.on('end', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          resolve(Buffer.concat(chunks));
        }
      });
    });

    if (audioBuffer.length < 512) {
      return { ok: false, statusCode: 502, error: 'Audio Neural yang dihasilkan kosong.' };
    }

    if (ttsCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, { audioBuffer, mimeType: 'audio/mpeg' });
    writeDiskCachedAudio(cacheKey, 'mp3', audioBuffer);
    return { ok: true, audioBuffer, mimeType: 'audio/mpeg' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      statusCode: 502,
      error: `Gagal memuat suara Neural gratis (${msg.slice(0, 140)}).`,
    };
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore cleanup error
    }
  }
}

export async function synthesizeHostSpeechWav(input: {
  text: string;
  tone?: HostSpeechTone;
  voiceName?: HostVoiceName;
}): Promise<
  | { ok: true; wavBuffer: Buffer; mimeType: string }
  | { ok: false; statusCode: number; error: string }
> {
  const ttsAi = getTtsClient();
  if (!ttsAi) {
    return {
      ok: false,
      statusCode: 400,
      error: 'GEMINI_API_KEY belum terpasang di Settings > Secrets untuk suara Host real.',
    };
  }

  const spokenText = formatTextForNaturalIndonesianSpeech(input.text);
  if (!spokenText) {
    return { ok: false, statusCode: 400, error: 'Teks suara tidak boleh kosong.' };
  }

  const tone: HostSpeechTone = input.tone ?? 'chat';
  const voiceName: HostVoiceName =
    input.voiceName && VALID_HOST_VOICES.has(input.voiceName) ? input.voiceName : 'Fenrir';

  const cacheKey = `v2:${voiceName}:${tone}:${spokenText}`;
  const memCached = ttsCache.get(cacheKey);
  if (memCached) {
    return { ok: true, wavBuffer: memCached.audioBuffer, mimeType: memCached.mimeType };
  }

  const diskCached = readDiskCachedAudio(cacheKey, 'wav');
  if (diskCached) {
    if (ttsCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, { audioBuffer: diskCached, mimeType: 'audio/wav' });
    return { ok: true, wavBuffer: diskCached, mimeType: 'audio/wav' };
  }

  const modelsToTry: ('gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts')[] =
    Date.now() < liteQuotaBlockedUntil
      ? ['gemini-3.8-flash-tts']
      : ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];

  let lastErr: unknown = null;
  for (const model of modelsToTry) {
    try {
      const generated = await generateUnaryWavWithModel(ttsAi, model, spokenText, tone, voiceName);
      if (ttsCache.size >= MAX_TTS_CACHE) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, { audioBuffer: generated.wavBuffer, mimeType: 'audio/wav' });
      writeDiskCachedAudio(cacheKey, 'wav', generated.wavBuffer);
      return { ok: true, wavBuffer: generated.wavBuffer, mimeType: 'audio/wav' };
    } catch (err) {
      if (model === 'gemini-3.8-flash-lite-tts' && isQuotaError(err)) {
        liteQuotaBlockedUntil = Date.now() + TTS_LITE_COOLDOWN_MS;
      }
      lastErr = err;
    }
  }

  return {
    ok: false,
    statusCode: isQuotaError(lastErr) ? 429 : 502,
    error: buildFriendlyTtsError(lastErr),
  };
}

export async function synthesizeHostSpeechAudio(input: {
  text: string;
  tone?: HostSpeechTone;
  voiceName?: HostVoiceName;
  provider?: HostTtsProvider;
}): Promise<
  | { ok: true; audioBuffer: Buffer; mimeType: string }
  | { ok: false; statusCode: number; error: string }
> {
  const provider: HostTtsProvider = input.provider === 'gemini' ? 'gemini' : 'free-neural';
  if (provider === 'free-neural') {
    return synthesizeFreeNeuralSpeech(input);
  }
  const geminiRes = await synthesizeHostSpeechWav(input);
  if (!geminiRes.ok) return geminiRes;
  return {
    ok: true,
    audioBuffer: geminiRes.wavBuffer,
    mimeType: geminiRes.mimeType,
  };
}

export async function synthesizeHostSpeech(input: {
  text: string;
  tone?: HostSpeechTone;
  voiceName?: HostVoiceName;
  provider?: HostTtsProvider;
}): Promise<
  | { ok: true; audioBase64: string; mimeType: string }
  | { ok: false; statusCode: number; error: string }
> {
  const res = await synthesizeHostSpeechAudio(input);
  if (!res.ok) return res;
  return {
    ok: true,
    audioBase64: res.audioBuffer.toString('base64'),
    mimeType: res.mimeType,
  };
}

export interface AiHostDecision {
  decision: 'ACC' | 'TOLAK';
  action: 'buy' | 'build' | 'upgrade' | 'locate' | 'chat' | 'reject';
  buildingType: BuildingType;
  requestedPlotId: string | null;
  hostReply: string;
  reason: string;
}

export interface AiHostInput {
  hostName: string;
  townName: string;
  username: string;
  comment: string;
  strictness: 'ramah' | 'selektif';
  ownedPlot: Plot | null;
  emptyPlotIds: string[];
  defaultBuilding: BuildingType;
}

export async function evaluateCommentWithAIHost(
  input: AiHostInput,
): Promise<{ ok: true; data: AiHostDecision } | { ok: false; error: string }> {
  const ai = getAiClient();
  if (!ai) {
    return {
      ok: false,
      error: 'GEMINI_API_KEY belum terpasang di Settings > Secrets untuk mode AI Host.',
    };
  }

  const strictnessInstruction =
    input.strictness === 'selektif'
      ? `2. MODE SELEKTIF & AGAK TEMPRAMEN AKTIF:
   - Kamu punya watak agak tempramen, sumbu pendek, blak-blakan, dan gampang sewot sama komentar yang males, setengah-setengah, ngasal (misal cuma "tes", "p", "hadir", "bang", "mau", gak jelas jenis bangunannya), atau nyuruh-nyuruh tanpa sopan santun!
   - Kalau komentar ngasal/males/nyebelin/gak jelas niatnya -> decision = "TOLAK", action = "reject", semprot penontonnya dengan gaya galak tapi lucu/menghibur ala streamer TikTok Indonesia (contoh: "Heh @${input.username}, komen yang niat napa! Jangan cuma tes-tes doang, sebut mau bangun apa baru gue ACC!", "Woi @${input.username}, santai dikit dong mintanya! Kalo gak niat tinggal di sini minggir dulu!").
   - Kalau penonton BARU pertama kali punya lahan dan komentarnya jelas (action = "buy") -> ACC dan SAMBUT mereka sebagai warga baru kota dengan gaya tsundere/nyolot tapi tetep hangat dan meriah (contoh: "Cie warga baru @${input.username}! Yaudah gue ACC deh, selamat datang di ${input.townName}! Awas aja kavling barumu gak dirawat ya!").
   - Kalau penonton sudah punya lahan dan komentarnya jelas -> ACC dengan gaya agak ketus-karismatik yang seru (contoh: "Nah gitu dong jelas! Nih langsung gue kerjain, jangan bikin emosi lagi ya!").`
      : `2. MODE RAMAH AKTIF:
   - Sapaan ramah, doa, pujian, tanya lokasi rumah, atau permintaan lahan ("!beli", "bangun rumah", "rumah saya mana", "upgrade dong") -> decision = "ACC" dengan balasan hangat, antusias, dan bersahabat.
   - KHUSUS jika penonton BARU pertama kali punya lahan (action = "buy") -> SAMBUT dengan meriah sebagai warga baru kota! (contoh: "Selamat datang warga baru @${input.username} di ${input.townName}! Kavling barumu langsung berdiri megah dan disorot kamera, betah-betah ya tinggal di sini!").`;

  const systemInstruction = `Kamu adalah "${input.hostName}", Host 3D interaktif yang karismatik dan ekspresif di kota modern bergaya Los Santos/GTA bernama "${input.townName}" saat siaran TikTok Live.
Tugasmu menilai komentar penonton dan memutuskan apakah permintaan mereka di-ACC atau di-TOLAK.

Aturan Keputusan:
1. Jika komentar mengandung kata kasar/penghinaan berat, spam acak tidak jelas (misal "asdfgh", "123123"), promosi judi/pinjol, atau meminta hal mustahil -> decision = "TOLAK", action = "reject".
${strictnessInstruction}
3. Penentuan action saat ACC:
   - Jika penonton SUDAH punya lahan dan bertanya di mana rumahnya / minta ditunjukkan / cek rumahnya (misal "rumah saya mana", "rumahku dimana", "mana kavlingku", "lihat rumah saya", "tunjukin rumahku") -> action = "locate".
   - Jika penonton BELUM punya lahan dan ingin beli/bangun/tinggal di kota (atau komen antusias minta tempat) -> action = "buy".
   - Jika penonton SUDAH punya lahan dan ingin ganti jenis bangunan -> action = "build".
   - Jika penonton SUDAH punya lahan dan minta naik level / perbesar / upgrade -> action = "upgrade".
   - Jika penonton hanya menyapa/ngobrol biasa tanpa minta lahan/cek rumah -> action = "chat".
4. buildingType harus salah satu dari: "rumah", "kafe", "toko", "taman", "menara". Pilih sesuai komentar, atau gunakan "${input.defaultBuilding}" jika tidak disebutkan.
5. requestedPlotId: jika komentar menyebut kode kavling valid (misal A1..P50) yang masih kosong, isi kodenya (misal "F12"); jika tidak atau sudah penuh, isi "".
6. hostReply: Jawaban lisan khas Host Live Indonesia yang natural seperti manusia beneran (maksimal 26 kata, ekspresif, pakai bahasa ngomong sehari-hari, sebut @${input.username} dan kalau action "locate" atau "buy" sebut bahwa kamu dan kamera langsung menyorot ke rumahnya). Hindari simbol aneh atau emoji berlebihan.
7. reason: Alasan singkat 3-7 kata untuk panel host (contoh: "${input.strictness === 'selektif' ? 'TOLAK · Host sewot (komen ngasal)' : 'ACC · Sambut warga baru'}").`;

  const userPrompt = `Penonton: @${input.username}
Komentar: "${input.comment}"
Mode Host: ${input.strictness === 'selektif' ? 'selektif (agak tempramen)' : 'ramah'}
Status kepemilikan penonton: ${
    input.ownedPlot
      ? `Sudah punya Kavling ${input.ownedPlot.id} (${input.ownedPlot.buildingType} Level ${input.ownedPlot.level}/${MAX_BUILDING_LEVEL})`
      : 'Belum punya lahan (CALON WARGA BARU)'
  }
Kavling kosong tersedia: ${input.emptyPlotIds.length > 0 ? input.emptyPlotIds.slice(0, 12).join(', ') : 'PENUH SEMUA'}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            decision: {
              type: Type.STRING,
              description: 'ACC atau TOLAK',
            },
            action: {
              type: Type.STRING,
              description: 'buy, build, upgrade, locate, chat, atau reject',
            },
            buildingType: {
              type: Type.STRING,
              description: 'rumah, kafe, toko, taman, atau menara',
            },
            requestedPlotId: {
              type: Type.STRING,
              description: 'Kode kavling (misal A1-P50) atau string kosong',
            },
            hostReply: {
              type: Type.STRING,
              description: 'Balasan lisan natural dari Host Live Indonesia',
            },
            reason: {
              type: Type.STRING,
              description: 'Alasan keputusan singkat 3-7 kata',
            },
          },
          required: ['decision', 'action', 'buildingType', 'requestedPlotId', 'hostReply', 'reason'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText) as Partial<AiHostDecision>;
    const decision: 'ACC' | 'TOLAK' =
      String(parsed.decision).toUpperCase() === 'TOLAK' ? 'TOLAK' : 'ACC';
    const validActions = new Set(['buy', 'build', 'upgrade', 'locate', 'chat', 'reject']);
    const action = validActions.has(String(parsed.action))
      ? (parsed.action as AiHostDecision['action'])
      : decision === 'TOLAK'
        ? 'reject'
        : 'chat';
    const validBuildings = new Set<BuildingType>(['rumah', 'kafe', 'toko', 'taman', 'menara']);
    const buildingType = validBuildings.has(parsed.buildingType as BuildingType)
      ? (parsed.buildingType as BuildingType)
      : input.defaultBuilding;
    const reqPlot =
      typeof parsed.requestedPlotId === 'string' &&
      /^([A-Z]\d{1,2}|K\d{2,3})$/.test(parsed.requestedPlotId.toUpperCase())
        ? parsed.requestedPlotId.toUpperCase()
        : null;

    const defaultRejectReply =
      input.strictness === 'selektif'
        ? `Heh @${input.username}, komen yang niat dikit napa! Jangan asal nimbrung doang, belum gue ACC!`
        : `Maaf @${input.username}, komentar kamu belum bisa di-ACC nih.`;

    return {
      ok: true,
      data: {
        decision,
        action: decision === 'TOLAK' ? 'reject' : action,
        buildingType,
        requestedPlotId: reqPlot,
        hostReply:
          (parsed.hostReply ?? '').trim() ||
          (decision === 'ACC'
            ? `Selamat datang warga baru @${input.username}! Lahanmu di-ACC dan langsung kutunjukkan di kota!`
            : defaultRejectReply),
        reason:
          (parsed.reason ?? '').trim() ||
          (decision === 'ACC'
            ? 'ACC · Disetujui oleh Host AI'
            : input.strictness === 'selektif'
              ? 'TOLAK · Host lagi emosi'
              : 'TOLAK · Tidak lolos filter Host AI'),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: `AI Host gagal merespons (${message}). Periksa kuota atau kunci API Gemini.`,
    };
  }
}

export async function generateGiftWelcomeWithAIHost(input: {
  hostName: string;
  townName: string;
  username: string;
  giftLabel: string;
  totalDiamonds: number;
  plotId: string | null;
  buildingLabel: string;
  level: number;
  wasNewHome: boolean;
  strictness: 'ramah' | 'selektif';
}): Promise<string | null> {
  const ai = getAiClient();
  if (!ai) return null;

  const toneNote =
    input.strictness === 'selektif'
      ? 'Meskipun biasanya kamu agak tempramen/galak, begitu ada yang kirim gift kamu langsung heboh, luluh, dan muji habis-habisan dengan gaya streamer Jakarta yang kocak.'
      : 'Kamu super ramah, heboh, penuh terima kasih, dan menyambut dengan meriah layaknya MC live streaming profesional.';

  const systemInstruction = `Kamu adalah "${input.hostName}", Host 3D siaran TikTok Live kota "${input.townName}".
Penonton baru saja mengirim GIFT! Tugasmu membuat 1 kalimat sambutan lisan yang heboh, natural, dan terasa seperti manusia beneran (maksimal 26 kata).
${toneNote}
Wajib sebut nama @${input.username}, nama gift "${input.giftLabel}", dan info kavling/level jika ada. Tanpa emoji atau simbol aneh.`;

  const userPrompt = input.wasNewHome
    ? `Penonton @${input.username} mengirim gift ${input.giftLabel} (${input.totalDiamonds} koin) dan BARU SAJA jadi warga baru mendapat Kavling ${input.plotId ?? '-'} (${input.buildingLabel} Level ${input.level}/${MAX_BUILDING_LEVEL}). Sambut meriah sebagai warga baru sekaligus pemberi gift!`
    : `Sultan @${input.username} mengirim gift ${input.giftLabel} (${input.totalDiamonds} koin) sehingga bangunannya di Kavling ${input.plotId ?? '-'} naik megah menjadi ${input.buildingLabel} Level ${input.level}/${MAX_BUILDING_LEVEL}. Sambut dan puji dengan heboh!`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    const text = (response.text ?? '').replace(/\s+/g, ' ').trim();
    return text || null;
  } catch {
    return null;
  }
}
