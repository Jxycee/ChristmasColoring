export type AppView = 'home' | 'library' | 'gallery' | 'custom' | 'studio';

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

export type BrushType =
  | 'marker'
  | 'pencil'
  | 'pen'
  | 'crayon'
  | 'oil'
  | 'watercolor'
  | 'pastel'
  | 'gelpen'
  | 'glitter'
  | 'sparkles'
  | 'glow'
  | 'fire'
  | 'water'
  | 'butterflies'
  | 'blender'
  | 'fill'
  | 'eraser'
  | 'eyedropper';

export type BrushGroup = 'draw' | 'fx' | 'tool';

export interface BrushPreset {
  id: BrushType;
  group: BrushGroup;
  label: string;
  shortLabel: string;
  description: string;
  defaultSize: number;
  minSize: number;
  maxSize: number;
  defaultOpacity: number;
  defaultFlow: number;
  supportsColor: boolean;
  isBlender?: boolean;
  isLightFx?: boolean;
}

export interface BrushSettings {
  type: BrushType;
  size: number;
  opacity: number;
  flow: number;
  blendStrength: number;
  color: string;
  pressureSensitivity: boolean;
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
  lineStyle: LineStyle;
  thumbnailDataUrl: string;
  paintLayerDataUrl: string;
  customLineArtDataUrl: string;
  createdAtMs: number;
  updatedAtMs: number;
  syncedToCloud: boolean;
}

export interface StudioSession {
  projectId?: string;
  title: string;
  category: string;
  sourceType: 'stock' | 'custom' | 'blank';
  stockPageId: string;
  lineStyle: LineStyle;
  customLineArtDataUrl: string;
  initialPaintLayerDataUrl?: string;
}
