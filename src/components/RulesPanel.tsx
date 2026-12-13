import { useState, useEffect, type FormEvent } from 'react';
import { Volume2, VolumeX, Mic, RotateCcw, Check, Brain, Play } from 'lucide-react';
import {
  BUILDING_CATALOG,
  type BuildingType,
  type GameRules,
  type HostTtsProvider,
  type HostVoiceName,
} from '../types/game';
import { speakAutoReply } from '../utils/soundFx';

const HOST_VOICE_OPTIONS: { id: HostVoiceName; label: string; desc: string }[] = [
  { id: 'Fenrir', label: 'Fenrir — Cowok Tegas & Karismatik', desc: 'Cocok untuk host berwibawa & agak galak' },
  { id: 'Puck', label: 'Puck — Cowok Energik & Cepat', desc: 'Cocok untuk host live yang heboh & ekspresif' },
  { id: 'Charon', label: 'Charon — Cowok Berat & Santai', desc: 'Nada dalam dan tenang tapi menohok' },
  { id: 'Kore', label: 'Kore — Cewek Jelas & Ekspresif', desc: 'Suara jernih, ramah tapi bisa tegas' },
  { id: 'Zephyr', label: 'Zephyr — Cewek Ceria & Natural', desc: 'Hangat dan spontan ala live streamer' },
];

interface RulesPanelProps {
  townName: string;
  hostName: string;
  rules: GameRules;
  soundEnabled: boolean;
  ttsEnabled: boolean;
  onToggleSound: () => void;
  onToggleTts: () => void;
  onSaveRules: (patch: Partial<GameRules>) => Promise<void>;
  onSaveTownAndHost: (townName: string, hostName: string) => Promise<void>;
  onResetTown: () => Promise<void>;
}

