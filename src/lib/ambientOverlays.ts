export type AmbientMoodId =
  | 'none'
  | 'snow'
  | 'baking-motes'
  | 'autumn-leaves'
  | 'spooky-fireflies';


export interface AmbientMoodPreset {
  id: AmbientMoodId;
  label: string;
  description: string;
  accentHex: string;
}


export const AMBIENT_MOODS: AmbientMoodPreset[] = [
  {
    id: 'none',
    label: 'Off',
    description: 'No ambient atmospheric overlay',
    accentHex: '#94A3B8',
  },
  {
    id: 'snow',
    label: 'Gentle Snow',
    description: 'Soft winter snow crystals drifting slowly across the page',
    accentHex: '#7DD3FC',
  },
  {
    id: 'baking-motes',
    label: 'Baking Motes',
    description: 'Warm golden flour and sunlit dust motes floating in cozy light',
    accentHex: '#F59E0B',
  },
  {
    id: 'autumn-leaves',
    label: 'Autumn Leaves',
    description: 'Cozy tumbling maple leaves in russet, amber, and gold',
    accentHex: '#EA580C',
  },
  {
    id: 'spooky-fireflies',
    label: 'Spooky Fireflies',
    description: 'Softly pulsing twilight firefly bokeh orbs drifting gently',
    accentHex: '#84CC16',
  },
];


const SPRITE_SIZE = 64;
const HALF_SPRITE = SPRITE_SIZE * 0.5;
const TWO_PI = Math.PI * 2;
const MAX_DYNAMIC_STEAM_SPRITES = 48;


interface RgbColor {
  r: number;
  g: number;
  b: number;
}


interface AmbientParticle {
  /** Normalized initial X position [0, 1) */
  x0: number;
  /** Normalized initial Y position [0, 1) */
  y0: number;
  /** Depth layer factor [0.45, 1.0] for subtle parallax & size scaling */
  depth: number;
  /** Base sprite diameter in CSS px at depth 1 */
  size: number;
  /** Base peak opacity (kept cozy & non-distracting) */
  alpha: number;
  /** Vertical drift speed in normalized viewport heights per second */
  vy: number;
  /** Horizontal drift speed in normalized viewport widths per second */
  vx: number;
  /** Primary sway amplitude in px */
  swayAmp: number;
  /** Primary sway angular frequency (rad/s) */
  swayFreq: number;
  /** Secondary sway angular frequency (rad/s) */
  swayFreq2: number;
  /** Initial phase offset (rad) */
  phase: number;
  /** Rotation speed (rad/s) */
  rotSpeed: number;
  /** Initial rotation angle (rad) */
  rot0: number;
  /** Pulse / flutter angular frequency (rad/s) */
  pulseFreq: number;
  /** Sprite variant index */
  variant: number;
}


const spriteCache = new Map<string, HTMLCanvasElement>();
const dynamicSteamKeys: string[] = [];


function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}


function positiveMod(value: number, modulus: number): number {
  const m = value % modulus;
  return m < 0 ? m + modulus : m;
}


function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}


/** Deterministic fast hash returning [0, 1) */
function hash01(seed: number, salt: number): number {
  const s = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}


function parseColorToRgb(color: string | undefined): RgbColor {
  if (!color || typeof color !== 'string') {
    return { r: 255, g: 250, b: 242 };
  }
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const raw = trimmed.slice(1);
    const hex =
      raw.length === 3
        ? raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2]
        : raw.length >= 6
          ? raw.slice(0, 6)
          : '';
    if (hex.length === 6) {
      const num = parseInt(hex, 16);
      if (!Number.isNaN(num)) {
        return {
          r: (num >> 16) & 255,
          g: (num >> 8) & 255,
          b: num & 255,
        };
      }
    }
  }
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(trimmed);
  if (rgbMatch) {
    return {
      r: clamp(Number(rgbMatch[1]), 0, 255),
      g: clamp(Number(rgbMatch[2]), 0, 255),
      b: clamp(Number(rgbMatch[3]), 0, 255),
    };
  }
  return { r: 255, g: 250, b: 242 };
}


