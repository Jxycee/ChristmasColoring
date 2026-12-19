import type { ColoringCategory } from '../types';

export interface Edition {
  id: string;
  collection: string;
  dedication: string;
  hero: string;
  starters: ColoringCategory[];
  spotlights: string[];
  appName: string;
  theme: string;
  pwaId: string;
}

export const edition: Edition = {
  id: 'liz',
  collection: 'Jaycee & Liz',
  dedication: 'Jaycee & Liz\u2019s Studio',
  hero: '/src/assets/images/hero_atelier_spread_1796418614599.jpg',
  starters: ['Cute Couples', 'Weenie Dogs', '2000s Fall'],
  spotlights: ['cbn-spider-dewy-leaf', 'cbn-gingerbread-bakery-scene', 'cbn-spider-mossy-twig'],
  appName: 'Hearth & Hue',
  theme: '#FAF9F7',
  pwaId: '/',
};
