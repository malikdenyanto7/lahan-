import * as THREE from 'three';
import {
  BRIDGED_HORIZ_ROADS,
  HORIZONTAL_ROADS,
  RIVER_CENTER_X,
  VERTICAL_ROADS,
} from './worldLayout';

export interface AnimatedAnimal {
  group: THREE.Group;
  originX: number;
  originZ: number;
  radius: number;
  speed: number;
  phase: number;
}

export interface AnimatedBird {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  centerZ: number;
  baseY: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

export interface AnimatedCrocodile {
  group: THREE.Group;
  tailPivot: THREE.Group;
  originX: number;
  originZ: number;
  patrolZ: number;
  speed: number;
  phase: number;
  isSwimming: boolean;
}

export interface AnimatedFish {
  group: THREE.Group;
  tailPivot: THREE.Group;
  originX: number;
  originZ: number;
  swimRadiusZ: number;
  speed: number;
  phase: number;
}

export interface WorldEnvironmentResult {
  animals: AnimatedAnimal[];
  birds: AnimatedBird[];
  crocodiles: AnimatedCrocodile[];
  fishes: AnimatedFish[];
  clouds: THREE.Group[];
  ferrisWheels: THREE.Group[];
  windmills: THREE.Group[];
  riverWater: THREE.Mesh;
  disposables: THREE.Texture[];
}

function makeSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 150);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText(title, 256, subtitle ? 62 : 80);

    if (subtitle) {
      ctx.fillStyle = borderColor;
      ctx.font = '600 26px system-ui, sans-serif';
      ctx.fillText(subtitle, 256, 118);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignboard(
  title: string,
  subtitle: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
  width: number,
  height: number,
  disposables: THREE.Texture[],
): THREE.Mesh {
  const tex = makeSignTexture(title, subtitle, bgColor, borderColor, textColor);
  disposables.push(tex);
  return new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.18),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
}

function createPineTree(x: number, z: number, scale: number, castShadow: boolean): THREE.Group {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.82 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 1.3 * scale, 7), trunkMat);
  trunk.position.y = 0.65 * scale;
  trunk.castShadow = castShadow;
  tree.add(trunk);

  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.1 * scale, 2.0 * scale, 7), leafMat);
  c1.position.y = 1.85 * scale;
  c1.castShadow = castShadow;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.8 * scale, 1.6 * scale, 7), leafMat);
  c2.position.y = 2.9 * scale;
  c2.castShadow = castShadow;
  tree.add(c1, c2);
  return tree;
}

function createCow(castShadow: boolean): THREE.Group {
  const cow = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const spotMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.54, 0.5), whiteMat);
  body.position.set(0, 0.52, 0);
  body.castShadow = castShadow;
  cow.add(body);

  const spot = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.52), spotMat);
  spot.position.set(-0.08, 0.56, 0);
  cow.add(spot);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.36), whiteMat);
  head.position.set(0.56, 0.66, 0);
  cow.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.28), noseMat);
  snout.position.set(0.74, 0.58, 0);
  cow.add(snout);

  for (const [lx, lz] of [
    [-0.32, 0.16],
    [-0.32, -0.16],
    [0.32, 0.16],
    [0.32, -0.16],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.12), whiteMat);
    leg.position.set(lx, 0.16, lz);
    cow.add(leg);
  }
  return cow;
}

function createChicken(): THREE.Group {
  const ch = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.75 });
  const combMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.24), whiteMat);
  body.position.y = 0.18;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.15), whiteMat);
  head.position.set(0.15, 0.34, 0);
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), combMat);
  comb.position.set(0.16, 0.43, 0);
  const beak = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.06), beakMat);
  beak.position.set(0.26, 0.32, 0);
  ch.add(body, head, comb, beak);
  return ch;
}

function createBird(colorHex: number): {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
} {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.26), bodyMat);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.22), bodyMat);
  head.position.set(0.38, 0.08, 0);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), beakMat);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.56, 0.08, 0);

  const leftWing = new THREE.Group();
  leftWing.position.set(0.05, 0.08, -0.13);
  const lwMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.75), bodyMat);
  lwMesh.position.set(0, 0, -0.37);
  leftWing.add(lwMesh);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.05, 0.08, 0.13);
  const rwMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.75), bodyMat);
  rwMesh.position.set(0, 0, 0.37);
  rightWing.add(rwMesh);

  group.add(body, head, beak, leftWing, rightWing);
  return { group, leftWing, rightWing };
}

function createCrocodile(castShadow: boolean): {
  group: THREE.Group;
  tailPivot: THREE.Group;
} {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.8 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x1a2e05, roughness: 0.9 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.36, 0.72), skinMat);
  body.position.set(0, 0.2, 0);
  body.castShadow = castShadow;
  group.add(body);

  for (const rx of [-0.6, -0.2, 0.2, 0.6]) {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.32), ridgeMat);
    ridge.position.set(rx, 0.42, 0);
    group.add(ridge);
  }

  const snout = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.46), skinMat);
  snout.position.set(1.42, 0.17, 0);
  group.add(snout);

  for (const ez of [-0.18, 0.18]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.1), eyeMat);
    eye.position.set(0.95, 0.35, ez);
    group.add(eye);
  }

  for (const [lx, lz] of [
    [-0.55, 0.45],
    [-0.55, -0.45],
    [0.55, 0.45],
    [0.55, -0.45],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), skinMat);
    leg.position.set(lx, 0.11, lz);
    group.add(leg);
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.92, 0.18, 0);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.26, 0.44), skinMat);
  t1.position.set(-0.4, 0, 0);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.24), ridgeMat);
  t2.position.set(-1.05, -0.02, 0);
  tailPivot.add(t1, t2);
  group.add(tailPivot);

  return { group, tailPivot };
}

function createFish(colorHex: number): {
  group: THREE.Group;
  tailPivot: THREE.Group;
} {
  const group = new THREE.Group();
  const fishMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.3,
    metalness: 0.25,
    emissive: colorHex,
    emissiveIntensity: 0.16,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.18), fishMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 4), fishMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.36, 0, 0);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.28, 0, 0);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.04), fishMat);
  tailFin.position.set(-0.12, 0, 0);
  tailPivot.add(tailFin);

  group.add(body, nose, tailPivot);
  return { group, tailPivot };
}

// =============================================================================
// REUSABLE CIVIC & COMMERCIAL LANDMARK BUILDERS
// =============================================================================

