import type { ColoringCategory } from '../types';

export interface Edition {
  covers?: Record<string,string>;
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
  starters: ['Cozy Winter','Weenie Dogs','Cute Couples'],
  covers: {
    'Cozy Hamsters': 'hamster',
    'Cats': 'cat',
    'Critters': 'rabbit',
    'Weenie Dogs': 'dog',
    'Cozy Winter': 'snowman',
    'Christmas': 'tree',
    'Holiday Baking': 'cookie',
    'Cute Couples': 'hearts',
    '2000s Fall': 'pumpkin',
    '2000s Halloween': 'jack-o-lantern',
    'Home Layouts': 'house',
    'Flowers': 'flowers',
  },
  spotlights: ['cbn-spider-dewy-leaf', 'cbn-gingerbread-bakery-scene', 'cbn-spider-mossy-twig'],
  appName: 'Hearth & Hue',
  theme: '#FAF9F7',
  pwaId: '/',
};
