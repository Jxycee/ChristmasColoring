import React from 'react';
import {
  Blend,
  Brush,
  Cloud,
  Droplet,
  Droplets,
  Eraser,
  Feather,
  Flame,
  Flower2,
  Gem,
  Grid3x3,
  Heart,
  Highlighter,
  PaintBucket,
  Paintbrush,
  Palette,
  PenLine,
  PenTool,
  Pencil,
  Pipette,
  Snowflake,
  Sparkles,
  Sun,
  CloudSnow,
  Cookie,
  Leaf,
  Moon,
  PartyPopper,
  Rainbow,
  Scissors,
  Sparkle,
  Star,
  Trees,
  Wand2,
  Waves,
  Wind,
} from 'lucide-react';
import type { BrushType } from '../types';

type IconProps = { className?: string };

const SvgWrap: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className,
  children,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

const ChromeIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M5.2 14.2c2.8-2.6 5.6-3.2 13.6-1.8" />
    <path d="M7.5 8.5c1.5-1.2 3.3-1.7 5.2-1.5" />
    <path d="M10 17.2c2.2.3 4.3-.3 6.2-1.7" />
  </SvgWrap>
);

const GoldLeafIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <path d="M5 7.5 11 4l8 3.2-1.5 9.6L10.2 20 4.5 15.2 5 7.5Z" />
    <path d="M9.5 9.5 14 7.5l2 4.5-4.5 2.5-2-5Z" />
  </SvgWrap>
);

const BrushedMetalIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <rect x="4" y="5" width="16" height="14" rx="2.5" />
    <path d="M7 9h10" />
    <path d="M7 12h7" />
    <path d="M9 15h8" />
  </SvgWrap>
);

const FoilIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <path d="M12 3 20 12 12 21 4 12 12 3Z" />
    <path d="M12 3v18" />
    <path d="M4 12h16" />
  </SvgWrap>
);

const RustIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <path d="M4.5 13.5C4.5 8.8 8 5.5 12.2 5.5c3.4 0 6.8 2.4 7.3 5.8.4 2.8-1.4 5.7-4.5 6.7-2.6.8-4.2-.2-6.5.3-2.4.5-4-1.8-4-4.8Z" />
    <circle cx="9.5" cy="10.5" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="14.6" cy="11.8" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="11.5" cy="14.6" r="0.9" fill="currentColor" stroke="none" />
  </SvgWrap>
);

const GrassIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <path d="M4 20h16" />
    <path d="M7 20c-.5-4.5-1.5-8.5-3-11.5" />
    <path d="M11 20c0-5.5 1-10.5 3-14" />
    <path d="M14.5 20c.8-4 2.5-7.8 4.8-10.5" />
    <path d="M9.5 20c-1-3.5-1.2-6.8-.5-10" />
  </SvgWrap>
);

const KnitIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <path d="M5 7l3.5 3.5L12 7l3.5 3.5L19 7" />
    <path d="M5 12.5 8.5 16 12 12.5 15.5 16 19 12.5" />
    <path d="M5 18l3.5 2.5L12 18l3.5 2.5L19 18" />
  </SvgWrap>
);

const WoodGrainIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <rect x="4" y="4.5" width="16" height="15" rx="2" />
    <path d="M4 9.5c4.5-1.2 9.5 1.2 16 0" />
    <path d="M4 14.5c5 1.3 10-1.3 16 0" />
    <ellipse cx="11.5" cy="12" rx="2.2" ry="1.1" />
  </SvgWrap>
);

const LaceIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <path d="M3.5 9h17" />
    <path d="M3.5 9c0 3.2 2.2 5.2 4.25 5.2S12 12.2 12 9c0 3.2 2.2 5.2 4.25 5.2S20.5 12.2 20.5 9" />
    <circle cx="7.75" cy="11.6" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="16.25" cy="11.6" r="0.8" fill="currentColor" stroke="none" />
    <path d="M5 17.5h14" strokeDasharray="1.5 3" />
  </SvgWrap>
);

const BokehIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <circle cx="9.5" cy="10" r="4.5" />
    <circle cx="15.8" cy="14.2" r="3.6" />
    <circle cx="15.5" cy="7.5" r="2" />
  </SvgWrap>
);

const RibbonIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <path d="M4 16.5C7 9 11 7 13 11.5c1.8 4 5.2 3.2 7-4" />
    <path d="M4 18.8C7.4 12.4 10.6 10.6 12.6 14.6c1.9 3.6 5.2 2.7 7.4-3.6" />
  </SvgWrap>
);

const ButterflyIcon: React.FC<IconProps> = ({ className }) => (
  <SvgWrap className={className}>
    <path d="M12 6v13" />
    <path d="M12 8C9.2 3.5 3.5 3.5 3 8.5c-.4 3.4 3.5 5 9 3.2" />
    <path d="M12 8c2.8-4.5 8.5-4.5 9 .5.4 3.4-3.5 5-9 3.2" />
    <path d="M12 12c-4.5.6-7.2 3.6-5.2 6.8 1.4 2.2 4.3.7 5.2-2.6" />
    <path d="M12 12c4.5.6 7.2 3.6 5.2 6.8-1.4 2.2-4.3.7-5.2-2.6" />
    <path d="M10.5 5.5 9 3.5" />
    <path d="M13.5 5.5 15 3.5" />
  </SvgWrap>
);