function createSchool(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  faceSouth: boolean,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (!faceSouth) g.rotation.y = Math.PI;

  const yard = new THREE.Mesh(
    new THREE.BoxGeometry(21, 0.16, 19),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }),
  );
  yard.position.y = 0.08;
  yard.receiveShadow = true;

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 });

  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(16, 4.4, 7.5), wallMat);
  mainHall.position.set(0, 2.3, -2.8);
  mainHall.castShadow = castShadow;
  mainHall.receiveShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 2.6, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1, 0.68);
  roof.position.set(0, 5.8, -2.8);
  roof.castShadow = castShadow;

  for (const wx of [-5.2, -2.6, 0, 2.6, 5.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.16), trimMat);
    win.position.set(wx, 2.6, 1.0);
    g.add(win);
  }

  // Flagpole + Merah Putih
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 6.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7 }),
  );
  pole.position.set(-6.5, 3.1, 4.5);
  const flagRed = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.42, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  flagRed.position.set(-5.8, 5.9, 4.5);
  const flagWhite = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.42, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  flagWhite.position.set(-5.8, 5.48, 4.5);

  // Courtyard sport court
  const court = new THREE.Mesh(
    new THREE.BoxGeometry(9.5, 0.04, 6.5),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.8 }),
  );
  court.position.set(2.2, 0.18, 4.4);

  const sign = createSignboard(title, subtitle, '#7f1d1d', '#facc15', '#ffffff', 9.2, 1.8, disposables);
  sign.position.set(0, 7.6, -2.2);

  g.add(yard, mainHall, roof, pole, flagRed, flagWhite, court, sign);
  return g;
}

function createCampus(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  faceSouth: boolean,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (!faceSouth) g.rotation.y = Math.PI;

  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.18, 26),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 }),
  );
  plaza.position.y = 0.09;
  plaza.receiveShadow = true;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const navyRoof = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.65 });

  // Central Rectorate Building + Columns
  const hall = new THREE.Mesh(new THREE.BoxGeometry(20, 9.2, 11), stoneMat);
  hall.position.set(0, 4.7, -3.5);
  hall.castShadow = castShadow;
  hall.receiveShadow = true;

  for (const px of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 8.6, 12), stoneMat);
    col.position.set(px, 4.4, 2.6);
    col.castShadow = castShadow;
    g.add(col);
  }
  const pediment = new THREE.Mesh(new THREE.BoxGeometry(21, 1.4, 12.6), navyRoof);
  pediment.position.set(0, 9.8, -2.8);
  const clockDome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), navyRoof);
  clockDome.position.set(0, 10.4, -3.5);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 3.2, 8), goldMat);
  spire.position.set(0, 14.6, -3.5);

  // Side library & science wings
  for (const sx of [-13.5, 13.5]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.5, 6.8, 12), stoneMat);
    wing.position.set(sx, 3.5, -1.5);
    wing.castShadow = castShadow;
    const wGlass = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.4, 0.2), glassMat);
    wGlass.position.set(sx, 3.8, 4.55);
    g.add(wing, wGlass);
  }

  const lawn = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.08, 7.5),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 }),
  );
  lawn.position.set(0, 0.2, 7.6);

  const sign = createSignboard(title, subtitle, '#1e3a8a', '#fbbf24', '#ffffff', 12.5, 2.4, disposables);
  sign.position.set(0, 12.2, 3.8);

  g.add(plaza, hall, pediment, clockDome, spire, lawn, sign);
  return g;
}

function createMosque(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  faceSouth: boolean,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (!faceSouth) g.rotation.y = Math.PI;

  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.3, metalness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.8 });

  const courtyard = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.2, 20),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 }),
  );
  courtyard.position.y = 0.1;
  courtyard.receiveShadow = true;

  const prayerHall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.8, 12), marbleMat);
  prayerHall.position.set(0, 3.0, -1.5);
  prayerHall.castShadow = castShadow;
  prayerHall.receiveShadow = true;

  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
    domeMat,
  );
  mainDome.position.set(0, 5.8, -1.5);
  mainDome.castShadow = castShadow;

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 2.2, 8), goldMat);
  finial.position.set(0, 10.6, -1.5);

  for (const [mx, mz] of [
    [-8.2, -7.2],
    [8.2, -7.2],
    [-8.2, 4.2],
    [8.2, 4.2],
  ]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 11.2, 12), marbleMat);
    tower.position.set(mx, 5.7, mz);
    tower.castShadow = castShadow;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.0, 12), goldMat);
    cap.position.set(mx, 12.2, mz);
    g.add(tower, cap);
  }

  const sign = createSignboard(title, subtitle, '#064e3b', '#fbbf24', '#ecfdf5', 8.8, 1.8, disposables);
  sign.position.set(0, 3.4, 6.2);

  g.add(courtyard, prayerHall, mainDome, finial, sign);
  return g;
}

function createChurch(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  faceSouth: boolean,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (!faceSouth) g.rotation.y = Math.PI;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.45,
  });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(17, 0.18, 18),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 }),
  );
  base.position.y = 0.09;
  base.receiveShadow = true;

  const nave = new THREE.Mesh(new THREE.BoxGeometry(10.5, 6.2, 12), stoneMat);
  nave.position.set(0, 3.2, -1);
  nave.castShadow = castShadow;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.8, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.0, 1.0, 1.25);
  roof.position.set(0, 8.2, -1);

  const bellTower = new THREE.Mesh(new THREE.BoxGeometry(3.8, 11.5, 3.8), stoneMat);
  bellTower.position.set(0, 5.8, 5.2);
  bellTower.castShadow = castShadow;

  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.2, 4), roofMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 14.1, 5.2);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.28), goldMat);
  crossV.position.set(0, 17.4, 5.2);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.28), goldMat);
  crossH.position.set(0, 17.8, 5.2);

  const roseWin = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.2, 16), glassMat);
  roseWin.rotation.x = Math.PI / 2;
  roseWin.position.set(0, 8.2, 7.12);

  const sign = createSignboard(title, subtitle, '#1e293b', '#93c5fd', '#ffffff', 8.2, 1.6, disposables);
  sign.position.set(0, 2.8, 7.3);

  g.add(base, nave, roof, bellTower, spire, crossV, crossH, roseWin, sign);
  return g;
}

