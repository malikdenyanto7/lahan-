import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { HostState, LiveFeedEvent, Plot, Villager } from '../types/game';
import {
  createAsphaltRoadTexture,
  createCoastalTurfTexture,
  createConcretePlazaTexture,
  createHelipadTexture,
  createPlotCodeTexture,
} from '../three/worldTextures';
import {
  createLosSantosBuilding,
  disposeGroup,
  type BuildingAnimData,
} from '../three/buildingFactory';
import {
  createLosSantosCharacter,
  createLosSantosHostCharacter,
  type HumanCharacterRig,
} from '../three/characterFactory';
import {
  CITIZEN_ROAM_SPOTS,
  CLUSTER_X_CENTERS,
  CLUSTER_Z_CENTERS,
  buildStrictRoadPath,
  getPlotWorldPosition,
  getVillagerHomePosition,
  type Waypoint2D,
} from '../three/worldLayout';
import { buildGrandWorldEnvironment } from '../three/worldEnvironment';
import {
  CAR_LOOP_ROUTE,
  HOST_PROMO_LINES_RAMAH,
  HOST_PROMO_LINES_TEMPERAMEN,
  HOST_TOUR_NODES,
} from '../three/hostTour';
import { isHostSpeechActive } from '../utils/soundFx';

export type CameraAngle = 'iso' | 'front' | 'top' | 'side';
export type CameraTargetMode = 'auto' | 'host' | 'car' | 'free';
type AutoDirectorPhase = 'host' | 'car' | 'resident' | 'spotlight';

const FOLLOW_ANGLE_OFFSETS: Record<CameraAngle, { label: string; offset: [number, number, number] }> = {
  iso: { label: 'Isometrik', offset: [22, 24, 30] },
  front: { label: 'Dari Depan', offset: [0, 17, 34] },
  top: { label: 'Dari Atas', offset: [0, 62, 10] },
  side: { label: 'Dari Samping', offset: [36, 19, 0] },
};

const MAP_OVERVIEW_PRESETS: Record<
  CameraAngle,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  iso: { pos: [175, 155, 215], target: [8, 0, 12] },
  front: { pos: [8, 62, 285], target: [8, 0, 12] },
  top: { pos: [8, 340, 26], target: [8, 0, 12] },
  side: { pos: [315, 78, 12], target: [8, 0, 12] },
};

const MAX_PLOT_INSTANCES = 1600;
const NEW_HOME_SPOTLIGHT_SEC = 18.0;
const LOCATE_FRONT_SPOTLIGHT_SEC = 16.5;
const GIFT_ORBIT_SPOTLIGHT_SEC = 24.0;

type SpotlightCameraStyle = 'front_house' | 'new_home_orbit' | 'gift_orbit';

interface LandBoard3DProps {
  townName: string;
  plots: Plot[];
  villagers: Villager[];
  host: HostState;
  latestEvent: LiveFeedEvent | null;
  activeSpeakerId: string | null;
  selectedPlotId: string | null;
  isStageMode: boolean;
  aiStrictness?: 'ramah' | 'selektif';
  ttsEnabled?: boolean;
  onSelectPlot: (plot: Plot) => void;
  onSelectVillager: (villager: Villager) => void;
  onExitStageMode?: () => void;
  onHostTourSpeak?: (text: string, onReadyToShowBubble: () => void) => void;
}

interface BuiltPlotRecord {
  group: THREE.Group;
  signMesh: THREE.Mesh;
  signTexture: THREE.CanvasTexture;
  buildingGroup: THREE.Group | null;
  buildingKey: string;
  growProgress: number;
  hitBox: THREE.Mesh;
}

interface VillagerActorRecord {
  rig: HumanCharacterRig;
  mode: 'home' | 'roam';
  switchTimer: number;
  roamSpotName: string | null;
  waypoints: Waypoint2D[];
  targetX: number;
  targetZ: number;
  targetYaw: number;
  walkPhase: number;
}

interface TouringCarRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  steeringWheel: THREE.Group;
  wheels: THREE.Group[];
  routeIndex: number;
}

interface PatrolHelicopterRig {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  strobeLight: THREE.Mesh;
  angle: number;
}

const _projVec = new THREE.Vector3();
const _carEyeWorld = new THREE.Vector3();
const _carLookWorld = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.16);
const _groundHit = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _tempColor = new THREE.Color();
const _curOffset = new THREE.Vector3();
const _desiredOffset = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getBridgeHeightOffset(x: number): number {
  // Bridges span x = 111.0 .. 129.0 over River centered at x = 120
  if (x >= 111.0 && x <= 129.0) {
    const t = Math.sin(((x - 111.0) / 18.0) * Math.PI);
    return 0.44 * t;
  }
  return 0;
}

function createPalmTree(x: number, z: number, scale: number, castShadow: boolean): THREE.Group {
  const palm = new THREE.Group();
  palm.position.set(x, 0.08, z);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x855836, roughness: 0.85 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });

  const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.3 * scale, 8), trunkMat);
  seg1.position.set(0, 0.65 * scale, 0);
  seg1.rotation.z = 0.05;
  seg1.castShadow = castShadow;

  const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.3 * scale, 8), trunkMat);
  seg2.position.set(0.08 * scale, 1.9 * scale, 0);
  seg2.rotation.z = 0.09;
  seg2.castShadow = castShadow;

  const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 1.2 * scale, 8), trunkMat);
  seg3.position.set(0.2 * scale, 3.05 * scale, 0);
  seg3.rotation.z = 0.04;
  seg3.castShadow = castShadow;

  palm.add(seg1, seg2, seg3);

  const topX = 0.22 * scale;
  const topY = 3.65 * scale;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.32 * scale, 1.55 * scale, 5), frondMat);
    frond.position.set(
      topX + Math.cos(angle) * 0.68 * scale,
      topY - 0.12 * scale,
      Math.sin(angle) * 0.68 * scale,
    );
    frond.rotation.z = -Math.PI / 2.4;
    frond.rotation.y = -angle;
    frond.castShadow = castShadow;
    palm.add(frond);
  }
  return palm;
}

function createCityPatrolHelicopter(): PatrolHelicopterRig {
  const heli = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.72 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.4 });
  const cockpitMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.25,
  });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.6 });
  const strobeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.0,
  });

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 1.55), hullMat);
  cabin.position.set(0, 0.85, 0);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.86, 14, 12), cockpitMat);
  nose.scale.set(1.2, 0.82, 0.88);
  nose.position.set(1.55, 0.82, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.26, 1.6), stripeMat);
  stripe.position.set(0, 0.65, 0);
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.42, 0.42), hullMat);
  tailBoom.position.set(-2.9, 1.05, 0);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.15, 0.16), stripeMat);
  tailFin.position.set(-4.45, 1.4, 0);

  for (const sz of [-0.78, 0.78]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), rotorMat);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0.2, 0.08, sz);
    heli.add(skid);
  }

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.78, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.35, 8), stripeMat);
  mast.position.y = -0.14;
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.06, 0.28), rotorMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 6.8), rotorMat);
  mainRotor.add(mast, blade1, blade2);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(-4.45, 1.45, 0.24);
  const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.06), stripeMat);
  tailRotor.add(tBlade);

  const strobeLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), strobeMat);
  strobeLight.position.set(-4.45, 2.08, 0);

  heli.add(cabin, nose, stripe, tailBoom, tailFin, mainRotor, tailRotor, strobeLight);
  return {
    group: heli,
    mainRotor,
    tailRotor,
    strobeLight,
    angle: 0.4,
  };
}

function createTouringSportsCar(colorHex: number, castShadow: boolean): TouringCarRig {
  const car = new THREE.Group();
  const bodyGroup = new THREE.Group();
  car.add(bodyGroup);

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.2, metalness: 0.8 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.5 });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.18,
    roughness: 0.08,
    metalness: 0.4,
    depthWrite: false,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.8 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.7 });
  const clusterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85 });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 1.08), bodyMat);
  floor.position.set(0, 0.24, 0);
  floor.castShadow = castShadow;

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 1.06), bodyMat);
  hood.position.set(0.68, 0.44, 0);
  hood.castShadow = castShadow;

  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 1.06), bodyMat);
  trunk.position.set(-0.86, 0.45, 0);
  trunk.castShadow = castShadow;

  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.1), bodyMat);
  leftDoor.position.set(-0.1, 0.44, -0.49);
  const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.1), bodyMat);
  rightDoor.position.set(-0.1, 0.44, 0.49);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.92), dashMat);
  dash.position.set(0.28, 0.52, 0);
  const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.26), clusterMat);
  cluster.position.set(0.14, 0.56, -0.22);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.08, 0.58, -0.22);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = -0.35;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 20), trimMat);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.02), trimMat);
  steeringWheel.add(rim, spoke);

  for (const sz of [-0.22, 0.22]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), trimMat);
    seat.position.set(-0.34, 0.5, sz);
    bodyGroup.add(seat);
  }

  for (const pz of [-0.46, 0.46]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), trimMat);
    pillar.position.set(0.18, 0.74, pz);
    pillar.rotation.z = 0.45;
    bodyGroup.add(pillar);
  }
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.88), glassMat);
  windshield.position.set(0.18, 0.73, 0);
  windshield.rotation.z = 0.45;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.94), trimMat);
  roof.position.set(-0.26, 0.94, 0);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 1.02), bodyMat);
  spoiler.position.set(-1.05, 0.68, 0);

  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.84), headMat);
  hl.position.set(1.16, 0.38, 0);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.84), tailMat);
  tl.position.set(-1.16, 0.38, 0);

  bodyGroup.add(
    floor,
    hood,
    trunk,
    leftDoor,
    rightDoor,
    dash,
    cluster,
    steeringWheel,
    windshield,
    roof,
    spoiler,
    hl,
    tl,
  );

  const wheels: THREE.Group[] = [];
  for (const [wx, wz] of [
    [0.72, 0.54],
    [0.72, -0.54],
    [-0.72, 0.54],
    [-0.72, -0.54],
  ]) {
    const wheelMount = new THREE.Group();
    wheelMount.position.set(wx, 0.22, wz);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.15, 16), wheelMat);
    tire.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 10), rimMat);
    hub.rotation.x = Math.PI / 2;
    const spokeBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.17), trimMat);
    const spokeCross = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.17), trimMat);

    wheelMount.add(tire, hub, spokeBar, spokeCross);
    car.add(wheelMount);
    wheels.push(wheelMount);
  }

  return {
    group: car,
    bodyGroup,
    steeringWheel,
    wheels,
    routeIndex: 0,
  };
}

