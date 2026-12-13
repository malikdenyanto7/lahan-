import * as THREE from 'three';
import type { BuildingLevel, BuildingType } from '../types/game';

export interface BuildingAnimData {
  spinners: { obj: THREE.Object3D; speed: number; axis: 'x' | 'y' | 'z' }[];
  heliRotors: {
    heliGroup: THREE.Group;
    mainRotor: THREE.Object3D;
    tailRotor: THREE.Object3D;
    baseY: number;
    phase: number;
  }[];
  waterMeshes: { mesh: THREE.Mesh; baseY: number }[];
  fountainJets: { mesh: THREE.Mesh; baseY: number; phase: number }[];
  blinkLights: { mesh: THREE.Mesh; phase: number; speed: number }[];
  bobbers: { obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }[];
}

function addPart(
  group: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function disposeGroup(group: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (!disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) {
          if (!disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      } else if (obj.material && !disposedMats.has(obj.material)) {
        disposedMats.add(obj.material);
        obj.material.dispose();
      }
    }
  });
}

interface TierPalette {
  wall: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  warmWindow: THREE.MeshStandardMaterial;
  neon: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  beaconRed: THREE.MeshStandardMaterial;
  beaconCyan: THREE.MeshStandardMaterial;
  helipad: THREE.MeshStandardMaterial;
}

function createTierPalette(level: number, helipadTex: THREE.CanvasTexture): TierPalette {
  // Palette shifts progressively through 8 architectural eras from Lv.1 to Lv.99
  let wallColor = 0xf8f4ec;
  let secColor = 0x1e293b;
  let trimColor = 0x92400e;
  let glassColor = 0x38bdf8;
  let glassEmissive = 0x0369a1;
  let neonColor = 0xf59e0b;

  if (level >= 90) {
    // Imperial Mythic Gold & Diamond
    wallColor = 0xfffbeb;
    secColor = 0x09090b;
    trimColor = 0xfbbf24;
    glassColor = 0x67e8f9;
    glassEmissive = 0x0891b2;
    neonColor = 0xfde047;
  } else if (level >= 70) {
    // Diamond Crystal & Sapphire
    wallColor = 0xe0f2fe;
    secColor = 0x0f172a;
    trimColor = 0x38bdf8;
    glassColor = 0x7dd3fc;
    glassEmissive = 0x0284c7;
    neonColor = 0x22d3ee;
  } else if (level >= 50) {
    // Executive Obsidian & Royal Purple-Gold
    wallColor = 0xf1f5f9;
    secColor = 0x111827;
    trimColor = 0xa855f7;
    glassColor = 0x60a5fa;
    glassEmissive = 0x2563eb;
    neonColor = 0xc084fc;
  } else if (level >= 30) {
    // Titanium Cyber & Emerald Cyan
    wallColor = 0xe2e8f0;
    secColor = 0x1e293b;
    trimColor = 0x10b981;
    glassColor = 0x38bdf8;
    glassEmissive = 0x0369a1;
    neonColor = 0x34d399;
  } else if (level >= 15) {
    // Beverly Gold & Dark Slate
    wallColor = 0xfef3c7;
    secColor = 0x1e293b;
    trimColor = 0xf59e0b;
    glassColor = 0x38bdf8;
    glassEmissive = 0x0284c7;
    neonColor = 0xfbbf24;
  } else if (level >= 5) {
    // Modern Coastal Luxury
    wallColor = 0xfafaf9;
    secColor = 0x334155;
    trimColor = 0x0ea5e9;
    glassColor = 0x38bdf8;
    glassEmissive = 0x0369a1;
    neonColor = 0x38bdf8;
  }

  return {
    wall: new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.48, metalness: level >= 50 ? 0.25 : 0.06 }),
    secondary: new THREE.MeshStandardMaterial({ color: secColor, roughness: 0.38, metalness: 0.35 }),
    trim: new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.28, metalness: level >= 15 ? 0.72 : 0.18 }),
    glass: new THREE.MeshStandardMaterial({
      color: glassColor,
      roughness: 0.1,
      metalness: 0.75,
      emissive: glassEmissive,
      emissiveIntensity: Math.min(0.75, 0.2 + level * 0.004),
    }),
    warmWindow: new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.18,
      metalness: 0.2,
      emissive: 0xf59e0b,
      emissiveIntensity: Math.min(0.9, 0.45 + level * 0.004),
    }),
    neon: new THREE.MeshStandardMaterial({
      color: neonColor,
      roughness: 0.2,
      metalness: 0.4,
      emissive: neonColor,
      emissiveIntensity: Math.min(1.2, 0.55 + level * 0.006),
    }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7, metalness: 0.08 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75, metalness: 0.05 }),
    water: new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.08,
      metalness: 0.25,
      emissive: 0x0284c7,
      emissiveIntensity: 0.24,
    }),
    gold: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.88 }),
    beaconRed: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
    beaconCyan: new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
    helipad: new THREE.MeshStandardMaterial({
      map: helipadTex,
      roughness: 0.55,
      metalness: 0.15,
    }),
  };
}

