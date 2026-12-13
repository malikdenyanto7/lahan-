export type BuildingType = 'rumah' | 'kafe' | 'toko' | 'taman' | 'menara';

export const MAX_BUILDING_LEVEL = 99;

export type BuildingLevel = number;

export interface BuildingCatalogItem {
  id: BuildingType;
  label: string;
  levelNames: [string, string, string, string, string];
  keywords: string[];
  description: string;
}

export const BUILDING_CATALOG: Record<BuildingType, BuildingCatalogItem> = {
  rumah: {
    id: 'rumah',
    label: 'Hunian',
    levelNames: [
      'Apartemen Studio',
      'Rumah Modern',
      'Vila Kolam Renang',
      'Mansion Beverly',
      'Mega Mansion Helipad',
    ],
    keywords: ['rumah', 'home', 'house', 'vila', 'villa', 'mansion', 'istana'],
    description: 'Hunian modern bergaya Los Santos yang berevolusi tiap level hingga Lv.99.',
  },
  kafe: {
    id: 'kafe',
    label: 'Kafe & Club',
    levelNames: [
      'Kopi Tepi Jalan',
      'Bistro Teras',
      'Lounge Rooftop',
      'Beach Club Mewah',
      'Sky Lounge Penthouse',
    ],
    keywords: ['kafe', 'cafe', 'kopi', 'coffee', 'warung', 'club', 'lounge'],
    description: 'Tempat nongkrong ikonik di tepi bulevar kota hingga Lv.99.',
  },
  toko: {
    id: 'toko',
    label: 'Showroom & Toko',
    levelNames: [
      'Kios Kota',
      'Boutique Modern',
      'Showroom Mobil',
      'Plaza Komersial',
      'Grand Mall Helipad',
    ],
    keywords: ['toko', 'shop', 'store', 'kios', 'showroom', 'mall', 'jualan'],
    description: 'Pusat bisnis dan showroom supercar warga hingga Lv.99.',
  },
  taman: {
    id: 'taman',
    label: 'Taman Kota',
    levelNames: [
      'Taman Palem',
      'Plaza Air Mancur',
      'Taman Amfiteater',
      'Botanical Resort',
      'Monumen Emas Kota',
    ],
    keywords: ['taman', 'park', 'kebun', 'bunga', 'garden', 'resort'],
    description: 'Area hijau pesisir dengan palem, air mancur, dan monumen hingga Lv.99.',
  },
  menara: {
    id: 'menara',
    label: 'Menara & Kantor',
    levelNames: [
      'Kantor Pos Jaga',
      'Menara Bisnis',
      'Gedung Kaca',
      'Skyscraper Suite',
      'Maze Bank Landmark',
    ],
    keywords: ['menara', 'tower', 'gedung', 'kantor', 'skyscraper'],
    description: 'Pencakar langit megah di pusat kota hingga Lv.99.',
  },
};

const EXTENDED_TIER_NAMES: Record<BuildingType, string[]> = {
  rumah: [
    'Apartemen Studio',
    'Rumah Modern',
    'Vila Kolam Renang',
    'Mansion Beverly',
    'Mega Mansion Helipad',
    'Residence Eksekutif',
    'Estate Sultan',
    'Penthouse Berlian',
    'Istana Nusantara',
    'Imperial Mega Palace',
  ],
  kafe: [
    'Kopi Tepi Jalan',
    'Bistro Teras',
    'Lounge Rooftop',
    'Beach Club Mewah',
    'Sky Lounge Penthouse',
    'Neo Neon Club',
    'Sunset Skybar',
    'Diamond VIP Lounge',
    'Royal Galaxy Club',
    'Imperial SkyDome',
  ],
  toko: [
    'Kios Kota',
    'Boutique Modern',
    'Showroom Mobil',
    'Plaza Komersial',
    'Grand Mall Helipad',
    'Supercar Gallery',
    'Trade Center',
    'Diamond Galleria',
    'Sovereign Expo',
    'Imperial World Mall',
  ],
  taman: [
    'Taman Palem',
    'Plaza Air Mancur',
    'Taman Amfiteater',
    'Botanical Resort',
    'Monumen Emas Kota',
    'Taman Konservatori',
    'Sanctuary Oasis',
    'Garden of Diamonds',
    'Citadel Eden Park',
    'Imperial Crown Sanctuary',
  ],
  menara: [
    'Kantor Pos Jaga',
    'Menara Bisnis',
    'Gedung Kaca',
    'Skyscraper Suite',
    'Maze Bank Landmark',
    'Nexus Spire',
    'Titanium Tower',
    'Diamond Apex',
    'Celestial Spire',
    'Imperial Zenith Tower',
  ],
};

