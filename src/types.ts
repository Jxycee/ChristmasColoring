export type AppView =
  | 'home'
  | 'library'
  | 'numbers'
  | 'numbers-studio'
  | 'mysteries'
  | 'mystery-studio'
  | 'gallery'
  | 'custom'
  | 'studio';

export type ColoringCategory =
  | 'Cute Couples'
  | 'Holiday Baking'
  | 'Christmas'
  | 'Cozy Winter'
  | 'Weenie Dogs'
  | 'Cozy Hamsters'
  | '2000s Fall'
  | '2000s Halloween';

export type LineStyle = 'bold' | 'fine' | 'standard';

export type BrushCategory =
  | 'classic'
  | 'metals'
  | 'nature'
  | 'cozy'
  | 'whimsy'
  | 'fx'
  | 'tool';

export type AnimatedFxBrushType =
  | 'glitter'
  | 'sparkles'
  | 'glow'
  | 'fire'
  | 'water'
  | 'butterflies'
  | 'fairylights'
  | 'snowfall'
  | 'steam'
  | 'aurora';

export type SpecialtyBrushType =
  | 'chrome'
  | 'goldleaf'
  | 'brushedmetal'
  | 'foil'
  | 'rust'
  | 'grass'
  | 'snow'
  | 'fur'
  | 'clouds'
  | 'foliage'
  | 'knit'
  | 'woodgrain'
  | 'lace'
  | 'plaid'
  | 'hearts'
  | 'petals'
  | 'bokeh'
  | 'ribbon';

export type ExtraProceduralBrushType =
  | 'airbrush' | 'gouache' | 'calligraphy' | 'charcoal'
  | 'pearl' | 'holographic' | 'enamel' | 'stainedglass'
  | 'pinebough' | 'autumnleaves' | 'frost' | 'starfield'
  | 'piping' | 'sprinkles' | 'velvet' | 'stitches'
  | 'candy' | 'pearls' | 'confetti' | 'halftone'
  | 'highlighter' | 'stipple' | 'splatter' | 'rainbowpencil'
  | 'neonmarker' | 'rosegold' | 'copper' | 'sequins'
  | 'brick' | 'cobblestone' | 'flannel' | 'sherpa'
  | 'holly' | 'gingerbread' | 'spookyweb' | 'bats';

export type Wave3BrushType =
  | 'wetbloom' | 'porcelainblush' | 'hairstrands'
  | 'cableknit' | 'waxseal' | 'goldemboss'
  | 'mistletoe' | 'eucalyptus' | 'frostedglass'
  | 'tinsel' | 'sugarfrost' | 'candlelight';

export type Wave4BrushType =
  | 'alcoholblender' | 'chiselmarker' | 'sumibrush' | 'drybrush' | 'tempera'
  | 'chalkpastel' | 'crosshatch' | 'colordodge' | 'linocut' | 'watercolorbloom'
  | 'buttercream' | 'royalicing' | 'chocdrizzle' | 'caramelglaze' | 'cinnamonswirl'
  | 'flakypastry' | 'whippedcream' | 'peppermintswirl' | 'cookiecrumb' | 'jamglaze'
  | 'meringue' | 'marshmallow'
  | 'skinvelvet' | 'freckles' | 'eyeshine' | 'lipgloss' | 'denim'
  | 'corduroy' | 'tulle' | 'shearling' | 'boucle' | 'leather'
  | 'sleekfur' | 'plushfur' | 'whiskers' | 'pawprints' | 'haynest'
  | 'knitribbing' | 'nosesheen' | 'tabby'
  | 'pinecone' | 'poinsettia' | 'sleighbells' | 'wrappingbow' | 'icicles'
  | 'birchbark' | 'hearthstone' | 'snowflake' | 'candywrap' | 'lantern'
  | 'gelglitter' | 'lisafoil' | 'starstickers' | 'checkerboard' | 'plaidskirt'
  | 'pumpkinskin' | 'jackoglow' | 'candycorn' | 'witchhat' | 'autumnacorn'
  | 'vhssparkle' | 'doodlehearts';