function attachParkedHelicopter(
  group: THREE.Group,
  anim: BuildingAnimData,
  pal: TierPalette,
  x: number,
  y: number,
  z: number,
  scale = 0.62,
): void {
  const heli = new THREE.Group();
  heli.position.set(x, y, z);
  heli.scale.setScalar(scale);

  const hullMat = pal.secondary;
  const accentMat = pal.gold;

  // Fuselage
  addPart(heli, new THREE.BoxGeometry(1.15, 0.44, 0.52), hullMat, 0, 0.34, 0);
  addPart(heli, new THREE.SphereGeometry(0.28, 12, 10), pal.glass, 0.52, 0.34, 0);
  // Tail boom
  addPart(heli, new THREE.BoxGeometry(1.05, 0.14, 0.14), accentMat, -0.95, 0.36, 0);
  addPart(heli, new THREE.BoxGeometry(0.18, 0.34, 0.08), hullMat, -1.42, 0.48, 0);
  // Landing skids
  for (const sz of [-0.28, 0.28]) {
    addPart(heli, new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), pal.concrete, 0, 0.05, sz).rotation.z =
      Math.PI / 2;
  }

  // Spinning Main Rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.64, 0);
  addPart(mainRotor, new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), accentMat, 0, -0.05, 0);
  addPart(mainRotor, new THREE.BoxGeometry(2.1, 0.03, 0.11), pal.concrete, 0, 0.02, 0);
  addPart(mainRotor, new THREE.BoxGeometry(0.11, 0.03, 2.1), pal.concrete, 0, 0.02, 0);
  heli.add(mainRotor);

  // Spinning Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-1.42, 0.52, 0.1);
  addPart(tailRotor, new THREE.BoxGeometry(0.06, 0.46, 0.03), accentMat, 0, 0, 0);
  heli.add(tailRotor);

  group.add(heli);
  anim.heliRotors.push({
    heliGroup: heli,
    mainRotor,
    tailRotor,
    baseY: y,
    phase: Math.random() * Math.PI * 2,
  });
}

