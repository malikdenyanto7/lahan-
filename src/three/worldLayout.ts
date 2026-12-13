import type { Plot, Villager } from '../types/game';

export const CLUSTER_COLS = 4;
export const CLUSTER_ROWS = 4;
export const COLS_PER_CLUSTER = 10;
export const ROWS_PER_CLUSTER = 5;

export const CLUSTER_X_CENTERS = [-158.5, -52.5, 52.5, 186.5] as const;
export const CLUSTER_Z_CENTERS = [-140.5, -73.0, 73.0, 140.5] as const;

export const PLOT_SPACING_X = 8.4;
export const PLOT_SPACING_Z = 9.8;

// Exact paved orthogonal road network (outer belts + central & southern mega avenues)
export const VERTICAL_ROADS = [-262, -212, -105, 0, 105, 135, 238, 286] as const;
export const HORIZONTAL_ROADS = [-175, -106, -40, 0, 40, 106, 175, 228] as const;
export const BRIDGED_HORIZ_ROADS = [-106, -40, 0, 40, 106, 175, 228] as const;
export const RIVER_CENTER_X = 120;

export interface Waypoint2D {
  x: number;
  z: number;
  yaw?: number;
}

export interface RoamSpot {
  name: string;
  x: number;
  z: number;
  yaw: number;
}

export const CITIZEN_ROAM_SPOTS: RoamSpot[] = [
  { name: 'Grand Mall Pusat', x: 52.5, z: -3.2, yaw: Math.PI },
  { name: 'Gedung TikTok HQ', x: 17.0, z: -3.2, yaw: Math.PI },
  { name: 'RSUD Kota Utama', x: 89.0, z: -3.2, yaw: Math.PI },
  { name: 'Hotel Bintang 5', x: 52.5, z: 3.2, yaw: 0 },
  { name: 'Gereja Katedral', x: 17.0, z: 3.2, yaw: 0 },
  { name: 'SPBU Jembatan', x: 89.0, z: 3.2, yaw: 0 },
  { name: 'Sekolah Nusantara', x: -87.0, z: -3.2, yaw: Math.PI },
  { name: 'Masjid Agung Raya', x: -54.0, z: -3.2, yaw: Math.PI },
  { name: 'SPBU Pusat Barat', x: -87.0, z: 3.2, yaw: 0 },
  { name: 'Lapangan & Stadion', x: -52.5, z: 3.2, yaw: 0 },
  { name: 'Taman Kota Air Mancur', x: -17.0, z: 3.2, yaw: 0 },
  { name: 'Sawah Berteras', x: -139.0, z: -3.2, yaw: Math.PI },
  { name: 'Perkebunan Buah', x: -187.0, z: -3.2, yaw: Math.PI },
  { name: 'Peternakan Kota', x: -146.0, z: 3.2, yaw: 0 },
  { name: 'Minimarket & Toko', x: 180.0, z: -3.2, yaw: Math.PI },
  { name: 'Mall Timur XXI', x: 226.0, z: -3.2, yaw: Math.PI },
  { name: 'Sekolah Timur', x: 176.0, z: 3.2, yaw: 0 },
  { name: 'Kampus Universitas Mega', x: -56.0, z: 178.4, yaw: 0 },
  { name: 'Dunia Fantasi & Bianglala', x: 4.0, z: 178.4, yaw: 0 },
  { name: 'Mall Selatan Plaza', x: 64.0, z: 178.4, yaw: 0 },
  { name: 'Perkebunan Teh & Kincir', x: -176.0, z: 178.4, yaw: 0 },
  { name: 'Kawasan Pabrik Barat', x: -126.0, z: 178.4, yaw: 0 },
  { name: 'Masjid Kubah Emas', x: 154.0, z: 178.4, yaw: 0 },
  { name: 'Gereja Bukit Selatan', x: 188.0, z: 178.4, yaw: 0 },
  { name: 'Jembatan Merah', x: 120.0, z: 2.2, yaw: 0 },
  { name: 'Rumah Sakit Medika', x: 262.0, z: 3.2, yaw: 0 },
];

