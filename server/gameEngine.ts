import fs from 'fs';
import path from 'path';
import {
  BUILDING_CATALOG,
  MAX_BUILDING_LEVEL,
  getBuildingLevelTitle,
  type BuildingLevel,
  type BuildingType,
  type CharacterAppearance,
  type GameRules,
  type GameStateSnapshot,
  type HostState,
  type IncomingCommentPayload,
  type IncomingGiftPayload,
  type LiveFeedEvent,
  type Plot,
  type TikTokConnectionStatus,
  type Villager,
} from '../src/types/game.ts';
import { evaluateCommentWithAIHost, generateGiftWelcomeWithAIHost } from './aiHost.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'town-state.json');

const CLUSTER_ROWS = 4; // 4x4 grid of clusters = 16 clusters (A..P)
const CLUSTER_COLS = 4;
const TOTAL_CLUSTERS = CLUSTER_ROWS * CLUSTER_COLS; // 16 clusters
const PLOTS_PER_CLUSTER = 50; // 10 cols x 5 rows per cluster => 800 plots total!
const COLS_PER_CLUSTER = 10;

function getClusterLabel(clusterIdx: number): string {
  if (clusterIdx < 26) return String.fromCharCode(65 + clusterIdx);
  return `K${clusterIdx + 1}`;
}

const SKIN_PALETTE = ['#F7D5B8', '#E9BA94', '#D19A6B', '#B67B50', '#8C583A'] as const;
const SHIRT_PALETTE = [
  '#E11D48',
  '#0284C7',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#0D9488',
  '#DB2777',
  '#2563EB',
] as const;
const PANTS_PALETTE = ['#1E293B', '#334155', '#3F3F46', '#1F2937', '#292524'] as const;
const HAIR_PALETTE = ['#1C1917', '#451A03', '#78350F', '#B45309', '#374151', '#881337'] as const;
const HAIR_STYLES: CharacterAppearance['hairStyle'][] = ['short', 'bob', 'cap', 'beanie', 'spiky'];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function generateCharacterAppearance(username: string): CharacterAppearance {
  const h = hashString(username.toLowerCase());
  return {
    skinColor: SKIN_PALETTE[h % SKIN_PALETTE.length],
    shirtColor: SHIRT_PALETTE[(h >> 3) % SHIRT_PALETTE.length],
    pantsColor: PANTS_PALETTE[(h >> 6) % PANTS_PALETTE.length],
    hairColor: HAIR_PALETTE[(h >> 9) % HAIR_PALETTE.length],
    hairStyle: HAIR_STYLES[(h >> 12) % HAIR_STYLES.length],
  };
}

function createPlotCell(clusterIdx: number, indexInCluster: number): Plot {
  const clusterRow = Math.floor(clusterIdx / CLUSTER_COLS);
  const clusterCol = clusterIdx % CLUSTER_COLS;
  const localRow = Math.floor(indexInCluster / COLS_PER_CLUSTER);
  const localCol = indexInCluster % COLS_PER_CLUSTER;
  return {
    id: `${getClusterLabel(clusterIdx)}${indexInCluster + 1}`,
    row: clusterRow * 5 + localRow,
    col: clusterCol * COLS_PER_CLUSTER + localCol,
    ownerUsername: null,
    ownerNickname: null,
    buildingType: null,
    level: 1,
    builtAt: null,
    updatedAt: null,
  };
}

function createInitialPlots(): Plot[] {
  const plots: Plot[] = [];
  for (let c = 0; c < TOTAL_CLUSTERS; c++) {
    for (let i = 0; i < PLOTS_PER_CLUSTER; i++) {
      plots.push(createPlotCell(c, i));
    }
  }
  return plots;
}

const DEFAULT_RULES: GameRules = {
  aiHostEnabled: true,
  aiStrictness: 'ramah',
  hostVoiceName: 'Fenrir',
  ttsProvider: 'free-neural',
  autoSpawnOnAnyComment: true,
  defaultBuilding: 'rumah',
  buyKeywords: '!beli, beli, kavling, lahan',
  buildKeywords: '!bangun, bangun, ubah, ganti',
  upgradeKeywords: '!upgrade, upgrade, naik, tingkatkan',
  locateKeywords:
    '!rumah, rumah saya, rumahku, mana rumah, dimana rumah, cek rumah, lihat rumah, tunjukkan rumah, tunjukin rumah, lokasi rumah, kavlingku, kavling saya',
  replyTemplates: {
    onBuy: 'Selamat datang warga baru @{nama}! Kavling {lahan} resmi jadi milikmu dan {bangunan} mulai berdiri megah!',
    onBuild: 'ACC @{nama}! {bangunan} berhasil dibangun di kavling {lahan}.',
    onUpgrade: 'Mantap @{nama}! {bangunan} di kavling {lahan} resmi naik ke Level {level}!',
    onChat: 'Halo @{nama}! Karaktermu hadir di kota. Ketik !beli atau minta ke Host untuk punya lahan!',
    onFull: 'Halo @{nama}, semua kavling sedang terisi! Karaktermu ikut meramaikan jalanan kota.',
    onGift: 'Wih sultan @{nama} kirim {gift}! Terima kasih banyak, propertimu di kavling {lahan} resmi naik ke Level {level}!',
  },
};