function createHospital(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  faceSouth: boolean,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (!faceSouth) g.rotation.y = Math.PI;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.45,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.7 });

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.18, 19),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }),
  );
  pad.position.y = 0.09;
  pad.receiveShadow = true;

  const tower = new THREE.Mesh(new THREE.BoxGeometry(14.5, 10.5, 10.5), whiteMat);
  tower.position.set(0, 5.35, -1.5);
  tower.castShadow = castShadow;
  tower.receiveShadow = true;

  for (let fl = 0; fl < 3; fl++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.1, 0.2), glassMat);
    strip.position.set(0, 2.6 + fl * 2.6, 3.8);
    g.add(strip);
  }

  // Red Cross emblem
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.4, 0.25), redMat);
  crossV.position.set(0, 8.6, 3.85);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.25), redMat);
  crossH.position.set(0, 8.6, 3.85);

  // ER Canopy + Ambulance
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 3.8), redMat);
  canopy.position.set(-2.5, 3.2, 5.6);
  const ambBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 1.3), whiteMat);
  ambBody.position.set(4.5, 0.8, 6.2);
  const ambStripe = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.28, 1.34), redMat);
  ambStripe.position.set(4.5, 0.8, 6.2);

  // Rooftop Helipad
  const heliPad = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.4, 0.18, 20),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
  );
  heliPad.position.set(0, 10.7, -1.5);

  const sign = createSignboard(title, subtitle, '#7f1d1d', '#fecaca', '#ffffff', 8.8, 1.7, disposables);
  sign.position.set(0, 12.2, 2.8);

  g.add(pad, tower, crossV, crossH, canopy, ambBody, ambStripe, heliPad, sign);
  return g;
}

function createSpbu(
  x: number,
  z: number,
  title: string,
  faceSouth: boolean,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (!faceSouth) g.rotation.y = Math.PI;

  const asphalt = new THREE.Mesh(
    new THREE.BoxGeometry(17, 0.16, 15),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 }),
  );
  asphalt.position.y = 0.08;
  asphalt.receiveShadow = true;

  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });

  // Bright Red & Blue SPBU Canopy
  const canopyRed = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.85, 7.0), redMat);
  canopyRed.position.set(0, 4.4, 1.2);
  canopyRed.castShadow = castShadow;
  const canopyStripe = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.3, 7.2), whiteMat);
  canopyStripe.position.set(0, 4.95, 1.2);

  for (const [px, pz] of [
    [-4.2, -1.2],
    [4.2, -1.2],
    [-4.2, 3.6],
    [4.2, 3.6],
  ]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.3, 10), whiteMat);
    pillar.position.set(px, 2.2, pz);
    g.add(pillar);
  }

  // Fuel Pumps
  for (const fx of [-2.4, 0, 2.4]) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.75, 0.65), redMat);
    pump.position.set(fx, 1.0, 1.2);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.7), blueMat);
    screen.position.set(fx, 1.35, 1.2);
    g.add(pump, screen);
  }

  // Mini Mart Kiosk at back
  const mart = new THREE.Mesh(new THREE.BoxGeometry(9.0, 3.4, 4.0), whiteMat);
  mart.position.set(0, 1.8, -4.6);
  mart.castShadow = castShadow;

  // Tall Totem Sign
  const totem = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.2, 0.6), blueMat);
  totem.position.set(6.8, 3.2, 4.8);

  const sign = createSignboard(title, 'BBM & Mini Market 24J', '#991b1b', '#facc15', '#ffffff', 9.2, 1.6, disposables);
  sign.position.set(0, 5.7, 4.8);

  g.add(asphalt, canopyRed, canopyStripe, mart, totem, sign);
  return g;
}

function createTikTokHQ(
  x: number,
  z: number,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.25, metalness: 0.75 });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.9,
  });
  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.9,
  });

  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.18, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
  );
  plaza.position.y = 0.09;

  const tower = new THREE.Mesh(new THREE.BoxGeometry(11.5, 22, 10.5), darkMat);
  tower.position.set(0, 11.1, 0);
  tower.castShadow = castShadow;
  tower.receiveShadow = true;

  const crown = new THREE.Mesh(new THREE.BoxGeometry(9.2, 4.5, 8.2), darkMat);
  crown.position.set(0, 24.3, 0);

  // Cyan & Magenta Neon Vertical Strips
  for (const sx of [-5.8, 5.8]) {
    const cLine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 22, 0.22), sx < 0 ? cyanMat : pinkMat);
    cLine.position.set(sx, 11.1, 5.3);
    g.add(cLine);
  }

  // Iconic Stylized Musical Note Logo on front facade
  const noteStemC = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.3), cyanMat);
  noteStemC.position.set(0.15, 13.5, 5.38);
  const noteBaseC = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.32, 16), cyanMat);
  noteBaseC.rotation.x = Math.PI / 2;
  noteBaseC.position.set(-1.15, 10.6, 5.38);

  const noteStemP = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.3), pinkMat);
  noteStemP.position.set(0.55, 13.2, 5.42);
  const noteBaseP = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.32, 16), pinkMat);
  noteBaseP.rotation.x = Math.PI / 2;
  noteBaseP.position.set(-0.75, 10.3, 5.42);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 7.5, 8), cyanMat);
  spire.position.set(0, 30.2, 0);

  const sign = createSignboard('GEDUNG TIKTOK HQ', 'Live Broadcast Center', '#09090b', '#22d3ee', '#f43f5e', 9.6, 2.0, disposables);
  sign.position.set(0, 5.6, 5.45);

  g.add(plaza, tower, crown, noteStemC, noteBaseC, noteStemP, noteBaseP, spire, sign);
  return g;
}

function createFactory(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  faceSouth: boolean,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (!faceSouth) g.rotation.y = Math.PI;

  const yard = new THREE.Mesh(
    new THREE.BoxGeometry(34, 0.18, 25),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }),
  );
  yard.position.y = 0.09;
  yard.receiveShadow = true;

  const hallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
  const stackMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
  const redBandMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });

  const hall = new THREE.Mesh(new THREE.BoxGeometry(24, 6.8, 14), hallMat);
  hall.position.set(-2, 3.5, -2);
  hall.castShadow = castShadow;
  hall.receiveShadow = true;

  // Sawtooth roof bays
  for (let bx = -10; bx <= 6; bx += 5.2) {
    const saw = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.5, 4), accentMat);
    saw.rotation.y = Math.PI / 4;
    saw.scale.set(0.85, 1, 2.2);
    saw.position.set(bx, 8.1, -2);
    g.add(saw);
  }

  // Twin tall smokestacks
  for (const sx of [12.5, 14.8]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.05, 14, 12), stackMat);
    stack.position.set(sx, 7.1, -5.5);
    stack.castShadow = castShadow;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.82, 1.5, 12), redBandMat);
    band.position.set(sx, 12.2, -5.5);
    g.add(stack, band);
  }

  // Cargo container
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.6, 2.8), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
  cargo.position.set(-6, 1.45, 8.2);

  const sign = createSignboard(title, subtitle, '#1e293b', '#f59e0b', '#ffffff', 11.2, 2.2, disposables);
  sign.position.set(-2, 10.6, 5.2);

  g.add(yard, hall, cargo, sign);
  return g;
}

