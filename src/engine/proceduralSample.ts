export type ProceduralSceneId = 'alpine-sunset' | 'nordic-mist' | 'coastal-blue';

export interface ProceduralSceneInfo {
  id: ProceduralSceneId;
  title: string;
  subtitle: string;
  previewGradient: string;
}

export const PROCEDURAL_SCENES: ProceduralSceneInfo[] = [
  {
    id: 'alpine-sunset',
    title: 'Alpine Golden Hour',
    subtitle: 'Langit biru zenit, awan senja hangat & lembah pinus',
    previewGradient: 'linear-gradient(160deg, #1C4E86 0%, #9BC1DC 45%, #EAD3B3 65%, #2E5829 100%)',
  },
  {
    id: 'nordic-mist',
    title: 'Misty Pine Valley',
    subtitle: 'Kabut berlapis atmosferik & hutan konifer zamrud',
    previewGradient: 'linear-gradient(160deg, #5C7285 0%, #B8C8D4 48%, #355446 78%, #162421 100%)',
  },
  {
    id: 'coastal-blue',
    title: 'Blue Hour Seascape',
    subtitle: 'Cakrawala senja kobalt-amber & pantulan air tenang',
    previewGradient: 'linear-gradient(160deg, #142B54 0%, #3E6399 42%, #E59A59 62%, #172B3F 100%)',
  },
];

/**
 * Generates a procedural high-gradient landscape scene on an HTMLCanvasElement
 * so users can test soft-shoulder sky recovery, selective landscape HSL, and 3D LUTs offline.
 */