export function RulesPanel({
  townName,
  hostName,
  rules,
  soundEnabled,
  ttsEnabled,
  onToggleSound,
  onToggleTts,
  onSaveRules,
  onSaveTownAndHost,
  onResetTown,
}: RulesPanelProps) {
  const [draftTownName, setDraftTownName] = useState(townName);
  const [draftHostName, setDraftHostName] = useState(hostName);
  const [draft, setDraft] = useState<GameRules>(rules);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [testingVoice, setTestingVoice] = useState(false);
  const [voiceTestError, setVoiceTestError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(rules);
  }, [rules]);

  useEffect(() => {
    setDraftTownName(townName);
  }, [townName]);

  useEffect(() => {
    setDraftHostName(hostName);
  }, [hostName]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (
        (draftTownName.trim() && draftTownName.trim() !== townName) ||
        (draftHostName.trim() && draftHostName.trim() !== hostName)
      ) {
        await onSaveTownAndHost(draftTownName.trim() || townName, draftHostName.trim() || hostName);
      }
      await onSaveRules(draft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2400);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Audio & Live Voice Controls */}
      <section className="p-6 rounded-xl bg-[#141E1B] border border-white/10 space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Suara & Jawaban Otomatis Host Live
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Atur efek suara permainan serta pembacaan suara otomatis Bahasa Indonesia saat Host menerima atau menolak komentar.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <button
            type="button"
            onClick={onToggleSound}
            className={`p-4 rounded-xl border text-left flex items-center justify-between gap-4 transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-emerald-950/50 border-emerald-500/40 text-white'
                : 'bg-[#0E1715] border-white/10 text-slate-300 hover:border-white/20'
            }`}
          >
            <div>
              <div className="text-sm font-semibold">Efek Suara Permainan</div>
              <div className="text-xs text-slate-400 mt-0.5">
                Bunyi lonceng saat ACC / upgrade / gift atau nada tolak
              </div>
            </div>
            <div className="shrink-0">
              {soundEnabled ? (
                <Volume2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-500" />
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleTts}
            className={`p-4 rounded-xl border text-left flex items-center justify-between gap-4 transition-colors cursor-pointer ${
              ttsEnabled
                ? 'bg-amber-950/40 border-amber-500/40 text-white'
                : 'bg-[#0E1715] border-white/10 text-slate-300 hover:border-white/20'
            }`}
          >
            <div>
              <div className="text-sm font-semibold">Suara Host Real (Human Voice)</div>
              <div className="text-xs text-slate-400 mt-0.5">
                Suara manusia natural Bahasa Indonesia untuk membaca keputusan & tur kota
              </div>
            </div>
            <div className="shrink-0">
              <Mic className={`w-5 h-5 ${ttsEnabled ? 'text-amber-400' : 'text-slate-500'}`} />
            </div>
          </button>
        </div>

        <div className="p-4 rounded-xl bg-[#0E1715] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-white">Sumber Suara Host Live</div>
            <div className="text-xs text-slate-400 mt-0.5">
              Mode Neural Gratis tidak kena batas kuota harian (aman buat Live lama). Gemini 3.8 butuh kuota API key berbayar untuk pemakaian berat.
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141E1B] border border-white/10 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const nextProvider: HostTtsProvider = 'free-neural';
                setDraft((prev) => ({ ...prev, ttsProvider: nextProvider }));
                setVoiceTestError(null);
                await onSaveRules({ ttsProvider: nextProvider });
              }}
              className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap cursor-pointer ${
                (draft.ttsProvider ?? 'free-neural') === 'free-neural'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Neural Gratis (Tanpa Limit)
            </button>
            <button
              type="button"
              onClick={async () => {
                const nextProvider: HostTtsProvider = 'gemini';
                setDraft((prev) => ({ ...prev, ttsProvider: nextProvider }));
                setVoiceTestError(null);
                await onSaveRules({ ttsProvider: nextProvider });
              }}
              className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap cursor-pointer ${
                draft.ttsProvider === 'gemini'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Gemini 3.8 TTS
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Karakter Suara Host Live
            </label>
            <select
              value={draft.hostVoiceName ?? 'Fenrir'}
              onChange={async (e) => {
                const nextVoice = e.target.value as HostVoiceName;
                setDraft((prev) => ({ ...prev, hostVoiceName: nextVoice }));
                await onSaveRules({ hostVoiceName: nextVoice });
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E1715] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
            >
              {HOST_VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.desc}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={testingVoice}
            onClick={async () => {
              setTestingVoice(true);
              setVoiceTestError(null);
              try {
                const isTemper = draft.aiStrictness === 'selektif';
                const sampleText = isTemper
                  ? `Heh kalian yang nonton, komen yang niat napa! Jangan cuma tes doang, sebut mau bangun apa baru gue ACC!`
                  : `Halo warga ${draftTownName}! Yuk komen sekarang, kavling keren siap gue tunjukin langsung!`;
                const res = await speakAutoReply(sampleText, {
                  interrupt: true,
                  tone: isTemper ? 'temperamen' : 'celebrate',
                  voiceName: draft.hostVoiceName ?? 'Fenrir',
                  provider: draft.ttsProvider ?? 'free-neural',
                });
                if (!res.ok && res.error) {
                  setVoiceTestError(res.error);
                }
              } finally {
                setTestingVoice(false);
              }
            }}
            className="px-4 py-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 disabled:opacity-50 text-amber-200 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{testingVoice ? 'Menyiapkan suara...' : 'Tes Suara Host'}</span>
          </button>
        </div>

        {voiceTestError && (
          <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {voiceTestError}
          </div>
        )}
      </section>

      {/* AI Host & Command Rules Form */}
      <form
        onSubmit={handleSave}
        className="p-6 rounded-xl bg-[#141E1B] border border-white/10 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Brain className="w-5 h-5 text-amber-400" />
              <span>Kecerdasan Host AI & Aturan Kota</span>
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Host 3D menilai setiap komentar dengan AI untuk memutuskan ACC (tunjukkan kavling) atau TOLAK.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {savedNotice ? (
              <>
                <Check className="w-4 h-4" />
                <span>Tersimpan</span>
              </>
            ) : (
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
            )}
          </button>
        </div>

        {/* AI Host Switch & Strictness */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-[#0E1715] border border-white/10 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">Mode Host AI Berpikir</div>
              <div className="text-xs text-slate-400 mt-0.5">
                AI menilai maksud komentar lalu memberi ACC atau TOLAK secara alami.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, aiHostEnabled: !p.aiHostEnabled }))}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                draft.aiHostEnabled
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {draft.aiHostEnabled ? 'Host AI Aktif' : 'Aturan Cepat'}
            </button>
          </div>

          <div className="p-4 rounded-lg bg-[#0E1715] border border-white/10 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">Sikap Seleksi Host</div>
              <div className="text-xs text-slate-400 mt-0.5">
                Ramah menerima sapaan baik; Selektif (Tempramen) lebih galak, gampang kesel ke komen asal-asalan, dan nyelekit saat menolak.
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141E1B] border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, aiStrictness: 'ramah' }))}
                className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                  draft.aiStrictness === 'ramah'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300'
                }`}
              >
                Ramah
              </button>
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, aiStrictness: 'selektif' }))}
                className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                  draft.aiStrictness === 'selektif'
                    ? 'bg-rose-500 text-white font-semibold'
                    : 'text-slate-300'
                }`}
              >
                Selektif · Tempramen
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Nama Kota 3D
            </label>
            <input
              type="text"
              value={draftTownName}
              onChange={(e) => setDraftTownName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E1715] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Nama Host 3D
            </label>
            <input
              type="text"
              value={draftHostName}
              onChange={(e) => setDraftHostName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E1715] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Bangunan Default
            </label>
            <select
              value={draft.defaultBuilding}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  defaultBuilding: e.target.value as BuildingType,
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0E1715] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
            >
              {Object.values(BUILDING_CATALOG).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} — {item.levelNames[0]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Kata Kunci Beli (Mode Cepat)
            </label>
            <input
              type="text"
              value={draft.buyKeywords}
              onChange={(e) => setDraft((p) => ({ ...p, buyKeywords: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-[#0E1715] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Kata Kunci Bangun (Mode Cepat)
            </label>
            <input
              type="text"
              value={draft.buildKeywords}
              onChange={(e) => setDraft((p) => ({ ...p, buildKeywords: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-[#0E1715] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Kata Kunci Upgrade (Mode Cepat)
            </label>
            <input
              type="text"
              value={draft.upgradeKeywords}
              onChange={(e) => setDraft((p) => ({ ...p, upgradeKeywords: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-[#0E1715] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Kata Kunci Tunjukkan Rumah Saya
            </label>
            <input
              type="text"
              value={
                draft.locateKeywords ??
                '!rumah, rumah saya, rumahku, mana rumah, dimana rumah, cek rumah'
              }
              onChange={(e) => setDraft((p) => ({ ...p, locateKeywords: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-[#0E1715] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>
      </form>

      {/* Reset Town */}
      <section className="p-6 rounded-xl bg-[#141E1B] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Mulai Sesi Kota Baru</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Kosongkan seluruh 800 kavling dan warga untuk sesi TikTok Live berikutnya.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-4 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Semua Lahan</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={async () => {
                await onResetTown();
                setConfirmReset(false);
              }}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
            >
              Ya, Kosongkan Lahan
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