export function LandBoard3D({
  townName,
  plots,
  villagers,
  host,
  latestEvent,
  activeSpeakerId,
  selectedPlotId,
  isStageMode,
  aiStrictness = 'ramah',
  ttsEnabled = false,
  onSelectPlot,
  onSelectVillager,
  onExitStageMode,
  onHostTourSpeak,
}: LandBoard3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const hostLabelRef = useRef<HTMLDivElement | null>(null);

  // Decoupled Camera Target Mode & Viewing Angle!
  // Changing angle (Isometrik / Dari Depan / Dari Atas / Dari Samping) NEVER turns off Auto/Host follow!
  const [cameraTargetMode, setCameraTargetMode] = useState<CameraTargetMode>('auto');
  const [cameraAngle, setCameraAngle] = useState<CameraAngle>('iso');
  const [directorBanner, setDirectorBanner] = useState<string | null>(null);
  const [tourEnabled, setTourEnabled] = useState(true);
  const [tourSpeech, setTourSpeech] = useState<{ landmark: string; text: string } | null>({
    landmark: 'ALUN-ALUN PUSAT',
    text: HOST_TOUR_NODES[0].speech ?? '',
  });
  const [contextLost, setContextLost] = useState(false);

  const plotsRef = useRef<Plot[]>(plots);
  const villagersRef = useRef<Villager[]>(villagers);
  const hostRef = useRef<HostState>(host);
  const activeSpeakerRef = useRef<string | null>(activeSpeakerId);
  const selectedPlotRef = useRef<string | null>(selectedPlotId);
  const onSelectPlotRef = useRef(onSelectPlot);
  const onSelectVillagerRef = useRef(onSelectVillager);
  const onHostTourSpeakRef = useRef(onHostTourSpeak);
  const aiStrictnessRef = useRef<'ramah' | 'selektif'>(aiStrictness);
  const ttsEnabledRef = useRef<boolean>(ttsEnabled);

  const tourEnabledRef = useRef(tourEnabled);
  const cameraTargetModeRef = useRef<CameraTargetMode>(cameraTargetMode);
  const cameraAngleRef = useRef<CameraAngle>(cameraAngle);
  const angleSnapActiveRef = useRef<boolean>(false);
  const freePresetTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...MAP_OVERVIEW_PRESETS.iso.pos),
    target: new THREE.Vector3(...MAP_OVERVIEW_PRESETS.iso.target),
  });

  // Variety Director & Long House Spotlight Refs
  const autoPhaseRef = useRef<AutoDirectorPhase>('host');
  const autoPhaseTimerRef = useRef<number>(15);
  const spotlightVillagerIdRef = useRef<string | null>(null);
  const spotlightPlotIdRef = useRef<string | null>(null);
  const spotlightStyleRef = useRef<SpotlightCameraStyle>('new_home_orbit');
  const spotlightOrbitAngleRef = useRef<number>(0);
  const spotlightReturnModeRef = useRef<'auto' | 'host'>('auto');
  const spotlightBadgeRef = useRef<string | null>(null);
  const knownVillagerIdsRef = useRef<Set<string> | null>(null);
  const lastSeenEventIdRef = useRef<string | null>(latestEvent?.id ?? null);

  plotsRef.current = plots;
  villagersRef.current = villagers;
  hostRef.current = host;
  activeSpeakerRef.current = activeSpeakerId;
  selectedPlotRef.current = selectedPlotId;
  onSelectPlotRef.current = onSelectPlot;
  onSelectVillagerRef.current = onSelectVillager;
  onHostTourSpeakRef.current = onHostTourSpeak;
  aiStrictnessRef.current = aiStrictness;
  ttsEnabledRef.current = ttsEnabled;
  tourEnabledRef.current = tourEnabled;
  cameraTargetModeRef.current = cameraTargetMode;
  cameraAngleRef.current = cameraAngle;

  const syncSceneDataRef = useRef<(() => void) | null>(null);

  function handleSelectAngle(angle: CameraAngle) {
    setCameraAngle(angle);
    cameraAngleRef.current = angle;

    if (cameraTargetModeRef.current === 'free') {
      const cfg = MAP_OVERVIEW_PRESETS[angle];
      freePresetTransitionRef.current = {
        active: true,
        pos: new THREE.Vector3(...cfg.pos),
        target: new THREE.Vector3(...cfg.target),
      };
      return;
    }

    if (cameraTargetModeRef.current === 'car') {
      // Switch smoothly out of car cockpit into host-follow at the chosen angle!
      setCameraTargetMode('host');
      cameraTargetModeRef.current = 'host';
      setDirectorBanner(null);
    }

    // Snap relative camera offset to chosen angle while KEEPING follow target active!
    angleSnapActiveRef.current = true;
  }

  function handleSelectTargetMode(mode: CameraTargetMode) {
    setCameraTargetMode(mode);
    cameraTargetModeRef.current = mode;

    if (mode === 'free') {
      setDirectorBanner('Mode Bebas · Peta Mega 800 Kavling');
      const cfg = MAP_OVERVIEW_PRESETS[cameraAngleRef.current];
      freePresetTransitionRef.current = {
        active: true,
        pos: new THREE.Vector3(...cfg.pos),
        target: new THREE.Vector3(...cfg.target),
      };
    } else if (mode === 'car') {
      freePresetTransitionRef.current.active = false;
      setDirectorBanner('Kamera Jalanan · Dari Dalam Mobil');
    } else if (mode === 'host') {
      freePresetTransitionRef.current.active = false;
      angleSnapActiveRef.current = true;
      setDirectorBanner(null);
    } else {
      // Auto TV mode
      freePresetTransitionRef.current.active = false;
      autoPhaseRef.current = 'host';
      autoPhaseTimerRef.current = 15;
      angleSnapActiveRef.current = true;
      setDirectorBanner(null);
    }
  }

  // Spotlight newcomers (18s), "rumah saya mana" front view (16.5s), and gift/upgrade 360° house orbit (24s)!
  useEffect(() => {
    if (knownVillagerIdsRef.current === null) {
      knownVillagerIdsRef.current = new Set(villagers.map((v) => v.id));
      return;
    }

    const known = knownVillagerIdsRef.current;
    let targetVillager: Villager | null = null;
    let style: SpotlightCameraStyle = 'new_home_orbit';
    let duration = NEW_HOME_SPOTLIGHT_SEC;
    let badge = '';

    for (const v of villagers) {
      if (!known.has(v.id)) {
        known.add(v.id);
        targetVillager = v;
        style = 'new_home_orbit';
        duration = NEW_HOME_SPOTLIGHT_SEC;
        badge = `Rumah Baru · @${v.username}${v.plotId ? ` (Kavling ${v.plotId})` : ''}`;
      }
    }

    let explicitPlotId: string | null = null;

    if (latestEvent && latestEvent.id !== lastSeenEventIdRef.current) {
      lastSeenEventIdRef.current = latestEvent.id;
      if (latestEvent.decision !== 'TOLAK') {
        const matched =
          villagers.find((v) => v.id === latestEvent.username.toLowerCase()) ?? targetVillager;
        if (matched) {
          targetVillager = matched;
          explicitPlotId = latestEvent.plotId ?? matched.plotId ?? null;

          if (latestEvent.type === 'gift') {
            style = 'gift_orbit';
            duration = GIFT_ORBIT_SPOTLIGHT_SEC;
            badge = `Sorotan Gift · @${matched.username}${
              explicitPlotId ? ` (${explicitPlotId} Lv.${latestEvent.level ?? 1})` : ''
            }`;
          } else if (latestEvent.type === 'upgrade' || latestEvent.type === 'build') {
            style = 'gift_orbit';
            duration = 20.0;
            badge = `Sorotan Bangunan · @${matched.username}${
              explicitPlotId ? ` (${explicitPlotId} Lv.${latestEvent.level ?? 1})` : ''
            }`;
          } else if (latestEvent.type === 'locate') {
            style = 'front_house';
            duration = LOCATE_FRONT_SPOTLIGHT_SEC;
            badge = `Tampak Depan Rumah · @${matched.username}${
              explicitPlotId ? ` (Kavling ${explicitPlotId})` : ''
            }`;
          } else if (latestEvent.type === 'buy') {
            style = 'new_home_orbit';
            duration = NEW_HOME_SPOTLIGHT_SEC;
            badge = `Pemilik Baru · @${matched.username}${
              explicitPlotId ? ` (Kavling ${explicitPlotId})` : ''
            }`;
          } else {
            targetVillager = null;
          }
        }
      }
    }

    if (
      targetVillager &&
      cameraTargetModeRef.current !== 'free' &&
      cameraTargetModeRef.current !== 'car'
    ) {
      spotlightReturnModeRef.current = cameraTargetModeRef.current === 'host' ? 'host' : 'auto';
      spotlightVillagerIdRef.current = targetVillager.id;
      spotlightPlotIdRef.current = explicitPlotId ?? targetVillager.plotId ?? null;
      spotlightStyleRef.current = style;
      spotlightOrbitAngleRef.current = 0;

      autoPhaseRef.current = 'spotlight';
      autoPhaseTimerRef.current = duration;
      spotlightBadgeRef.current = badge;
      setDirectorBanner(badge);

      if (cameraTargetModeRef.current === 'host') {
        cameraTargetModeRef.current = 'auto';
        setCameraTargetMode('auto');
      }
    }
  }, [villagers, latestEvent]);

  useEffect(() => {
    syncSceneDataRef.current?.();
  }, [plots, villagers, selectedPlotId, host.targetPlotId, host.status]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x88c9f2);
    scene.fog = new THREE.Fog(0x88c9f2, 260, 740);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 580;

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.12, 920);
    camera.position.set(22, 24, 33.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.88);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    sunLight.position.set(130, 165, 115);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 560;
    sunLight.shadow.camera.left = -265;
    sunLight.shadow.camera.right = 265;
    sunLight.shadow.camera.top = 245;
    sunLight.shadow.camera.bottom = -245;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.52);
    rimLight.position.set(-140, 80, -120);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.1, 3.4);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5;
    controls.maxDistance = 430;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;

    const onControlStart = () => {
      freePresetTransitionRef.current.active = false;
      angleSnapActiveRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const turfTex = createCoastalTurfTexture('#3F7D4C', '#4B8E59', 96, 96, maxAnisotropy);
    const plazaTex = createConcretePlazaTexture('#CBD5E1', '#94A3B8', 16, 10, maxAnisotropy);
    const roadTex = createAsphaltRoadTexture(maxAnisotropy);
    const helipadTex = createHelipadTexture(maxAnisotropy);

    // Massive 760 x 760 Valley Ground covering all clusters, outer districts & southern avenue
    const worldGround = new THREE.Mesh(
      new THREE.PlaneGeometry(760, 760),
      new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.9 }),
    );
    worldGround.position.set(10, 0, 18);
    worldGround.rotation.x = -Math.PI / 2;
    worldGround.receiveShadow = true;
    scene.add(worldGround);

    // 16 Cluster Concrete Slabs (aligned neatly inside the 4x4 neighborhood grid!)
    const clusterBaseGeo = new THREE.BoxGeometry(84.5, 0.1, 49.5);
    const clusterBaseMat = new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.8 });
    const clusterSlabs: THREE.Mesh[] = [];
    for (const cx of CLUSTER_X_CENTERS) {
      for (const cz of CLUSTER_Z_CENTERS) {
        const slab = new THREE.Mesh(clusterBaseGeo, clusterBaseMat);
        slab.position.set(cx, 0.04, cz);
        slab.receiveShadow = true;
        scene.add(slab);
        clusterSlabs.push(slab);
      }
    }

    const envResult = buildGrandWorldEnvironment(scene, roadTex, !isSoftwareGl);

    // Palm Trees & Streetlamps lining the main central boulevard & bridges
    const decorGroup = new THREE.Group();
    const palmSpots: [number, number, number][] = [
      [-140, -5.0, 1.0],
      [-90, -5.0, 1.05],
      [-26, -5.0, 1.1],
      [26, -5.0, 1.1],
      [88, -5.0, 1.0],
      [142, -5.0, 1.05],
      [218, -5.0, 1.0],
      [-140, 5.0, 1.0],
      [-90, 5.0, 1.05],
      [-26, 5.0, 1.1],
      [26, 5.0, 1.1],
      [88, 5.0, 1.0],
      [142, 5.0, 1.05],
      [218, 5.0, 1.0],
    ];
    const palmTrees: THREE.Group[] = [];
    for (const [px, pz, sc] of palmSpots) {
      const palm = createPalmTree(px, pz, sc, !isSoftwareGl);
      decorGroup.add(palm);
      palmTrees.push(palm);
    }

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 0.85 });
    for (let lx = -195; lx <= 225; lx += 22) {
      if (lx > 107 && lx < 133) continue; // Clear of river bridge
      for (const lz of [-3.3, 3.3]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.9, 8), poleMat);
        pole.position.set(lx, 1.48, lz);
        const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.26), bulbMat);
        lampHead.position.set(lx, 2.92, lz + (lz < 0 ? 0.18 : -0.18));
        decorGroup.add(pole, lampHead);
      }
    }
    scene.add(decorGroup);

    // Two Touring Sports Cars driving the Full 800-Kavling Mega City Loop
    const carRed = createTouringSportsCar(0xdc2626, !isSoftwareGl);
    carRed.group.position.set(CAR_LOOP_ROUTE[0][0], 0.13, CAR_LOOP_ROUTE[0][1]);
    carRed.routeIndex = 1;

    const carCyan = createTouringSportsCar(0x0284c7, !isSoftwareGl);
    const cyanStartIdx = 8;
    carCyan.group.position.set(CAR_LOOP_ROUTE[cyanStartIdx][0], 0.13, CAR_LOOP_ROUTE[cyanStartIdx][1]);
    carCyan.routeIndex = (cyanStartIdx + 1) % CAR_LOOP_ROUTE.length;
    scene.add(carRed.group, carCyan.group);

    // Patrolling City Helicopter circling above the Mega City!
    const patrolHeli = createCityPatrolHelicopter();
    patrolHeli.group.position.set(20, 32, 10);
    scene.add(patrolHeli.group);

    // Central Host Plaza Podium & Free-Walking 3D MC Host
    const hostPodiumGroup = new THREE.Group();
    hostPodiumGroup.position.set(0, 0.1, 3.4);

    const podiumBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.35, 0.22, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 }),
    );
    podiumBase.position.set(0, 0.11, 0);
    podiumBase.receiveShadow = true;

    const podiumRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.05, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.6 }),
    );
    podiumRing.rotation.x = Math.PI / 2;
    podiumRing.position.set(0, 0.22, 0);
    hostPodiumGroup.add(podiumBase, podiumRing);
    scene.add(hostPodiumGroup);

    const hostRig = createLosSantosHostCharacter();
    hostRig.root.position.set(0, 0.1, 3.4);
    hostRig.root.rotation.y = 0;
    scene.add(hostRig.root);

    // Glowing 3D Spotlight Beacon pointing to the ACC'd / spotlighted plot
    const spotlightGroup = new THREE.Group();
    const beamRing = new THREE.Mesh(
      new THREE.RingGeometry(3.1, 3.7, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide }),
    );
    beamRing.rotation.x = -Math.PI / 2;
    beamRing.position.set(0, 0.22, 0);

    const beamColumn = new THREE.Mesh(
      new THREE.CylinderGeometry(2.7, 3.5, 13, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beamColumn.position.set(0, 6.6, 0);
    spotlightGroup.add(beamRing, beamColumn);
    spotlightGroup.visible = false;
    scene.add(spotlightGroup);

    // =========================================================================
    // INSTANCED 800-PLOT RENDERER (Only 3 draw calls for all 800+ ground plots!)
    // =========================================================================
    const padGeo = new THREE.BoxGeometry(6.4, 0.12, 6.4);
    const padMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    const padInstanced = new THREE.InstancedMesh(padGeo, padMat, MAX_PLOT_INSTANCES);
    padInstanced.receiveShadow = true;
    padInstanced.frustumCulled = false;

    const borderGeo = new THREE.BoxGeometry(6.8, 0.08, 6.8);
    const borderMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    const borderInstanced = new THREE.InstancedMesh(borderGeo, borderMat, MAX_PLOT_INSTANCES);
    borderInstanced.frustumCulled = false;

    const stakeGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6);
    const stakeMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
    const stakeInstanced = new THREE.InstancedMesh(stakeGeo, stakeMat, MAX_PLOT_INSTANCES * 4);
    stakeInstanced.frustumCulled = false;

    scene.add(padInstanced, borderInstanced, stakeInstanced);

    // Signboards & 3D Buildings ONLY created for owned plots!
    const builtPlots = new Map<string, BuiltPlotRecord>();
    const clickableObjects: THREE.Object3D[] = [];
    const actorRecords = new Map<string, VillagerActorRecord>();

    const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.7, 8);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
    const signBoardGeo = new THREE.BoxGeometry(1.75, 0.62, 0.1);
    const hitBoxGeo = new THREE.BoxGeometry(6.6, 8.5, 6.6);
    const hitBoxMat = new THREE.MeshBasicMaterial({ visible: false });

    function removeBuiltPlot(plotId: string) {
      const existing = builtPlots.get(plotId);
      if (!existing) return;
      const hitIdx = clickableObjects.indexOf(existing.hitBox);
      if (hitIdx !== -1) clickableObjects.splice(hitIdx, 1);
      existing.signTexture.dispose();
      if (existing.buildingGroup) {
        disposeGroup(existing.buildingGroup);
      }
      scene.remove(existing.group);
      builtPlots.delete(plotId);
    }

    function syncSceneData() {
      const currentPlots = plotsRef.current;
      const currentVillagers = villagersRef.current;
      const currentHost = hostRef.current;
      const selId = selectedPlotRef.current;

      // Update Plot Beacon
      if (currentHost.targetPlotId && currentHost.status === 'acc') {
        const targetPlot = currentPlots.find((p) => p.id === currentHost.targetPlotId);
        if (targetPlot) {
          const pPos = getPlotWorldPosition(targetPlot.row, targetPlot.col);
          spotlightGroup.position.set(pPos.x, 0.1, pPos.z);
          spotlightGroup.visible = true;
        } else {
          spotlightGroup.visible = false;
        }
      } else {
        spotlightGroup.visible = false;
      }

      // Sync all 800+ plot instances in one fast pass
      const count = Math.min(currentPlots.length, MAX_PLOT_INSTANCES);
      padInstanced.count = count;
      borderInstanced.count = count;
      stakeInstanced.count = count * 4;

      const activeOwnedIds = new Set<string>();

      for (let i = 0; i < count; i++) {
        const plot = currentPlots[i];
        const { x, z } = getPlotWorldPosition(plot.row, plot.col);
        const isOwned = plot.ownerUsername !== null && plot.buildingType !== null;
        const isHighlighted = selId === plot.id || currentHost.targetPlotId === plot.id;

        _dummyObj.position.set(x, 0.16, z);
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.updateMatrix();
        padInstanced.setMatrixAt(i, _dummyObj.matrix);

        _dummyObj.position.set(x, 0.12, z);
        _dummyObj.updateMatrix();
        borderInstanced.setMatrixAt(i, _dummyObj.matrix);

        _tempColor.setHex(isOwned ? 0x94a3b8 : 0x3b7b4a);
        padInstanced.setColorAt(i, _tempColor);

        const borderHex = isHighlighted
          ? 0xfbbf24
          : isOwned
            ? plot.level >= 90
              ? 0xfde047
              : plot.level >= 60
                ? 0x22d3ee
                : plot.level >= 30
                  ? 0xa855f7
                  : plot.level >= 10
                    ? 0xf59e0b
                    : 0x10b981
            : 0x64748b;
        _tempColor.setHex(borderHex);
        borderInstanced.setColorAt(i, _tempColor);

        const cornerOffsets: [number, number][] = [
          [-2.9, -2.9],
          [2.9, -2.9],
          [-2.9, 2.9],
          [2.9, 2.9],
        ];
        for (let s = 0; s < 4; s++) {
          const [sx, sz] = cornerOffsets[s];
          _dummyObj.position.set(x + sx, 0.44, z + sz);
          _dummyObj.scale.set(isOwned ? 0 : 1, isOwned ? 0 : 1, isOwned ? 0 : 1);
          _dummyObj.updateMatrix();
          stakeInstanced.setMatrixAt(i * 4 + s, _dummyObj.matrix);
        }

        if (isOwned && plot.buildingType) {
          activeOwnedIds.add(plot.id);
          const bKey = `${plot.ownerUsername}:${plot.buildingType}:${plot.level}`;
          let rec = builtPlots.get(plot.id);

          if (!rec) {
            const pGroup = new THREE.Group();
            pGroup.position.set(x, 0.1, z);

            const faceNorthSide = plot.row % 5 < 3;
            const signZ = faceNorthSide ? 3.05 : -3.05;

            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(-1.95, 0.38, signZ);
            pGroup.add(post);

            const signTex = createPlotCodeTexture(plot.id, plot.ownerUsername, plot.level, maxAnisotropy);
            const signMesh = new THREE.Mesh(
              signBoardGeo,
              new THREE.MeshBasicMaterial({ map: signTex }),
            );
            signMesh.position.set(-1.95, 0.8, signZ);
            if (!faceNorthSide) signMesh.rotation.y = Math.PI;
            pGroup.add(signMesh);

            const hitBox = new THREE.Mesh(hitBoxGeo, hitBoxMat);
            hitBox.position.set(0, 4.25, 0);
            hitBox.userData.plotId = plot.id;
            pGroup.add(hitBox);
            clickableObjects.push(hitBox);

            scene.add(pGroup);
            rec = {
              group: pGroup,
              signMesh,
              signTexture: signTex,
              buildingGroup: null,
              buildingKey: 'empty',
              growProgress: 1,
              hitBox,
            };
            builtPlots.set(plot.id, rec);
          }

          if (rec.buildingKey !== bKey) {
            if (rec.buildingGroup) {
              rec.group.remove(rec.buildingGroup);
              disposeGroup(rec.buildingGroup);
              rec.buildingGroup = null;
            }

            const nextSignTex = createPlotCodeTexture(
              plot.id,
              plot.ownerUsername,
              plot.level,
              maxAnisotropy,
            );
            const signMat = rec.signMesh.material as THREE.MeshBasicMaterial;
            signMat.map = nextSignTex;
            signMat.needsUpdate = true;
            rec.signTexture.dispose();
            rec.signTexture = nextSignTex;

            const bGroup = createLosSantosBuilding(plot.buildingType, plot.level, helipadTex);
            bGroup.position.set(0, 0.12, 0);
            bGroup.scale.set(1.5, 0.05, 1.5);
            if (plot.row % 5 >= 3) {
              bGroup.rotation.y = Math.PI;
            }
            rec.group.add(bGroup);
            rec.buildingGroup = bGroup;
            rec.growProgress = 0.05;
            rec.buildingKey = bKey;
          }
        }
      }

      for (const plotId of [...builtPlots.keys()]) {
        if (!activeOwnedIds.has(plotId)) {
          removeBuiltPlot(plotId);
        }
      }

      padInstanced.instanceMatrix.needsUpdate = true;
      borderInstanced.instanceMatrix.needsUpdate = true;
      stakeInstanced.instanceMatrix.needsUpdate = true;
      if (padInstanced.instanceColor) padInstanced.instanceColor.needsUpdate = true;
      if (borderInstanced.instanceColor) borderInstanced.instanceColor.needsUpdate = true;

      // Sync Citizens (spawn neatly on their home sidewalk, never inside houses!)
      const activeIds = new Set(currentVillagers.map((v) => v.id));
      for (const [vid, actor] of actorRecords.entries()) {
        if (!activeIds.has(vid)) {
          scene.remove(actor.rig.root);
          disposeGroup(actor.rig.root);
          const idx = clickableObjects.indexOf(actor.rig.hitBox);
          if (idx !== -1) clickableObjects.splice(idx, 1);
          actorRecords.delete(vid);
        }
      }

      for (const v of currentVillagers) {
        const home = getVillagerHomePosition(v, currentPlots);
        let actor = actorRecords.get(v.id);
        if (!actor) {
          const rig = createLosSantosCharacter(v);
          rig.root.position.set(home.x, 0.1 + getBridgeHeightOffset(home.x), home.z);
          rig.root.rotation.y = home.yaw;
          scene.add(rig.root);
          clickableObjects.push(rig.hitBox);
          actor = {
            rig,
            mode: 'home',
            switchTimer: 4 + Math.random() * 7,
            roamSpotName: null,
            waypoints: [],
            targetX: home.x,
            targetZ: home.z,
            targetYaw: home.yaw,
            walkPhase: Math.random() * Math.PI * 2,
          };
          actorRecords.set(v.id, actor);
        } else if (actor.mode === 'home' && actor.waypoints.length === 0) {
          if (Math.hypot(actor.targetX - home.x, actor.targetZ - home.z) > 1.2) {
            actor.waypoints = buildStrictRoadPath(
              actor.rig.root.position.x,
              actor.rig.root.position.z,
              home.x,
              home.z,
              home.yaw,
            );
          }
          actor.targetX = home.x;
          actor.targetZ = home.z;
          actor.targetYaw = home.yaw;
        }
      }
    }

    syncSceneDataRef.current = syncSceneData;
    syncSceneData();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableObjects, false);
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        if (data.villagerId) {
          const v = villagersRef.current.find((item) => item.id === data.villagerId);
          if (v) {
            onSelectVillagerRef.current(v);
            return;
          }
        }
        if (data.plotId) {
          const p = plotsRef.current.find((item) => item.id === data.plotId);
          if (p) {
            onSelectPlotRef.current(p);
            return;
          }
        }
      }

      // Fast mathematical bounding lookup for any of the 800 instanced plots!
      if (raycaster.ray.intersectPlane(_groundPlane, _groundHit)) {
        for (const p of plotsRef.current) {
          const pos = getPlotWorldPosition(p.row, p.col);
          if (
            Math.abs(_groundHit.x - pos.x) <= 3.4 &&
            Math.abs(_groundHit.z - pos.z) <= 3.4
          ) {
            onSelectPlotRef.current(p);
            return;
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function projectLabel(
      el: HTMLDivElement | null,
      wx: number,
      wy: number,
      wz: number,
      w: number,
      h: number,
    ) {
      if (!el) return;
      _projVec.set(wx, wy, wz);
      _projVec.project(camera);

      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      const sx = ((_projVec.x + 1) / 2) * w;
      const sy = ((-_projVec.y + 1) / 2) * h;

      if (sx < -80 || sx > w + 80 || sy < -80 || sy > h + 80) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }

    function updateProjectedLabels() {
      const w = container?.clientWidth ?? 0;
      const h = container?.clientHeight ?? 0;
      if (w <= 0 || h <= 0) return;

      projectLabel(
        hostLabelRef.current,
        hostRig.root.position.x,
        hostRig.root.position.y + 2.2,
        hostRig.root.position.z,
        w,
        h,
      );

      for (const v of villagersRef.current) {
        const el = labelElsRef.current.get(v.id) ?? null;
        const actor = actorRecords.get(v.id);
        if (!el || !actor) continue;
        projectLabel(
          el,
          actor.rig.root.position.x,
          actor.rig.root.position.y + 1.68,
          actor.rig.root.position.z,
          w,
          h,
        );
      }
    }

    function stepTouringCar(carRig: TouringCarRig, speed: number, delta: number, elapsed: number) {
      const targetPt = CAR_LOOP_ROUTE[carRig.routeIndex];
      const pos = carRig.group.position;
      const dx = targetPt[0] - pos.x;
      const dz = targetPt[1] - pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.6) {
        carRig.routeIndex = (carRig.routeIndex + 1) % CAR_LOOP_ROUTE.length;
      } else {
        const step = Math.min(dist, delta * speed);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        pos.y = 0.13 + getBridgeHeightOffset(pos.x);

        const targetYaw = Math.atan2(-dz, dx);
        let diff = targetYaw - carRig.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        carRig.group.rotation.y += diff * Math.min(1, delta * 6.5);
        carRig.steeringWheel.rotation.z = THREE.MathUtils.clamp(diff * 0.8, -0.7, 0.7);

        // Rotate all 4 alloy wheels based on real distance traveled + subtle suspension roll!
        const wheelSpin = step / 0.22;
        for (const w of carRig.wheels) {
          w.rotation.z -= wheelSpin;
        }
        carRig.bodyGroup.rotation.x = THREE.MathUtils.damp(
          carRig.bodyGroup.rotation.x,
          THREE.MathUtils.clamp(-diff * 0.14, -0.1, 0.1),
          8,
          delta,
        );
        carRig.bodyGroup.position.y = Math.sin(elapsed * 22) * 0.008;
      }
    }

    function followWorldPoint(
      targetX: number,
      targetY: number,
      targetZ: number,
      prevX: number,
      prevY: number,
      prevZ: number,
      offsetTuple: [number, number, number],
      snapAngle: boolean,
      delta: number,
    ): boolean {
      const moveDx = targetX - prevX;
      const moveDy = targetY - prevY;
      const moveDz = targetZ - prevZ;

      camera.position.x += moveDx;
      camera.position.y += moveDy;
      camera.position.z += moveDz;
      controls.target.x += moveDx;
      controls.target.y += moveDy;
      controls.target.z += moveDz;

      const pull = Math.min(1, delta * 5.0);
      const corrX = (targetX - controls.target.x) * pull;
      const corrY = (targetY - controls.target.y) * pull;
      const corrZ = (targetZ - controls.target.z) * pull;
      controls.target.x += corrX;
      controls.target.y += corrY;
      controls.target.z += corrZ;
      camera.position.x += corrX;
      camera.position.y += corrY;
      camera.position.z += corrZ;

      if (snapAngle) {
        _curOffset.copy(camera.position).sub(controls.target);
        _desiredOffset.set(offsetTuple[0], offsetTuple[1], offsetTuple[2]);
        _curOffset.x = THREE.MathUtils.damp(_curOffset.x, _desiredOffset.x, 6.5, delta);
        _curOffset.y = THREE.MathUtils.damp(_curOffset.y, _desiredOffset.y, 6.5, delta);
        _curOffset.z = THREE.MathUtils.damp(_curOffset.z, _desiredOffset.z, 6.5, delta);
        camera.position.copy(controls.target).add(_curOffset);
        return _curOffset.distanceTo(_desiredOffset) >= 0.12;
      }
      return false;
    }

    let tourIdx = 0;
    let tourPauseTimer = 4.5;
    let walkBanterTimer = 4.0;
    let promoIdx = 0;
    let hostWalkPhase = 0;
    let lastTourLine = '';
    let wasAddressingViewer = false;
    let activeResidentId: string | null = null;
    let prevCamTargetX = hostRig.root.position.x;
    let prevCamTargetY = hostRig.root.position.y + 1.1;
    let prevCamTargetZ = hostRig.root.position.z;
    let lastFocusKey = 'host';

    function emitTourSpeech(landmark: string, text: string, speakAloud: boolean) {
      if (lastTourLine === text) return;
      lastTourLine = text;
      const showBubble = () => {
        if (!disposed) {
          setTourSpeech({ landmark, text });
        }
      };
      if (speakAloud && ttsEnabledRef.current && onHostTourSpeakRef.current) {
        onHostTourSpeakRef.current(text, showBubble);
      } else {
        showBubble();
        if (speakAloud) {
          onHostTourSpeakRef.current?.(text, showBubble);
        }
      }
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Cruise sports cars around the Mega City loop with live spinning wheels & suspension!
      stepTouringCar(carRed, 9.2, delta, elapsed);
      stepTouringCar(carCyan, 9.8, delta, elapsed);

      // Patrolling City Helicopter flying smooth wide scenic loop above the city
      patrolHeli.angle += delta * 0.14;
      const hAng = patrolHeli.angle;
      const nextHeliX = Math.cos(hAng) * 145 + 15;
      const nextHeliZ = Math.sin(hAng * 2) * 75 + 12;
      const hDx = nextHeliX - patrolHeli.group.position.x;
      const hDz = nextHeliZ - patrolHeli.group.position.z;
      patrolHeli.group.position.x = nextHeliX;
      patrolHeli.group.position.z = nextHeliZ;
      patrolHeli.group.position.y = 33 + Math.sin(elapsed * 0.8) * 1.8;
      if (Math.hypot(hDx, hDz) > 0.001) {
        patrolHeli.group.rotation.y = Math.atan2(-hDz, hDx);
        patrolHeli.group.rotation.z = -0.12;
        patrolHeli.group.rotation.x = Math.sin(elapsed * 0.9) * 0.06;
      }
      patrolHeli.mainRotor.rotation.y += delta * 24;
      patrolHeli.tailRotor.rotation.z += delta * 30;
      const strobeOn = Math.sin(elapsed * 6.5) > 0.25;
      (patrolHeli.strobeLight.material as THREE.MeshStandardMaterial).emissiveIntensity = strobeOn ? 1.8 : 0.1;

      // Gentle Coastal Breeze Sway on Palm Trees & River Shimmer
      for (let i = 0; i < palmTrees.length; i++) {
        palmTrees[i].rotation.z = Math.sin(elapsed * 1.15 + i * 0.7) * 0.025;
      }
      envResult.riverWater.position.y = 0.12 + Math.sin(elapsed * 1.6) * 0.015;

      // Drift Clouds across the 760-unit valley
      for (let i = 0; i < envResult.clouds.length; i++) {
        const cl = envResult.clouds[i];
        cl.position.x += delta * (0.9 + (i % 3) * 0.25);
        if (cl.position.x > 290) cl.position.x = -290;
      }

      // Spin Dunia Fantasi Ferris Wheels & Plantation Windmills!
      for (const fw of envResult.ferrisWheels) {
        fw.rotation.z += delta * 0.28;
      }
      for (const wm of envResult.windmills) {
        wm.rotation.z += delta * 1.45;
      }

      // Farm Livestock (Cows & Chickens)
      for (const animal of envResult.animals) {
        const t = elapsed * animal.speed + animal.phase;
        const nextX = animal.originX + Math.cos(t) * animal.radius;
        const nextZ = animal.originZ + Math.sin(t) * animal.radius * 0.72;
        const dx = nextX - animal.group.position.x;
        const dz = nextZ - animal.group.position.z;
        animal.group.position.x = nextX;
        animal.group.position.z = nextZ;
        animal.group.position.y = 0.14 + Math.abs(Math.sin(t * 4.5)) * 0.06;
        animal.group.rotation.z = Math.sin(t * 4.5) * 0.04;
        if (Math.hypot(dx, dz) > 0.0005) {
          animal.group.rotation.y = Math.atan2(-dz, dx);
        }
      }

      // Sky Birds (Flock soaring, banking & flapping wings)
      for (const bird of envResult.birds) {
        const t = elapsed * bird.speed + bird.phase;
        const nextX = bird.centerX + Math.cos(t) * bird.radiusX;
        const nextZ = bird.centerZ + Math.sin(t) * bird.radiusZ;
        const dx = nextX - bird.group.position.x;
        const dz = nextZ - bird.group.position.z;
        bird.group.position.x = nextX;
        bird.group.position.z = nextZ;
        bird.group.position.y = bird.baseY + Math.sin(elapsed * 1.5 + bird.phase) * 1.4;
        if (Math.hypot(dx, dz) > 0.0005) {
          bird.group.rotation.y = Math.atan2(-dz, dx);
        }
        bird.group.rotation.x = Math.sin(t) * 0.14;
        const flap = Math.sin(elapsed * 11.5 + bird.phase * 2) * 0.68;
        bird.leftWing.rotation.x = flap;
        bird.rightWing.rotation.x = -flap;
      }

      // River Crocodiles (Swimming patrol & riverbank basking)
      for (const croc of envResult.crocodiles) {
        if (croc.isSwimming) {
          const t = elapsed * croc.speed + croc.phase;
          const nextZ = croc.originZ + Math.sin(t) * croc.patrolZ;
          const nextX = croc.originX + Math.sin(t * 1.8) * 0.9;
          const dx = nextX - croc.group.position.x;
          const dz = nextZ - croc.group.position.z;
          croc.group.position.x = nextX;
          croc.group.position.z = nextZ;
          croc.group.position.y = 0.07 + Math.sin(elapsed * 2.4 + croc.phase) * 0.025;
          if (Math.hypot(dx, dz) > 0.0005) {
            croc.group.rotation.y = Math.atan2(-dz, dx);
          }
          croc.tailPivot.rotation.y = Math.sin(elapsed * 5.0 + croc.phase) * 0.28;
        } else {
          croc.tailPivot.rotation.y = Math.sin(elapsed * 1.3 + croc.phase) * 0.08;
        }
      }

      // Translucent River Fish (Darting & swishing tails under water!)
      for (const fish of envResult.fishes) {
        const t = elapsed * fish.speed + fish.phase;
        const nextZ = fish.originZ + Math.sin(t) * fish.swimRadiusZ;
        const nextX = fish.originX + Math.cos(t * 1.6) * 0.85;
        const dx = nextX - fish.group.position.x;
        const dz = nextZ - fish.group.position.z;
        fish.group.position.x = nextX;
        fish.group.position.z = nextZ;
        fish.group.position.y = 0.03 + Math.sin(elapsed * 3.5 + fish.phase) * 0.02;
        if (Math.hypot(dx, dz) > 0.0005) {
          fish.group.rotation.y = Math.atan2(-dz, dx);
        }
        fish.tailPivot.rotation.y = Math.sin(elapsed * 13 + fish.phase) * 0.45;
      }

      if (spotlightGroup.visible) {
        const s = 1 + Math.sin(elapsed * 4.5) * 0.06;
        beamRing.scale.set(s, s, 1);
      }

      // Animate Walking, Breathing & Articulated Talking 3D Host
      const hState = hostRef.current;
      const isViewerReplyFresh =
        hState.status === 'thinking' ||
        (hState.lastUsername !== null && Date.now() - hState.updatedAt < 8000);
      const isSpeakingNow = isViewerReplyFresh || isHostSpeechActive();

      if (wasAddressingViewer && !isViewerReplyFresh) {
        setTourSpeech((prev) =>
          prev
            ? { ...prev }
            : { landmark: 'KELILING KOTA', text: 'Yuk kita lanjut jalan-jalan keliling kota mega 800 kavling!' },
        );
      }
      wasAddressingViewer = isViewerReplyFresh;

      if (isViewerReplyFresh) {
        let targetHostYaw = 0;
        if (hState.status === 'acc' && hState.targetPlotId) {
          const p = plotsRef.current.find((item) => item.id === hState.targetPlotId);
          if (p) {
            const pPos = getPlotWorldPosition(p.row, p.col);
            targetHostYaw = Math.atan2(
              pPos.x - hostRig.root.position.x,
              pPos.z - hostRig.root.position.z,
            );
          }
        }
        let yawDiff = targetHostYaw - hostRig.root.rotation.y;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        hostRig.root.rotation.y += yawDiff * Math.min(1, delta * 7);

        hostRig.leftLegPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftLegPivot.rotation.x, 0, 10, delta);
        hostRig.rightLegPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightLegPivot.rotation.x, 0, 10, delta);
        hostRig.leftKneePivot.rotation.x = THREE.MathUtils.damp(hostRig.leftKneePivot.rotation.x, 0.04, 10, delta);
        hostRig.rightKneePivot.rotation.x = THREE.MathUtils.damp(hostRig.rightKneePivot.rotation.x, 0.04, 10, delta);
        hostRig.torsoPivot.position.y = 0.98 + Math.sin(elapsed * 2.6) * 0.014;
        hostRig.torsoPivot.rotation.x = THREE.MathUtils.damp(hostRig.torsoPivot.rotation.x, 0, 8, delta);

        if (hState.status === 'thinking') {
          hostRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightArmPivot.rotation.x, -1.0, 8, delta);
          hostRig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightElbowPivot.rotation.x, -1.25, 8, delta);
          hostRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftArmPivot.rotation.x, -0.3, 8, delta);
          hostRig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftElbowPivot.rotation.x, -0.5, 8, delta);
          hostRig.torsoPivot.rotation.y = Math.sin(elapsed * 2.2) * 0.08;
          hostRig.headGroup.rotation.z = Math.sin(elapsed * 4) * 0.08;
        } else if (hState.status === 'acc' && hState.targetPlotId) {
          hostRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
            hostRig.rightArmPivot.rotation.x,
            -0.65 + Math.sin(elapsed * 5.2) * 0.1,
            8,
            delta,
          );
          hostRig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(
            hostRig.rightElbowPivot.rotation.x,
            -1.05 + Math.sin(elapsed * 5.2) * 0.12,
            8,
            delta,
          );
          hostRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
            hostRig.leftArmPivot.rotation.x,
            -0.75 + Math.cos(elapsed * 4.5) * 0.16,
            8,
            delta,
          );
          hostRig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftElbowPivot.rotation.x, -0.45, 8, delta);
          hostRig.torsoPivot.rotation.y = Math.sin(elapsed * 2.8) * 0.1;
          hostRig.headGroup.rotation.x = Math.sin(elapsed * 6) * 0.06;
          hostRig.headGroup.rotation.z = THREE.MathUtils.damp(hostRig.headGroup.rotation.z, 0, 8, delta);
        } else if (hState.status === 'reject') {
          hostRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftArmPivot.rotation.x, -0.85, 8, delta);
          hostRig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(
            hostRig.leftElbowPivot.rotation.x,
            -0.75 + Math.sin(elapsed * 9) * 0.2,
            8,
            delta,
          );
          hostRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightArmPivot.rotation.x, -0.75, 8, delta);
          hostRig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(
            hostRig.rightElbowPivot.rotation.x,
            -0.85 - Math.sin(elapsed * 9) * 0.15,
            8,
            delta,
          );
          hostRig.torsoPivot.rotation.y = Math.sin(elapsed * 6) * 0.12;
          hostRig.headGroup.rotation.y = Math.sin(elapsed * 10) * 0.24;
        } else {
          hostRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightArmPivot.rotation.x, -0.35, 6, delta);
          hostRig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(
            hostRig.rightElbowPivot.rotation.x,
            isSpeakingNow ? -0.95 + Math.sin(elapsed * 5) * 0.1 : -0.45,
            8,
            delta,
          );
          hostRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftArmPivot.rotation.x, -0.1, 6, delta);
          hostRig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftElbowPivot.rotation.x, -0.25, 6, delta);
          hostRig.torsoPivot.rotation.y = Math.sin(elapsed * 1.4) * 0.06;
          hostRig.headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.12;
          hostRig.headGroup.rotation.z = THREE.MathUtils.damp(hostRig.headGroup.rotation.z, 0, 6, delta);
        }
      } else if (tourEnabledRef.current) {
        const node = HOST_TOUR_NODES[tourIdx];
        if (tourPauseTimer > 0) {
          tourPauseTimer = Math.max(0, tourPauseTimer - delta);
          const lookYaw = node.lookYaw ?? 0;
          let yawDiff = lookYaw - hostRig.root.rotation.y;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          hostRig.root.rotation.y += yawDiff * Math.min(1, delta * 6);

          hostRig.leftLegPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftLegPivot.rotation.x, 0, 10, delta);
          hostRig.rightLegPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightLegPivot.rotation.x, 0, 10, delta);
          hostRig.leftKneePivot.rotation.x = THREE.MathUtils.damp(hostRig.leftKneePivot.rotation.x, 0.04, 10, delta);
          hostRig.rightKneePivot.rotation.x = THREE.MathUtils.damp(hostRig.rightKneePivot.rotation.x, 0.04, 10, delta);
          hostRig.torsoPivot.position.y = 0.98 + Math.sin(elapsed * 2.5) * 0.015;
          hostRig.torsoPivot.rotation.x = THREE.MathUtils.damp(hostRig.torsoPivot.rotation.x, 0, 8, delta);
          hostRig.torsoPivot.rotation.y = Math.sin(elapsed * 1.6) * 0.08;

          if (node.pointArm) {
            hostRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
              hostRig.rightArmPivot.rotation.x,
              -0.75 + Math.sin(elapsed * 4.5) * 0.1,
              8,
              delta,
            );
            hostRig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(
              hostRig.rightElbowPivot.rotation.x,
              -0.95 + Math.sin(elapsed * 5) * 0.1,
              8,
              delta,
            );
            hostRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
              hostRig.leftArmPivot.rotation.x,
              -0.55 + Math.cos(elapsed * 3.5) * 0.12,
              8,
              delta,
            );
            hostRig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftElbowPivot.rotation.x, -0.3, 8, delta);
          } else {
            hostRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
              hostRig.rightArmPivot.rotation.x,
              -0.42 + Math.sin(elapsed * 4) * 0.08,
              8,
              delta,
            );
            hostRig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(
              hostRig.rightElbowPivot.rotation.x,
              isSpeakingNow ? -0.95 + Math.sin(elapsed * 6) * 0.1 : -0.45,
              8,
              delta,
            );
            hostRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftArmPivot.rotation.x, -0.18, 8, delta);
            hostRig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftElbowPivot.rotation.x, -0.32, 8, delta);
          }
          hostRig.headGroup.rotation.y = Math.sin(elapsed * 2.2) * 0.18;
          hostRig.headGroup.rotation.z = Math.sin(elapsed * 3.2) * 0.05;

          if (tourPauseTimer === 0) {
            const departingWalk = node.walkSpeech;
            tourIdx = (tourIdx + 1) % HOST_TOUR_NODES.length;
            if (departingWalk) {
              emitTourSpeech('KELILING KOTA', departingWalk, true);
            }
          }
        } else {
          const dx = node.x - hostRig.root.position.x;
          const dz = node.z - hostRig.root.position.z;
          const dist = Math.hypot(dx, dz);

          if (dist > 0.15) {
            const step = Math.min(dist, delta * 5.8);
            hostRig.root.position.x += (dx / dist) * step;
            hostRig.root.position.z += (dz / dist) * step;

            const moveYaw = Math.atan2(dx, dz);
            let yawDiff = moveYaw - hostRig.root.rotation.y;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            hostRig.root.rotation.y += yawDiff * Math.min(1, delta * 9);

            hostWalkPhase += delta * 9.8;
            const swing = Math.sin(hostWalkPhase) * 0.56;
            const strideLift = Math.abs(Math.sin(hostWalkPhase)) * 0.045;
            hostRig.root.position.y = 0.1 + getBridgeHeightOffset(hostRig.root.position.x) + strideLift;

            hostRig.leftLegPivot.rotation.x = swing;
            hostRig.rightLegPivot.rotation.x = -swing;
            hostRig.leftKneePivot.rotation.x = Math.max(0, -Math.sin(hostWalkPhase + 0.35)) * 0.72;
            hostRig.rightKneePivot.rotation.x = Math.max(0, Math.sin(hostWalkPhase + 0.35)) * 0.72;

            hostRig.torsoPivot.position.y = 0.98 + Math.sin(hostWalkPhase * 2) * 0.025;
            hostRig.torsoPivot.rotation.x = 0.055;
            hostRig.torsoPivot.rotation.y = swing * 0.16;

            hostRig.leftArmPivot.rotation.x = -swing * 0.68;
            hostRig.leftElbowPivot.rotation.x = -0.35 - Math.max(0, -swing) * 0.35;
            hostRig.rightArmPivot.rotation.x = isSpeakingNow ? -0.52 + Math.sin(elapsed * 5) * 0.1 : swing * 0.68;
            hostRig.rightElbowPivot.rotation.x = isSpeakingNow
              ? -1.05 + Math.sin(elapsed * 5) * 0.1
              : -0.38 - Math.max(0, swing) * 0.35;
            hostRig.headGroup.rotation.y = Math.sin(elapsed * 1.6) * 0.1;
            hostRig.headGroup.rotation.z = THREE.MathUtils.damp(hostRig.headGroup.rotation.z, 0, 8, delta);

            // In between walks when silent, invite viewers who haven't joined yet!
            if (!ttsEnabledRef.current || !isHostSpeechActive()) {
              walkBanterTimer -= delta;
              if (walkBanterTimer <= 0) {
                walkBanterTimer = 24.0;
                const pool =
                  aiStrictnessRef.current === 'selektif'
                    ? HOST_PROMO_LINES_TEMPERAMEN
                    : HOST_PROMO_LINES_RAMAH;
                const promoLine = pool[promoIdx % pool.length];
                promoIdx += 1;
                emitTourSpeech('AJAKAN LIVE', promoLine, true);
              }
            }
          } else {
            hostRig.root.position.x = node.x;
            hostRig.root.position.z = node.z;
            hostRig.root.position.y = 0.1 + getBridgeHeightOffset(node.x);

            if (node.pauseSec > 0) {
              tourPauseTimer = node.pauseSec;
              if (node.speech && node.landmark) {
                let text = node.speech;
                if (node.landmark === 'ALUN-ALUN PUSAT') {
                  const occ = plotsRef.current.filter((p) => p.ownerUsername !== null).length;
                  text = `Selamat datang di Kota Mega ${plotsRef.current.length} Kavling! Baru ${occ} kavling terisi, ayo komen buat bangun rumahmu!`;
                }
                emitTourSpeech(node.landmark, text, true);
              }
            } else {
              const departingWalk = node.walkSpeech;
              tourIdx = (tourIdx + 1) % HOST_TOUR_NODES.length;
              if (departingWalk) {
                emitTourSpeech('KELILING KOTA', departingWalk, true);
              }
            }
          }
        }
      } else {
        hostRig.leftLegPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftLegPivot.rotation.x, 0, 10, delta);
        hostRig.rightLegPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightLegPivot.rotation.x, 0, 10, delta);
        hostRig.leftKneePivot.rotation.x = THREE.MathUtils.damp(hostRig.leftKneePivot.rotation.x, 0.04, 10, delta);
        hostRig.rightKneePivot.rotation.x = THREE.MathUtils.damp(hostRig.rightKneePivot.rotation.x, 0.04, 10, delta);
        hostRig.torsoPivot.position.y = 0.98 + Math.sin(elapsed * 2.2) * 0.012;
        hostRig.torsoPivot.rotation.x = THREE.MathUtils.damp(hostRig.torsoPivot.rotation.x, 0, 8, delta);
        hostRig.torsoPivot.rotation.y = Math.sin(elapsed * 1.1) * 0.05;
        hostRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightArmPivot.rotation.x, -0.25, 6, delta);
        hostRig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(hostRig.rightElbowPivot.rotation.x, -0.55, 6, delta);
        hostRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftArmPivot.rotation.x, -0.08, 6, delta);
        hostRig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(hostRig.leftElbowPivot.rotation.x, -0.25, 6, delta);
        hostRig.headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.1;
      }

      // Autonomous Villagers walking STRICTLY along Roads, Bridges & Sidewalks with articulated knees & elbows!
      const speakerId = activeSpeakerRef.current;
      for (const [vid, actor] of actorRecords.entries()) {
        const pos = actor.rig.root.position;
        const vData = villagersRef.current.find((item) => item.id === vid);

        if (speakerId === vid && actor.mode !== 'home' && vData) {
          const home = getVillagerHomePosition(vData, plotsRef.current);
          actor.mode = 'home';
          actor.roamSpotName = null;
          actor.waypoints = buildStrictRoadPath(pos.x, pos.z, home.x, home.z, home.yaw);
          actor.switchTimer = 10;
        }

        if (actor.waypoints.length === 0) {
          actor.switchTimer -= delta;
          if (actor.switchTimer <= 0 && speakerId !== vid && vData) {
            if (actor.mode === 'home') {
              const spot = CITIZEN_ROAM_SPOTS[Math.floor(Math.random() * CITIZEN_ROAM_SPOTS.length)];
              actor.mode = 'roam';
              actor.roamSpotName = spot.name;
              const jx = spot.x + (Math.random() - 0.5) * 1.6;
              const jz = spot.z + (Math.random() - 0.5) * 0.9;
              actor.waypoints = buildStrictRoadPath(pos.x, pos.z, jx, jz, spot.yaw);
              actor.switchTimer = 11 + Math.random() * 10;
            } else {
              const home = getVillagerHomePosition(vData, plotsRef.current);
              actor.mode = 'home';
              actor.roamSpotName = null;
              actor.waypoints = buildStrictRoadPath(pos.x, pos.z, home.x, home.z, home.yaw);
              actor.switchTimer = 11 + Math.random() * 11;
            }
          }
        }

        if (actor.waypoints.length > 0) {
          const wp = actor.waypoints[0];
          actor.targetX = wp.x;
          actor.targetZ = wp.z;
          if (wp.yaw !== undefined) actor.targetYaw = wp.yaw;
        }

        const dx = actor.targetX - pos.x;
        const dz = actor.targetZ - pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.12) {
          const step = Math.min(dist, delta * 4.5);
          pos.x += (dx / dist) * step;
          pos.z += (dz / dist) * step;
          actor.walkPhase += delta * 9.6;
          const swing = Math.sin(actor.walkPhase) * 0.58;
          const strideLift = Math.abs(Math.sin(actor.walkPhase)) * 0.036;
          pos.y = 0.1 + getBridgeHeightOffset(pos.x) + strideLift;

          const moveYaw = Math.atan2(dx, dz);
          let yawDiff = moveYaw - actor.rig.root.rotation.y;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          actor.rig.root.rotation.y += yawDiff * Math.min(1, delta * 10);

          actor.rig.leftLegPivot.rotation.x = swing;
          actor.rig.rightLegPivot.rotation.x = -swing;
          actor.rig.leftKneePivot.rotation.x = Math.max(0, -Math.sin(actor.walkPhase + 0.35)) * 0.72;
          actor.rig.rightKneePivot.rotation.x = Math.max(0, Math.sin(actor.walkPhase + 0.35)) * 0.72;

          actor.rig.torsoPivot.position.y = 0.88 + Math.sin(actor.walkPhase * 2) * 0.022;
          actor.rig.torsoPivot.rotation.x = 0.06;
          actor.rig.torsoPivot.rotation.y = swing * 0.18;

          actor.rig.leftArmPivot.rotation.x = -swing * 0.72;
          actor.rig.rightArmPivot.rotation.x = swing * 0.72;
          actor.rig.leftElbowPivot.rotation.x = -0.34 - Math.max(0, -swing) * 0.3;
          actor.rig.rightElbowPivot.rotation.x = -0.34 - Math.max(0, swing) * 0.3;
          actor.rig.headGroup.rotation.y = Math.sin(elapsed * 1.4 + actor.walkPhase * 0.2) * 0.08;
        } else {
          if (actor.waypoints.length > 0) {
            actor.waypoints.shift();
          }
          pos.y = 0.1 + getBridgeHeightOffset(pos.x);
          actor.rig.root.rotation.y = THREE.MathUtils.damp(
            actor.rig.root.rotation.y,
            actor.targetYaw,
            8,
            delta,
          );
          actor.rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(actor.rig.leftLegPivot.rotation.x, 0, 10, delta);
          actor.rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(actor.rig.rightLegPivot.rotation.x, 0, 10, delta);
          actor.rig.leftKneePivot.rotation.x = THREE.MathUtils.damp(actor.rig.leftKneePivot.rotation.x, 0.04, 10, delta);
          actor.rig.rightKneePivot.rotation.x = THREE.MathUtils.damp(actor.rig.rightKneePivot.rotation.x, 0.04, 10, delta);
          actor.rig.torsoPivot.position.y = 0.88 + Math.sin(elapsed * 2.4 + actor.walkPhase) * 0.015;
          actor.rig.torsoPivot.rotation.x = THREE.MathUtils.damp(actor.rig.torsoPivot.rotation.x, 0, 8, delta);
          actor.rig.torsoPivot.rotation.y = Math.sin(elapsed * 1.1 + actor.walkPhase) * 0.06;
          actor.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(actor.rig.leftArmPivot.rotation.x, -0.06, 10, delta);
          actor.rig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(actor.rig.leftElbowPivot.rotation.x, -0.22, 10, delta);

          if (speakerId === vid) {
            pos.y += Math.abs(Math.sin(elapsed * 5.2)) * 0.08;
            actor.rig.rightArmPivot.rotation.x = -2.2 + Math.sin(elapsed * 7) * 0.18;
            actor.rig.rightElbowPivot.rotation.x = -0.35 + Math.cos(elapsed * 8) * 0.25;
            actor.rig.headGroup.rotation.y = Math.sin(elapsed * 3) * 0.18;
          } else {
            actor.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(actor.rig.rightArmPivot.rotation.x, -0.06, 10, delta);
            actor.rig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(actor.rig.rightElbowPivot.rotation.x, -0.22, 10, delta);
            actor.rig.headGroup.rotation.y = Math.sin(elapsed * 1.2 + actor.walkPhase) * 0.12;
          }
        }
      }

      // =========================================================================
      // VARIETY CAMERA DIRECTOR + INDEPENDENT FOLLOW ANGLE ENGINE
      // =========================================================================
      const targetMode = cameraTargetModeRef.current;
      const angleOffset = FOLLOW_ANGLE_OFFSETS[cameraAngleRef.current].offset;
      const activeTourNode = HOST_TOUR_NODES[tourIdx];
      const activeFocusBuilding =
        tourEnabledRef.current &&
        !isViewerReplyFresh &&
        tourPauseTimer > 0 &&
        activeTourNode?.focusBuilding
          ? activeTourNode.focusBuilding
          : null;

      if (targetMode === 'free') {
        if (freePresetTransitionRef.current.active) {
          const tp = freePresetTransitionRef.current.pos;
          const tl = freePresetTransitionRef.current.target;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, tp.x, 6.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, tp.y, 6.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, tp.z, 6.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, tl.x, 6.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, tl.y, 6.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, tl.z, 6.5, delta);
          if (camera.position.distanceTo(tp) < 0.2 && controls.target.distanceTo(tl) < 0.2) {
            freePresetTransitionRef.current.active = false;
          }
        }
      } else if (targetMode === 'car') {
        _carEyeWorld.set(-0.14, 0.88, -0.2);
        _carLookWorld.set(12.0, 0.65, -0.05);
        carRed.group.localToWorld(_carEyeWorld);
        carRed.group.localToWorld(_carLookWorld);
        camera.position.copy(_carEyeWorld);
        controls.target.copy(_carLookWorld);
        lastFocusKey = 'car';
      } else if (targetMode === 'host') {
        if (activeFocusBuilding) {
          const focusKey = `tour:building:${tourIdx}`;
          if (lastFocusKey !== focusKey) {
            prevCamTargetX = activeFocusBuilding.x;
            prevCamTargetY = activeFocusBuilding.y;
            prevCamTargetZ = activeFocusBuilding.z;
            angleSnapActiveRef.current = true;
            lastFocusKey = focusKey;
          }
          const progress = Math.min(
            1,
            Math.max(0, 1 - tourPauseTimer / Math.max(0.1, activeTourNode.pauseSec)),
          );
          const frontBase = activeTourNode.z > activeFocusBuilding.z ? 0 : Math.PI;
          const ang = frontBase + progress * Math.PI * 1.45;
          const buildingOffset: [number, number, number] = [
            Math.sin(ang) * activeFocusBuilding.radius,
            activeFocusBuilding.height,
            Math.cos(ang) * activeFocusBuilding.radius,
          ];
          followWorldPoint(
            activeFocusBuilding.x,
            activeFocusBuilding.y,
            activeFocusBuilding.z,
            prevCamTargetX,
            prevCamTargetY,
            prevCamTargetZ,
            buildingOffset,
            true,
            delta,
          );
          prevCamTargetX = activeFocusBuilding.x;
          prevCamTargetY = activeFocusBuilding.y;
          prevCamTargetZ = activeFocusBuilding.z;
        } else {
          const hx = hostRig.root.position.x;
          const hy = hostRig.root.position.y + 1.1;
          const hz = hostRig.root.position.z;
          if (lastFocusKey !== 'host') {
            prevCamTargetX = hx;
            prevCamTargetY = hy;
            prevCamTargetZ = hz;
            angleSnapActiveRef.current = true;
            lastFocusKey = 'host';
          }
          angleSnapActiveRef.current = followWorldPoint(
            hx,
            hy,
            hz,
            prevCamTargetX,
            prevCamTargetY,
            prevCamTargetZ,
            angleOffset,
            angleSnapActiveRef.current,
            delta,
          );
          prevCamTargetX = hx;
          prevCamTargetY = hy;
          prevCamTargetZ = hz;
        }
      } else {
        // AUTO TV MODE: Extended House Spotlights & Variety Cycle (Host -> Citizen -> Car)
        if (!(autoPhaseRef.current === 'host' && activeFocusBuilding)) {
          autoPhaseTimerRef.current -= delta;
        }
        if (autoPhaseTimerRef.current <= 0 && !isViewerReplyFresh) {
          const prevPhase = autoPhaseRef.current;
          if (prevPhase === 'spotlight') {
            spotlightPlotIdRef.current = null;
            spotlightGroup.visible = false;
            if (spotlightReturnModeRef.current === 'host') {
              spotlightReturnModeRef.current = 'auto';
              cameraTargetModeRef.current = 'host';
              setCameraTargetMode('host');
              setDirectorBanner(null);
            } else {
              autoPhaseRef.current = 'host';
              autoPhaseTimerRef.current = 14.0;
              angleSnapActiveRef.current = true;
              setDirectorBanner(null);
            }
          } else if (prevPhase === 'resident') {
            autoPhaseRef.current = 'car';
            autoPhaseTimerRef.current = 12.0;
            setDirectorBanner('Kamera Jalanan · Keliling Naik Mobil');
          } else if (prevPhase === 'car') {
            autoPhaseRef.current = 'host';
            autoPhaseTimerRef.current = 15.0;
            angleSnapActiveRef.current = true;
            setDirectorBanner(null);
          } else {
            const keys = [...actorRecords.keys()];
            if (keys.length > 0) {
              const pickId = keys[Math.floor(Math.random() * keys.length)];
              activeResidentId = pickId;
              const vObj = villagersRef.current.find((item) => item.id === pickId);
              const actorObj = actorRecords.get(pickId);
              autoPhaseRef.current = 'resident';
              autoPhaseTimerRef.current = 12.0;
              angleSnapActiveRef.current = true;
              const spotTxt = actorObj?.roamSpotName ? ` di ${actorObj.roamSpotName}` : '';
              setDirectorBanner(
                vObj ? `Sorotan Warga · @${vObj.username}${spotTxt}` : 'Sorotan Warga Kota',
              );
            } else {
              autoPhaseRef.current = 'car';
              autoPhaseTimerRef.current = 12.0;
              setDirectorBanner('Kamera Jalanan · Keliling Naik Mobil');
            }
          }
        }

        const phase = autoPhaseRef.current;
        if (phase === 'car') {
          _carEyeWorld.set(-0.14, 0.88, -0.2);
          _carLookWorld.set(12.0, 0.65, -0.05);
          carRed.group.localToWorld(_carEyeWorld);
          carRed.group.localToWorld(_carLookWorld);
          camera.position.copy(_carEyeWorld);
          controls.target.copy(_carLookWorld);
          lastFocusKey = 'auto:car';
        } else if (phase === 'spotlight') {
          const focusId = spotlightVillagerIdRef.current;
          const actor = focusId ? actorRecords.get(focusId) : null;
          const vObj = focusId ? villagersRef.current.find((v) => v.id === focusId) : null;
          const spotPlotId = spotlightPlotIdRef.current ?? vObj?.plotId ?? null;
          const spotPlot = spotPlotId ? plotsRef.current.find((p) => p.id === spotPlotId) : null;

          if (spotPlot) {
            const pPos = getPlotWorldPosition(spotPlot.row, spotPlot.col);
            const tx = pPos.x;
            const ty = 2.4;
            const tz = pPos.z;
            const focusKey = `spotlight:plot:${spotPlot.id}:${spotlightStyleRef.current}`;

            // Shine golden beacon on the spotlighted house!
            spotlightGroup.position.set(pPos.x, 0.1, pPos.z);
            spotlightGroup.visible = true;

            if (lastFocusKey !== focusKey) {
              prevCamTargetX = tx;
              prevCamTargetY = ty;
              prevCamTargetZ = tz;
              angleSnapActiveRef.current = true;
              lastFocusKey = focusKey;
            }

            let offsetTuple: [number, number, number];
            let forceFollowAngle = angleSnapActiveRef.current;

            if (spotlightStyleRef.current === 'front_house') {
              // Directly face the front facade ("tampak depan") of the viewer's house!
              const frontSign = spotPlot.row % 5 < 3 ? 1 : -1;
              const gentleSway = Math.sin(elapsed * 0.45) * 1.4;
              offsetTuple = [gentleSway, 5.2, frontSign * 14.5];
              forceFollowAngle = true;
            } else if (spotlightStyleRef.current === 'gift_orbit') {
              // Continuous 360° cinematic orbit around the house!
              spotlightOrbitAngleRef.current += delta * 0.44;
              const ang = spotlightOrbitAngleRef.current;
              offsetTuple = [Math.sin(ang) * 15.5, 7.2, Math.cos(ang) * 15.5];
              forceFollowAngle = true;
            } else {
              // New homeowner: gentle sweeping orbit starting from front-3/4 around the house!
              const frontBase = spotPlot.row % 5 < 3 ? 0.35 : Math.PI + 0.35;
              spotlightOrbitAngleRef.current += delta * 0.26;
              const ang = frontBase + spotlightOrbitAngleRef.current;
              offsetTuple = [Math.sin(ang) * 14.2, 6.4, Math.cos(ang) * 14.2];
              forceFollowAngle = true;
            }

            followWorldPoint(
              tx,
              ty,
              tz,
              prevCamTargetX,
              prevCamTargetY,
              prevCamTargetZ,
              offsetTuple,
              forceFollowAngle,
              delta,
            );
            prevCamTargetX = tx;
            prevCamTargetY = ty;
            prevCamTargetZ = tz;
          } else if (actor) {
            const vx = actor.rig.root.position.x;
            const vy = actor.rig.root.position.y + 0.95;
            const vz = actor.rig.root.position.z;
            const focusKey = `spotlight:actor:${focusId}`;
            if (lastFocusKey !== focusKey) {
              prevCamTargetX = vx;
              prevCamTargetY = vy;
              prevCamTargetZ = vz;
              angleSnapActiveRef.current = true;
              lastFocusKey = focusKey;
            }
            angleSnapActiveRef.current = followWorldPoint(
              vx,
              vy,
              vz,
              prevCamTargetX,
              prevCamTargetY,
              prevCamTargetZ,
              [8.2, 5.8, 11.2],
              angleSnapActiveRef.current,
              delta,
            );
            prevCamTargetX = vx;
            prevCamTargetY = vy;
            prevCamTargetZ = vz;
          } else {
            autoPhaseRef.current = 'host';
            autoPhaseTimerRef.current = 12;
            setDirectorBanner(null);
          }
        } else if (phase === 'resident') {
          const focusId = activeResidentId;
          const actor = focusId ? actorRecords.get(focusId) : null;
          if (actor) {
            const vx = actor.rig.root.position.x;
            const vy = actor.rig.root.position.y + 0.95;
            const vz = actor.rig.root.position.z;
            const focusKey = `resident:${focusId}`;
            if (lastFocusKey !== focusKey) {
              prevCamTargetX = vx;
              prevCamTargetY = vy;
              prevCamTargetZ = vz;
              angleSnapActiveRef.current = true;
              lastFocusKey = focusKey;
            }
            angleSnapActiveRef.current = followWorldPoint(
              vx,
              vy,
              vz,
              prevCamTargetX,
              prevCamTargetY,
              prevCamTargetZ,
              angleOffset,
              angleSnapActiveRef.current,
              delta,
            );
            prevCamTargetX = vx;
            prevCamTargetY = vy;
            prevCamTargetZ = vz;
          } else {
            autoPhaseRef.current = 'host';
            autoPhaseTimerRef.current = 12;
            setDirectorBanner(null);
          }
        } else if (activeFocusBuilding) {
          // Showcase the explained landmark building from front -> side -> back!
          const focusKey = `tour:building:${tourIdx}`;
          if (lastFocusKey !== focusKey) {
            prevCamTargetX = activeFocusBuilding.x;
            prevCamTargetY = activeFocusBuilding.y;
            prevCamTargetZ = activeFocusBuilding.z;
            angleSnapActiveRef.current = true;
            lastFocusKey = focusKey;
          }
          const progress = Math.min(
            1,
            Math.max(0, 1 - tourPauseTimer / Math.max(0.1, activeTourNode.pauseSec)),
          );
          const frontBase = activeTourNode.z > activeFocusBuilding.z ? 0 : Math.PI;
          const ang = frontBase + progress * Math.PI * 1.45;
          const buildingOffset: [number, number, number] = [
            Math.sin(ang) * activeFocusBuilding.radius,
            activeFocusBuilding.height,
            Math.cos(ang) * activeFocusBuilding.radius,
          ];
          followWorldPoint(
            activeFocusBuilding.x,
            activeFocusBuilding.y,
            activeFocusBuilding.z,
            prevCamTargetX,
            prevCamTargetY,
            prevCamTargetZ,
            buildingOffset,
            true,
            delta,
          );
          prevCamTargetX = activeFocusBuilding.x;
          prevCamTargetY = activeFocusBuilding.y;
          prevCamTargetZ = activeFocusBuilding.z;
        } else {
          // Follow walking Host while maintaining chosen angleOffset!
          const hx = hostRig.root.position.x;
          const hy = hostRig.root.position.y + 1.1;
          const hz = hostRig.root.position.z;
          if (lastFocusKey !== 'auto:host') {
            prevCamTargetX = hx;
            prevCamTargetY = hy;
            prevCamTargetZ = hz;
            angleSnapActiveRef.current = true;
            lastFocusKey = 'auto:host';
          }
          angleSnapActiveRef.current = followWorldPoint(
            hx,
            hy,
            hz,
            prevCamTargetX,
            prevCamTargetY,
            prevCamTargetZ,
            angleOffset,
            angleSnapActiveRef.current,
            delta,
          );
          prevCamTargetX = hx;
          prevCamTargetY = hy;
          prevCamTargetZ = hz;
        }
      }

      controls.update();

      // Building growth animation (1.5x scale) & live animated building props!
      for (const rec of builtPlots.values()) {
        const bg = rec.buildingGroup;
        if (!bg) continue;
        if (rec.growProgress < 1) {
          rec.growProgress = Math.min(1, rec.growProgress + delta * 3.5);
          const t = rec.growProgress;
          const eased = 1 + 0.1 * Math.sin(t * Math.PI) * (1 - t);
          const s = Math.max(0.05, t * eased);
          bg.scale.set(1.5, 1.5 * s, 1.5);
          if (t >= 1) bg.scale.set(1.5, 1.5, 1.5);
        }

        const anim = bg.userData.anim as BuildingAnimData | undefined;
        if (!anim) continue;
        for (const sp of anim.spinners) {
          sp.obj.rotation[sp.axis] += delta * sp.speed;
        }
        for (const hr of anim.heliRotors) {
          hr.mainRotor.rotation.y += delta * 22;
          hr.tailRotor.rotation.z += delta * 28;
          hr.heliGroup.position.y = hr.baseY + Math.max(0, Math.sin(elapsed * 1.4 + hr.phase)) * 0.05;
        }
        for (const wm of anim.waterMeshes) {
          wm.mesh.position.y = wm.baseY + Math.sin(elapsed * 3.2) * 0.012;
        }
        for (const jet of anim.fountainJets) {
          const pulse = 0.65 + Math.abs(Math.sin(elapsed * 4.5 + jet.phase)) * 0.8;
          jet.mesh.scale.set(1, pulse, 1);
          jet.mesh.position.y = jet.baseY + (pulse - 1) * 0.14;
        }
        for (const bl of anim.blinkLights) {
          const mat = bl.mesh.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = Math.sin(elapsed * bl.speed + bl.phase) > 0.15 ? 1.5 : 0.12;
        }
        for (const bob of anim.bobbers) {
          bob.obj.position.y = bob.baseY + Math.sin(elapsed * bob.speed + bob.phase) * bob.amp;
        }
      }

      renderer.render(scene, camera);
      updateProjectedLabels();

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      for (const plotId of [...builtPlots.keys()]) {
        removeBuiltPlot(plotId);
      }
      for (const actor of actorRecords.values()) {
        disposeGroup(actor.rig.root);
      }
      for (const tex of envResult.disposables) {
        tex.dispose();
      }
      clusterBaseGeo.dispose();
      clusterBaseMat.dispose();
      padGeo.dispose();
      padMat.dispose();
      borderGeo.dispose();
      borderMat.dispose();
      stakeGeo.dispose();
      stakeMat.dispose();
      postGeo.dispose();
      postMat.dispose();
      signBoardGeo.dispose();
      hitBoxGeo.dispose();
      hitBoxMat.dispose();
      disposeGroup(decorGroup);
      disposeGroup(hostPodiumGroup);
      disposeGroup(hostRig.root);
      disposeGroup(carRed.group);
      disposeGroup(carCyan.group);
      disposeGroup(patrolHeli.group);
      turfTex.dispose();
      plazaTex.dispose();
      roadTex.dispose();
      helipadTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const occupiedCount = plots.filter((p) => p.ownerUsername !== null).length;

  return (
    <div
      className={
        isStageMode
          ? 'relative w-full h-full flex flex-col overflow-hidden bg-[#121C1A] select-none'
          : 'relative w-full h-full min-h-[560px] sm:min-h-[640px] flex flex-col rounded-xl overflow-hidden border border-white/10 bg-[#121C1A] shadow-2xl select-none'
      }
    >
      {/* Top Stage Header (hidden completely in full-screen Live Stage Mode) */}
      {!isStageMode && (
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-2.5 bg-[#111B18]/95 border-b border-white/10">
          <div className="flex items-baseline gap-3 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-white tracking-tight truncate">
              {townName}
            </h2>
            <span className="text-xs text-emerald-200/80 font-mono tabular-nums whitespace-nowrap">
              {occupiedCount}/{plots.length} Kavling · {villagers.length} Warga Kota
            </span>
          </div>

          {/* Independent Viewing Angle + Camera Target Controls */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Group 1: Sudut Kamera (stays locked onto active follow target!) */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1210] border border-white/10">
              {(Object.keys(FOLLOW_ANGLE_OFFSETS) as CameraAngle[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectAngle(key)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraAngle === key
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {FOLLOW_ANGLE_OFFSETS[key].label}
                </button>
              ))}
            </div>

            {/* Group 2: Target Fokus Kamera */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1210] border border-white/10">
              <button
                type="button"
                onClick={() => handleSelectTargetMode('auto')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraTargetMode === 'auto'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-emerald-200 hover:text-white hover:bg-white/10'
                }`}
              >
                Auto TV
              </button>
              <button
                type="button"
                onClick={() => handleSelectTargetMode('host')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraTargetMode === 'host'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                Ikuti Host
              </button>
              <button
                type="button"
                onClick={() => handleSelectTargetMode('car')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraTargetMode === 'car'
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-sky-200 hover:text-white hover:bg-white/10'
                }`}
              >
                Dalam Mobil
              </button>
              <button
                type="button"
                onClick={() => handleSelectTargetMode('free')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraTargetMode === 'free'
                    ? 'bg-slate-200 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                Peta Penuh
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTourEnabled((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tourEnabled
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {tourEnabled ? 'Host Keliling: Aktif' : 'Host Keliling: Diam'}
            </button>
          </div>
        </div>
      )}

      {/* 3D WebGL Viewport Container */}
      <div
        className={
          isStageMode
            ? 'relative flex-1 w-full h-full overflow-hidden'
            : 'relative flex-1 w-full h-full min-h-[480px] overflow-hidden'
        }
      >
        <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Discreet hover-only exit control in clean Full-Screen Live Mode */}
        {isStageMode && onExitStageMode && (
          <button
            type="button"
            onClick={onExitStageMode}
            title="Tekan Esc untuk keluar Mode Layar Penuh"
            className="absolute top-3 right-3 z-30 px-2.5 py-1 rounded-md bg-black/50 text-white/80 hover:text-white hover:bg-black/80 text-[11px] font-medium opacity-10 hover:opacity-100 transition-opacity cursor-pointer"
          >
            Keluar (Esc)
          </button>
        )}

        {/* Live Director / Spotlight / Car POV Indicator (hidden in clean Live Stage Mode) */}
        {!isStageMode && directorBanner && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-[#0E1715]/92 border border-white/15 text-xs font-semibold text-white shadow-lg">
            {directorBanner}
          </div>
        )}

        {/* Projected 3D Labels Layer (Host + Citizens) */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
          {(() => {
            const isAddressingViewer =
              host.status === 'thinking' ||
              (host.lastUsername !== null && Date.now() - host.updatedAt < 8000);
            const activeBubbleText = isAddressingViewer
              ? host.lastReply
              : tourEnabled && tourSpeech
                ? tourSpeech.text
                : host.lastReply;
            const badgeTitle = isAddressingViewer
              ? host.status === 'thinking'
                ? 'HOST BERPIKIR...'
                : host.status === 'reject'
                  ? 'DITOLAK HOST'
                  : host.targetPlotId
                    ? `ACC · KAVLING ${host.targetPlotId}`
                    : 'HOST LIVE'
              : tourEnabled && tourSpeech
                ? `TUR KOTA · ${tourSpeech.landmark}`
                : 'HOST LIVE';

            return (
              <div
                ref={hostLabelRef}
                style={{ position: 'absolute', top: 0, left: 0, opacity: 0, zIndex: 35 }}
                className="flex flex-col items-center pointer-events-none"
              >
                {activeBubbleText && (
                  <div className="animate-bubble-pop mb-1.5 w-60 sm:w-72">
                    <div
                      className={`rounded-xl px-3.5 py-2.5 shadow-2xl border text-left ${
                        isAddressingViewer && host.status === 'reject'
                          ? 'bg-rose-950/95 border-rose-400/50 text-rose-50'
                          : isAddressingViewer && host.status === 'thinking'
                            ? 'bg-slate-900/95 border-amber-400/50 text-amber-50'
                            : 'bg-slate-900/95 border-emerald-400/50 text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold mb-1">
                        <span
                          className={
                            isAddressingViewer && host.status === 'reject'
                              ? 'text-rose-300'
                              : isAddressingViewer && host.status === 'thinking'
                                ? 'text-amber-300'
                                : !isAddressingViewer && tourEnabled
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                          }
                        >
                          {badgeTitle}
                        </span>
                        {isAddressingViewer && host.lastUsername && (
                          <span className="text-slate-400 font-normal truncate">
                            @{host.lastUsername}
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-snug font-medium">{activeBubbleText}</p>
                    </div>
                    <div className="w-2.5 h-2.5 bg-slate-900 border-r border-b border-white/20 rotate-45 mx-auto -mt-1.5" />
                  </div>
                )}

                <span className="px-2.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[11px] font-bold whitespace-nowrap shadow-md">
                  {host.hostName} · Host
                </span>
              </div>
            );
          })()}

          {villagers.map((villager) => {
            const isSpeaking = activeSpeakerId === villager.id;
            return (
              <div
                key={villager.id}
                ref={(el) => {
                  if (el) labelElsRef.current.set(villager.id, el);
                  else labelElsRef.current.delete(villager.id);
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  opacity: 0,
                  zIndex: isSpeaking ? 30 : 10,
                }}
                className="flex flex-col items-center"
              >
                {isSpeaking && villager.lastReply && (
                  <div className="mb-1 px-2.5 py-1 rounded-lg bg-white text-slate-900 text-[11px] font-semibold shadow-lg border border-slate-200 max-w-[200px] truncate">
                    “{villager.lastComment}”
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onSelectVillager(villager)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold leading-tight whitespace-nowrap shadow-md transition-colors cursor-pointer ${
                    isSpeaking
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-[#0F172A]/90 text-white border border-white/20 hover:border-amber-300'
                  }`}
                >
                  @{villager.username}
                </button>
              </div>
            );
          })}
        </div>

        {contextLost && (
          <div className="absolute inset-0 z-30 bg-[#0E1715]/95 flex items-center justify-center p-6 text-center">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-white">Tampilan 3D sedang dipulihkan</p>
              <p className="text-xs text-slate-400">Menunggu konteks WebGL kembali aktif...</p>
            </div>
          </div>
        )}

        {isStageMode && host.lastUsername && host.status !== 'thinking' && Date.now() - host.updatedAt < 8500 && (
          <div className="pointer-events-none absolute bottom-4 left-4 z-20 max-w-md px-3.5 py-2.5 rounded-xl bg-[#0E1715]/90 border border-white/15 text-xs shadow-2xl">
            <div className="flex items-center gap-2 text-[10px] font-bold mb-1">
              <span className={host.status === 'reject' ? 'text-rose-300' : 'text-emerald-300'}>
                {host.hostName}
              </span>
              <span className="text-slate-400 font-normal">ke @{host.lastUsername}</span>
            </div>
            <p className="text-slate-100 leading-snug">{host.lastReply}</p>
          </div>
        )}

        {!isStageMode && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-2">
            {latestEvent ? (
              <div className="pointer-events-auto max-w-xl px-3.5 py-2 rounded-lg bg-[#0E1715]/92 border border-white/15 text-xs shadow-lg">
                <div className="flex items-center gap-2 flex-wrap">
                  {latestEvent.decision && (
                    <span
                      className={`font-mono font-bold ${
                        latestEvent.decision === 'ACC' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      [{latestEvent.decision}]
                    </span>
                  )}
                  <span className="font-mono font-semibold text-amber-300">
                    @{latestEvent.username}
                  </span>
                  <span className="text-slate-300">“{latestEvent.comment}”</span>
                </div>
                <p className="text-slate-200 mt-0.5">{latestEvent.autoReply}</p>
              </div>
            ) : (
              <div />
            )}

            <div className="px-3 py-1.5 rounded-lg bg-[#0E1715]/88 border border-white/10 text-[11px] text-slate-300 whitespace-nowrap">
              Geser untuk putar 360° · Gulir untuk zoom · Klik kavling/warga
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