export function createProceduralLandscapeCanvas(
  width = 1600,
  height = 1000,
  sceneId: ProceduralSceneId = 'alpine-sunset',
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  if (sceneId === 'nordic-mist') {
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.68);
    sky.addColorStop(0, '#445B73');
    sky.addColorStop(0.55, '#8FA6B8');
    sky.addColorStop(1, '#DCE5EB');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const cloudMist = ctx.createRadialGradient(
      width * 0.48,
      height * 0.32,
      width * 0.05,
      width * 0.48,
      height * 0.32,
      width * 0.44,
    );
    cloudMist.addColorStop(0, 'rgba(250, 252, 255, 0.94)');
    cloudMist.addColorStop(0.5, 'rgba(215, 228, 238, 0.45)');
    cloudMist.addColorStop(1, 'rgba(215, 228, 238, 0)');
    ctx.fillStyle = cloudMist;
    ctx.fillRect(0, 0, width, height * 0.68);

    ctx.beginPath();
    ctx.moveTo(0, height * 0.56);
    ctx.lineTo(width * 0.22, height * 0.39);
    ctx.lineTo(width * 0.46, height * 0.52);
    ctx.lineTo(width * 0.71, height * 0.36);
    ctx.lineTo(width, height * 0.49);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle = '#536A78';
    ctx.fill();

    // Mist band between ridges
    const mistBand = ctx.createLinearGradient(0, height * 0.5, 0, height * 0.72);
    mistBand.addColorStop(0, 'rgba(226, 236, 242, 0)');
    mistBand.addColorStop(0.5, 'rgba(226, 236, 242, 0.62)');
    mistBand.addColorStop(1, 'rgba(226, 236, 242, 0)');
    ctx.fillStyle = mistBand;
    ctx.fillRect(0, height * 0.48, width, height * 0.26);

    ctx.beginPath();
    ctx.moveTo(0, height * 0.66);
    ctx.lineTo(width * 0.3, height * 0.57);
    ctx.lineTo(width * 0.62, height * 0.67);
    ctx.lineTo(width * 0.85, height * 0.56);
    ctx.lineTo(width, height * 0.64);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const pine = ctx.createLinearGradient(0, height * 0.56, 0, height);
    pine.addColorStop(0, '#3C6E47');
    pine.addColorStop(0.6, '#234734');
    pine.addColorStop(1, '#0F1E1A');
    ctx.fillStyle = pine;
    ctx.fill();
  } else if (sceneId === 'coastal-blue') {
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.58);
    sky.addColorStop(0, '#102752');
    sky.addColorStop(0.45, '#265391');
    sky.addColorStop(0.82, '#C97B53');
    sky.addColorStop(1, '#F7C98B');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height * 0.6);

    // Horizon sun reflection
    const horizonGlow = ctx.createRadialGradient(
      width * 0.38,
      height * 0.56,
      width * 0.01,
      width * 0.38,
      height * 0.56,
      width * 0.28,
    );
    horizonGlow.addColorStop(0, 'rgba(255, 248, 228, 0.98)');
    horizonGlow.addColorStop(0.4, 'rgba(246, 185, 112, 0.55)');
    horizonGlow.addColorStop(1, 'rgba(246, 185, 112, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, height * 0.2, width, height * 0.45);

    // Ocean water reflection
    const sea = ctx.createLinearGradient(0, height * 0.58, 0, height);
    sea.addColorStop(0, '#496E96');
    sea.addColorStop(0.28, '#28496E');
    sea.addColorStop(0.75, '#132842');
    sea.addColorStop(1, '#0A1524');
    ctx.fillStyle = sea;
    ctx.fillRect(0, height * 0.58, width, height * 0.42);

    // Coastal headland with lush green cliff top
    ctx.beginPath();
    ctx.moveTo(width * 0.54, height * 0.62);
    ctx.lineTo(width * 0.72, height * 0.45);
    ctx.lineTo(width, height * 0.49);
    ctx.lineTo(width, height * 0.68);
    ctx.closePath();
    ctx.fillStyle = '#335D3B';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, height * 0.79);
    ctx.lineTo(width * 0.28, height * 0.73);
    ctx.lineTo(width * 0.44, height * 0.85);
    ctx.lineTo(0, height * 0.96);
    ctx.closePath();
    ctx.fillStyle = '#101822';
    ctx.fill();
  } else {
    // Default: Alpine Golden Hour
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
    sky.addColorStop(0, '#1C4E86');
    sky.addColorStop(0.45, '#3F7BB6');
    sky.addColorStop(0.82, '#9BC1DC');
    sky.addColorStop(1, '#EAD3B3');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const sunGlow = ctx.createRadialGradient(
      width * 0.72,
      height * 0.28,
      width * 0.02,
      width * 0.72,
      height * 0.28,
      width * 0.34,
    );
    sunGlow.addColorStop(0, 'rgba(255, 250, 238, 0.96)');
    sunGlow.addColorStop(0.35, 'rgba(252, 224, 178, 0.55)');
    sunGlow.addColorStop(1, 'rgba(252, 224, 178, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, width, height * 0.65);

    ctx.beginPath();
    ctx.moveTo(0, height * 0.58);
    ctx.lineTo(width * 0.18, height * 0.41);
    ctx.lineTo(width * 0.36, height * 0.51);
    ctx.lineTo(width * 0.57, height * 0.34);
    ctx.lineTo(width * 0.78, height * 0.48);
    ctx.lineTo(width, height * 0.39);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const farMountain = ctx.createLinearGradient(0, height * 0.34, 0, height * 0.72);
    farMountain.addColorStop(0, '#4B5E78');
    farMountain.addColorStop(1, '#27364B');
    ctx.fillStyle = farMountain;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, height * 0.68);
    ctx.lineTo(width * 0.24, height * 0.54);
    ctx.lineTo(width * 0.49, height * 0.65);
    ctx.lineTo(width * 0.76, height * 0.52);
    ctx.lineTo(width, height * 0.63);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const foliage = ctx.createLinearGradient(0, height * 0.52, 0, height * 0.94);
    foliage.addColorStop(0, '#4F7E39');
    foliage.addColorStop(0.55, '#2E5829');
    foliage.addColorStop(1, '#152819');
    ctx.fillStyle = foliage;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, height * 0.84);
    ctx.lineTo(width * 0.32, height * 0.77);
    ctx.lineTo(width * 0.68, height * 0.86);
    ctx.lineTo(width, height * 0.79);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle = '#12191D';
    ctx.fill();
  }

  // Subtle reference tonal strip along the bottom (21-step greyscale wedge)
  const stripHeight = Math.max(18, Math.round(height * 0.024));
  const steps = 21;
  const stepWidth = width / steps;
  for (let i = 0; i < steps; i++) {
    const v = Math.round((i / (steps - 1)) * 255);
    ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
    ctx.fillRect(i * stepWidth, height - stripHeight, Math.ceil(stepWidth), stripHeight);
  }

  return canvas;
}