export const BRUSH_ICONS: Record<BrushType, React.FC<IconProps>> = {
  // Classic Media
  marker: Highlighter,
  pencil: Pencil,
  pen: PenTool,
  crayon: Paintbrush,
  oil: Brush,
  watercolor: Droplets,
  pastel: Palette,
  // Metals & Patina
  chrome: ChromeIcon,
  goldleaf: GoldLeafIcon,
  brushedmetal: BrushedMetalIcon,
  foil: FoilIcon,
  rust: RustIcon,
  // Nature & Weather
  grass: GrassIcon,
  snow: Snowflake,
  fur: Feather,
  clouds: Cloud,
  foliage: Trees,
  // Cozy Textures
  knit: KnitIcon,
  woodgrain: WoodGrainIcon,
  lace: LaceIcon,
  plaid: Grid3x3,
  // Whimsical Accents
  hearts: Heart,
  petals: Flower2,
  bokeh: BokehIcon,
  ribbon: RibbonIcon,
  // Animated Light FX & Highlights
  gelpen: PenLine,
  glitter: Gem,
  sparkles: Sparkles,
  glow: Sun,
  fire: Flame,
  water: Droplet,
  butterflies: ButterflyIcon,
  // Wave 1 & Wave 2 Expansion Pack (40 Brushes)
  airbrush: Wind,
  gouache: Brush,
  calligraphy: PenTool,
  charcoal: Pencil,
  highlighter: Highlighter,
  stipple: Sparkle,
  splatter: Droplets,
  rainbowpencil: Rainbow,
  neonmarker: PenLine,
  pearl: Gem,
  holographic: Sparkles,
  enamel: Droplet,
  stainedglass: Grid3x3,
  rosegold: GoldLeafIcon,
  copper: BrushedMetalIcon,
  sequins: Gem,
  pinebough: Trees,
  autumnleaves: Leaf,
  frost: Snowflake,
  starfield: Star,
  holly: Leaf,
  bats: Moon,
  spookyweb: Grid3x3,
  piping: Wand2,
  sprinkles: PartyPopper,
  velvet: Feather,
  stitches: Scissors,
  brick: Grid3x3,
  cobblestone: Grid3x3,
  flannel: Grid3x3,
  sherpa: Cloud,
  gingerbread: Cookie,
  candy: RibbonIcon,
  pearls: BokehIcon,
  confetti: PartyPopper,
  halftone: Grid3x3,
  fairylights: Sun,
  snowfall: CloudSnow,
  steam: Wind,
  aurora: Waves,
  // Core Tools
  blender: Blend,
  fill: PaintBucket,
  eraser: Eraser,
  eyedropper: Pipette,
  wetbloom: Droplets,
  porcelainblush: Heart,
  hairstrands: Wind,
  cableknit: Grid3x3,
  waxseal: Gem,
  goldemboss: Feather,
  mistletoe: Leaf,
  eucalyptus: Leaf,
  frostedglass: Snowflake,
  tinsel: Sparkles,
  sugarfrost: Sparkle,
  candlelight: Sun,
  alcoholblender: Blend,
  chiselmarker: Highlighter,
  sumibrush: Brush,
  drybrush: Paintbrush,
  tempera: Palette,
  chalkpastel: Pencil,
  crosshatch: PenLine,
  colordodge: Sun,
  linocut: Scissors,
  watercolorbloom: Droplets,
  buttercream: Cloud,
  royalicing: Droplet,
  chocdrizzle: Waves,
  caramelglaze: Droplet,
  cinnamonswirl: Cookie,
  flakypastry: Cookie,
  whippedcream: Cloud,
  peppermintswirl: Sparkle,
  cookiecrumb: Cookie,
  jamglaze: Droplets,
  meringue: Cloud,
  marshmallow: Cloud,
  skinvelvet: Heart,
  freckles: Sparkles,
  eyeshine: Sparkle,
  lipgloss: Heart,
  denim: Grid3x3,
  corduroy: Grid3x3,
  tulle: Wind,
  shearling: Cloud,
  boucle: Cloud,
  leather: Palette,
  sleekfur: Wind,
  plushfur: Cloud,
  whiskers: PenTool,
  pawprints: Heart,
  haynest: Leaf,
  knitribbing: Grid3x3,
  nosesheen: Droplet,
  tabby: Waves,
  pinecone: Trees,
  poinsettia: Flower2,
  sleighbells: Star,
  wrappingbow: PartyPopper,
  icicles: Snowflake,
  birchbark: Trees,
  hearthstone: Grid3x3,
  snowflake: Snowflake,
  candywrap: Gem,
  lantern: Flame,
  gelglitter: Sparkles,
  lisafoil: Rainbow,
  starstickers: Star,
  checkerboard: Grid3x3,
  plaidskirt: Grid3x3,
  pumpkinskin: Leaf,
  jackoglow: Flame,
  candycorn: PartyPopper,
  witchhat: Moon,
  autumnacorn: Leaf,
  vhssparkle: Sparkle,
  doodlehearts: Heart,
};