const DEFAULT_HOST: HostState = {
  hostName: 'MC Raka',
  status: 'idle',
  targetPlotId: null,
  lastUsername: null,
  lastComment: null,
  lastReply: 'Halo warga Kota Nusantara Live! Komen untuk minta lahan atau kirim gift buat bangun rumah megah!',
  lastReason: null,
  updatedAt: Date.now(),
};

interface PersistedState {
  townName: string;
  plots: Plot[];
  villagers: Villager[];
  feed: LiveFeedEvent[];
  rules: GameRules;
  host: HostState;
  totalCommentsProcessed: number;
  townTreasury: number;
  aiApprovedCount: number;
  aiRejectedCount: number;
}

function getPlotAnchorPosition(plot: Plot): { x: number; y: number } {
  return {
    x: Number((((plot.col + 0.5) / 40) * 86 + 7).toFixed(1)),
    y: Number((((plot.row + 0.5) / 20) * 84 + 8).toFixed(1)),
  };
}

function getPlazaPosition(username: string): { x: number; y: number } {
  const h = hashString(username);
  const x = 10 + (h % 80);
  const y = 48 + ((h >> 4) % 5);
  return { x, y };
}

function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').slice(0, 32) || 'penonton';
}

function parseKeywords(csv: string): string[] {
  return csv
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function detectBuildingType(text: string): BuildingType | null {
  const lower = text.toLowerCase();
  const entries = Object.values(BUILDING_CATALOG);
  for (const item of entries) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.id;
    }
  }
  return null;
}

function isLocateHomeIntent(lower: string, customLocateCsv?: string): boolean {
  const kws = parseKeywords(
    customLocateCsv ??
      '!rumah, rumah saya, rumahku, mana rumah, dimana rumah, cek rumah, lihat rumah, tunjukkan rumah, tunjukin rumah, lokasi rumah, kavlingku, kavling saya',
  );
  if (kws.some((kw) => lower.includes(kw))) return true;
  if (
    /\b(rumah|kavling|vila|villa|toko|kafe|menara|taman|bangunan|lokasi|posisi)\s*(ku|saya|gue|aku|sy)?\s*(mana|dimana|di mana|yg mana|yang mana|sebelah mana|dimn|dmn)\b/i.test(
      lower,
    )
  ) {
    return true;
  }
  if (
    /\b(mana|dimana|di mana|cek|lihat|tunjukkan|tunjukin|spill|sorot|cariin)\s*(dong|ya|bang|host)?\s*(rumah|kavling|bangunan|lokasi)\s*(ku|saya|gue|aku|sy)?\b/i.test(
      lower,
    )
  ) {
    return true;
  }
  return false;
}

function detectRequestedPlotId(text: string, plots: Plot[]): string | null {
  const match = text.toUpperCase().match(/\b([A-Z]\d{1,2}|K\d{2,3})\b/);
  if (!match) return null;
  const found = plots.find((p) => p.id === match[1]);
  return found ? found.id : null;
}

function formatReply(
  template: string,
  vars: {
    nama: string;
    lahan?: string;
    bangunan?: string;
    level?: number;
    gift?: string;
  },
): string {
  return template
    .replaceAll('{nama}', vars.nama)
    .replaceAll('{lahan}', vars.lahan ?? '-')
    .replaceAll('{bangunan}', vars.bangunan ?? 'Properti')
    .replaceAll('{level}', String(vars.level ?? 1))
    .replaceAll('{gift}', vars.gift ?? 'Gift');
}

function clampLevel(lvl: number): BuildingLevel {
  return Math.max(1, Math.min(MAX_BUILDING_LEVEL, Math.round(lvl))) as BuildingLevel;
}

