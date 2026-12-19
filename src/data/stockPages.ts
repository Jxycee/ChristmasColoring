import type { StockColoringPage } from '../types';
import { STOCK_COLORING_PAGES } from './stockCatalog';
export { STOCK_COLORING_PAGES, COLORING_CATEGORIES, HERO_STUDIO_IMAGE } from './stockCatalog';

export function getStockPagePreviewUrl(page: StockColoringPage): string {
  return page.imageUrl;
}

export function findStockPageById(id: string, stockAsset?: string): StockColoringPage | undefined {
  const page = STOCK_COLORING_PAGES.find((p) => p.id === id);
  if (!stockAsset || !page) return page;
  if (!/^\/art\/[a-f0-9]{64}\.(?:png|jpe?g|webp)$/i.test(stockAsset)) return undefined;
  return { ...page, imageUrl: stockAsset };
}
