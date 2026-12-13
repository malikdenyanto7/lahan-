import { useState, type FormEvent } from 'react';
import { Radio, Copy, Check, X, PlugZap } from 'lucide-react';
import type { TikTokConnectionStatus } from '../types/game';

interface TikTokModalProps {
  isOpen: boolean;
  tiktok: TikTokConnectionStatus;
  onClose: () => void;
  onConnect: (username: string) => Promise<{ ok: boolean; error?: string }>;
  onDisconnect: () => Promise<void>;
}

export function TikTokModal({
  isOpen,
  tiktok,
  onClose,
  onConnect,
  onDisconnect,
}: TikTokModalProps) {
  const [usernameInput, setUsernameInput] = useState(tiktok.targetUsername ?? '');
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/tiktok/event`
      : 'https://your-app.run.app/api/tiktok/event';

  async function handleConnect(e: FormEvent) {
    e.preventDefault();
    const cleaned = usernameInput.trim().replace(/^@+/, '');
    if (!cleaned || loading) return;
    setLoading(true);
    setLocalError(null);
    try {
      const res = await onConnect(cleaned);
      if (!res.ok) {
        setLocalError(res.error ?? 'Gagal terhubung ke TikTok Live.');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleCopyWebhook() {
    navigator.clipboard?.writeText(webhookUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tiktok-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl bg-[#141E1B] border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5 text-amber-400" />
            <h2 id="tiktok-modal-title" className="font-display text-lg font-bold text-white">
              Hubungkan Komentar TikTok Live
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Option 1: Direct TikTok Live Connection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                1. Koneksi Langsung Username TikTok
              </h3>
              <span className="text-xs text-slate-400">Tanpa password</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Masukkan username akun TikTok yang sedang <strong>Live</strong>. Komentar penonton dan gift akan langsung memunculkan karakter dan membangun kavling di peta.
            </p>

            {tiktok.status === 'connected' && tiktok.targetUsername ? (
              <div className="p-4 rounded-lg bg-emerald-950/50 border border-emerald-500/30 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-emerald-300 truncate">
                    Terhubung ke @{tiktok.targetUsername}
                  </div>
                  <div className="text-xs text-emerald-200/75 mt-0.5 tabular-nums">
                    Penonton: {tiktok.viewerCount} · Room ID: {tiktok.roomId ?? '-'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="px-4 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Putuskan
                </button>
              </div>
            ) : (
              <form onSubmit={handleConnect} className="flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                    @
                  </span>
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="username_tiktok_kamu"
                    className="w-full pl-8 pr-3 py-2.5 rounded-lg bg-[#0E1715] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !usernameInput.trim()}
                  className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <PlugZap className="w-4 h-4" />
                  <span>{loading ? 'Menghubungkan...' : 'Hubungkan'}</span>
                </button>
              </form>
            )}

            {(localError || tiktok.errorMessage) && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200 leading-relaxed">
                {localError ?? tiktok.errorMessage}
              </div>
            )}
          </div>

          <div className="border-t border-white/10" />

          {/* Option 2: Webhook / TikFinity Bridge */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">
              2. Jalur Webhook (TikFinity / Bridge PC)
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Jika kamu memakai TikFinity atau script lokal di laptop agar lebih stabil dari IP rumah, arahkan webhook event komentar ke URL berikut:
            </p>

            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg bg-[#0E1715] border border-white/10 text-xs font-mono text-amber-300 truncate">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Disalin' : 'Salin URL'}</span>
              </button>
            </div>

            <pre className="p-3 rounded-lg bg-[#0E1715] border border-white/10 text-[11px] font-mono text-slate-300 overflow-x-auto">
{`POST /api/tiktok/event
{
  "type": "chat",
  "username": "budi_gaming",
  "comment": "!beli A2"
}`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
