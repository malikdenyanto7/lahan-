import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { GameEngine } from './server/gameEngine.ts';
import {
  synthesizeHostSpeech,
  synthesizeHostSpeechAudio,
  type HostSpeechTone,
} from './server/aiHost.ts';
import type {
  GameRules,
  HostTtsProvider,
  HostVoiceName,
  IncomingCommentPayload,
  IncomingGiftPayload,
  ServerWsMessage,
  TikTokConnectionStatus,
} from './src/types/game.ts';

const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '1mb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  try {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  } catch {
    socket.destroy();
  }
});
const gameEngine = new GameEngine();

let activeTikTokConnection: TikTokLiveConnection | null = null;
const processedChatIds = new Set<string>();

function broadcast(message: ServerWsMessage): void {
  const serialized = JSON.stringify(message);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  }
}

function broadcastTikTokStatus(patch: Partial<TikTokConnectionStatus>): void {
  const status = gameEngine.setTikTokStatus(patch);
  broadcast({ type: 'tiktok:status', payload: status });
}

async function disconnectTikTok(): Promise<void> {
  if (activeTikTokConnection) {
    try {
      await activeTikTokConnection.disconnect();
    } catch {
      // Ignore cleanup error
    }
    activeTikTokConnection = null;
  }
  broadcastTikTokStatus({
    status: 'disconnected',
    targetUsername: null,
    viewerCount: 0,
    roomId: null,
    errorMessage: null,
    connectedAt: null,
  });
}

async function handleCommentAndBroadcast(payload: IncomingCommentPayload) {
  const result = await gameEngine.processCommentWithAI(payload, (host) => {
    broadcast({ type: 'host:status', payload: host });
  });
  if (!result) return null;
  if ('error' in result) {
    return result;
  }
  broadcast({ type: 'event:new', payload: result });
  return result;
}

async function handleGiftAndBroadcast(payload: IncomingGiftPayload) {
  const result = await gameEngine.processGiftWithAI(payload, (host) => {
    broadcast({ type: 'host:status', payload: host });
  });
  broadcast({ type: 'event:new', payload: result });
  return result;
}

wss.on('connection', (ws) => {
  const initMsg: ServerWsMessage = {
    type: 'state:init',
    payload: gameEngine.getSnapshot(),
  };
  ws.send(JSON.stringify(initMsg));
});

app.get('/api/state', (_req, res) => {
  res.json(gameEngine.getSnapshot());
});

// Manual comment test / AI Host trigger
app.post('/api/comments', async (req, res) => {
  const { username, nickname, comment, avatarUrl } = req.body ?? {};
  if (typeof username !== 'string' || typeof comment !== 'string' || !comment.trim()) {
    res.status(400).json({ error: 'Nama akun dan komentar wajib diisi.' });
    return;
  }
  const result = await handleCommentAndBroadcast({
    username,
    nickname: typeof nickname === 'string' ? nickname : undefined,
    avatarUrl: typeof avatarUrl === 'string' ? avatarUrl : undefined,
    comment,
    source: 'test',
  });
  if (result && 'error' in result) {
    res.status(502).json({ error: result.error });
    return;
  }
  res.json({ ok: true, result });
});

// Synthesize real human Host Live speech (JSON base64 audio)
app.post('/api/tts', async (req, res) => {
  const { text, tone, voiceName, provider } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Teks suara wajib diisi.' });
    return;
  }
  const rules = gameEngine.getSnapshot().rules;
  const result = await synthesizeHostSpeech({
    text,
    tone: typeof tone === 'string' ? (tone as HostSpeechTone) : undefined,
    voiceName:
      typeof voiceName === 'string' ? (voiceName as HostVoiceName) : rules.hostVoiceName,
    provider:
      provider === 'gemini' || provider === 'free-neural'
        ? (provider as HostTtsProvider)
        : rules.ttsProvider ?? 'free-neural',
  });
  if (!result.ok) {
    res.status(result.statusCode).json({ error: result.error });
    return;
  }
  res.json({
    ok: true,
    audioBase64: result.audioBase64,
    mimeType: result.mimeType,
  });
});