export class GameEngine {
  private townName = 'Kota Nusantara Live';
  private plots: Plot[] = createInitialPlots();
  private villagers: Map<string, Villager> = new Map();
  private feed: LiveFeedEvent[] = [];
  private rules: GameRules = structuredClone(DEFAULT_RULES);
  private host: HostState = structuredClone(DEFAULT_HOST);
  private totalCommentsProcessed = 0;
  private townTreasury = 0;
  private aiApprovedCount = 0;
  private aiRejectedCount = 0;
  private tiktokStatus: TikTokConnectionStatus = {
    status: 'disconnected',
    targetUsername: null,
    viewerCount: 0,
    roomId: null,
    errorMessage: null,
    connectedAt: null,
  };

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      if (!fs.existsSync(STATE_FILE)) return;
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.townName) this.townName = parsed.townName;
      if (Array.isArray(parsed.plots) && parsed.plots.length >= 200) {
        const base = createInitialPlots();
        const savedById = new Map<string, Plot>();
        for (const p of parsed.plots) {
          savedById.set(p.id, { ...p, level: clampLevel(Number(p.level ?? 1)) });
        }
        this.plots = base.map((p) => {
          const prev = savedById.get(p.id);
          return prev
            ? {
                ...p,
                ownerUsername: prev.ownerUsername,
                ownerNickname: prev.ownerNickname,
                buildingType: prev.buildingType,
                level: prev.level,
                builtAt: prev.builtAt,
                updatedAt: prev.updatedAt,
              }
            : p;
        });
      } else if (Array.isArray(parsed.plots) && parsed.plots.length > 0) {
        // Migrate old small saves into spread-out 800-kavling clusters!
        const base = createInitialPlots();
        const ownedOld = parsed.plots.filter((p) => p.ownerUsername !== null);
        ownedOld.forEach((oldPlot, idx) => {
          const targetIdx = (idx * 53) % base.length;
          const target = base[targetIdx];
          target.ownerUsername = oldPlot.ownerUsername;
          target.ownerNickname = oldPlot.ownerNickname;
          target.buildingType = oldPlot.buildingType;
          target.level = clampLevel(Number(oldPlot.level ?? 1));
          target.builtAt = oldPlot.builtAt;
          target.updatedAt = oldPlot.updatedAt;
          const villager = oldPlot.ownerUsername
            ? parsed.villagers?.find((v) => v.id === oldPlot.ownerUsername?.toLowerCase())
            : undefined;
          if (villager) villager.plotId = target.id;
        });
        this.plots = base;
      }
      if (Array.isArray(parsed.villagers)) {
        this.villagers.clear();
        for (const v of parsed.villagers) {
          this.villagers.set(v.id, v);
        }
      }
      if (Array.isArray(parsed.feed)) {
        this.feed = parsed.feed.slice(0, 60);
      }
      if (parsed.rules) {
        this.rules = {
          ...DEFAULT_RULES,
          ...parsed.rules,
          replyTemplates: {
            ...DEFAULT_RULES.replyTemplates,
            ...(parsed.rules.replyTemplates ?? {}),
          },
        };
      }
      if (parsed.host) {
        this.host = { ...DEFAULT_HOST, ...parsed.host };
      }
      if (typeof parsed.totalCommentsProcessed === 'number') {
        this.totalCommentsProcessed = parsed.totalCommentsProcessed;
      }
      if (typeof parsed.townTreasury === 'number') {
        this.townTreasury = parsed.townTreasury;
      }
      if (typeof parsed.aiApprovedCount === 'number') {
        this.aiApprovedCount = parsed.aiApprovedCount;
      }
      if (typeof parsed.aiRejectedCount === 'number') {
        this.aiRejectedCount = parsed.aiRejectedCount;
      }
    } catch {
      // Keep clean defaults
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const data: PersistedState = {
        townName: this.townName,
        plots: this.plots,
        villagers: Array.from(this.villagers.values()),
        feed: this.feed.slice(0, 60),
        rules: this.rules,
        host: this.host,
        totalCommentsProcessed: this.totalCommentsProcessed,
        townTreasury: this.townTreasury,
        aiApprovedCount: this.aiApprovedCount,
        aiRejectedCount: this.aiRejectedCount,
      };
      fs.writeFileSync(STATE_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch {
      // Ignore write issues
    }
  }

  public getSnapshot(): GameStateSnapshot {
    const occupiedPlots = this.plots.filter((p) => p.ownerUsername !== null).length;
    return {
      townName: this.townName,
      plots: this.plots,
      villagers: Array.from(this.villagers.values()).sort((a, b) => b.lastActiveAt - a.lastActiveAt),
      feed: this.feed.slice(0, 40),
      rules: this.rules,
      host: this.host,
      tiktok: this.tiktokStatus,
      stats: {
        totalPlots: this.plots.length,
        occupiedPlots,
        totalVillagers: this.villagers.size,
        totalCommentsProcessed: this.totalCommentsProcessed,
        townTreasury: this.townTreasury,
        aiApprovedCount: this.aiApprovedCount,
        aiRejectedCount: this.aiRejectedCount,
      },
    };
  }

  public setTikTokStatus(patch: Partial<TikTokConnectionStatus>): TikTokConnectionStatus {
    this.tiktokStatus = { ...this.tiktokStatus, ...patch };
    return this.tiktokStatus;
  }

  public getTikTokStatus(): TikTokConnectionStatus {
    return this.tiktokStatus;
  }

  public getHostState(): HostState {
    return this.host;
  }

  public updateRules(patch: Partial<GameRules>): GameStateSnapshot {
    this.rules = {
      ...this.rules,
      ...patch,
      replyTemplates: {
        ...this.rules.replyTemplates,
        ...(patch.replyTemplates ?? {}),
      },
    };
    this.save();
    return this.getSnapshot();
  }

  public updateTownName(name: string): GameStateSnapshot {
    const cleaned = name.trim().slice(0, 40);
    if (cleaned) {
      this.townName = cleaned;
      this.save();
    }
    return this.getSnapshot();
  }

  public updateHostName(hostName: string): GameStateSnapshot {
    const cleaned = hostName.trim().slice(0, 28);
    if (cleaned) {
      this.host.hostName = cleaned;
      this.save();
    }
    return this.getSnapshot();
  }

  public resetPlot(plotId: string): GameStateSnapshot {
    const plot = this.plots.find((p) => p.id === plotId);
    if (!plot) return this.getSnapshot();
    const prevOwner = plot.ownerUsername;
    plot.ownerUsername = null;
    plot.ownerNickname = null;
    plot.buildingType = null;
    plot.level = 1;
    plot.builtAt = null;
    plot.updatedAt = null;

    if (prevOwner) {
      const villager = this.villagers.get(prevOwner.toLowerCase());
      if (villager && villager.plotId === plotId) {
        const plaza = getPlazaPosition(villager.username);
        villager.plotId = null;
        villager.x = plaza.x;
        villager.y = plaza.y;
      }
    }
    if (this.host.targetPlotId === plotId) {
      this.host.targetPlotId = null;
    }
    this.save();
    return this.getSnapshot();
  }

  public upgradePlotManual(plotId: string, steps = 1): GameStateSnapshot {
    const plot = this.plots.find((p) => p.id === plotId);
    if (!plot || !plot.ownerUsername) return this.getSnapshot();
    const stepCount = Math.max(1, Math.min(20, Math.round(steps)));
    if (plot.level < MAX_BUILDING_LEVEL) {
      plot.level = clampLevel(plot.level + stepCount);
      plot.updatedAt = Date.now();
      this.save();
    }
    return this.getSnapshot();
  }

  public resetTown(): GameStateSnapshot {
    this.plots = createInitialPlots();
    this.villagers.clear();
    this.feed = [];
    this.totalCommentsProcessed = 0;
    this.townTreasury = 0;
    this.aiApprovedCount = 0;
    this.aiRejectedCount = 0;
    this.host = {
      ...DEFAULT_HOST,
      hostName: this.host.hostName,
      updatedAt: Date.now(),
    };
    this.save();
    return this.getSnapshot();
  }

  private ensureVillager(
    username: string,
    nickname: string,
    avatarUrl?: string,
  ): Villager {
    const id = username.toLowerCase();
    const existing = this.villagers.get(id);
    if (existing) {
      if (nickname) existing.nickname = nickname;
      if (avatarUrl) existing.avatarUrl = avatarUrl;
      return existing;
    }

    const pos = getPlazaPosition(username);
    const created: Villager = {
      id,
      username,
      nickname: nickname || username,
      avatarUrl,
      appearance: generateCharacterAppearance(username),
      plotId: null,
      x: pos.x,
      y: pos.y,
      coins: 100,
      commentCount: 0,
      lastComment: '',
      lastReply: '',
      lastReplyAt: 0,
      lastActiveAt: Date.now(),
    };
    this.villagers.set(id, created);
    if (this.villagers.size > 200) {
      const candidates = Array.from(this.villagers.values())
        .filter((v) => v.plotId === null && v.id !== id)
        .sort((a, b) => a.lastActiveAt - b.lastActiveAt);
      if (candidates[0]) {
        this.villagers.delete(candidates[0].id);
      }
    }
    return created;
  }

  private findOrExpandEmptyPlot(requestedPlotId?: string | null): { plot: Plot; expanded: boolean } {
    if (requestedPlotId) {
      const candidate = this.plots.find((p) => p.id === requestedPlotId);
      if (candidate && candidate.ownerUsername === null) {
        return { plot: candidate, expanded: false };
      }
    }
    // Spread new buyers randomly across available plots so the city fills organically ("berplencar")!
    const emptyPlots = this.plots.filter((p) => p.ownerUsername === null);
    if (emptyPlots.length > 0) {
      const pick = emptyPlots[Math.floor(Math.random() * emptyPlots.length)];
      return { plot: pick, expanded: false };
    }
    // Automatically expand another 50-plot cluster if all 800 ever fill up!
    const nextCluster = Math.floor(this.plots.length / PLOTS_PER_CLUSTER);
    const newClusterPlots: Plot[] = [];
    for (let i = 0; i < PLOTS_PER_CLUSTER; i++) {
      newClusterPlots.push(createPlotCell(nextCluster, i));
    }
    this.plots.push(...newClusterPlots);
    return { plot: newClusterPlots[0], expanded: true };
  }

  public async processCommentWithAI(
    payload: IncomingCommentPayload,
    onHostThinking?: (host: HostState) => void,
  ): Promise<{ event: LiveFeedEvent; snapshot: GameStateSnapshot } | { error: string } | null> {
    const username = normalizeUsername(payload.username);
    const nickname = (payload.nickname || username).trim().slice(0, 40);
    const comment = payload.comment.trim().slice(0, 220);
    if (!comment) return null;

    if (!this.rules.aiHostEnabled) {
      return this.processCommentDeterministic(payload);
    }

    const villagerId = username.toLowerCase();
    const ownedPlot = this.plots.find((p) => p.ownerUsername?.toLowerCase() === villagerId) ?? null;
    const emptyPlotIds = this.plots.filter((p) => p.ownerUsername === null).map((p) => p.id);

    this.host = {
      ...this.host,
      status: 'thinking',
      lastUsername: username,
      lastComment: comment,
      lastReply: `${this.host.hostName} sedang membaca komentar @${username}...`,
      updatedAt: Date.now(),
    };
    onHostThinking?.(this.host);

    const aiResult = await evaluateCommentWithAIHost({
      hostName: this.host.hostName,
      townName: this.townName,
      username,
      comment,
      strictness: this.rules.aiStrictness,
      ownedPlot,
      emptyPlotIds,
      defaultBuilding: this.rules.defaultBuilding,
    });

    if (!aiResult.ok) {
      this.host = {
        ...this.host,
        status: 'idle',
        lastReply: aiResult.error,
        updatedAt: Date.now(),
      };
      onHostThinking?.(this.host);
      return { error: aiResult.error };
    }

    const decisionData = aiResult.data;
    const now = Date.now();
    this.totalCommentsProcessed += 1;

    if (decisionData.decision === 'TOLAK') {
      this.aiRejectedCount += 1;
      this.host = {
        ...this.host,
        status: 'reject',
        targetPlotId: null,
        lastUsername: username,
        lastComment: comment,
        lastReply: decisionData.hostReply,
        lastReason: decisionData.reason,
        updatedAt: now,
      };

      const event: LiveFeedEvent = {
        id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
        type: 'reject',
        decision: 'TOLAK',
        reason: decisionData.reason,
        username,
        nickname,
        comment,
        autoReply: decisionData.hostReply,
        timestamp: now,
        source: payload.source,
      };
      this.feed.unshift(event);
      if (this.feed.length > 60) this.feed = this.feed.slice(0, 60);
      this.save();
      return { event, snapshot: this.getSnapshot() };
    }

    // Approved (ACC) by AI Host
    this.aiApprovedCount += 1;
    const villager = this.ensureVillager(username, nickname, payload.avatarUrl);
    villager.commentCount += 1;
    villager.lastComment = comment;
    villager.lastActiveAt = now;

    let eventType: LiveFeedEvent['type'] = 'chat';
    let targetPlot: Plot | null = ownedPlot;
    let activeBuilding: BuildingType | undefined = ownedPlot?.buildingType ?? undefined;
    let activeLevel: number | undefined = ownedPlot?.level;

    const locateRequested = isLocateHomeIntent(comment.toLowerCase(), this.rules.locateKeywords);
    const effectiveAction =
      ownedPlot && (decisionData.action === 'locate' || locateRequested)
        ? 'locate'
        : decisionData.action;

    if (effectiveAction === 'locate' && ownedPlot) {
      villager.coins += 20;
      eventType = 'locate';
      activeBuilding = ownedPlot.buildingType ?? this.rules.defaultBuilding;
      activeLevel = ownedPlot.level;
    } else if (effectiveAction === 'upgrade' && ownedPlot) {
      if (ownedPlot.level < MAX_BUILDING_LEVEL) {
        ownedPlot.level = clampLevel(ownedPlot.level + 1);
      }
      ownedPlot.updatedAt = now;
      villager.coins += 150;
      this.townTreasury += 150;
      eventType = 'upgrade';
      activeBuilding = ownedPlot.buildingType ?? this.rules.defaultBuilding;
      activeLevel = ownedPlot.level;
    } else if (effectiveAction === 'build' && ownedPlot) {
      const nextBuilding = decisionData.buildingType;
      if (ownedPlot.buildingType === nextBuilding && ownedPlot.level < MAX_BUILDING_LEVEL) {
        ownedPlot.level = clampLevel(ownedPlot.level + 1);
        eventType = 'upgrade';
      } else {
        ownedPlot.buildingType = nextBuilding;
        eventType = 'build';
      }
      ownedPlot.updatedAt = now;
      villager.coins += 100;
      this.townTreasury += 100;
      activeBuilding = ownedPlot.buildingType;
      activeLevel = ownedPlot.level;
    } else if (
      (effectiveAction === 'buy' || effectiveAction === 'build' || effectiveAction === 'upgrade') &&
      !ownedPlot
    ) {
      const { plot: chosen } = this.findOrExpandEmptyPlot(decisionData.requestedPlotId);
      chosen.ownerUsername = username;
      chosen.ownerNickname = nickname;
      chosen.buildingType = decisionData.buildingType;
      chosen.level = 1;
      chosen.builtAt = now;
      chosen.updatedAt = now;

      const anchor = getPlotAnchorPosition(chosen);
      villager.plotId = chosen.id;
      villager.x = anchor.x;
      villager.y = anchor.y;
      villager.coins += 200;
      this.townTreasury += 200;

      targetPlot = chosen;
      eventType = 'buy';
      activeBuilding = chosen.buildingType;
      activeLevel = 1;
    } else {
      villager.coins += 15;
      eventType = 'chat';
    }

    const finalReply =
      targetPlot && (eventType === 'buy' || eventType === 'build' || eventType === 'upgrade' || eventType === 'locate')
        ? `${decisionData.hostReply} (Kavling ${targetPlot.id} · Lv.${targetPlot.level})`
        : decisionData.hostReply;

    villager.lastReply = finalReply;
    villager.lastReplyAt = now;

    this.host = {
      ...this.host,
      status: 'acc',
      targetPlotId: targetPlot?.id ?? null,
      lastUsername: username,
      lastComment: comment,
      lastReply: finalReply,
      lastReason: decisionData.reason,
      updatedAt: now,
    };

    const event: LiveFeedEvent = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      type: eventType,
      decision: 'ACC',
      reason: decisionData.reason,
      username,
      nickname,
      comment,
      autoReply: finalReply,
      plotId: targetPlot?.id,
      buildingType: activeBuilding,
      level: activeLevel,
      timestamp: now,
      source: payload.source,
    };

    this.feed.unshift(event);
    if (this.feed.length > 60) {
      this.feed = this.feed.slice(0, 60);
    }

    this.save();
    return { event, snapshot: this.getSnapshot() };
  }

  public processCommentDeterministic(payload: IncomingCommentPayload): {
    event: LiveFeedEvent;
    snapshot: GameStateSnapshot;
  } | null {
    const username = normalizeUsername(payload.username);
    const nickname = (payload.nickname || username).trim().slice(0, 40);
    const comment = payload.comment.trim().slice(0, 220);
    if (!comment) return null;

    const lower = comment.toLowerCase();
    const now = Date.now();

    const buyKws = parseKeywords(this.rules.buyKeywords);
    const buildKws = parseKeywords(this.rules.buildKeywords);
    const upgradeKws = parseKeywords(this.rules.upgradeKeywords);

    const wantsBuy = buyKws.some((kw) => lower.includes(kw));
    const wantsBuild = buildKws.some((kw) => lower.includes(kw));
    const wantsUpgrade = upgradeKws.some((kw) => lower.includes(kw));
    const wantsLocate = isLocateHomeIntent(lower, this.rules.locateKeywords);
    const requestedBuilding = detectBuildingType(lower);
    const requestedPlotId = detectRequestedPlotId(comment, this.plots);

    if (
      !this.rules.autoSpawnOnAnyComment &&
      !wantsBuy &&
      !wantsBuild &&
      !wantsUpgrade &&
      !wantsLocate &&
      !requestedBuilding
    ) {
      return null;
    }

    if (
      !wantsBuy &&
      !wantsBuild &&
      !wantsUpgrade &&
      !wantsLocate &&
      !requestedBuilding &&
      this.rules.aiStrictness === 'selektif'
    ) {
      const looksLazy = comment.length < 10 || /^(tes|test|p+|hadir|halo|hi|bang|min|wkwk|haha|\d+)+$/i.test(lower);
      if (looksLazy) {
        this.totalCommentsProcessed += 1;
        this.aiRejectedCount += 1;
        const rejectReply = `Heh @${username}, komen yang jelas dikit napa! Jangan cuma "${comment}" doang, bilang mau beli lahan atau bangun apa baru gue ACC!`;
        this.host = {
          ...this.host,
          status: 'reject',
          targetPlotId: null,
          lastUsername: username,
          lastComment: comment,
          lastReply: rejectReply,
          lastReason: 'TOLAK · Host sewot (komen kurang jelas)',
          updatedAt: now,
        };
        const event: LiveFeedEvent = {
          id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
          type: 'reject',
          decision: 'TOLAK',
          reason: 'TOLAK · Host sewot (komen kurang jelas)',
          username,
          nickname,
          comment,
          autoReply: rejectReply,
          timestamp: now,
          source: payload.source,
        };
        this.feed.unshift(event);
        if (this.feed.length > 60) this.feed = this.feed.slice(0, 60);
        this.save();
        return { event, snapshot: this.getSnapshot() };
      }
    }

    this.totalCommentsProcessed += 1;
    this.aiApprovedCount += 1;
    const villager = this.ensureVillager(username, nickname, payload.avatarUrl);
    villager.commentCount += 1;
    villager.lastComment = comment;
    villager.lastActiveAt = now;

    let ownedPlot = this.plots.find(
      (p) => p.ownerUsername?.toLowerCase() === villager.id,
    );

    let eventType: LiveFeedEvent['type'] = 'chat';
    let autoReply = '';
    let activePlotId: string | undefined = ownedPlot?.id;
    let activeBuilding: BuildingType | undefined = ownedPlot?.buildingType ?? undefined;
    let activeLevel: number | undefined = ownedPlot?.level;

    if (wantsLocate && ownedPlot && !wantsUpgrade && !wantsBuild) {
      villager.coins += 20;
      eventType = 'locate';
      activePlotId = ownedPlot.id;
      const bType = ownedPlot.buildingType ?? this.rules.defaultBuilding;
      activeBuilding = bType;
      activeLevel = ownedPlot.level;
      const bLabel = getBuildingLevelTitle(bType, ownedPlot.level);
      autoReply = `Ini dia @${username}! ${bLabel} Lv.${ownedPlot.level} milikmu ada di Kavling ${ownedPlot.id}, kamera langsung sorot tampak depan!`;
    } else if (wantsUpgrade && ownedPlot) {
      if (ownedPlot.level < MAX_BUILDING_LEVEL) {
        ownedPlot.level = clampLevel(ownedPlot.level + 1);
      }
      if (requestedBuilding) {
        ownedPlot.buildingType = requestedBuilding;
      }
      ownedPlot.updatedAt = now;
      villager.coins += 150;
      this.townTreasury += 150;
      eventType = 'upgrade';
      activePlotId = ownedPlot.id;
      const upgradedBuilding = ownedPlot.buildingType ?? this.rules.defaultBuilding;
      ownedPlot.buildingType = upgradedBuilding;
      activeBuilding = upgradedBuilding;
      activeLevel = ownedPlot.level;
      const bLabel = getBuildingLevelTitle(upgradedBuilding, ownedPlot.level);
      autoReply = formatReply(this.rules.replyTemplates.onUpgrade, {
        nama: username,
        lahan: ownedPlot.id,
        bangunan: bLabel,
        level: ownedPlot.level,
      });
    } else if ((wantsBuild || requestedBuilding) && ownedPlot) {
      const nextBuilding = requestedBuilding ?? ownedPlot.buildingType ?? this.rules.defaultBuilding;
      const isSameBuilding = ownedPlot.buildingType === nextBuilding;
      if (isSameBuilding && ownedPlot.level < MAX_BUILDING_LEVEL) {
        ownedPlot.level = clampLevel(ownedPlot.level + 1);
        eventType = 'upgrade';
      } else {
        ownedPlot.buildingType = nextBuilding;
        eventType = 'build';
      }
      ownedPlot.updatedAt = now;
      villager.coins += 100;
      this.townTreasury += 100;
      activePlotId = ownedPlot.id;
      const finalBuilding = ownedPlot.buildingType ?? this.rules.defaultBuilding;
      ownedPlot.buildingType = finalBuilding;
      activeBuilding = finalBuilding;
      activeLevel = ownedPlot.level;
      const bLabel = getBuildingLevelTitle(finalBuilding, ownedPlot.level);
      autoReply = formatReply(
        eventType === 'upgrade'
          ? this.rules.replyTemplates.onUpgrade
          : this.rules.replyTemplates.onBuild,
        {
          nama: username,
          lahan: ownedPlot.id,
          bangunan: bLabel,
          level: ownedPlot.level,
        },
      );
    } else if (wantsBuy || wantsBuild || (wantsUpgrade && !ownedPlot) || requestedBuilding) {
      if (ownedPlot) {
        villager.coins += 25;
        const bType = ownedPlot.buildingType ?? this.rules.defaultBuilding;
        const bLabel = getBuildingLevelTitle(bType, ownedPlot.level);
        eventType = 'chat';
        autoReply = `Halo @${username}! Propertimu di kavling ${ownedPlot.id} (${bLabel} Lv.${ownedPlot.level}) sudah berdiri megah.`;
      } else {
        const { plot: targetPlot } = this.findOrExpandEmptyPlot(requestedPlotId);
        const bType = requestedBuilding ?? this.rules.defaultBuilding;
        targetPlot.ownerUsername = username;
        targetPlot.ownerNickname = nickname;
        targetPlot.buildingType = bType;
        targetPlot.level = 1;
        targetPlot.builtAt = now;
        targetPlot.updatedAt = now;

        const anchor = getPlotAnchorPosition(targetPlot);
        villager.plotId = targetPlot.id;
        villager.x = anchor.x;
        villager.y = anchor.y;
        villager.coins += 200;
        this.townTreasury += 200;

        ownedPlot = targetPlot;
        eventType = 'buy';
        activePlotId = targetPlot.id;
        activeBuilding = bType;
        activeLevel = 1;
        const bLabel = getBuildingLevelTitle(bType, 1);
        autoReply =
          this.rules.aiStrictness === 'selektif'
            ? `Cie warga baru @${username}! Yaudah gue ACC lah, selamat datang di ${this.townName}! Awas aja Kavling ${targetPlot.id} gak dirawat!`
            : formatReply(this.rules.replyTemplates.onBuy, {
                nama: username,
                lahan: targetPlot.id,
                bangunan: bLabel,
                level: 1,
              });
      }
    } else {
      villager.coins += 10;
      eventType = 'chat';
      if (ownedPlot) {
        const bType = ownedPlot.buildingType ?? this.rules.defaultBuilding;
        const bLabel = getBuildingLevelTitle(bType, ownedPlot.level);
        autoReply = `Halo @${username}! Senang melihatmu mampir ke ${bLabel} milikmu di kavling ${ownedPlot.id}.`;
      } else {
        autoReply = formatReply(this.rules.replyTemplates.onChat, { nama: username });
      }
    }

    villager.lastReply = autoReply;
    villager.lastReplyAt = now;

    this.host = {
      ...this.host,
      status: 'acc',
      targetPlotId: activePlotId ?? null,
      lastUsername: username,
      lastComment: comment,
      lastReply: autoReply,
      lastReason: 'ACC · Mode Aturan Cepat',
      updatedAt: now,
    };

    const event: LiveFeedEvent = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      type: eventType,
      decision: 'ACC',
      reason: 'ACC · Mode Aturan Cepat',
      username,
      nickname,
      comment,
      autoReply,
      plotId: activePlotId,
      buildingType: activeBuilding,
      level: activeLevel,
      timestamp: now,
      source: payload.source,
    };

    this.feed.unshift(event);
    if (this.feed.length > 60) {
      this.feed = this.feed.slice(0, 60);
    }

    this.save();
    return { event, snapshot: this.getSnapshot() };
  }

  public async processGiftWithAI(
    payload: IncomingGiftPayload,
    onHostThinking?: (host: HostState) => void,
  ): Promise<{
    event: LiveFeedEvent;
    snapshot: GameStateSnapshot;
  }> {
    const username = normalizeUsername(payload.username);
    const repeat = Math.max(1, payload.repeatCount);
    const giftLabel = `${repeat}x ${payload.giftName}`;
    const totalDiamonds = Math.max(1, (payload.diamondCount ?? 5) * repeat);

    if (this.rules.aiHostEnabled) {
      this.host = {
        ...this.host,
        status: 'thinking',
        lastUsername: username,
        lastComment: `Gift ${giftLabel}`,
        lastReply: `${this.host.hostName} terkejut dapat gift ${giftLabel} dari @${username}...`,
        updatedAt: Date.now(),
      };
      onHostThinking?.(this.host);
    }

    const baseResult = this.processGift(payload);

    if (this.rules.aiHostEnabled) {
      const bType = baseResult.event.buildingType ?? 'rumah';
      const level = baseResult.event.level ?? 1;
      const bLabel = getBuildingLevelTitle(bType, level);
      const wasNewHome = baseResult.event.reason?.includes('Rumah Baru') ?? false;

      const aiGiftReply = await generateGiftWelcomeWithAIHost({
        hostName: this.host.hostName,
        townName: this.townName,
        username,
        giftLabel,
        totalDiamonds,
        plotId: baseResult.event.plotId ?? null,
        buildingLabel: bLabel,
        level,
        wasNewHome,
        strictness: this.rules.aiStrictness,
      });

      if (aiGiftReply) {
        const finalReply = baseResult.event.plotId
          ? `${aiGiftReply} (Kavling ${baseResult.event.plotId} · Lv.${level})`
          : aiGiftReply;
        baseResult.event.autoReply = finalReply;
        this.host.lastReply = finalReply;
        this.host.updatedAt = Date.now();
        const villager = this.villagers.get(username.toLowerCase());
        if (villager) {
          villager.lastReply = finalReply;
          villager.lastReplyAt = this.host.updatedAt;
        }
        this.save();
        return { event: baseResult.event, snapshot: this.getSnapshot() };
      }
    }

    return baseResult;
  }

  public processGift(payload: IncomingGiftPayload): {
    event: LiveFeedEvent;
    snapshot: GameStateSnapshot;
  } {
    const username = normalizeUsername(payload.username);
    const nickname = (payload.nickname || username).trim().slice(0, 40);
    const now = Date.now();
    const repeat = Math.max(1, payload.repeatCount);
    const totalDiamonds = Math.max(1, (payload.diamondCount ?? 5) * repeat);

    const villager = this.ensureVillager(username, nickname, payload.avatarUrl);
    villager.lastActiveAt = now;
    villager.coins += totalDiamonds * 10;
    this.townTreasury += totalDiamonds * 10;

    // Level boost scales generously for Lv.1..99 progression!
    const levelBoost =
      totalDiamonds >= 1000 ? 15 : totalDiamonds >= 200 ? 6 : totalDiamonds >= 50 ? 3 : 1;

    let ownedPlot = this.plots.find((p) => p.ownerUsername?.toLowerCase() === villager.id);
    let wasNewHome = false;

    if (!ownedPlot) {
      const { plot: emptyPlot } = this.findOrExpandEmptyPlot();
      emptyPlot.ownerUsername = username;
      emptyPlot.ownerNickname = nickname;
      emptyPlot.buildingType = 'rumah';
      emptyPlot.level = totalDiamonds >= 50 ? clampLevel(levelBoost) : 1;
      emptyPlot.builtAt = now;
      emptyPlot.updatedAt = now;
      const anchor = getPlotAnchorPosition(emptyPlot);
      villager.plotId = emptyPlot.id;
      villager.x = anchor.x;
      villager.y = anchor.y;
      ownedPlot = emptyPlot;
      wasNewHome = true;
    } else if (ownedPlot.level < MAX_BUILDING_LEVEL) {
      ownedPlot.level = clampLevel(ownedPlot.level + levelBoost);
      ownedPlot.updatedAt = now;
    }

    const giftLabel = `${repeat}x ${payload.giftName}`;
    const bType = ownedPlot?.buildingType ?? 'rumah';
    const bName = ownedPlot ? getBuildingLevelTitle(bType, ownedPlot.level) : 'Kota';

    const autoReply = ownedPlot
      ? wasNewHome
        ? `Wih gila makasih banyak @${username} atas gift ${giftLabel}! Selamat datang warga baru, Kavling ${ownedPlot.id} (${bName} Lv.${ownedPlot.level}) resmi jadi milikmu!`
        : `Mantap jiwa sultan @${username} kirim ${giftLabel}! Rumahmu di Kavling ${ownedPlot.id} langsung dibangun makin megah ke ${bName} (Lv.${ownedPlot.level})!`
      : formatReply(this.rules.replyTemplates.onGift, {
          nama: username,
          lahan: 'Kota',
          gift: giftLabel,
          level: 1,
        });

    villager.lastComment = `Mengirim gift ${giftLabel}`;
    villager.lastReply = autoReply;
    villager.lastReplyAt = now;

    this.host = {
      ...this.host,
      status: 'acc',
      targetPlotId: ownedPlot?.id ?? null,
      lastUsername: username,
      lastComment: `Gift ${giftLabel}`,
      lastReply: autoReply,
      lastReason: wasNewHome ? 'ACC Gift · Rumah Baru Lv.1' : `ACC Gift · Upgrade ke Lv.${ownedPlot?.level ?? 1}`,
      updatedAt: now,
    };

    const event: LiveFeedEvent = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      type: 'gift',
      decision: 'ACC',
      reason: this.host.lastReason ?? undefined,
      username,
      nickname,
      comment: `Mengirim ${giftLabel}`,
      autoReply,
      plotId: ownedPlot?.id,
      buildingType: ownedPlot?.buildingType ?? undefined,
      level: ownedPlot?.level,
      timestamp: now,
      source: payload.source,
    };

    this.feed.unshift(event);
    if (this.feed.length > 60) {
      this.feed = this.feed.slice(0, 60);
    }

    this.save();
    return { event, snapshot: this.getSnapshot() };
  }
}