function attachSkyCrown(
  group: THREE.Group,
  anim: BuildingAnimData,
  pal: TierPalette,
  level: number,
  topY: number,
  radius: number,
): void {
  // Architectural crown evolution from Lv.10 -> Lv.99!
  if (level >= 12) {
    // Corner rooftop beacons
    const r = Math.min(1.5, radius);
    const corners: [number, number][] =
      level >= 35
        ? [
            [-r, -r],
            [r, -r],
            [-r, r],
            [r, r],
          ]
        : [
            [-r, -r],
            [r, -r],
          ];
    corners.forEach(([bx, bz], idx) => {
      addPart(group, new THREE.CylinderGeometry(0.04, 0.06, 0.42, 6), pal.secondary, bx, topY + 0.21, bz);
      const bulb = addPart(
        group,
        new THREE.SphereGeometry(0.085, 8, 8),
        idx % 2 === 0 ? pal.beaconRed : pal.beaconCyan,
        bx,
        topY + 0.46,
        bz,
        false,
      );
      anim.blinkLights.push({ mesh: bulb, phase: idx * 1.4, speed: 3.4 + (level % 3) * 0.4 });
    });
  }

  if (level >= 40) {
    // Rotating Holographic Kinetic Halo Ring
    const halo = new THREE.Group();
    halo.position.set(0, topY + 0.85, 0);
    const ringRadius = Math.min(1.45, radius * 0.92);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, 0.065, 8, 28), pal.neon);
    torus.rotation.x = Math.PI / 2;
    halo.add(torus);

    const orbCount = Math.min(8, 3 + Math.floor((level - 40) / 10));
    for (let i = 0; i < orbCount; i++) {
      const a = (i / orbCount) * Math.PI * 2;
      addPart(
        halo,
        new THREE.OctahedronGeometry(0.11, 0),
        pal.gold,
        Math.cos(a) * ringRadius,
        0,
        Math.sin(a) * ringRadius,
        false,
      );
    }
    group.add(halo);
    anim.spinners.push({ obj: halo, speed: 0.9 + (level % 5) * 0.15, axis: 'y' });
  }

  if (level >= 75) {
    // Floating Diamond Apex Crystal
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32 + (level - 75) * 0.008, 0),
      level >= 95 ? pal.gold : pal.glass,
    );
    const cy = topY + 1.45;
    crystal.position.set(0, cy, 0);
    crystal.castShadow = true;
    group.add(crystal);
    anim.bobbers.push({ obj: crystal, baseY: cy, amp: 0.18, speed: 2.4, phase: 0 });
    anim.spinners.push({ obj: crystal, speed: 1.4, axis: 'y' });
  }
}

