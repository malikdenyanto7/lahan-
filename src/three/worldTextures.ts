import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }
  return [canvas, ctx];
}

export function createCoastalTurfTexture(
  baseHex: string,
  accentHex: string,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle natural turf grain & mowed lawn stripes (GTA Vinewood hills vibe)
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(0, 0, size, size / 2);
  ctx.globalAlpha = 0.14;
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    ctx.fillRect(x, y, 3, 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createConcretePlazaTexture(
  baseHex: string,
  groutHex: string,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 3;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAsphaltRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  // Clean Los Santos dark asphalt
  ctx.fillStyle = '#2B3036';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect((i * 89) % 512, (i * 53) % 256, 2, 2);
  }

  // Concrete sidewalks top & bottom
  ctx.fillStyle = '#B8BDC2';
  ctx.fillRect(0, 0, 512, 34);
  ctx.fillRect(0, 222, 512, 34);

  // Curb edge shadows
  ctx.fillStyle = '#737980';
  ctx.fillRect(0, 34, 512, 5);
  ctx.fillRect(0, 217, 512, 5);

  // Double yellow median lines
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 122, 512, 4);
  ctx.fillRect(0, 130, 512, 4);

  // White dashed lane dividers
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let x = 24; x < 512; x += 96) {
    ctx.fillRect(x, 78, 44, 3);
    ctx.fillRect(x, 175, 44, 3);
  }

  // Zebra crosswalk at center
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (let y = 46; y <= 200; y += 22) {
    ctx.fillRect(240, y, 32, 11);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHelipadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  // Bold H
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(80, 68, 22, 120);
  ctx.fillRect(154, 68, 22, 120);
  ctx.fillRect(80, 116, 96, 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlotCodeTexture(
  plotId: string,
  ownerUsername: string | null,
  level: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 96);

  const tierColor =
    level >= 90
      ? '#FDE047'
      : level >= 60
        ? '#22D3EE'
        : level >= 30
          ? '#C084FC'
          : level >= 10
            ? '#F59E0B'
            : '#34D399';

  ctx.fillStyle = ownerUsername ? '#0F172A' : '#1E293B';
  ctx.fillRect(0, 0, 256, 96);

  ctx.strokeStyle = ownerUsername ? tierColor : '#38BDF8';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (ownerUsername) {
    ctx.fillStyle = tierColor;
    ctx.font = 'bold 23px monospace';
    ctx.fillText(`${plotId} · LV.${level}`, 128, 27);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`@${ownerUsername}`.slice(0, 15), 128, 63);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(plotId, 128, 35);

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`TERSEDIA · ${plotId}`, 128, 70);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