export function getClusterPosition(row: number, col: number): {
  clusterRow: number;
  clusterCol: number;
  localRow: number;
  localCol: number;
} {
  return {
    clusterRow: Math.floor(row / ROWS_PER_CLUSTER),
    clusterCol: Math.floor(col / COLS_PER_CLUSTER),
    localRow: row % ROWS_PER_CLUSTER,
    localCol: col % COLS_PER_CLUSTER,
  };
}

export function getPlotWorldPosition(row: number, col: number): { x: number; z: number } {
  const { clusterRow, clusterCol, localRow, localCol } = getClusterPosition(row, col);
  const cx = CLUSTER_X_CENTERS[clusterCol] ?? CLUSTER_X_CENTERS[0];
  const cz =
    clusterRow < CLUSTER_Z_CENTERS.length
      ? CLUSTER_Z_CENTERS[clusterRow]
      : 140.5 + (clusterRow - 3) * 68.0;

  return {
    x: cx + (localCol - (COLS_PER_CLUSTER - 1) / 2) * PLOT_SPACING_X,
    z: cz + (localRow - (ROWS_PER_CLUSTER - 1) / 2) * PLOT_SPACING_Z,
  };
}

export function getVillagerHomePosition(
  villager: Villager,
  plots: Plot[],
): { x: number; z: number; yaw: number } {
  if (villager.plotId) {
    const plot = plots.find((p) => p.id === villager.plotId);
    if (plot) {
      const pos = getPlotWorldPosition(plot.row, plot.col);
      const faceNorthSide = plot.row % 5 < 3;
      return {
        x: pos.x + 2.0,
        z: pos.z + (faceNorthSide ? 3.85 : -3.85),
        yaw: faceNorthSide ? Math.PI : 0,
      };
    }
  }

  const normX = (villager.x - 50) / 50;
  return {
    x: normX * 26.0,
    z: normX >= 0 ? 3.2 : -3.2,
    yaw: normX > 0 ? -Math.PI / 2 : Math.PI / 2,
  };
}

function nearestFrom(val: number, candidates: readonly number[]): number {
  let best = candidates[0];
  let bestDist = Math.abs(val - best);
  for (const c of candidates) {
    const d = Math.abs(val - c);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

export function buildStrictRoadPath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  finalYaw: number,
): Waypoint2D[] {
  const pts: Waypoint2D[] = [];

  if (Math.hypot(toX - fromX, toZ - fromZ) < 6 && Math.abs(toZ - fromZ) < 2.2) {
    pts.push({ x: toX, z: toZ, yaw: finalYaw });
    return pts;
  }

  const startVertX = nearestFrom(fromX, VERTICAL_ROADS);
  const endVertX = nearestFrom(toX, VERTICAL_ROADS);

  const crossesRiver =
    (fromX < RIVER_CENTER_X && toX > RIVER_CENTER_X) ||
    (fromX > RIVER_CENTER_X && toX < RIVER_CENTER_X);

  const horizPool = crossesRiver ? BRIDGED_HORIZ_ROADS : HORIZONTAL_ROADS;
  const midZ = (fromZ + toZ) / 2;
  const highwayZ = nearestFrom(midZ, horizPool);

  if (Math.abs(fromX - startVertX) > 0.25) {
    pts.push({ x: startVertX, z: fromZ });
  }
  if (Math.abs(fromZ - highwayZ) > 0.25) {
    pts.push({ x: startVertX, z: highwayZ });
  }
  if (Math.abs(startVertX - endVertX) > 0.25) {
    pts.push({ x: endVertX, z: highwayZ });
  }
  if (Math.abs(highwayZ - toZ) > 0.25) {
    pts.push({ x: endVertX, z: toZ });
  }

  pts.push({ x: toX, z: toZ, yaw: finalYaw });
  return pts;
}