export function createLosSantosBuilding(
  type: BuildingType,
  level: BuildingLevel,
  helipadTex: THREE.CanvasTexture,
): THREE.Group {
  const lvl = Math.max(1, Math.min(99, Math.round(level)));
  const group = new THREE.Group();
  const anim: BuildingAnimData = {
    spinners: [],
    heliRotors: [],
    waterMeshes: [],
    fountainJets: [],
    blinkLights: [],
    bobbers: [],
  };
  group.userData.anim = anim;

  const pal = createTierPalette(lvl, helipadTex);

  // Subtle per-level architectural progression metrics so EVERY single level 1 -> 99 changes silhouette!
  const subStep = (lvl - 1) % 3; // 0 = new major floor/mass, 1 = facade wing/balcony boost, 2 = roof trim/fixture upgrade
  const microPitch = (lvl % 10) * 0.032; // Continuous smooth elevation nudge on every single level!

  if (type === 'rumah') {
    // Base terrace (stays inside 3.85 x 3.85 local footprint)
    const terraceH = 0.2 + Math.min(0.25, lvl * 0.0025);
    addPart(group, new THREE.BoxGeometry(3.85, terraceH, 3.85), pal.concrete, 0, terraceH / 2, 0);

    if (lvl === 1) {
      addPart(group, new THREE.BoxGeometry(2.5, 1.35, 2.2), pal.wall, 0, 0.88, -0.2);
      addPart(group, new THREE.BoxGeometry(2.75, 0.16, 2.45), pal.secondary, 0, 1.63, -0.2);
      addPart(group, new THREE.BoxGeometry(0.6, 1.05, 0.1), pal.wood, -0.5, 0.72, 0.92);
      addPart(group, new THREE.BoxGeometry(0.9, 0.75, 0.1), pal.glass, 0.55, 0.92, 0.92);
      return group;
    }

    // Stories climb smoothly: Lv.2 = 2 floors up to 16 distinct stepped villa/penthouse tiers at Lv.99!
    const tierStories = Math.min(16, 1 + Math.floor(lvl / 6) + (lvl <= 5 ? lvl - 1 : 0));
    const effectiveFloors = Math.max(2, Math.min(15, Math.round(1.5 + lvl * 0.135)));
    let curY = terraceH;

    for (let f = 0; f < effectiveFloors; f++) {
      const taper = Math.max(0.45, 1 - f * 0.042);
      const w = Math.min(3.68, (3.25 + Math.min(0.4, lvl * 0.005)) * taper);
      const d = Math.min(2.55, 2.35 * taper);
      const floorH = Math.max(0.68, 1.18 - effectiveFloors * 0.028) + (f === effectiveFloors - 1 ? microPitch : 0);
      const zCenter = -0.38;
      const offsetX = f % 2 === 1 && lvl >= 4 ? (f % 4 === 1 ? 0.14 : -0.14) : 0;

      const bodyMat = f % 2 === 0 ? pal.wall : pal.secondary;
      addPart(group, new THREE.BoxGeometry(w, floorH, d), bodyMat, offsetX, curY + floorH / 2, zCenter);

      // Front glass facade
      const winMat = f % 2 === 0 ? pal.warmWindow : pal.glass;
      addPart(
        group,
        new THREE.BoxGeometry(w * 0.78, floorH * 0.68, 0.1),
        winMat,
        offsetX,
        curY + floorH * 0.52,
        zCenter + d / 2 + 0.02,
      );

      // Floor slab / balcony rim
      const slabMat = f === effectiveFloors - 1 || lvl >= 15 ? pal.trim : pal.concrete;
      addPart(
        group,
        new THREE.BoxGeometry(w + 0.18, 0.1, d + 0.22),
        slabMat,
        offsetX,
        curY + floorH + 0.05,
        zCenter + 0.04,
      );

      // Exterior illuminated vertical ribs for higher levels
      if (lvl >= 7 && (f < tierStories || subStep >= 1)) {
        for (const sx of [-w / 2 - 0.04, w / 2 + 0.04]) {
          addPart(
            group,
            new THREE.BoxGeometry(0.08, floorH, 0.14),
            lvl >= 25 ? pal.neon : pal.gold,
            offsetX + sx,
            curY + floorH / 2,
            zCenter + d / 2,
            false,
          );
        }
      }

      curY += floorH + 0.1;
    }

    // Sub-step rooftop penthouse & balcony progression (guaranteed change every single level!)
    if (subStep >= 1) {
      const pentW = 1.45 + (lvl % 5) * 0.12;
      addPart(group, new THREE.BoxGeometry(pentW, 0.42, 1.15), pal.glass, -0.35, curY + 0.21, -0.38);
      addPart(group, new THREE.BoxGeometry(pentW + 0.16, 0.08, 1.3), pal.trim, -0.35, curY + 0.46, -0.38);
    }
    if (subStep === 2 || lvl % 3 === 0) {
      const mastH = 0.55 + (lvl % 7) * 0.14;
      addPart(group, new THREE.CylinderGeometry(0.04, 0.08, mastH, 8), pal.gold, 0.65, curY + mastH / 2, -0.4);
      const orb = addPart(group, new THREE.SphereGeometry(0.11, 10, 10), pal.neon, 0.65, curY + mastH + 0.1, -0.4, false);
      anim.blinkLights.push({ mesh: orb, phase: lvl * 0.4, speed: 3.0 });
    }

    // Swimming Pool in Front Courtyard (Lv.3+, grows & gains live fountains!)
    if (lvl >= 3) {
      const poolW = Math.min(3.15, 1.9 + lvl * 0.015);
      addPart(group, new THREE.BoxGeometry(poolW, 0.22, 1.12), pal.concrete, 0, terraceH + 0.1, 1.24);
      const poolMesh = addPart(
        group,
        new THREE.BoxGeometry(poolW - 0.26, 0.24, 0.88),
        pal.water,
        0,
        terraceH + 0.12,
        1.24,
        false,
      );
      anim.waterMeshes.push({ mesh: poolMesh, baseY: terraceH + 0.12 });

      if (lvl >= 10) {
        // Animated mini pool fountain jets!
        const jetCount = lvl >= 60 ? 3 : 2;
        for (let j = 0; j < jetCount; j++) {
          const jx = (j - (jetCount - 1) / 2) * 0.72;
          const jet = addPart(group, new THREE.CylinderGeometry(0.05, 0.08, 0.36, 8), pal.glass, jx, terraceH + 0.38, 1.24, false);
          anim.fountainJets.push({ mesh: jet, baseY: terraceH + 0.36, phase: j * 1.3 });
        }
      }
    }

    // Helipad + Spinning Helicopter (Lv.20+)
    if (lvl >= 20) {
      const padY = curY + (subStep >= 1 ? 0.52 : 0.06);
      addPart(group, new THREE.CylinderGeometry(0.76, 0.82, 0.08, 20), pal.helipad, 0.4, padY, -0.38);
      attachParkedHelicopter(group, anim, pal, 0.4, padY + 0.05, -0.38, 0.54);
      attachSkyCrown(group, anim, pal, lvl, padY + 0.45, 1.25);
    } else {
      attachSkyCrown(group, anim, pal, lvl, curY + 0.3, 1.25);
    }

    return group;
  }

  if (type === 'kafe') {
    const accentCoral = new THREE.MeshStandardMaterial({
      color: lvl >= 50 ? 0xec4899 : lvl >= 20 ? 0xf59e0b : 0xf97316,
      roughness: 0.35,
      emissive: lvl >= 30 ? 0xbe185d : 0x000000,
      emissiveIntensity: lvl >= 30 ? 0.25 : 0,
    });
    addPart(group, new THREE.BoxGeometry(3.85, 0.22, 3.85), pal.wood, 0, 0.11, 0);

    const floors = Math.max(1, Math.min(14, Math.round(1 + lvl * 0.13)));
    let curY = 0.22;
    for (let f = 0; f < floors; f++) {
      const taper = Math.max(0.55, 1 - f * 0.036);
      const w = Math.min(3.45, (3.0 + Math.min(0.45, lvl * 0.005)) * taper);
      const d = Math.min(2.4, 2.25 * taper);
      const fh = Math.max(0.72, 1.15 - floors * 0.022) + (f === floors - 1 ? microPitch : 0);

      addPart(group, new THREE.BoxGeometry(w, fh, d), f % 2 === 0 ? pal.wall : pal.secondary, 0, curY + fh / 2, -0.35);
      addPart(group, new THREE.BoxGeometry(w - 0.34, fh * 0.65, 0.12), pal.warmWindow, 0, curY + fh / 2, -0.35 + d / 2 + 0.02);
      addPart(
        group,
        new THREE.BoxGeometry(w + 0.24, 0.12, d + 0.24),
        f % 2 === 0 ? accentCoral : pal.neon,
        0,
        curY + fh + 0.06,
        -0.35,
      );
      curY += fh + 0.12;
    }

    // Outdoor patio tables & umbrellas (more umbrellas / stage lights as level climbs!)
    const patioPositions = lvl >= 12 ? [-1.25, 0, 1.25] : [-1.0, 1.0];
    patioPositions.forEach((px, idx) => {
      addPart(group, new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8), pal.secondary, px, 0.72, 1.28);
      const umbrella = addPart(
        group,
        new THREE.ConeGeometry(0.56, 0.26, 10),
        idx % 2 === 0 ? accentCoral : pal.neon,
        px,
        1.32,
        1.28,
      );
      anim.bobbers.push({ obj: umbrella, baseY: 1.32, amp: 0.03, speed: 1.8, phase: idx * 1.1 });
    });

    // Rotating Rooftop Coffee Cup / Neon DJ Sign on roof!
    const signGroup = new THREE.Group();
    signGroup.position.set(0, curY + 0.52, -0.35);
    const cupH = 0.45 + Math.min(0.45, lvl * 0.005);
    addPart(signGroup, new THREE.CylinderGeometry(0.32, 0.24, cupH, 14), pal.wall, 0, 0, 0);
    addPart(signGroup, new THREE.TorusGeometry(0.26, 0.04, 8, 16), pal.neon, 0, cupH * 0.48, 0).rotation.x = Math.PI / 2;
    if (subStep >= 1) {
      addPart(signGroup, new THREE.BoxGeometry(1.1 + (lvl % 4) * 0.15, 0.12, 0.14), accentCoral, 0, cupH * 0.75, 0, false);
    }
    group.add(signGroup);
    anim.spinners.push({ obj: signGroup, speed: 1.2 + (lvl % 4) * 0.18, axis: 'y' });

    if (lvl >= 25) {
      addPart(group, new THREE.CylinderGeometry(0.72, 0.72, 0.06, 20), pal.helipad, 0.9, curY + 0.04, -0.35);
      attachParkedHelicopter(group, anim, pal, 0.9, curY + 0.08, -0.35, 0.46);
    }
    attachSkyCrown(group, anim, pal, lvl, curY + 0.9, 1.2);
    return group;
  }

  if (type === 'toko') {
    const showroomBlue = new THREE.MeshStandardMaterial({
      color: lvl >= 60 ? 0xa855f7 : lvl >= 25 ? 0x06b6d4 : 0x2563eb,
      roughness: 0.28,
      metalness: 0.45,
      emissive: lvl >= 25 ? 0x0e7490 : 0x000000,
      emissiveIntensity: lvl >= 25 ? 0.25 : 0,
    });
    addPart(group, new THREE.BoxGeometry(3.85, 0.22, 3.85), pal.concrete, 0, 0.11, 0);

    const floors = Math.max(1, Math.min(14, Math.round(1 + lvl * 0.13)));
    let curY = 0.22;
    for (let f = 0; f < floors; f++) {
      const taper = Math.max(0.55, 1 - f * 0.032);
      const w = Math.min(3.55, (3.1 + Math.min(0.45, lvl * 0.005)) * taper);
      const d = Math.min(2.45, 2.32 * taper);
      const fh = Math.max(0.76, 1.18 - floors * 0.022) + (f === floors - 1 ? microPitch : 0);

      addPart(group, new THREE.BoxGeometry(w, fh, d), pal.secondary, 0, curY + fh / 2, -0.3);
      addPart(group, new THREE.BoxGeometry(w - 0.3, fh * 0.72, 0.12), pal.glass, 0, curY + fh / 2, -0.3 + d / 2 + 0.02);
      addPart(
        group,
        new THREE.BoxGeometry(w + 0.2, 0.13, d + 0.2),
        f === floors - 1 ? pal.gold : showroomBlue,
        0,
        curY + fh + 0.06,
        -0.3,
      );
      curY += fh + 0.13;
    }

    // Live Spinning Supercar Showroom Turntable on front apron (Lv.2+)!
    if (lvl >= 2) {
      const turntable = new THREE.Group();
      turntable.position.set(0, 0.22, 1.26);
      const carColor = lvl >= 75 ? 0xfbbf24 : lvl >= 35 ? 0x22d3ee : 0xef4444;
      const carPaint = new THREE.MeshStandardMaterial({ color: carColor, roughness: 0.16, metalness: 0.85 });

      addPart(turntable, new THREE.CylinderGeometry(0.92, 1.0, 0.14, 22), pal.concrete, 0, 0.07, 0);
      addPart(turntable, new THREE.TorusGeometry(0.95, 0.03, 6, 24), pal.neon, 0, 0.14, 0).rotation.x = Math.PI / 2;
      addPart(turntable, new THREE.BoxGeometry(1.16, 0.26, 0.56), carPaint, 0, 0.27, 0);
      addPart(turntable, new THREE.BoxGeometry(0.58, 0.18, 0.46), pal.glass, -0.05, 0.46, 0);
      // Spoiler upgrade at higher levels
      if (lvl >= 8) {
        addPart(turntable, new THREE.BoxGeometry(0.14, 0.12, 0.58), pal.gold, -0.54, 0.43, 0);
      }
      group.add(turntable);
      anim.spinners.push({ obj: turntable, speed: 0.75 + (lvl % 5) * 0.1, axis: 'y' });
    }

    // Rooftop spinning Billboard / Helipad
    if (subStep >= 1) {
      const roofSign = new THREE.Group();
      roofSign.position.set(-0.65, curY + 0.42, -0.3);
      addPart(roofSign, new THREE.BoxGeometry(1.15, 0.45, 0.12), pal.neon, 0, 0, 0, false);
      group.add(roofSign);
      anim.spinners.push({ obj: roofSign, speed: 0.8, axis: 'y' });
    }

    if (lvl >= 18) {
      addPart(group, new THREE.CylinderGeometry(0.75, 0.75, 0.06, 20), pal.helipad, 0.55, curY + 0.04, -0.3);
      attachParkedHelicopter(group, anim, pal, 0.55, curY + 0.08, -0.3, 0.5);
    }

    attachSkyCrown(group, anim, pal, lvl, curY + 0.55, 1.25);
    return group;
  }

  if (type === 'taman') {
    const turfMat = new THREE.MeshStandardMaterial({
      color: lvl >= 70 ? 0x10b981 : 0x22c55e,
      roughness: 0.85,
    });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.68 });
    addPart(group, new THREE.BoxGeometry(3.85, 0.22, 3.85), turfMat, 0, 0.11, 0);

    // Fountain Pool
    const poolRadius = Math.min(1.52, 1.15 + lvl * 0.004);
    addPart(group, new THREE.CylinderGeometry(poolRadius + 0.18, poolRadius + 0.26, 0.24, 24), pal.concrete, 0, 0.28, 0);
    const poolWater = addPart(
      group,
      new THREE.CylinderGeometry(poolRadius, poolRadius, 0.26, 24),
      pal.water,
      0,
      0.3,
      0,
      false,
    );
    anim.waterMeshes.push({ mesh: poolWater, baseY: 0.3 });

    // Corner trees scaling up smoothly with level
    const treeScale = 1 + Math.min(0.65, lvl * 0.007);
    for (const [tx, tz] of [
      [-1.4, -1.4],
      [1.4, -1.4],
      [-1.4, 1.4],
      [1.4, 1.4],
    ]) {
      addPart(group, new THREE.CylinderGeometry(0.08, 0.13, 1.1 * treeScale, 8), pal.wood, tx, 0.22 + 0.55 * treeScale, tz);
      addPart(group, new THREE.ConeGeometry(0.55, 0.78 * treeScale, 8), leafMat, tx, 0.22 + 1.2 * treeScale, tz);
    }

    // Tiered Fountain & Monument Tower growing every single level!
    const tiers = Math.min(9, 1 + Math.floor(lvl / 11));
    let towerY = 0.42;
    for (let t = 0; t < tiers; t++) {
      const r = Math.max(0.24, 0.72 - t * 0.065);
      const h = 0.62 + microPitch * 0.6;
      addPart(group, new THREE.CylinderGeometry(r * 0.45, r * 0.62, h, 14), pal.concrete, 0, towerY + h / 2, 0);
      addPart(group, new THREE.CylinderGeometry(r * 1.15, r * 0.85, 0.14, 16), pal.water, 0, towerY + h + 0.06, 0, false);

      // Live pulsing fountain water jets around each tier!
      const jetCount = 4;
      for (let j = 0; j < jetCount; j++) {
        const ang = (j / jetCount) * Math.PI * 2 + t * 0.5;
        const jMesh = addPart(
          group,
          new THREE.CylinderGeometry(0.035, 0.06, 0.42, 6),
          pal.glass,
          Math.cos(ang) * (r * 0.9),
          towerY + h + 0.22,
          Math.sin(ang) * (r * 0.9),
          false,
        );
        anim.fountainJets.push({ mesh: jMesh, baseY: towerY + h + 0.22, phase: j * 0.9 + t });
      }
      towerY += h + 0.14;
    }

    // Kinetic Golden Wind/Monument Sculpture at the peak
    const monumentH = 0.75 + (lvl % 11) * 0.16;
    addPart(group, new THREE.CylinderGeometry(0.14, 0.38, monumentH, 8), pal.gold, 0, towerY + monumentH / 2, 0);
    const crownSpinner = new THREE.Group();
    crownSpinner.position.set(0, towerY + monumentH + 0.35, 0);
    addPart(crownSpinner, new THREE.OctahedronGeometry(0.32 + subStep * 0.06, 0), pal.neon, 0, 0, 0);
    addPart(crownSpinner, new THREE.TorusGeometry(0.55, 0.045, 8, 22), pal.gold, 0, 0, 0);
    group.add(crownSpinner);
    anim.spinners.push({ obj: crownSpinner, speed: 1.1, axis: 'y' });
    anim.bobbers.push({ obj: crownSpinner, baseY: towerY + monumentH + 0.35, amp: 0.12, speed: 2.2, phase: 0 });

    if (lvl >= 6) {
      addPart(group, new THREE.TorusGeometry(1.55, 0.09, 8, 24, Math.PI), pal.wall, 0, 1.45 + Math.min(1.5, lvl * 0.02), 0);
    }

    attachSkyCrown(group, anim, pal, lvl, towerY + monumentH + 0.7, 1.35);
    return group;
  }

  // MENARA (Los Santos Maze Bank / Sovereign Skyscraper evolution Lv.1 -> Lv.99!)
  addPart(group, new THREE.BoxGeometry(3.85, 0.24, 3.85), pal.concrete, 0, 0.12, 0);
  const podiumH = 0.8 + Math.min(1.2, lvl * 0.015);
  addPart(group, new THREE.BoxGeometry(2.85, podiumH, 2.85), pal.secondary, 0, 0.24 + podiumH / 2, 0);

  // Continuous skyscraper height: ~1.9 at Lv.1 up to ~17.5 local units (~26.2 world units) at Lv.99!
  const coreHeight = 1.6 + lvl * 0.155;
  const radius = Math.min(1.48, 0.78 + lvl * 0.007);
  const baseStartY = 0.24 + podiumH;

  // Sleek tapered glass tower core
  addPart(
    group,
    new THREE.CylinderGeometry(radius * 0.88, radius * 1.04, coreHeight, 20),
    pal.glass,
    0,
    baseStartY + coreHeight / 2,
    0,
  );

  // Structural Horizontal Floor Rings (capped at max 22 crisp bands so GPU stays fast!)
  const ringCount = Math.min(22, 1 + Math.floor(lvl / 4));
  for (let r = 1; r <= ringCount; r++) {
    const frac = r / (ringCount + 0.25);
    const ringY = baseStartY + frac * coreHeight;
    const ringR = radius * (1.06 - frac * 0.16);
    addPart(
      group,
      new THREE.CylinderGeometry(ringR, ringR, 0.1, 20),
      r % 3 === 0 && lvl >= 12 ? pal.neon : pal.concrete,
      0,
      ringY,
      0,
    );
  }

  // Vertical Architectural Exo-Ribs (4 -> 8 ribs scaling with sub-step & level!)
  const ribCount = lvl >= 40 ? 8 : lvl >= 10 ? 4 : subStep >= 1 ? 4 : 2;
  for (let k = 0; k < ribCount; k++) {
    const ang = (k / ribCount) * Math.PI * 2;
    addPart(
      group,
      new THREE.BoxGeometry(0.11, coreHeight * 0.96, 0.16),
      k % 2 === 0 ? pal.trim : pal.neon,
      Math.cos(ang) * (radius * 0.98),
      baseStartY + coreHeight / 2,
      Math.sin(ang) * (radius * 0.98),
      false,
    );
  }

  const topY = baseStartY + coreHeight;
  // Crown Platform + Helipad
  addPart(
    group,
    new THREE.CylinderGeometry(radius + 0.16, radius + 0.04, 0.22, 24),
    pal.secondary,
    0,
    topY + 0.11,
    0,
  );
  if (lvl >= 4) {
    addPart(
      group,
      new THREE.CylinderGeometry(radius * 0.85, radius * 0.85, 0.06, 24),
      pal.helipad,
      0,
      topY + 0.25,
      0,
    );
  }

  // Rooftop Helicopter on Menara Helipad (Lv.20+)
  if (lvl >= 20) {
    attachParkedHelicopter(group, anim, pal, 0.05, topY + 0.28, 0.05, 0.56);
  }

  // Spire Antenna growing cleanly every level
  const spireH = 0.9 + (lvl % 12) * 0.12 + (lvl >= 50 ? 1.1 : 0);
  addPart(
    group,
    new THREE.CylinderGeometry(0.05, 0.14, spireH, 10),
    pal.gold,
    0,
    topY + 0.24 + spireH / 2,
    -radius * 0.62,
  );
  const beacon = addPart(
    group,
    new THREE.SphereGeometry(0.16, 12, 12),
    pal.beaconRed,
    0,
    topY + 0.28 + spireH,
    -radius * 0.62,
    false,
  );
  anim.blinkLights.push({ mesh: beacon, phase: lvl * 0.3, speed: 3.6 });

  attachSkyCrown(group, anim, pal, lvl, topY + 0.35, radius);
  return group;
}