function createPlantation(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  kind: 'fruit' | 'tea' | 'veggie',
  castShadow: boolean,
  disposables: THREE.Texture[],
  windmills: THREE.Group[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const w = kind === 'tea' ? 40 : 28;
  const d = kind === 'tea' ? 26 : 21;
  const fieldMat = new THREE.MeshStandardMaterial({
    color: kind === 'tea' ? 0x15803d : kind === 'fruit' ? 0x3f6212 : 0x4d7c0f,
    roughness: 0.9,
  });
  const soil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), fieldMat);
  soil.position.y = 0.08;
  soil.receiveShadow = true;
  g.add(soil);

  const bushMat = new THREE.MeshStandardMaterial({
    color: kind === 'tea' ? 0x22c55e : 0x65a30d,
    roughness: 0.85,
  });

  if (kind === 'fruit') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const fruitMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
    for (let tx = -10; tx <= 10; tx += 5) {
      for (let tz = -7; tz <= 7; tz += 4.6) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.9, 6), trunkMat);
        trunk.position.set(tx, 1.0, tz);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), bushMat);
        crown.position.set(tx, 2.5, tz);
        crown.castShadow = castShadow;
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), fruitMat);
        fruit.position.set(tx + 0.65, 2.2, tz + 0.4);
        g.add(trunk, crown, fruit);
      }
    }
  } else {
    for (let rz = -d / 2 + 2.6; rz <= d / 2 - 2.6; rz += 3.2) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(w - 6, 0.85, 1.5), bushMat);
      hedge.position.set(0, 0.55, rz);
      hedge.castShadow = castShadow;
      g.add(hedge);
    }
  }

  // Spinning Windmill Tower!
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
  const millBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.35, 6.2, 8), woodMat);
  millBase.position.set(w / 2 - 3.6, 3.2, -d / 2 + 3.6);
  millBase.castShadow = castShadow;

  const rotor = new THREE.Group();
  rotor.position.set(w / 2 - 3.6, 5.6, -d / 2 + 4.7);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.08), bladeMat);
    const piv = new THREE.Group();
    piv.rotation.z = (b * Math.PI) / 2;
    blade.position.y = 1.6;
    piv.add(blade);
    rotor.add(piv);
  }
  g.add(millBase, rotor);
  windmills.push(rotor);

  const sign = createSignboard(title, subtitle, '#14532d', '#a3e635', '#ffffff', 9.2, 1.8, disposables);
  sign.position.set(-2, 2.4, d / 2 - 0.8);
  g.add(sign);

  return g;
}

function createAmusementPark(
  x: number,
  z: number,
  castShadow: boolean,
  disposables: THREE.Texture[],
  ferrisWheels: THREE.Group[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(40, 0.18, 30),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 }),
  );
  plaza.position.y = 0.09;
  plaza.receiveShadow = true;

  // Giant Animated Ferris Wheel (Bianglala)!
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.6, roughness: 0.35 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.45,
  });

  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 16, 8), steelMat);
  legL.position.set(-5.2, 7.6, -2.5);
  legL.rotation.z = -0.25;
  const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 16, 8), steelMat);
  legR.position.set(5.2, 7.6, -2.5);
  legR.rotation.z = 0.25;

  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, 14.5, -2.5);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.32, 10, 36), rimMat);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.2, 8, 28), steelMat);
  wheelGroup.add(outerRing, innerRing);

  const podColors = [0x38bdf8, 0xfacc15, 0x34d399, 0xa855f7, 0xf97316, 0xec4899];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 19.6, 6), steelMat);
    spoke.rotation.z = angle;
    wheelGroup.add(spoke);

    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 1.55, 1.55),
      new THREE.MeshStandardMaterial({ color: podColors[i % podColors.length], roughness: 0.3 }),
    );
    pod.position.set(Math.cos(angle) * 9.8, Math.sin(angle) * 9.8, 0);
    pod.castShadow = castShadow;
    wheelGroup.add(pod);
  }
  ferrisWheels.push(wheelGroup);

  // Colorful Carousel Tent beside Ferris Wheel
  const carouselBase = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.5, 0.6, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef08a }),
  );
  carouselBase.position.set(-12.5, 0.45, 5.5);
  const carouselRoof = new THREE.Mesh(
    new THREE.ConeGeometry(5.6, 3.6, 16),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }),
  );
  carouselRoof.position.set(-12.5, 5.2, 5.5);
  const carouselPole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 3.8, 10), steelMat);
  carouselPole.position.set(-12.5, 2.3, 5.5);

  // Entrance Marquee
  const sign = createSignboard(
    'DUNIA FANTASI',
    'Bianglala & Taman Hiburan',
    '#4c1d95',
    '#f472b6',
    '#ffffff',
    12.5,
    2.5,
    disposables,
  );
  sign.position.set(4, 3.8, -13.5);

  g.add(plaza, legL, legR, wheelGroup, carouselBase, carouselRoof, carouselPole, sign);
  return g;
}

function createCityPark(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const lawn = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.16, 22),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.88 }),
  );
  lawn.position.y = 0.08;
  lawn.receiveShadow = true;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
    roughness: 0.15,
  });

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.65, 20), stoneMat);
  basin.position.y = 0.42;
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.25, 20), waterMat);
  pool.position.y = 0.68;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.2, 12), stoneMat);
  spout.position.y = 1.6;
  const jet = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), waterMat);
  jet.position.y = 2.9;

  for (const [tx, tz] of [
    [-7.5, -7.5],
    [7.5, -7.5],
    [-7.5, 7.5],
    [7.5, 7.5],
  ]) {
    g.add(createPineTree(tx, tz, 1.25, castShadow));
  }

  const sign = createSignboard(title, subtitle, '#065f46', '#6ee7b7', '#ffffff', 7.4, 1.6, disposables);
  sign.position.set(0, 2.2, -9.8);

  g.add(lawn, basin, pool, spout, jet, sign);
  return g;
}

function createExtraMall(
  x: number,
  z: number,
  title: string,
  subtitle: string,
  faceSouth: boolean,
  castShadow: boolean,
  disposables: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  if (!faceSouth) g.rotation.y = Math.PI;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.18, 19),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 }),
  );
  base.position.y = 0.09;

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(17, 7.5, 12.5),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 }),
  );
  body.position.set(0, 3.85, -1);
  body.castShadow = castShadow;

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(12, 5.2, 10.5),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.3,
      roughness: 0.12,
      metalness: 0.7,
    }),
  );
  glass.position.set(0, 8.6, -1);

  const sign = createSignboard(title, subtitle, '#0f172a', '#38bdf8', '#ffffff', 10.2, 2.0, disposables);
  sign.position.set(0, 10.4, 4.6);

  g.add(base, body, glass, sign);
  return g;
}