export function getBuildingLevelTitle(type: BuildingType, level: number): string {
  const lvl = Math.max(1, Math.min(MAX_BUILDING_LEVEL, Math.round(level)));
  const tiers = EXTENDED_TIER_NAMES[type] ?? EXTENDED_TIER_NAMES.rumah;
  let idx = 0;
  if (lvl === 1) idx = 0;
  else if (lvl <= 3) idx = 1;
  else if (lvl <= 6) idx = 2;
  else if (lvl <= 11) idx = 3;
  else if (lvl <= 19) idx = 4;
  else if (lvl <= 34) idx = 5;
  else if (lvl <= 54) idx = 6;
  else if (lvl <= 74) idx = 7;
  else if (lvl <= 94) idx = 8;
  else idx = 9;
  const baseName = tiers[idx] ?? tiers[0];
  return lvl === MAX_BUILDING_LEVEL ? `${baseName} (Maks)` : baseName;
}

export interface CharacterAppearance {
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  hairStyle: 'short' | 'bob' | 'cap' | 'beanie' | 'spiky';
}

export interface Villager {
  id: string;
  username: string;
  nickname: string;
  avatarUrl?: string;
  appearance: CharacterAppearance;
  plotId: string | null;
  x: number;
  y: number;
  coins: number;
  commentCount: number;
  lastComment: string;
  lastReply: string;
  lastReplyAt: number;
  lastActiveAt: number;
}

export interface Plot {
  id: string;
  row: number;
  col: number;
  ownerUsername: string | null;
  ownerNickname: string | null;
  buildingType: BuildingType | null;
  level: BuildingLevel;
  builtAt: number | null;
  updatedAt: number | null;
}

export type LiveEventType =
  | 'buy'
  | 'build'
  | 'upgrade'
  | 'locate'
  | 'chat'
  | 'gift'
  | 'reject'
  | 'system';

export interface LiveFeedEvent {
  id: string;
  type: LiveEventType;
  decision?: 'ACC' | 'TOLAK';
  reason?: string;
  username: string;
  nickname: string;
  comment: string;
  autoReply: string;
  plotId?: string;
  buildingType?: BuildingType;
  level?: number;
  timestamp: number;
  source: 'tiktok' | 'webhook' | 'test';
}

export interface HostState {
  hostName: string;
  status: 'idle' | 'thinking' | 'acc' | 'reject';
  targetPlotId: string | null;
  lastUsername: string | null;
  lastComment: string | null;
  lastReply: string;
  lastReason: string | null;
  updatedAt: number;
}

export type HostVoiceName = 'Puck' | 'Fenrir' | 'Charon' | 'Kore' | 'Zephyr';

export type HostTtsProvider = 'free-neural' | 'gemini';

export interface GameRules {
  aiHostEnabled: boolean;
  aiStrictness: 'ramah' | 'selektif';
  hostVoiceName?: HostVoiceName;
  ttsProvider?: HostTtsProvider;
  autoSpawnOnAnyComment: boolean;
  defaultBuilding: BuildingType;
  buyKeywords: string;
  buildKeywords: string;
  upgradeKeywords: string;
  locateKeywords?: string;
  replyTemplates: {
    onBuy: string;
    onBuild: string;
    onUpgrade: string;
    onChat: string;
    onFull: string;
    onGift: string;
  };
}

export interface TikTokConnectionStatus {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  targetUsername: string | null;
  viewerCount: number;
  roomId: string | null;
  errorMessage: string | null;
  connectedAt: number | null;
}

export interface TownStats {
  totalPlots: number;
  occupiedPlots: number;
  totalVillagers: number;
  totalCommentsProcessed: number;
  townTreasury: number;
  aiApprovedCount: number;
  aiRejectedCount: number;
}

export interface GameStateSnapshot {
  townName: string;
  plots: Plot[];
  villagers: Villager[];
  feed: LiveFeedEvent[];
  rules: GameRules;
  host: HostState;
  tiktok: TikTokConnectionStatus;
  stats: TownStats;
}

export interface IncomingCommentPayload {
  username: string;
  nickname?: string;
  avatarUrl?: string;
  comment: string;
  source: 'tiktok' | 'webhook' | 'test';
}

export interface IncomingGiftPayload {
  username: string;
  nickname?: string;
  avatarUrl?: string;
  giftName: string;
  repeatCount: number;
  diamondCount?: number;
  source: 'tiktok' | 'webhook' | 'test';
}

export type ServerWsMessage =
  | { type: 'state:init'; payload: GameStateSnapshot }
  | { type: 'state:update'; payload: GameStateSnapshot }
  | { type: 'host:status'; payload: HostState }
  | { type: 'event:new'; payload: { event: LiveFeedEvent; snapshot: GameStateSnapshot } }
  | { type: 'tiktok:status'; payload: TikTokConnectionStatus };