// Direct binary audio TTS endpoint (MP3 for free-neural or WAV for gemini)
app.post('/api/tts/wav', async (req, res) => {
  const { text, tone, voiceName, provider } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Teks suara wajib diisi.' });
    return;
  }

  const rules = gameEngine.getSnapshot().rules;
  const result = await synthesizeHostSpeechAudio({
    text,
    tone: typeof tone === 'string' ? (tone as HostSpeechTone) : undefined,
    voiceName:
      typeof voiceName === 'string' ? (voiceName as HostVoiceName) : rules.hostVoiceName,
    provider:
      provider === 'gemini' || provider === 'free-neural'
        ? (provider as HostTtsProvider)
        : rules.ttsProvider ?? 'free-neural',
  });

  if (!result.ok) {
    res.status(result.statusCode).json({ error: result.error });
    return;
  }

  res.setHeader('Content-Type', result.mimeType);
  res.setHeader('Content-Length', String(result.audioBuffer.length));
  res.setHeader('Cache-Control', 'no-store');
  res.send(result.audioBuffer);
});

// Gift test endpoint (grant home if none, or upgrade up to Lv.99!)
app.post('/api/gifts', async (req, res) => {
  const { username, nickname, giftName, repeatCount, diamondCount } = req.body ?? {};
  if (typeof username !== 'string' || !username.trim()) {
    res.status(400).json({ error: 'Nama akun pengirim gift wajib diisi.' });
    return;
  }
  const result = await handleGiftAndBroadcast({
    username,
    nickname: typeof nickname === 'string' ? nickname : undefined,
    giftName: typeof giftName === 'string' && giftName.trim() ? giftName.trim() : 'Mawar',
    repeatCount: Number.isFinite(Number(repeatCount)) ? Number(repeatCount) : 1,
    diamondCount: Number.isFinite(Number(diamondCount)) ? Number(diamondCount) : 5,
    source: 'test',
  });
  res.json({ ok: true, result });
});

// External Webhook endpoint (for TikFinity / local PC connector)
app.post('/api/tiktok/event', async (req, res) => {
  const body = req.body ?? {};
  const eventType = String(body.type ?? 'chat').toLowerCase();
  const username = String(body.username ?? body.uniqueId ?? '').trim();
  const nickname = typeof body.nickname === 'string' ? body.nickname : undefined;
  const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined;

  if (!username) {
    res.status(400).json({ error: 'Field username / uniqueId wajib dikirim.' });
    return;
  }

  if (eventType === 'gift') {
    const giftName = String(body.giftName ?? 'Mawar');
    const repeatCount = Number(body.repeatCount ?? 1);
    const diamondCount = Number(body.diamondCount ?? 5);
    const result = await handleGiftAndBroadcast({
      username,
      nickname,
      avatarUrl,
      giftName,
      repeatCount: Number.isFinite(repeatCount) ? repeatCount : 1,
      diamondCount: Number.isFinite(diamondCount) ? diamondCount : 5,
      source: 'webhook',
    });
    res.json({ ok: true, result });
    return;
  }

  const comment = String(body.comment ?? body.message ?? '').trim();
  if (!comment) {
    res.status(400).json({ error: 'Field comment / message wajib diisi untuk event chat.' });
    return;
  }

  const result = await handleCommentAndBroadcast({
    username,
    nickname,
    avatarUrl,
    comment,
    source: 'webhook',
  });
  if (result && 'error' in result) {
    res.status(502).json({ error: result.error });
    return;
  }
  res.json({ ok: true, result });
});