function rgbaStr(c: RgbColor, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${a.toFixed(3)})`;
}


function createOffscreenSprite(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}


function bakeSnowCrystalSprite(variant: number): HTMLCanvasElement | null {
  const created = createOffscreenSprite();
  if (!created) return null;
  const { canvas, ctx } = created;


  // Soft icy halo baked once (never per-frame)
  const halo = ctx.createRadialGradient(
    HALF_SPRITE,
    HALF_SPRITE,
    2,
    HALF_SPRITE,
    HALF_SPRITE,
    HALF_SPRITE - 2
  );
  if (variant === 0) {
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    halo.addColorStop(0.35, 'rgba(224, 242, 254, 0.72)');
    halo.addColorStop(0.7, 'rgba(186, 230, 253, 0.28)');
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(HALF_SPRITE, HALF_SPRITE, HALF_SPRITE - 2, 0, TWO_PI);
    ctx.fill();


    // Crisp 6-pointed snow crystal arms with fine V-branches
    ctx.save();
    ctx.translate(HALF_SPRITE, HALF_SPRITE);
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.96)';
    ctx.lineCap = 'round';


    const armLen = 22;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -armLen);
      ctx.stroke();


      // Inner and outer crystalline chevrons
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(0, -armLen * 0.48);
      ctx.lineTo(-5.5, -armLen * 0.68);
      ctx.moveTo(0, -armLen * 0.48);
      ctx.lineTo(5.5, -armLen * 0.68);


      ctx.moveTo(0, -armLen * 0.76);
      ctx.lineTo(-4.0, -armLen * 0.9);
      ctx.moveTo(0, -armLen * 0.76);
      ctx.lineTo(4.0, -armLen * 0.9);
      ctx.stroke();
      ctx.restore();
    }


    // Subtle icy blue outline glint around center hexagon
    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 1)';
    ctx.beginPath();
    ctx.arc(0, 0, 2.0, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  } else {
    // Soft powdery snow bokeh puff for depth variety
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.42, 'rgba(224, 242, 254, 0.75)');
    halo.addColorStop(0.76, 'rgba(147, 197, 253, 0.25)');
    halo.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(HALF_SPRITE, HALF_SPRITE, HALF_SPRITE - 3, 0, TWO_PI);
    ctx.fill();
  }


  return canvas;
}


function bakeBakingMoteSprite(variant: number): HTMLCanvasElement | null {
  const created = createOffscreenSprite();
  if (!created) return null;
  const { canvas, ctx } = created;


  const grad = ctx.createRadialGradient(
    HALF_SPRITE,
    HALF_SPRITE,
    1.5,
    HALF_SPRITE,
    HALF_SPRITE,
    HALF_SPRITE - 3
  );
  if (variant === 0) {
    // Warm golden sunlit flour/dust mote
    grad.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
    grad.addColorStop(0.28, 'rgba(253, 230, 138, 0.85)');
    grad.addColorStop(0.62, 'rgba(245, 158, 11, 0.34)');
    grad.addColorStop(1, 'rgba(217, 119, 6, 0)');
  } else {
    // Creamy flour puff with warm honey rim
    grad.addColorStop(0, 'rgba(255, 253, 245, 0.96)');
    grad.addColorStop(0.36, 'rgba(254, 243, 199, 0.8)');
    grad.addColorStop(0.68, 'rgba(251, 191, 36, 0.26)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  }


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(HALF_SPRITE, HALF_SPRITE, HALF_SPRITE - 3, 0, TWO_PI);
  ctx.fill();


  if (variant === 1) {
    // Delicate 4-point sunlit glint
    ctx.save();
    ctx.translate(HALF_SPRITE, HALF_SPRITE);
    ctx.fillStyle = 'rgba(255, 251, 235, 0.9)';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const ox = Math.cos(a) * 14;
      const oy = Math.sin(a) * 14;
      const ia = a + Math.PI / 4;
      const ix = Math.cos(ia) * 2.6;
      const iy = Math.sin(ia) * 2.6;
      if (i === 0) ctx.moveTo(ox, oy);
      else ctx.lineTo(ox, oy);
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }


  return canvas;
}


function bakeAutumnLeafSprite(variant: number): HTMLCanvasElement | null {
  const created = createOffscreenSprite();
  if (!created) return null;
  const { canvas, ctx } = created;


  const palettes: Array<[string, string, string]> = [
    ['#EA580C', '#B91C1C', '#FED7AA'], // Russet crimson
    ['#F59E0B', '#C2410C', '#FEF3C7'], // Warm amber
    ['#D97706', '#92400E', '#FDE68A'], // Golden ochre
  ];
  const [lightHex, darkHex, veinHex] = palettes[variant % palettes.length];


  ctx.save();
  ctx.translate(HALF_SPRITE, HALF_SPRITE + 3);


  // Cozy 5-lobed maple leaf silhouette
  const grad = ctx.createRadialGradient(0, -6, 3, 0, -2, 26);
  grad.addColorStop(0, lightHex);
  grad.addColorStop(1, darkHex);
  ctx.fillStyle = grad;


  ctx.beginPath();
  ctx.moveTo(0, 12);
  // Right lower lobe
  ctx.lineTo(8, 10);
  ctx.lineTo(14, 13);
  ctx.lineTo(13, 6);
  ctx.lineTo(22, 3);
  ctx.lineTo(16, -2);
  // Right upper lobe
  ctx.lineTo(21, -10);
  ctx.lineTo(12, -10);
  ctx.lineTo(10, -17);
  ctx.lineTo(5, -13);
  // Center crown lobe
  ctx.lineTo(0, -25);
  ctx.lineTo(-5, -13);
  // Left upper lobe
  ctx.lineTo(-10, -17);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-21, -10);
  ctx.lineTo(-16, -2);
  // Left lower lobe
  ctx.lineTo(-22, 3);
  ctx.lineTo(-13, 6);
  ctx.lineTo(-14, 13);
  ctx.lineTo(-8, 10);
  ctx.closePath();
  ctx.fill();


  // Stem
  ctx.strokeStyle = darkHex;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 11);
  ctx.quadraticCurveTo(1.5, 17, 3.5, 22);
  ctx.stroke();


  // Delicate inner veins
  ctx.strokeStyle = veinHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(0, -18);
  ctx.moveTo(0, 2);
  ctx.lineTo(14, -6);
  ctx.moveTo(0, 2);
  ctx.lineTo(-14, -6);
  ctx.moveTo(0, 6);
  ctx.lineTo(13, 4);
  ctx.moveTo(0, 6);
  ctx.lineTo(-13, 4);
  ctx.stroke();


  ctx.restore();
  return canvas;
}


function bakeFireflySprite(variant: number): HTMLCanvasElement | null {
  const created = createOffscreenSprite();
  if (!created) return null;
  const { canvas, ctx } = created;


  const grad = ctx.createRadialGradient(
    HALF_SPRITE,
    HALF_SPRITE,
    1.5,
    HALF_SPRITE,
    HALF_SPRITE,
    HALF_SPRITE - 2
  );
  if (variant === 0) {
    // Chartreuse-lime twilight firefly bokeh orb
    grad.addColorStop(0, 'rgba(254, 252, 232, 1)');
    grad.addColorStop(0.2, 'rgba(217, 249, 157, 0.92)');
    grad.addColorStop(0.48, 'rgba(132, 204, 22, 0.45)');
    grad.addColorStop(0.78, 'rgba(77, 124, 15, 0.14)');
    grad.addColorStop(1, 'rgba(77, 124, 15, 0)');
  } else {
    // Warm spectral amber-gold firefly orb
    grad.addColorStop(0, 'rgba(255, 251, 235, 1)');
    grad.addColorStop(0.22, 'rgba(254, 240, 138, 0.9)');
    grad.addColorStop(0.5, 'rgba(163, 230, 53, 0.4)');
    grad.addColorStop(0.78, 'rgba(101, 163, 13, 0.12)');
    grad.addColorStop(1, 'rgba(101, 163, 13, 0)');
  }


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(HALF_SPRITE, HALF_SPRITE, HALF_SPRITE - 2, 0, TWO_PI);
  ctx.fill();


  return canvas;
}


function bakeSteamWispSprite(rgb: RgbColor): HTMLCanvasElement | null {
  const created = createOffscreenSprite();
  if (!created) return null;
  const { canvas, ctx } = created;


  // Blend slightly toward soft warm mist so dark colors remain airy steam
  const mist: RgbColor = {
    r: Math.round(rgb.r * 0.8 + 255 * 0.2),
    g: Math.round(rgb.g * 0.8 + 252 * 0.2),
    b: Math.round(rgb.b * 0.8 + 246 * 0.2),
  };


  // Compose a curling translucent steam wisp from overlapping feathered lobes
  const lobes: Array<[number, number, number, number]> = [
    [HALF_SPRITE - 5, HALF_SPRITE + 8, 17, 0.56],
    [HALF_SPRITE + 4, HALF_SPRITE + 1, 19, 0.62],
    [HALF_SPRITE - 4, HALF_SPRITE - 8, 16, 0.52],
    [HALF_SPRITE + 5, HALF_SPRITE - 14, 12, 0.36],
  ];


  for (const [cx, cy, r, peak] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, rgbaStr(mist, peak));
    g.addColorStop(0.5, rgbaStr(mist, peak * 0.45));
    g.addColorStop(1, rgbaStr(mist, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.fill();
  }


  return canvas;
}


function bakeSteamSparkleSprite(rgb: RgbColor): HTMLCanvasElement | null {
  const created = createOffscreenSprite();
  if (!created) return null;
  const { canvas, ctx } = created;


  const bright: RgbColor = {
    r: Math.round(rgb.r * 0.55 + 255 * 0.45),
    g: Math.round(rgb.g * 0.55 + 255 * 0.45),
    b: Math.round(rgb.b * 0.55 + 255 * 0.45),
  };


  const glow = ctx.createRadialGradient(
    HALF_SPRITE,
    HALF_SPRITE,
    1,
    HALF_SPRITE,
    HALF_SPRITE,
    24
  );
  glow.addColorStop(0, rgbaStr(bright, 0.95));
  glow.addColorStop(0.35, rgbaStr(rgb, 0.48));
  glow.addColorStop(1, rgbaStr(rgb, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(HALF_SPRITE, HALF_SPRITE, 24, 0, TWO_PI);
  ctx.fill();


  ctx.save();
  ctx.translate(HALF_SPRITE, HALF_SPRITE);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ox = Math.cos(a) * 16;
    const oy = Math.sin(a) * 16;
    const ia = a + Math.PI / 4;
    const ix = Math.cos(ia) * 3.0;
    const iy = Math.sin(ia) * 3.0;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();


  return canvas;
}


function getMoodSprite(
  mood: Exclude<AmbientMoodId, 'none'>,
  variant: number
): HTMLCanvasElement | null {
  const key = `mood:${mood}:${variant}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;


  let baked: HTMLCanvasElement | null = null;
  if (mood === 'snow') {
    baked = bakeSnowCrystalSprite(variant);
  } else if (mood === 'baking-motes') {
    baked = bakeBakingMoteSprite(variant);
  } else if (mood === 'autumn-leaves') {
    baked = bakeAutumnLeafSprite(variant);
  } else if (mood === 'spooky-fireflies') {
    baked = bakeFireflySprite(variant);
  }


  if (baked) {
    spriteCache.set(key, baked);
  }
  return baked;
}


