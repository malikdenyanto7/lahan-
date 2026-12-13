import { useEffect, useRef, useState, useCallback } from 'react';
import {
  type GameRules,
  type GameStateSnapshot,
  type LiveFeedEvent,
  type Plot,
  type ServerWsMessage,
  type Villager,
} from './types/game';
import { LandBoard3D } from './components/LandBoard3D';
import { LiveFeedPanel } from './components/LiveFeedPanel';
import { RulesPanel } from './components/RulesPanel';
import { TikTokModal } from './components/TikTokModal';
import { PlotDetailModal } from './components/PlotDetailModal';
import {
  playGameSound,
  speakAutoReply,
  stopHostSpeech,
  type HostSpeechTone,
} from './utils/soundFx';

type ActiveTab = 'map' | 'rules';

export default function App() {
  const [snapshot, setSnapshot] = useState<GameStateSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [isStageMode, setIsStageMode] = useState(false);
  const [isTikTokModalOpen, setIsTikTokModalOpen] = useState(false);
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [syncedHostState, setSyncedHostState] = useState<GameStateSnapshot['host'] | null>(null);
  const [syncedLatestEvent, setSyncedLatestEvent] = useState<LiveFeedEvent | null>(null);

  const soundRef = useRef(soundEnabled);
  const ttsRef = useRef(ttsEnabled);
  const voiceNameRef = useRef(snapshot?.rules.hostVoiceName ?? 'Fenrir');
  const ttsProviderRef = useRef(snapshot?.rules.ttsProvider ?? 'free-neural');
  const strictnessRef = useRef(snapshot?.rules.aiStrictness ?? 'ramah');
  const speakerTimerRef = useRef<number | null>(null);
  const speechFallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    ttsRef.current = ttsEnabled;
    if (!ttsEnabled) {
      stopHostSpeech();
      setSyncedHostState(null);
      setSyncedLatestEvent(null);
      return;
    }
    setTtsError(null);
  }, [ttsEnabled]);

  useEffect(() => {
    if (snapshot?.rules.hostVoiceName) {
      voiceNameRef.current = snapshot.rules.hostVoiceName;
    }
    if (snapshot?.rules.ttsProvider) {
      ttsProviderRef.current = snapshot.rules.ttsProvider;
    }
    if (snapshot?.rules.aiStrictness) {
      strictnessRef.current = snapshot.rules.aiStrictness;
    }
  }, [snapshot?.rules.hostVoiceName, snapshot?.rules.ttsProvider, snapshot?.rules.aiStrictness]);

  useEffect(() => {
    if (!isStageMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsStageMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isStageMode]);

  const highlightSpeaker = useCallback((username: string) => {
    const id = username.toLowerCase();
    setActiveSpeakerId(id);
    if (speakerTimerRef.current !== null) {
      window.clearTimeout(speakerTimerRef.current);
    }
    speakerTimerRef.current = window.setTimeout(() => {
      setActiveSpeakerId((prev) => (prev === id ? null : prev));
    }, 6500);
  }, []);

  const handleIncomingEvent = useCallback(
    (event: LiveFeedEvent, nextHost?: GameStateSnapshot['host']) => {
      if (event.decision !== 'TOLAK') {
        highlightSpeaker(event.username);
      }
      if (soundRef.current) {
        playGameSound(event.type);
      }
      if (ttsRef.current && event.autoReply) {
        const isTemper = strictnessRef.current === 'selektif';
        let tone: HostSpeechTone = 'chat';
        if (event.decision === 'TOLAK') {
          tone = isTemper ? 'temperamen' : 'reject';
        } else if (event.type === 'buy' || event.type === 'upgrade' || event.type === 'gift') {
          tone = 'celebrate';
        } else if (event.type === 'locate' || event.type === 'build') {
          tone = isTemper ? 'temperamen' : 'acc';
        } else if (isTemper) {
          tone = 'temperamen';
        }

        if (nextHost) {
          setSyncedHostState({
            ...nextHost,
            status: 'thinking',
            lastReply: `${nextHost.hostName} bersiap bicara ke @${event.username}...`,
            updatedAt: Date.now(),
          });
        }
        if (speechFallbackTimerRef.current !== null) {
          window.clearTimeout(speechFallbackTimerRef.current);
        }
        let revealed = false;
        const revealReply = () => {
          if (revealed) return;
          revealed = true;
          if (speechFallbackTimerRef.current !== null) {
            window.clearTimeout(speechFallbackTimerRef.current);
            speechFallbackTimerRef.current = null;
          }
          setSyncedLatestEvent(event);
          if (nextHost) {
            setSyncedHostState({ ...nextHost, updatedAt: Date.now() });
          } else {
            setSyncedHostState(null);
          }
        };
        speechFallbackTimerRef.current = window.setTimeout(revealReply, 5500);

        void speakAutoReply(event.autoReply, {
          interrupt: true,
          tone,
          voiceName: voiceNameRef.current,
          provider: ttsProviderRef.current,
          onPlayStart: revealReply,
        }).then((res) => {
          if (!res.ok && res.error) {
            setTtsError(res.error);
            if (res.isQuotaError) {
              setTtsEnabled(false);
            }
          } else if (res.ok) {
            setTtsError(null);
          }
        });
      } else {
        setSyncedHostState(null);
        setSyncedLatestEvent(null);
      }
    },
    [highlightSpeaker],
  );

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    fetch('/api/state')
      .then((res) => {
        if (!res.ok) throw new Error('Gagal memuat data kota');
        return res.json() as Promise<GameStateSnapshot>;
      })
      .then((data) => {
        if (!disposed) {
          setSnapshot(data);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (!disposed) {
          setLoadError('Gagal terhubung ke server permainan.');
        }
      });

    function connectWs() {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
      ws = socket;

      socket.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data) as ServerWsMessage;
          if (parsed.type === 'state:init' || parsed.type === 'state:update') {
            setSnapshot(parsed.payload);
            setLoadError(null);
          } else if (parsed.type === 'host:status') {
            setSyncedHostState(null);
            setSnapshot((prev) => (prev ? { ...prev, host: parsed.payload } : prev));
          } else if (parsed.type === 'event:new') {
            setSnapshot(parsed.payload.snapshot);
            handleIncomingEvent(parsed.payload.event, parsed.payload.snapshot.host);
          } else if (parsed.type === 'tiktok:status') {
            setSnapshot((prev) => (prev ? { ...prev, tiktok: parsed.payload } : prev));
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      socket.onclose = () => {
        if (!disposed) {
          reconnectTimer = window.setTimeout(connectWs, 2000);
        }
      };
    }

    connectWs();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (speakerTimerRef.current !== null) window.clearTimeout(speakerTimerRef.current);
      if (speechFallbackTimerRef.current !== null) window.clearTimeout(speechFallbackTimerRef.current);
      ws?.close();
    };
  }, [handleIncomingEvent]);

  async function handleSendTestComment(
    username: string,
    comment: string,
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, comment }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data?.error ?? 'Gagal memproses komentar.' };
    }
    if (data?.result?.snapshot) {
      setSnapshot(data.result.snapshot);
    }
    return { ok: true };
  }

  async function handleSendTestGift(
    username: string,
    giftName: string,
    diamondCount: number,
  ) {
    const res = await fetch('/api/gifts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, giftName, repeatCount: 1, diamondCount }),
    });
    const data = await res.json();
    if (res.ok && data?.result?.snapshot) {
      setSnapshot(data.result.snapshot);
    }
  }

  async function handleConnectTikTok(username: string): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch('/api/tiktok/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (data?.status) {
        setSnapshot((prev) => (prev ? { ...prev, tiktok: data.status } : prev));
      }
      return { ok: false, error: data?.error ?? 'Gagal menghubungkan ke TikTok Live.' };
    }
    if (data?.status) {
      setSnapshot((prev) => (prev ? { ...prev, tiktok: data.status } : prev));
    }
    return { ok: true };
  }

  async function handleDisconnectTikTok() {
    const res = await fetch('/api/tiktok/disconnect', { method: 'POST' });
    const data = await res.json();
    if (data?.status) {
      setSnapshot((prev) => (prev ? { ...prev, tiktok: data.status } : prev));
    }
  }

  async function handleSaveRules(patch: Partial<GameRules>) {
    const res = await fetch('/api/rules', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (data?.snapshot) setSnapshot(data.snapshot);
  }

  async function handleSaveTownAndHost(townName: string, hostName: string) {
    const res = await fetch('/api/town', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ townName, hostName }),
    });
    const data = await res.json();
    if (data?.snapshot) setSnapshot(data.snapshot);
  }

  async function handleResetTown() {
    const res = await fetch('/api/town/reset', { method: 'POST' });
    const data = await res.json();
    if (data?.snapshot) {
      setSnapshot(data.snapshot);
      setActiveSpeakerId(null);
      setSelectedPlotId(null);
    }
  }

  async function handleManualUpgrade(plotId: string, steps = 1) {
    const res = await fetch(`/api/plots/${plotId}/upgrade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ steps }),
    });
    const data = await res.json();
    if (data?.snapshot) setSnapshot(data.snapshot);
  }

  async function handleManualResetPlot(plotId: string) {
    const res = await fetch(`/api/plots/${plotId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data?.snapshot) setSnapshot(data.snapshot);
  }

  function handleSelectPlot(plot: Plot) {
    setSelectedPlotId(plot.id);
  }

  function handleSelectVillager(villager: Villager) {
    highlightSpeaker(villager.username);
    if (villager.plotId) {
      setSelectedPlotId(villager.plotId);
    }
  }

  const handleHostTourSpeak = useCallback((text: string, onReadyToShowBubble: () => void) => {
    if (ttsRef.current) {
      const isTemper = strictnessRef.current === 'selektif';
      let shown = false;
      const showOnce = () => {
        if (shown) return;
        shown = true;
        onReadyToShowBubble();
      };
      const timer = window.setTimeout(showOnce, 5500);
      void speakAutoReply(text, {
        interrupt: false,
        tone: isTemper ? 'temperamen' : 'tour',
        voiceName: voiceNameRef.current,
        provider: ttsProviderRef.current,
        onPlayStart: () => {
          window.clearTimeout(timer);
          showOnce();
        },
      }).then((res) => {
        if (!res.ok && res.error) {
          window.clearTimeout(timer);
          showOnce();
          setTtsError(res.error);
          if (res.isQuotaError) {
            setTtsEnabled(false);
          }
        }
      });
    } else {
      onReadyToShowBubble();
    }
  }, []);

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#0E1715] text-white flex flex-col">
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-2">
            <h1 className="font-display text-2xl font-bold">LahanLive</h1>
            <p className="text-sm text-slate-400">
              {loadError ?? 'Memuat dunia kota 3D interaktif...'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const selectedPlot = selectedPlotId
    ? snapshot.plots.find((p) => p.id === selectedPlotId) ?? null
    : null;
  const selectedPlotOwner = selectedPlot?.ownerUsername
    ? snapshot.villagers.find(
        (v) => v.id === selectedPlot.ownerUsername?.toLowerCase(),
      ) ?? null
    : null;
  const latestEvent = (ttsEnabled ? syncedLatestEvent : null) ?? snapshot.feed[0] ?? null;
  const isConnected = snapshot.tiktok.status === 'connected';
  const displayedHost = syncedHostState ?? snapshot.host;

  if (isStageMode) {
    return (
      <div className="fixed inset-0 bg-[#0E1715] flex flex-col overflow-hidden">
        <div className="flex-1 w-full h-full flex flex-col">
          <LandBoard3D
            townName={snapshot.townName}
            plots={snapshot.plots}
            villagers={snapshot.villagers}
            host={displayedHost}
            latestEvent={latestEvent}
            activeSpeakerId={activeSpeakerId}
            selectedPlotId={selectedPlotId}
            isStageMode={true}
            aiStrictness={snapshot.rules.aiStrictness}
            ttsEnabled={ttsEnabled}
            onSelectPlot={handleSelectPlot}
            onSelectVillager={handleSelectVillager}
            onExitStageMode={() => setIsStageMode(false)}
            onHostTourSpeak={handleHostTourSpeak}
          />
        </div>
        <PlotDetailModal
          plot={selectedPlot}
          ownerVillager={selectedPlotOwner}
          onClose={() => setSelectedPlotId(null)}
          onManualUpgrade={handleManualUpgrade}
          onManualResetPlot={handleManualResetPlot}
          onTestBuyPlot={async (u, pid) => {
            await handleSendTestComment(u, `Bang saya mau beli kavling ${pid}`);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0E1715] text-[#F3F6F4] flex flex-col font-sans">
      <header className="border-b border-white/10 bg-[#111B18]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#peta"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('map');
            }}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            LahanLive
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'map'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Peta Kota 3D
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'rules'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Host AI & Aturan
            </button>
            <button
              type="button"
              onClick={() => setIsTikTokModalOpen(true)}
              className="py-1 border-b-2 border-transparent hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Koneksi TikTok
            </button>
            <button
              type="button"
              onClick={() => setIsStageMode(true)}
              className="py-1 border-b-2 border-transparent hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mode Layar Live
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() =>
                isConnected ? handleDisconnectTikTok() : setIsTikTokModalOpen(true)
              }
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isConnected
                  ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {isConnected ? `Live: @${snapshot.tiktok.targetUsername}` : 'Hubungkan Live'}
            </button>
          </div>
        </div>

        <div className="md:hidden border-t border-white/10 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-300">
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className={`whitespace-nowrap shrink-0 py-1 ${activeTab === 'map' ? 'text-amber-300' : ''}`}
          >
            Peta Kota 3D
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`whitespace-nowrap shrink-0 py-1 ${activeTab === 'rules' ? 'text-amber-300' : ''}`}
          >
            Host AI & Aturan
          </button>
          <button
            type="button"
            onClick={() => setIsTikTokModalOpen(true)}
            className="whitespace-nowrap shrink-0 py-1"
          >
            Koneksi TikTok
          </button>
          <button
            type="button"
            onClick={() => setIsStageMode(true)}
            className="whitespace-nowrap shrink-0 py-1"
          >
            Mode Layar Live
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {activeTab === 'map' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
              <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
                <span className="text-slate-200 font-medium">Ringkasan Kota</span>
                <span aria-hidden="true">·</span>
                <span>
                  Kavling:{' '}
                  <strong className="text-white font-mono">
                    {snapshot.stats.occupiedPlots}/{snapshot.stats.totalPlots}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  ACC Host:{' '}
                  <strong className="text-emerald-300 font-mono">
                    {snapshot.stats.aiApprovedCount}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Ditolak:{' '}
                  <strong className="text-rose-300 font-mono">
                    {snapshot.stats.aiRejectedCount}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Kas Kota:{' '}
                  <strong className="text-amber-300 font-mono">
                    {snapshot.stats.townTreasury.toLocaleString('id-ID')} koin
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  className="text-slate-300 hover:text-white underline-offset-4 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Suara: {soundEnabled ? 'Aktif' : 'Mati'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setTtsEnabled((v) => !v)}
                  className="text-slate-300 hover:text-white underline-offset-4 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Suara Host Real: {ttsEnabled ? 'Aktif' : 'Mati'}
                </button>
              </div>
            </div>

            {ttsError && (
              <div className="px-4 py-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-3">
                <span>{ttsError}</span>
                <button
                  type="button"
                  onClick={() => setTtsError(null)}
                  className="text-rose-300 hover:text-white underline shrink-0 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            )}

            <div className="flex flex-col lg:flex-row items-stretch gap-5">
              <div className="flex-1 min-w-0">
                <LandBoard3D
                  townName={snapshot.townName}
                  plots={snapshot.plots}
                  villagers={snapshot.villagers}
                  host={displayedHost}
                  latestEvent={latestEvent}
                  activeSpeakerId={activeSpeakerId}
                  selectedPlotId={selectedPlotId}
                  isStageMode={false}
                  aiStrictness={snapshot.rules.aiStrictness}
                  ttsEnabled={ttsEnabled}
                  onSelectPlot={handleSelectPlot}
                  onSelectVillager={handleSelectVillager}
                  onHostTourSpeak={handleHostTourSpeak}
                />
              </div>

              <LiveFeedPanel
                feed={snapshot.feed}
                host={snapshot.host}
                tiktok={snapshot.tiktok}
                aiEnabled={snapshot.rules.aiHostEnabled}
                onSendTestComment={handleSendTestComment}
                onSendTestGift={handleSendTestGift}
                onOpenTikTokModal={() => setIsTikTokModalOpen(true)}
              />
            </div>
          </>
        ) : (
          <RulesPanel
            townName={snapshot.townName}
            hostName={snapshot.host.hostName}
            rules={snapshot.rules}
            soundEnabled={soundEnabled}
            ttsEnabled={ttsEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onToggleTts={() => setTtsEnabled((v) => !v)}
            onSaveRules={handleSaveRules}
            onSaveTownAndHost={handleSaveTownAndHost}
            onResetTown={handleResetTown}
          />
        )}
      </main>

      <TikTokModal
        isOpen={isTikTokModalOpen}
        tiktok={snapshot.tiktok}
        onClose={() => setIsTikTokModalOpen(false)}
        onConnect={handleConnectTikTok}
        onDisconnect={handleDisconnectTikTok}
      />

      <PlotDetailModal
        plot={selectedPlot}
        ownerVillager={selectedPlotOwner}
        onClose={() => setSelectedPlotId(null)}
        onManualUpgrade={handleManualUpgrade}
        onManualResetPlot={handleManualResetPlot}
        onTestBuyPlot={async (u, pid) => {
          await handleSendTestComment(u, `Bang saya mau beli kavling ${pid}`);
        }}
      />
    </div>
  );
}