// Connect directly to a TikTok Live room via tiktok-live-connector
app.post('/api/tiktok/connect', async (req, res) => {
  const rawUsername = String(req.body?.username ?? '').trim().replace(/^@+/, '');
  if (!rawUsername) {
    res.status(400).json({ error: 'Masukkan username TikTok tanpa spasi.' });
    return;
  }

  await disconnectTikTok();
  broadcastTikTokStatus({
    status: 'connecting',
    targetUsername: rawUsername,
    errorMessage: null,
    viewerCount: 0,
    roomId: null,
  });

  try {
    const connection = new TikTokLiveConnection(rawUsername, {
      processInitialData: false,
      fetchRoomInfoOnConnect: true,
    });
    activeTikTokConnection = connection;

    connection.on(WebcastEvent.CHAT, (data) => {
      const username = data.user?.displayId || data.user?.nickname || 'penonton';
      const comment = data.content || '';
      const msgId = data.common?.msgId
        ? String(data.common.msgId)
        : `${Date.now()}-${username}-${comment}`;
      if (processedChatIds.has(msgId)) return;
      processedChatIds.add(msgId);
      if (processedChatIds.size > 500) {
        const first = processedChatIds.values().next().value;
        if (first) processedChatIds.delete(first);
      }

      void handleCommentAndBroadcast({
        username,
        nickname: data.user?.nickname,
        avatarUrl: data.user?.avatarThumb?.urlList?.[0],
        comment,
        source: 'tiktok',
      });
    });

    connection.on(WebcastEvent.GIFT, (data) => {
      if (data.gift?.type === 1 && !data.repeatEnd) return;
      void handleGiftAndBroadcast({
        username: data.user?.displayId || data.user?.nickname || 'penonton',
        nickname: data.user?.nickname,
        avatarUrl: data.user?.avatarThumb?.urlList?.[0],
        giftName: data.gift?.name || 'Gift TikTok',
        repeatCount: data.repeatCount || 1,
        diamondCount: data.gift?.diamondCount || 1,
        source: 'tiktok',
      });
    });

    connection.on(WebcastEvent.ROOM_USER, (data) => {
      const viewerCount = Number(data.total ?? data.totalUser ?? 0);
      if (Number.isFinite(viewerCount)) {
        broadcastTikTokStatus({ viewerCount });
      }
    });

    connection.on(ControlEvent.DISCONNECTED, (ev) => {
      if (activeTikTokConnection === connection) {
        activeTikTokConnection = null;
        broadcastTikTokStatus({
          status: 'disconnected',
          errorMessage: ev?.reason || 'Koneksi TikTok Live terputus.',
        });
      }
    });

    connection.on(ControlEvent.ERROR, (err) => {
      const msg = err instanceof Error ? err.message : String(err?.info ?? err ?? 'Gagal terhubung ke TikTok Live');
      broadcastTikTokStatus({
        status: 'error',
        errorMessage: msg,
      });
    });

    const state = await connection.connect();
    broadcastTikTokStatus({
      status: 'connected',
      targetUsername: rawUsername,
      roomId: state.roomId ? String(state.roomId) : null,
      errorMessage: null,
      connectedAt: Date.now(),
    });

    res.json({ ok: true, status: gameEngine.getTikTokStatus() });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    let friendly = rawMsg;
    if (rawMsg.toLowerCase().includes('offline') || rawMsg.toLowerCase().includes('not live')) {
      friendly = `Akun @${rawUsername} sedang tidak Live saat ini. Pastikan siaran langsung sudah dimulai, atau gunakan Mode Uji Coba / Webhook.`;
    } else if (rawMsg.toLowerCase().includes('sign') || rawMsg.toLowerCase().includes('rate') || rawMsg.toLowerCase().includes('403')) {
      friendly = `Server TikTok membatasi koneksi langsung dari cloud (${rawMsg}). Gunakan Mode Uji Coba atau kirim komentar via Webhook dari PC Anda.`;
    }
    activeTikTokConnection = null;
    const status = gameEngine.setTikTokStatus({
      status: 'error',
      targetUsername: rawUsername,
      errorMessage: friendly,
    });
    broadcast({ type: 'tiktok:status', payload: status });
    res.status(400).json({ error: friendly, status });
  }
});

app.post('/api/tiktok/disconnect', async (_req, res) => {
  await disconnectTikTok();
  res.json({ ok: true, status: gameEngine.getTikTokStatus() });
});

app.patch('/api/rules', (req, res) => {
  const patch = req.body as Partial<GameRules>;
  const snapshot = gameEngine.updateRules(patch);
  broadcast({ type: 'state:update', payload: snapshot });
  res.json({ ok: true, snapshot });
});

app.patch('/api/town', (req, res) => {
  const { townName, hostName } = req.body ?? {};
  let snapshot = gameEngine.getSnapshot();
  if (typeof townName === 'string' && townName.trim()) {
    snapshot = gameEngine.updateTownName(townName);
  }
  if (typeof hostName === 'string' && hostName.trim()) {
    snapshot = gameEngine.updateHostName(hostName);
  }
  broadcast({ type: 'state:update', payload: snapshot });
  res.json({ ok: true, snapshot });
});

app.post('/api/plots/:plotId/upgrade', (req, res) => {
  const rawSteps = Number(req.body?.steps ?? 1);
  const steps = Number.isFinite(rawSteps) && rawSteps >= 1 ? rawSteps : 1;
  const snapshot = gameEngine.upgradePlotManual(req.params.plotId.toUpperCase(), steps);
  broadcast({ type: 'state:update', payload: snapshot });
  res.json({ ok: true, snapshot });
});

app.delete('/api/plots/:plotId', (req, res) => {
  const snapshot = gameEngine.resetPlot(req.params.plotId.toUpperCase());
  broadcast({ type: 'state:update', payload: snapshot });
  res.json({ ok: true, snapshot });
});

app.post('/api/town/reset', (_req, res) => {
  const snapshot = gameEngine.resetTown();
  broadcast({ type: 'state:update', payload: snapshot });
  res.json({ ok: true, snapshot });
});

async function startServer(): Promise<void> {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server,
          path: '/vite-hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`LahanLive server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LahanLive server:', err);
  process.exit(1);
});
