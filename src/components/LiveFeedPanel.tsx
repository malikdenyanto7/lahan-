import { useState, type FormEvent } from 'react';
import { Send, MessageSquare, Sparkles, Gift } from 'lucide-react';
import type { HostState, LiveFeedEvent, TikTokConnectionStatus } from '../types/game';

interface LiveFeedPanelProps {
  feed: LiveFeedEvent[];
  host: HostState;
  tiktok: TikTokConnectionStatus;
  aiEnabled: boolean;
  onSendTestComment: (username: string, comment: string) => Promise<{ ok: boolean; error?: string }>;
  onSendTestGift: (username: string, giftName: string, diamondCount: number) => Promise<void>;
  onOpenTikTokModal: () => void;
}

const SAMPLE_PRESETS = [
  { username: 'rizky_los', comment: 'Bang mau dong beli rumah mewah di kota!' },
  { username: 'rizky_los', comment: 'Rumah saya mana bang?' },
  { username: 'sari_latte', comment: 'Izin bangun kafe tepi jalan dong Host!' },
  { username: 'rizky_los', comment: 'Upgrade rumah aku jadi makin megah dong!' },
  { username: 'troll_spam', comment: 'asdfghjkl spam judi gacor 123' },
];

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function LiveFeedPanel({
  feed,
  host,
  tiktok,
  aiEnabled,
  onSendTestComment,
  onSendTestGift,
  onOpenTikTokModal,
}: LiveFeedPanelProps) {
  const [username, setUsername] = useState('penonton_baru');
  const [comment, setComment] = useState('Bang mau bangun rumah di kota!');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function submitComment(targetUser: string, targetComment: string) {
    if (!targetUser.trim() || !targetComment.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onSendTestComment(targetUser.trim(), targetComment.trim());
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await submitComment(username, comment);
    setComment('');
  }

  return (
    <aside className="w-full lg:w-[385px] xl:w-[410px] shrink-0 flex flex-col rounded-xl border border-white/10 bg-[#141E1B] overflow-hidden">
      {/* Real Connection & AI Host Status */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                tiktok.status === 'connected'
                  ? 'bg-emerald-400'
                  : tiktok.status === 'connecting'
                    ? 'bg-amber-400'
                    : tiktok.status === 'error'
                      ? 'bg-rose-400'
                      : 'bg-slate-500'
              }`}
            />
            <span className="text-sm font-semibold text-white truncate">
              {tiktok.status === 'connected' && tiktok.targetUsername
                ? `Live: @${tiktok.targetUsername}`
                : 'TikTok Live Siap Dihubungkan'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 truncate tabular-nums">
            {host.hostName} · {aiEnabled ? 'Host AI (ACC / TOLAK)' : 'Aturan Cepat'}
            {tiktok.status === 'connected' ? ` · ${tiktok.viewerCount} penonton` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenTikTokModal}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          {tiktok.status === 'connected' ? 'Kelola' : 'Atur Live'}
        </button>
      </div>

      {/* Comment & Gift Tester */}
      <div className="p-4 border-b border-white/10 bg-[#182420] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-emerald-200/90 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Kirim Komentar ke Host AI</span>
          </h3>
          <span className="text-[11px] text-slate-400">
            {submitting ? 'Host berpikir...' : 'ACC atau TOLAK otomatis'}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nama akun"
              aria-label="Nama akun TikTok"
              className="w-2/5 px-3 py-2 rounded-lg bg-[#0E1715] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <input
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tulis komentar bebas..."
              aria-label="Isi komentar TikTok"
              className="flex-1 px-3 py-2 rounded-lg bg-[#0E1715] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={submitting || !username.trim() || !comment.trim()}
              aria-label="Kirim komentar"
              className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-xs flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-[11px] text-rose-200 leading-snug">
            {errorMsg}
          </div>
        )}

        {/* Quick Comment Presets */}
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_PRESETS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              disabled={submitting}
              onClick={() => submitComment(preset.username, preset.comment)}
              className="px-2 py-1 rounded bg-[#0E1715] hover:bg-white/10 disabled:opacity-50 border border-white/10 text-[11px] text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="text-amber-300">@{preset.username.split('_')[0]}</span>:{' '}
              {preset.comment.slice(0, 24)}
              {preset.comment.length > 24 ? '…' : ''}
            </button>
          ))}
        </div>

        {/* Gift Simulation Buttons (Lv 1 -> Lv 99 Imperial Mega) */}
        <div className="pt-2 border-t border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1 text-amber-300 font-medium">
              <Gift className="w-3.5 h-3.5" />
              Uji Gift (Bangun Lv.1 → Lv.99 Megah)
            </span>
            <span>Untuk @{username || 'penonton'}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onSendTestGift(username || 'penonton', 'Mawar', 5)}
              className="px-2 py-1.5 rounded bg-[#0E1715] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 text-[11px] text-slate-200 transition-colors cursor-pointer"
            >
              Mawar (+1 Lv)
            </button>
            <button
              type="button"
              onClick={() => onSendTestGift(username || 'penonton', 'Donat', 60)}
              className="px-2 py-1.5 rounded bg-[#0E1715] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 text-[11px] text-slate-200 transition-colors cursor-pointer"
            >
              Donat (+3 Lv)
            </button>
            <button
              type="button"
              onClick={() => onSendTestGift(username || 'penonton', 'Sports Car', 250)}
              className="px-2 py-1.5 rounded bg-[#0E1715] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 text-[11px] text-amber-300 font-medium transition-colors cursor-pointer"
            >
              Mobil (+6 Lv)
            </button>
          </div>
        </div>
      </div>

      {/* Live Comment & Host Decision Log */}
      <div className="flex-1 min-h-[260px] max-h-[440px] lg:max-h-none overflow-y-auto p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            <span>Keputusan Host & Aktivitas</span>
          </h3>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {feed.length} aktivitas
          </span>
        </div>

        {feed.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-300">Belum ada aktivitas masuk</p>
            <p className="text-xs text-slate-400 max-w-[270px] mx-auto leading-relaxed">
              Kirim komentar atau gift di atas—Host AI akan menimbang untuk ACC atau TOLAK dan menunjukkan kavling di peta 3D.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {feed.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-lg bg-[#1A2622] border border-white/5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {item.decision && (
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          item.decision === 'ACC' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {item.decision}
                      </span>
                    )}
                    <span className="font-semibold text-amber-300 truncate">
                      @{item.username}
                    </span>
                    {item.plotId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300 shrink-0">
                          {item.plotId}
                          {item.level ? ` Lv.${item.level}` : ''}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatTime(item.timestamp)}
                  </span>
                </div>

                <p className="text-xs text-slate-200">“{item.comment}”</p>
                <p
                  className={`text-xs leading-relaxed ${
                    item.decision === 'TOLAK' ? 'text-rose-300/95' : 'text-emerald-300/95'
                  }`}
                >
                  ↳ {item.autoReply}
                </p>
                {item.reason && (
                  <p className="text-[11px] text-slate-400">{item.reason}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