function getSteamSprite(
  color: string,
  kind: 'wisp' | 'sparkle'
): HTMLCanvasElement | null {
  const rgb = parseColorToRgb(color);
  const key = `steam:${kind}:${rgb.r},${rgb.g},${rgb.b}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;


  const baked =
    kind === 'wisp'
      ? bakeSteamWispSprite(rgb)
      : bakeSteamSparkleSprite(rgb);


  if (baked) {
    if (dynamicSteamKeys.length >= MAX_DYNAMIC_STEAM_SPRITES) {
      const oldest = dynamicSteamKeys.shift();
      if (oldest) spriteCache.delete(oldest);
    }
    spriteCache.set(key, baked);
    dynamicSteamKeys.push(key);
  }
  return baked;
}


function buildParticles(
  mood: Exclude<AmbientMoodId, 'none'>,
  count: number,
  seedBase: number
): AmbientParticle[] {
  const list: AmbientParticle[] = [];
  for (let i = 0; i < count; i++) {
    const s = seedBase + i * 17.31;
    const r0 = hash01(s, 1);
    const r1 = hash01(s, 2);
    const r2 = hash01(s, 3);
    const r3 = hash01(s, 4);
    const r4 = hash01(s, 5);
    const r5 = hash01(s, 6);
    const r6 = hash01(s, 7);
    const r7 = hash01(s, 8);


    const depth = 0.48 + r2 * 0.52;


    if (mood === 'snow') {
      list.push({
        x0: r0,
        y0: r1,
        depth,
        size: 13 + depth * 17,
        alpha: 0.34 + depth * 0.34,
        vy: 0.032 + depth * 0.044,
        vx: (r3 - 0.5) * 0.014,
        swayAmp: 12 + r4 * 22,
        swayFreq: 0.45 + r5 * 0.55,
        swayFreq2: 0.9 + r6 * 0.7,
        phase: r7 * TWO_PI,
        rotSpeed: (r3 - 0.5) * 0.65,
        rot0: r4 * TWO_PI,
        pulseFreq: 0.8 + r5 * 0.8,
        variant: i % 3 === 0 ? 1 : 0,
      });
    } else if (mood === 'baking-motes') {
      list.push({
        x0: r0,
        y0: r1,
        depth,
        size: 10 + depth * 16,
        alpha: 0.28 + depth * 0.34,
        vy: -(0.012 + depth * 0.022),
        vx: 0.005 + (r3 - 0.35) * 0.012,
        swayAmp: 14 + r4 * 20,
        swayFreq: 0.35 + r5 * 0.45,
        swayFreq2: 0.7 + r6 * 0.6,
        phase: r7 * TWO_PI,
        rotSpeed: (r3 - 0.5) * 0.35,
        rot0: r4 * TWO_PI,
        pulseFreq: 0.65 + r5 * 1.1,
        variant: i % 4 === 0 ? 1 : 0,
      });
    } else if (mood === 'autumn-leaves') {
      list.push({
        x0: r0,
        y0: r1,
        depth,
        size: 18 + depth * 18,
        alpha: 0.32 + depth * 0.36,
        vy: 0.034 + depth * 0.042,
        vx: 0.012 + r3 * 0.018,
        swayAmp: 20 + r4 * 32,
        swayFreq: 0.55 + r5 * 0.5,
        swayFreq2: 1.15 + r6 * 0.65,
        phase: r7 * TWO_PI,
        rotSpeed: (r3 - 0.5) * 1.35,
        rot0: r4 * TWO_PI,
        pulseFreq: 1.1 + r5 * 1.15,
        variant: i % 3,
      });
    } else {
      // spooky-fireflies
      list.push({
        x0: r0,
        y0: r1,
        depth,
        size: 14 + depth * 18,
        alpha: 0.36 + depth * 0.4,
        vy: -(0.008 + r3 * 0.014),
        vx: (r4 - 0.5) * 0.014,
        swayAmp: 22 + r5 * 30,
        swayFreq: 0.38 + r6 * 0.48,
        swayFreq2: 0.72 + r3 * 0.55,
        phase: r7 * TWO_PI,
        rotSpeed: 0,
        rot0: 0,
        pulseFreq: 0.9 + r4 * 1.35,
        variant: i % 2,
      });
    }
  }
  return list;
}


const MOOD_PARTICLES: Record<Exclude<AmbientMoodId, 'none'>, AmbientParticle[]> = {
  snow: buildParticles('snow', 44, 101.7),
  'baking-motes': buildParticles('baking-motes', 40, 211.3),
  'autumn-leaves': buildParticles('autumn-leaves', 36, 307.9),
  'spooky-fireflies': buildParticles('spooky-fireflies', 38, 419.1),
};


export function renderAmbientOverlayFrame(
  ctx: CanvasRenderingContext2D,
  mood: AmbientMoodId,
  width: number,
  height: number,
  timeSec: number,
  intensity = 0.75
): void {
  if (mood === 'none' || width <= 0 || height <= 0) return;
  const clampedIntensity = clamp(intensity, 0, 1);
  if (clampedIntensity <= 0.001) return;


  const particles = MOOD_PARTICLES[mood];
  if (!particles || particles.length === 0) return;


  // Scale particle footprint gently for very small thumbnails vs iPad canvas
  const viewportScale = clamp(Math.min(width, height) / 900, 0.55, 1.35);
  const margin = 44 * viewportScale;
  const spanX = width + margin * 2;
  const spanY = height + margin * 2;


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';


  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const sprite = getMoodSprite(mood, p.variant);
    if (!sprite) continue;


    // Periodic seamless wrap in [0, span)
    const rawX = (p.x0 + p.vx * timeSec) * spanX;
    const rawY = (p.y0 + p.vy * timeSec) * spanY;
    const baseX = positiveMod(rawX, spanX) - margin;
    const baseY = positiveMod(rawY, spanY) - margin;


    // Dual-harmonic gentle trigonometric sway
    const swayX =
      (Math.sin(timeSec * p.swayFreq + p.phase) * 0.72 +
        Math.sin(timeSec * p.swayFreq2 + p.phase * 1.7) * 0.28) *
      p.swayAmp *
      viewportScale;


    let swayY = 0;
    if (mood === 'spooky-fireflies' || mood === 'baking-motes') {
      swayY =
        Math.cos(timeSec * p.swayFreq2 + p.phase * 0.85) *
        p.swayAmp *
        0.55 *
        viewportScale;
    }


    const x = baseX + swayX;
    const y = baseY + swayY;


    // Soft edge fade-in/out so sprites never pop at viewport borders
    const nx = x / width;
    const ny = y / height;
    const edgeFadeX =
      smoothstep(-0.04, 0.08, nx) * (1 - smoothstep(0.92, 1.04, nx));
    const edgeFadeY =
      smoothstep(-0.04, 0.09, ny) * (1 - smoothstep(0.91, 1.04, ny));
    const edgeFade = edgeFadeX * edgeFadeY;
    if (edgeFade <= 0.005) continue;


    // Per-mood soft luminance pulse or gentle twinkle
    let pulse = 1;
    if (mood === 'spooky-fireflies') {
      const wave = 0.5 + 0.5 * Math.sin(timeSec * p.pulseFreq + p.phase);
      pulse = 0.2 + 0.8 * wave * wave;
    } else if (mood === 'baking-motes') {
      pulse = 0.58 + 0.42 * (0.5 + 0.5 * Math.sin(timeSec * p.pulseFreq + p.phase));
    } else if (mood === 'snow') {
      pulse = 0.82 + 0.18 * Math.sin(timeSec * p.pulseFreq + p.phase);
    }


    const alpha = p.alpha * edgeFade * pulse * clampedIntensity;
    if (alpha <= 0.005) continue;


    const drawSize = p.size * viewportScale;
    const half = drawSize * 0.5;


    ctx.globalAlpha = alpha;


    if (mood === 'autumn-leaves') {
      const angle =
        p.rot0 +
        timeSec * p.rotSpeed +
        Math.sin(timeSec * p.swayFreq + p.phase) * 0.45;
      // Subtle 3D tumbling illusion via horizontal flutter foreshortening
      const flutter = 0.45 + 0.55 * Math.abs(Math.cos(timeSec * p.pulseFreq + p.phase));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(flutter, 1);
      ctx.drawImage(sprite, -half, -half, drawSize, drawSize);
      ctx.restore();
    } else if (mood === 'snow' && p.variant === 0) {
      const angle = p.rot0 + timeSec * p.rotSpeed;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.drawImage(sprite, -half, -half, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.drawImage(sprite, x - half, y - half, drawSize, drawSize);
    }
  }


  ctx.restore();
}


/**
 * Samples a point along a polyline at normalized arc-length `t` in [0, 1].
 * Writes directly into `out` to avoid per-frame object allocation.
 */
function samplePolyline(
  points: Array<{ x: number; y: number }>,
  cumLengths: number[],
  totalLen: number,
  t: number,
  out: { x: number; y: number }
): void {
  if (points.length === 1 || totalLen <= 0.0001) {
    out.x = points[0].x;
    out.y = points[0].y;
    return;
  }


  const target = clamp(t, 0, 1) * totalLen;
  // Linear scan is very fast for typical finger-drawn paths (<= 100 pts)
  let seg = 0;
  const lastSeg = points.length - 2;
  while (seg < lastSeg && cumLengths[seg + 1] < target) {
    seg++;
  }


  const startLen = cumLengths[seg];
  const segLen = cumLengths[seg + 1] - startLen;
  const localT = segLen > 0.0001 ? (target - startLen) / segLen : 0;
  const p0 = points[seg];
  const p1 = points[seg + 1];


  out.x = p0.x + (p1.x - p0.x) * localT;
  out.y = p0.y + (p1.y - p0.y) * localT;
}


// Reusable scratch structures to keep renderSteamFlowPathsFrame allocation-light
const scratchSample = { x: 0, y: 0 };
const scratchCumLengths: number[] = [];
