import { useState } from 'react';
import { X, ArrowUpCircle, Trash2, UserPlus } from 'lucide-react';
import {
  BUILDING_CATALOG,
  MAX_BUILDING_LEVEL,
  getBuildingLevelTitle,
  type Plot,
  type Villager,
} from '../types/game';
import { BuildingSprite } from './BuildingSprite';

interface PlotDetailModalProps {
  plot: Plot | null;
  ownerVillager: Villager | null;
  onClose: () => void;
  onManualUpgrade: (plotId: string, steps?: number) => Promise<void>;
  onManualResetPlot: (plotId: string) => Promise<void>;
  onTestBuyPlot: (username: string, plotId: string) => Promise<void>;
}

export function PlotDetailModal({
  plot,
  ownerVillager,
  onClose,
  onManualUpgrade,
  onManualResetPlot,
  onTestBuyPlot,
}: PlotDetailModalProps) {
  const [testUser, setTestUser] = useState('penonton_baru');
  if (!plot) return null;

  const isOwned = plot.ownerUsername !== null && plot.buildingType !== null;
  const building = plot.buildingType ? BUILDING_CATALOG[plot.buildingType] : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl bg-[#141E1B] border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-baseline gap-2.5">
            <h3 className="font-display text-lg font-bold text-white">
              Kavling {plot.id}
            </h3>
            <span className="text-xs text-slate-400">
              {isOwned ? `Milik @${plot.ownerUsername}` : 'Lahan Kosong'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail kavling"
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {isOwned && plot.buildingType && building ? (
            <>
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl bg-[#1D4B34] border border-white/10 p-2 shrink-0">
                  <BuildingSprite type={plot.buildingType} level={plot.level} />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-base font-bold text-white">
                    {getBuildingLevelTitle(plot.buildingType, plot.level)}
                  </div>
                  <div className="text-xs text-amber-300 font-mono tabular-nums">
                    Level {plot.level} / {MAX_BUILDING_LEVEL} · {building.label}
                  </div>
                  {ownerVillager && (
                    <div className="text-xs text-slate-400 tabular-nums">
                      {ownerVillager.commentCount} komentar · {ownerVillager.coins} koin
                    </div>
                  )}
                </div>
              </div>

              {ownerVillager?.lastReply && (
                <div className="p-3 rounded-lg bg-[#0E1715] border border-white/10 space-y-1">
                  <div className="text-[11px] text-slate-400">Jawaban Host terakhir:</div>
                  <p className="text-xs text-emerald-300">{ownerVillager.lastReply}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {plot.level < MAX_BUILDING_LEVEL && (
                  <>
                    <button
                      type="button"
                      onClick={() => onManualUpgrade(plot.id, 1)}
                      className="flex-1 px-3 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <ArrowUpCircle className="w-4 h-4" />
                      <span>Naik +1 Lv (ke Lv.{plot.level + 1})</span>
                    </button>
                    {plot.level + 1 < MAX_BUILDING_LEVEL && (
                      <button
                        type="button"
                        onClick={() => onManualUpgrade(plot.id, 5)}
                        className="px-3 py-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        +5 Lv
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await onManualResetPlot(plot.id);
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Kosongkan</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Lahan <strong className="text-amber-300 font-mono">{plot.id}</strong> siap dibeli oleh penonton live dengan komentar{' '}
                <code className="font-mono text-emerald-300">!beli {plot.id}</code> atau{' '}
                <code className="font-mono text-emerald-300">!bangun kafe {plot.id}</code>.
              </p>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-400">
                  Uji coba beli kavling {plot.id} sebagai akun:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={testUser}
                    onChange={(e) => setTestUser(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0E1715] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!testUser.trim()) return;
                      await onTestBuyPlot(testUser.trim(), plot.id);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Beli Sekarang</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