export type BrushType =
  | 'marker'
  | 'pencil'
  | 'pen'
  | 'crayon'
  | 'oil'
  | 'watercolor'
  | 'pastel'
  | SpecialtyBrushType
  | ExtraProceduralBrushType
  | Wave3BrushType
  | Wave4BrushType
  | 'gelpen'
  | AnimatedFxBrushType
  | 'blender'
  | 'fill'
  | 'eraser'
  | 'eyedropper';

export interface BrushPreset {
  id: BrushType;
  category: BrushCategory;
  label: string;
  shortLabel: string;
  description: string;
  defaultSize: number;
  minSize: number;
  maxSize: number;
  defaultOpacity: number;
  defaultFlow: number;
  supportsColor: boolean;
  /** Optional suggested color when switching to this brush from an incompatible shade */
  suggestedColor?: string;
  /** Always apply suggestedColor when switching into this brush (e.g. Gel Pen, Fire, Water, Rust, Chrome) */
  forceSuggestedOnSelect?: boolean;
  isBlender?: boolean;
  isLightFx?: boolean;
  isAnimatedFx?: boolean;
  keywords?: string[];
}

export interface BrushSettings {
  spacedPencil?: boolean;
  evenMarker?: boolean;
  styles?: Partial<Record<BrushType, number>>;
  oilStyle?: 'classic' | 'glaze' | 'impasto';
  penStyle?: 'fine' | 'dip' | 'brush';
  inkLoad?: number;
  bloomAmount?: number; // 0–100, 50 preserves the original pigment rim
  type: BrushType;
  size: number;
  opacity: number;
  flow: number;
  blendStrength: number;
  color: string;
  pressureSensitivity: boolean;
}

export interface FxStrokeNode {
  x: number;
  y: number;
  /** Pressure in [0.1, 1.0] */
  p: number;
  /** Stroke tangent angle in radians */
  a: number;
  /** Deterministic per-node seed */
  s: number;
}

export interface FxStroke {
  id: string;
  type: AnimatedFxBrushType;
  color: string;
  size: number;
  opacity: number;
  seed: number;
  nodes: FxStrokeNode[];
}

export interface ColorPalette {
  id: string;
  name: string;
  description: string;
  colors: { hex: string; name: string }[];
}

export interface StockColoringPage {
  id: string;
  title: string;
  category: ColoringCategory;
  lineStyle: 'bold' | 'fine';
  keywords: string[];
  /** High-detail hand-inked raster illustration path */
  imageUrl: string;
  featured?: boolean;
}

export interface SavedProject {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  sourceType: 'stock' | 'custom' | 'blank';
  stockPageId: string;
  stockAsset?: string;
  lineStyle: LineStyle;
  thumbnailDataUrl: string;
  paintLayerDataUrl: string;
  customLineArtDataUrl: string;
  /** Optional compact JSON of animated Light FX strokes */
  paper?: import('./lib/paper').Paper;
  fxLayerJson?: string;
  createdAtMs: number;
  updatedAtMs: number;
  localRevision?: string;
  cloudBase?: string;
  recovered?: boolean;
  pendingDelete?: boolean;
  syncedToCloud: boolean;
}

export interface StudioSession {
  localRevision?: string;
  createdAtMs?: number;
  projectId?: string;
  title: string;
  category: string;
  sourceType: 'stock' | 'custom' | 'blank';
  stockPageId: string;
  stockAsset?: string;
  lineStyle: LineStyle;
  customLineArtDataUrl: string;
  initialPaintLayerDataUrl?: string;
  paper?: import('./lib/paper').Paper;
  initialFxLayerJson?: string;
}

export type ProjectCard = Omit<SavedProject, 'paintLayerDataUrl' | 'customLineArtDataUrl' | 'fxLayerJson'>;