// =============================================================================
// MAIN GRAND WORLD BUILDER
// =============================================================================

export function buildGrandWorldEnvironment(
  scene: THREE.Scene,
  roadTex: THREE.CanvasTexture,
  castShadow: boolean,
): WorldEnvironmentResult {
  const disposables: THREE.Texture[] = [];
  const animals: AnimatedAnimal[] = [];
  const birds: AnimatedBird[] = [];
  const crocodiles: AnimatedCrocodile[] = [];
  const fishes: AnimatedFish[] = [];
  const clouds: THREE.Group[] = [];
  const ferrisWheels: THREE.Group[] = [];
  const windmills: THREE.Group[] = [];

  // 1. NORTHERN MOUNTAIN RANGE & CLOUDS
  const mountainGroup = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3f5d47, roughness: 0.92 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x2f4b39, roughness: 0.95 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });

  const peaks: [number, number, number, number, boolean][] = [
    [-265, -240, 44, 68, true],
    [-205, -234, 40, 58, true],
    [-138, -244, 48, 74, true],
    [-68, -234, 40, 62, true],
    [8, -246, 50, 78, true],
    [76, -234, 40, 60, true],
    [152, -242, 46, 70, true],
    [224, -236, 42, 62, true],
    [282, -240, 40, 58, true],
  ];

  for (const [mx, mz, rad, h, snowy] of peaks) {
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(rad, h, 7),
      snowy ? rockMat : ridgeMat,
    );
    peak.position.set(mx, h * 0.46, mz);
    peak.rotation.y = mx * 0.2;
    peak.receiveShadow = true;
    mountainGroup.add(peak);

    if (snowy) {
      const capH = h * 0.26;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.27, capH, 7), snowMat);
      cap.position.set(mx, h * 0.92 - capH * 0.35, mz);
      cap.rotation.y = mx * 0.2;
      mountainGroup.add(cap);
    }
  }

  for (let px = -270; px <= 285; px += 14) {
    if (px > 106 && px < 134) continue;
    mountainGroup.add(createPineTree(px, -190 - ((Math.abs(px) * 3) % 7), 1.45, castShadow));
    mountainGroup.add(createPineTree(px + 6, -199 - ((Math.abs(px) * 7) % 6), 1.75, castShadow));
  }
  scene.add(mountainGroup);

  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  for (const [cx, cy, cz] of [
    [-200, 54, -195],
    [-70, 60, -205],
    [60, 56, -190],
    [195, 58, -200],
    [-130, 50, -10],
    [30, 54, 70],
    [180, 52, -25],
    [-50, 50, 165],
    [110, 55, 200],
  ]) {
    const cl = new THREE.Group();
    cl.position.set(cx, cy, cz);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(15, 3.4, 7.5), cloudMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(10, 4.0, 5.8), cloudMat);
    b2.position.set(2.5, 1.5, 0);
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.8, 5.2), cloudMat);
    b3.position.set(-4.2, 0.7, 0.5);
    cl.add(b1, b2, b3);
    scene.add(cl);
    clouds.push(cl);
  }

  // 2. WIDE TRANSLUCENT RIVER (x = 120, z = -215 .. +255) & 7 BRIDGES
  const riverBed = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.14, 470),
    new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.7 }),
  );
  riverBed.position.set(RIVER_CENTER_X, -0.06, 20);
  scene.add(riverBed);

  const riverWater = new THREE.Mesh(
    new THREE.BoxGeometry(14.6, 0.16, 470),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.14,
      metalness: 0.25,
      transparent: true,
      opacity: 0.64,
      emissive: 0x0369a1,
      emissiveIntensity: 0.15,
    }),
  );
  riverWater.position.set(RIVER_CENTER_X, 0.12, 20);
  riverWater.receiveShadow = true;
  scene.add(riverWater);

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6c08d, roughness: 0.95 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
  for (const [wx, sx] of [
    [112.0, 110.2],
    [128.0, 129.8],
  ]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 470), wallMat);
    wall.position.set(wx, 0.24, 20);
    wall.receiveShadow = true;
    const sand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 470), sandMat);
    sand.position.set(sx, 0.1, 20);
    scene.add(wall, sand);
  }

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.6 });
  const redArchMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.35 });

  for (const bz of BRIDGED_HORIZ_ROADS) {
    const isMain = bz === 0;
    const bridge = new THREE.Group();
    bridge.position.set(RIVER_CENTER_X, 0, bz);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(18.0, 0.44, isMain ? 7.2 : 6.4),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.7 }),
    );
    deck.position.y = 0.4;
    deck.receiveShadow = true;
    bridge.add(deck);

    const halfW = isMain ? 3.45 : 3.05;
    for (const rz of [-halfW, halfW]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.48, 0.2), steelMat);
      rail.position.set(0, 0.82, rz);
      bridge.add(rail);
    }

    if (isMain || bz === 175) {
      for (const rz of [-3.45, 3.45]) {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(8.2, 0.28, 10, 28, Math.PI),
          redArchMat,
        );
        arch.position.set(0, 0.52, rz);
        arch.castShadow = castShadow;
        bridge.add(arch);
      }
    }
    scene.add(bridge);
  }

  // 3. COMPLETE PAVED ROAD GRID
  const avenueMat = new THREE.MeshStandardMaterial({ color: 0x2b3137, roughness: 0.76 });
  const laneStripeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  for (const vx of VERTICAL_ROADS) {
    const road = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.11, 416), avenueMat);
    road.position.set(vx, 0.06, 26);
    road.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 412), laneStripeMat);
    stripe.position.set(vx, 0.125, 26);
    scene.add(road, stripe);
  }

  for (const hz of HORIZONTAL_ROADS) {
    const westSeg = new THREE.Mesh(new THREE.BoxGeometry(380, 0.12, 6.4), avenueMat);
    westSeg.position.set(-78, 0.065, hz);
    westSeg.receiveShadow = true;
    const westStripe = new THREE.Mesh(new THREE.BoxGeometry(376, 0.02, 0.22), laneStripeMat);
    westStripe.position.set(-78, 0.135, hz);

    const eastSeg = new THREE.Mesh(new THREE.BoxGeometry(162, 0.12, 6.4), avenueMat);
    eastSeg.position.set(209, 0.065, hz);
    eastSeg.receiveShadow = true;
    const eastStripe = new THREE.Mesh(new THREE.BoxGeometry(158, 0.02, 0.22), laneStripeMat);
    eastStripe.position.set(209, 0.135, hz);

    scene.add(westSeg, westStripe, eastSeg, eastStripe);
  }

  // 4. CORRIDOR A (z = -20): PERKEBUNAN, SAWAH, SEKOLAH, MASJID, GEDUNG TIKTOK, GRAND MALL, RSUD, TOKO, MALL XXI
  scene.add(createPlantation(-237, -20, 'KEBUN KOPI', 'Perkebunan Kopi & Sawit', 'fruit', castShadow, disposables, windmills));
  scene.add(createPlantation(-187, -20, 'KEBUN BUAH', 'Perkebunan Kelapa & Mangga', 'fruit', castShadow, disposables, windmills));

  // Sawah Berteras (-139, -20)
  const sawahGroup = new THREE.Group();
  sawahGroup.position.set(-139, 0, -20);
  const mudMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.95 });
  const paddyColors = [0x4d8b31, 0x65a30d, 0x84cc16];
  for (let tier = 0; tier < 3; tier++) {
    const yBase = 0.14 + tier * 0.28;
    const zOffset = (tier - 1) * -7.8;
    const bund = new THREE.Mesh(new THREE.BoxGeometry(40, yBase + 0.12, 7.6), mudMat);
    bund.position.set(0, yBase / 2, zOffset);
    bund.receiveShadow = true;
    const cropMat = new THREE.MeshStandardMaterial({ color: paddyColors[tier], roughness: 0.85 });
    const crop = new THREE.Mesh(new THREE.BoxGeometry(38, 0.16, 6.4), cropMat);
    crop.position.set(0, yBase + 0.05, zOffset);
    sawahGroup.add(bund, crop);
  }
  const sawahSign = createSignboard('SAWAH BERTERAS', 'Area Persawahan Kota', '#14532d', '#84cc16', '#ecfccb', 6.4, 1.5, disposables);
  sawahSign.position.set(0, 1.9, 12.8);
  sawahGroup.add(sawahSign);
  scene.add(sawahGroup);

  scene.add(createSchool(-87, -20, 'SEKOLAH NUSANTARA', 'SD · SMP · SMA Negeri', true, castShadow, disposables));
  scene.add(createMosque(-54, -20, 'MASJID AGUNG', 'Masjid Raya Kota', true, castShadow, disposables));

  // Bangunan Kosong & Tanah Kosong Barat
  const rawMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92 });
  const bk1 = new THREE.Group();
  bk1.position.set(-27, 0, -20);
  const s0 = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 8.5), rawMat);
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 8), rawMat);
  s1.position.y = 3.6;
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 8), rawMat);
  s2.position.y = 7.0;
  bk1.add(s0, s1, s2);
  for (const cx of [-4.2, 4.2]) {
    for (const cz of [-3.2, 3.2]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.2, 0.5), rawMat);
      col.position.set(cx, 3.6, cz);
      bk1.add(col);
    }
  }
  const bk1Sign = createSignboard('BANGUNAN KOSONG', 'Proyek Mangkrak', '#1e293b', '#f59e0b', '#fef08a', 6.2, 1.4, disposables);
  bk1Sign.position.set(0, 2.6, 5.0);
  bk1.add(bk1Sign);
  scene.add(bk1);

  const tk1 = new THREE.Group();
  tk1.position.set(-11, 0, -20);
  const dirt1 = new THREE.Mesh(new THREE.BoxGeometry(12, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.95 }));
  dirt1.position.y = 0.07;
  const tk1Sign = createSignboard('TANAH KOSONG', 'Lahan Terbuka', '#422006', '#eab308', '#fef08a', 5.2, 1.3, disposables);
  tk1Sign.position.set(0, 1.6, 2.5);
  tk1.add(dirt1, tk1Sign);
  scene.add(tk1);

  // Gedung TikTok Live HQ + Grand Mall + Rumah Sakit RSUD
  scene.add(createTikTokHQ(17, -20, castShadow, disposables));

  // Grand Mall Pusat (52.5, -20)
  const mallGroup = new THREE.Group();
  mallGroup.position.set(52.5, 0, -20);
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  const mallGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.7,
    emissive: 0x0284c7,
    emissiveIntensity: 0.28,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.75 });
  const mallPlaza = new THREE.Mesh(new THREE.BoxGeometry(40, 0.18, 25), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 }));
  mallPlaza.position.y = 0.09;
  const mallMain = new THREE.Mesh(new THREE.BoxGeometry(31, 7.6, 16), concreteMat);
  mallMain.position.set(0, 3.9, -1);
  mallMain.castShadow = castShadow;
  const mallUpper = new THREE.Mesh(new THREE.BoxGeometry(23, 4.2, 12), mallGlassMat);
  mallUpper.position.set(0, 9.8, -1);
  const mallDome = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 2.2, 16), goldMat);
  mallDome.position.set(0, 12.8, -1);
  const mallSign = createSignboard('GRAND MALL', 'Pusat Belanja & Bioskop', '#0f172a', '#38bdf8', '#ffffff', 12.0, 2.6, disposables);
  mallSign.position.set(0, 13.6, 5.4);
  mallGroup.add(mallPlaza, mallMain, mallUpper, mallDome, mallSign);
  scene.add(mallGroup);

  scene.add(createHospital(89, -20, 'RSUD KOTA UTAMA', 'Rumah Sakit & UGD 24J', true, castShadow, disposables));

  // East Bank Corridor A: Masjid Al-Ikhlas + 4 Toko + Mall Timur XXI + Kampus Politeknik
  scene.add(createMosque(148, -20, 'MASJID AL-IKHLAS', 'Masjid Distrik Timur', true, castShadow, disposables));

  const hotelWinMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.55, roughness: 0.2 });
  const shopSpecs: [number, number, number, string][] = [
    [165, -20, 0x0284c7, 'MINIMARKET'],
    [180, -20, 0xd97706, 'TOKO KUE'],
    [195, -20, 0x059669, 'TOKO BAJU'],
    [210, -20, 0xe11d48, 'WARUNG KOPI'],
  ];
  for (const [sx, sz, colorHex, title] of shopSpecs) {
    const shop = new THREE.Group();
    shop.position.set(sx, 0, sz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.5, 8.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
    body.position.y = 2.35;
    body.castShadow = castShadow;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.4, 2.2), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.5 }));
    awning.position.set(0, 3.2, 4.8);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.2, 0.16), hotelWinMat);
    glass.position.set(0, 1.5, 4.15);
    const sSign = createSignboard(title, 'Buka 24 Jam', '#0f172a', '#fbbf24', '#ffffff', 7.8, 1.5, disposables);
    sSign.position.set(0, 5.2, 4.0);
    shop.add(body, awning, glass, sSign);
    scene.add(shop);
  }

  scene.add(createExtraMall(226, -20, 'MALL TIMUR XXI', 'Belanja & Hiburan', true, castShadow, disposables));
  scene.add(createCampus(262, -20, 'KAMPUS POLITEKNIK', 'Kampus Teknologi Timur', true, castShadow, disposables));

  // 5. CORRIDOR B (z = +20): SEKOLAH, SPBU, PETERNAKAN, STADION, TAMAN KOTA, GEREJA, HOTEL, RS MEDIKA
  scene.add(createSchool(-237, 20, 'SMK KEJURUAN', 'Sekolah Teknik Barat', false, castShadow, disposables));
  scene.add(createSpbu(-188, 20, 'SPBU BARAT', false, castShadow, disposables));

  // Peternakan Kota (-146, 20)
  const farmGroup = new THREE.Group();
  farmGroup.position.set(-146, 0, 20);
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
  const pasture = new THREE.Mesh(new THREE.BoxGeometry(42, 0.14, 23), new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.92 }));
  pasture.position.y = 0.07;
  const barn = new THREE.Mesh(new THREE.BoxGeometry(9.0, 4.6, 7.0), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 }));
  barn.position.set(-11, 2.4, -3.5);
  barn.castShadow = castShadow;
  const barnRoof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 2.8, 4), new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 }));
  barnRoof.rotation.y = Math.PI / 4;
  barnRoof.position.set(-11, 6.1, -3.5);
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.6 });
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 7.5, 16), siloMat);
  silo.position.set(-4.0, 3.85, -4.5);
  const farmSign = createSignboard('PETERNAKAN', 'Sapi & Ayam Segar', '#7c2d12', '#facc15', '#ffffff', 5.6, 1.4, disposables);
  farmSign.position.set(12, 1.8, -10.5);
  farmSign.rotation.y = Math.PI;
  farmGroup.add(pasture, barn, barnRoof, silo, farmSign);
  scene.add(farmGroup);

  for (const [cx, cz, rad, idx] of [
    [-142, 22, 3.0, 0],
    [-136, 25, 2.5, 1],
    [-148, 26, 2.8, 2],
    [-132, 18, 2.2, 3],
  ]) {
    const cow = createCow(castShadow);
    cow.position.set(cx, 0.14, cz);
    scene.add(cow);
    animals.push({ group: cow, originX: cx, originZ: cz, radius: rad, speed: 0.35 + idx * 0.08, phase: idx * 2.1 });
  }
  for (const [cx, cz, idx] of [
    [-138, 15, 0],
    [-140, 17, 1],
    [-134, 16, 2],
    [-142, 18, 3],
  ]) {
    const chicken = createChicken();
    chicken.position.set(cx, 0.14, cz);
    scene.add(chicken);
    animals.push({ group: chicken, originX: cx, originZ: cz, radius: 1.5, speed: 1.1 + idx * 0.2, phase: idx * 1.4 });
  }

  scene.add(createSpbu(-87, 20, 'SPBU PUSAT', false, castShadow, disposables));

  // Lapangan Kota / Stadion Mini (-52.5, 20)
  const fieldGroup = new THREE.Group();
  fieldGroup.position.set(-52.5, 0, 20);
  const pitch = new THREE.Mesh(new THREE.BoxGeometry(39, 0.16, 21), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 }));
  pitch.position.y = 0.08;
  const chalkMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 18.6), chalkMat);
  centerLine.position.y = 0.18;
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.3, 32), chalkMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.19;
  const fieldSign = createSignboard('LAPANGAN KOTA', 'Stadion & Alun-Alun', '#064e3b', '#34d399', '#ffffff', 7.4, 1.7, disposables);
  fieldSign.position.set(0, 3.6, -11.5);
  fieldSign.rotation.y = Math.PI;
  fieldGroup.add(pitch, centerLine, centerCircle, fieldSign);
  scene.add(fieldGroup);

  scene.add(createCityPark(-17, 20, 'TAMAN KOTA', 'Taman Air Mancur', castShadow, disposables));
  scene.add(createChurch(17, 20, 'GEREJA KATEDRAL', 'Gereja Pusat Kota', false, castShadow, disposables));

  // Hotel Bintang 5 Twin Tower (52.5, 20)
  const hotelGroup = new THREE.Group();
  hotelGroup.position.set(52.5, 0, 20);
  const hotelCreamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
  const hotelPlaza = new THREE.Mesh(new THREE.BoxGeometry(39, 0.18, 24), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 }));
  hotelPlaza.position.y = 0.09;
  const hotelLobby = new THREE.Mesh(new THREE.BoxGeometry(27, 3.6, 14), hotelCreamMat);
  hotelLobby.position.set(0, 1.9, 1);
  hotelLobby.castShadow = castShadow;
  for (const tx of [-7.0, 7.0]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(9.2, 16.5, 10.2), hotelCreamMat);
    tower.position.set(tx, 11.8, 1);
    tower.castShadow = castShadow;
    hotelGroup.add(tower);
    for (let floor = 0; floor < 6; floor++) {
      const wy = 5.2 + floor * 2.4;
      const winFront = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.0, 0.22), hotelWinMat);
      winFront.position.set(tx, wy, -4.12);
      hotelGroup.add(winFront);
    }
  }
  const hotelSign = createSignboard('HOTEL BINTANG 5', 'Twin Tower & Sky Pool', '#1e1b4b', '#fbbf24', '#fef3c7', 11.5, 2.5, disposables);
  hotelSign.position.set(0, 21.4, -2.5);
  hotelSign.rotation.y = Math.PI;
  hotelGroup.add(hotelPlaza, hotelLobby, hotelSign);
  scene.add(hotelGroup);

  scene.add(createSpbu(89, 20, 'SPBU JEMBATAN', false, castShadow, disposables));

  // East Bank Corridor B: Bangunan Kosong Timur, Sekolah Timur, Tanah Kosong, SPBU Timur, RS Medika
  const bk2 = new THREE.Group();
  bk2.position.set(150, 0, 20);
  const bk2Body = new THREE.Mesh(new THREE.BoxGeometry(11, 6.8, 9), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.94 }));
  bk2Body.position.y = 3.5;
  const bk2Sign = createSignboard('BANGUNAN KOSONG', 'Gudang Kosong Lama', '#27272a', '#ef4444', '#fecaca', 6.4, 1.4, disposables);
  bk2Sign.position.set(0, 7.8, -4.5);
  bk2Sign.rotation.y = Math.PI;
  bk2.add(bk2Body, bk2Sign);
  scene.add(bk2);

  scene.add(createSchool(176, 20, 'SEKOLAH TIMUR', 'SD & SMP Harapan', false, castShadow, disposables));

  const tk2 = new THREE.Group();
  tk2.position.set(200, 0, 20);
  const dirt2 = new THREE.Mesh(new THREE.BoxGeometry(13, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.95 }));
  dirt2.position.y = 0.07;
  const tk2Sign = createSignboard('TANAH KOSONG', 'Lahan Siap Bangun', '#422006', '#eab308', '#fef08a', 5.2, 1.3, disposables);
  tk2Sign.position.set(0, 1.6, -2.5);
  tk2Sign.rotation.y = Math.PI;
  tk2.add(dirt2, tk2Sign);
  scene.add(tk2);

  scene.add(createSpbu(224, 20, 'SPBU TIMUR', false, castShadow, disposables));
  scene.add(createHospital(262, 20, 'RS MEDIKA TIMUR', 'Rumah Sakit Swasta', false, castShadow, disposables));

  // 6. CORRIDOR C — SOUTHERN MEGA AVENUE (z = +201): TAMAN HIBURAN BIANGLALA, KAMPUS, PABRIK, PERKEBUNAN, MALL SELATAN, MASJID, GEREJA, SPBU!
  scene.add(createCityPark(-237, 201, 'TAMAN FLORA', 'Taman Bunga & Kebun', castShadow, disposables));
  scene.add(createPlantation(-176, 201, 'PERKEBUNAN TEH', 'Kebun Teh & Kincir Angin', 'tea', castShadow, disposables, windmills));
  scene.add(createFactory(-126, 201, 'PABRIK INDUSTRI', 'Kawasan Manufaktur', false, castShadow, disposables));
  scene.add(createCampus(-56, 201, 'UNIVERSITAS MEGA', 'Kampus Utama Nusantara', false, castShadow, disposables));
  scene.add(createAmusementPark(4, 201, castShadow, disposables, ferrisWheels));
  scene.add(createExtraMall(64, 201, 'MALL SELATAN', 'Plaza & Food Court', false, castShadow, disposables));
  scene.add(createMosque(154, 201, 'MASJID KUBAH EMAS', 'Masjid Selatan', false, castShadow, disposables));
  scene.add(createChurch(188, 201, 'GEREJA BUKIT', 'Gereja Menara Lonceng', false, castShadow, disposables));
  scene.add(createSpbu(222, 201, 'SPBU SELATAN', false, castShadow, disposables));
  scene.add(createFactory(262, 201, 'PABRIK LOGISTIK', 'Gudang & Teknologi', false, castShadow, disposables));

  // 7. CORRIDOR D — OUTER WEST (x = -237) & OUTER EAST (x = +262) LANDMARKS
  scene.add(createPlantation(-237, -140.5, 'KEBUN SAYUR', 'Perkebunan Organik', 'veggie', castShadow, disposables, windmills));
  scene.add(createCampus(-237, -73, 'KAMPUS AKADEMI', 'Fakultas Seni & Bisnis', true, castShadow, disposables));
  scene.add(createCityPark(-237, 73, 'TAMAN BERMAIN', 'Taman Rekreasi Barat', castShadow, disposables));
  scene.add(createFactory(-237, 140.5, 'PABRIK PANGAN', 'Industri Pengolahan', true, castShadow, disposables));

  scene.add(createSchool(262, -140.5, 'SEKOLAH TINGGI', 'SMA Unggulan Timur', true, castShadow, disposables));
  scene.add(createFactory(262, -73, 'PABRIK OTOMOTIF', 'Perakitan Kendaraan', true, castShadow, disposables));
  scene.add(createCityPark(262, 73, 'TAMAN KELUARGA', 'Ruang Hijau Timur', castShadow, disposables));
  scene.add(createExtraMall(262, 140.5, 'MALL DISTRIK', 'Pusat Niaga Timur', true, castShadow, disposables));

  // Unused variable guard check: woodMat used in Sawah hut? Add cozy farmer hut to Sawah!
  const hut = new THREE.Group();
  hut.position.set(16, 0.4, 9);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2.4), woodMat);
  deck.position.y = 0.5;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0xb45309 }));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 1.9;
  hut.add(deck, roof);
  sawahGroup.add(hut);

  // 8. RIVER & SKY WILDLIFE: BURUNG, BUAYA, DAN IKAN
  const birdColors = [0xf8fafc, 0x38bdf8, 0xfef08a, 0x94a3b8];
  for (let i = 0; i < 16; i++) {
    const { group, leftWing, rightWing } = createBird(birdColors[i % birdColors.length]);
    const centerX = i < 6 ? RIVER_CENTER_X : ((i * 73) % 340) - 170;
    const centerZ = ((i * 59) % 280) - 140;
    const baseY = 18 + (i % 5) * 3.5;
    group.position.set(centerX, baseY, centerZ);
    scene.add(group);
    birds.push({
      group,
      leftWing,
      rightWing,
      centerX,
      centerZ,
      baseY,
      radiusX: 18 + (i % 4) * 8,
      radiusZ: 24 + (i % 3) * 10,
      speed: 0.32 + (i % 4) * 0.08,
      phase: i * 1.1,
    });
  }

  const crocConfigs: [number, number, boolean, number][] = [
    [117.5, -62, true, 16],
    [122.0, 22, true, 20],
    [118.5, 84, true, 14],
    [121.5, 144, true, 16],
    [110.4, -18, false, 0],
    [129.6, 54, false, 0],
  ];
  crocConfigs.forEach(([cx, cz, isSwimming, patrolZ], idx) => {
    const { group, tailPivot } = createCrocodile(castShadow);
    group.position.set(cx, isSwimming ? 0.06 : 0.18, cz);
    if (!isSwimming) {
      group.rotation.y = cx < RIVER_CENTER_X ? -0.35 : Math.PI + 0.35;
    }
    scene.add(group);
    crocodiles.push({
      group,
      tailPivot,
      originX: cx,
      originZ: cz,
      patrolZ,
      speed: 0.25 + idx * 0.05,
      phase: idx * 1.7,
      isSwimming,
    });
  });

  const fishColors = [0xf97316, 0xfacc15, 0x38bdf8, 0xfb7185, 0x2dd4bf];
  for (let i = 0; i < 28; i++) {
    const { group, tailPivot } = createFish(fishColors[i % fishColors.length]);
    const fx = RIVER_CENTER_X + ((i % 5) - 2) * 2.4;
    const fz = -150 + i * 13.0;
    group.position.set(fx, 0.02, fz);
    scene.add(group);
    fishes.push({
      group,
      tailPivot,
      originX: fx,
      originZ: fz,
      swimRadiusZ: 9 + (i % 4) * 3.5,
      speed: 0.65 + (i % 5) * 0.14,
      phase: i * 0.85,
    });
  }

  return { animals, birds, crocodiles, fishes, clouds, ferrisWheels, windmills, riverWater, disposables };
}
