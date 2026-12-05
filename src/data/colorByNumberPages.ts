import type { CbnPaletteEntry } from '../lib/colorByNumber';

export type CbnDifficulty = 'Relaxing' | 'Cozy' | 'Detailed' | 'Masterpiece';

export interface ColorByNumberPageDef {
  id: string;
  title: string;
  category: string;
  difficulty: CbnDifficulty;
  description: string;
  kind: 'baked';
  artImageUrl: string;
  thumbUrl: string;
  stockImageUrl: string;
  referenceColorUrl: string;
  idMapUrl: string;
  metaUrl: string;
  regionCount: number;
  palette: CbnPaletteEntry[];
}

export const COLOR_BY_NUMBER_PAGES: ColorByNumberPageDef[] = [
  {
    "id": "cbn-cozy-fireplace-scene",
    "title": "Cozy Fireplace & Cat",
    "category": "Cozy Winter",
    "difficulty": "Detailed",
    "description": "Warm stone hearth, Christmas tree, and a sleeping ginger tabby.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cozy-fireplace-scene/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cozy-fireplace-scene/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cozy-fireplace-scene/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cozy-fireplace-scene/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cozy-fireplace-scene/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cozy-fireplace-scene/meta.json",
    "regionCount": 385,
    "palette": [
      {
        "num": 1,
        "hex": "#772B29",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#B94032",
        "name": "Holly Crimson"
      },
      {
        "num": 3,
        "hex": "#523525",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#784B32",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#A85D2F",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#615145",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#8C6E58",
        "name": "Hearth Stone"
      },
      {
        "num": 8,
        "hex": "#A96F3D",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#C67D3A",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#E4C7A4",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#A78A68",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#271E12",
        "name": "Espresso Cocoa"
      },
      {
        "num": 13,
        "hex": "#EB911F",
        "name": "Warm Honey"
      },
      {
        "num": 14,
        "hex": "#EAB35F",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#F6D349",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#909339",
        "name": "Spiced Ginger"
      },
      {
        "num": 17,
        "hex": "#373C25",
        "name": "Espresso Cocoa"
      },
      {
        "num": 18,
        "hex": "#607935",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#385429",
        "name": "Evergreen Pine"
      },
      {
        "num": 20,
        "hex": "#506F7B",
        "name": "Mistletoe Sage"
      },
      {
        "num": 21,
        "hex": "#5D91C0",
        "name": "Frost Sky"
      },
      {
        "num": 22,
        "hex": "#A5C1DE",
        "name": "Ice Mint"
      },
      {
        "num": 23,
        "hex": "#44679C",
        "name": "Twilight Navy"
      },
      {
        "num": 24,
        "hex": "#9A2E31",
        "name": "Holly Crimson"
      }
    ]
  },
  {
    "id": "cbn-gingerbread-bakery-scene",
    "title": "Gingerbread Bakery",
    "category": "Holiday Baking",
    "difficulty": "Masterpiece",
    "description": "Festive pastry shop glowing with frosted gingerbread houses and treats.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-gingerbread-bakery-scene/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-gingerbread-bakery-scene/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-gingerbread-bakery-scene/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-gingerbread-bakery-scene/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-gingerbread-bakery-scene/idmap.png",
    "metaUrl": "/assets/cbn/cbn-gingerbread-bakery-scene/meta.json",
    "regionCount": 386,
    "palette": [
      {
        "num": 1,
        "hex": "#B55F5B",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#9C6F62",
        "name": "Hearth Stone"
      },
      {
        "num": 3,
        "hex": "#854E37",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#46362E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#775444",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#623B27",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#9A6742",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#CEB19B",
        "name": "Candy Pink"
      },
      {
        "num": 9,
        "hex": "#A38163",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#C1986B",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#D9AF61",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#8E9F77",
        "name": "Mistletoe Sage"
      },
      {
        "num": 13,
        "hex": "#6D9D5C",
        "name": "Mistletoe Sage"
      },
      {
        "num": 14,
        "hex": "#395D55",
        "name": "Evergreen Pine"
      },
      {
        "num": 15,
        "hex": "#4C6C6E",
        "name": "Twilight Navy"
      },
      {
        "num": 16,
        "hex": "#222E32",
        "name": "Charcoal Slate"
      },
      {
        "num": 17,
        "hex": "#517384",
        "name": "Mistletoe Sage"
      },
      {
        "num": 18,
        "hex": "#D1E0E9",
        "name": "Snowflake White"
      },
      {
        "num": 19,
        "hex": "#689CBF",
        "name": "Frost Sky"
      },
      {
        "num": 20,
        "hex": "#8196A5",
        "name": "Frost Sky"
      },
      {
        "num": 21,
        "hex": "#B0C8D9",
        "name": "Ice Mint"
      },
      {
        "num": 22,
        "hex": "#4674A1",
        "name": "Twilight Navy"
      },
      {
        "num": 23,
        "hex": "#A85B74",
        "name": "Hearth Stone"
      },
      {
        "num": 24,
        "hex": "#7F535B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 25,
        "hex": "#6F3437",
        "name": "Cinnamon Bark"
      },
      {
        "num": 26,
        "hex": "#B98486",
        "name": "Candy Pink"
      },
      {
        "num": 27,
        "hex": "#9B8A7C",
        "name": "Hearth Stone"
      },
      {
        "num": 28,
        "hex": "#516C56",
        "name": "Evergreen Pine"
      }
    ]
  },
  {
    "id": "cbn-dachshund-sled-scene",
    "title": "Dachshund Winter Sled",
    "category": "Weenie Dogs",
    "difficulty": "Cozy",
    "description": "Bundle-up dachshunds gliding across a snowy pine-tree lane.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-dachshund-sled-scene/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-dachshund-sled-scene/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-dachshund-sled-scene/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-dachshund-sled-scene/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-dachshund-sled-scene/idmap.png",
    "metaUrl": "/assets/cbn/cbn-dachshund-sled-scene/meta.json",
    "regionCount": 233,
    "palette": [
      {
        "num": 1,
        "hex": "#CA5151",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#8A432E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#1D1814",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#4A3729",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#C87F40",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#896749",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#675849",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#CDAE7C",
        "name": "Candy Pink"
      },
      {
        "num": 9,
        "hex": "#F1CD69",
        "name": "Buttercream Gold"
      },
      {
        "num": 10,
        "hex": "#FCF2C7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 11,
        "hex": "#8F865A",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#3A624D",
        "name": "Evergreen Pine"
      },
      {
        "num": 13,
        "hex": "#53736C",
        "name": "Mistletoe Sage"
      },
      {
        "num": 14,
        "hex": "#DDEAF5",
        "name": "Snowflake White"
      },
      {
        "num": 15,
        "hex": "#B4CADF",
        "name": "Ice Mint"
      },
      {
        "num": 16,
        "hex": "#A0ABC7",
        "name": "Frost Sky"
      },
      {
        "num": 17,
        "hex": "#465893",
        "name": "Twilight Navy"
      },
      {
        "num": 18,
        "hex": "#8C2335",
        "name": "Holly Crimson"
      },
      {
        "num": 19,
        "hex": "#591520",
        "name": "Espresso Cocoa"
      },
      {
        "num": 20,
        "hex": "#969089",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-snowglobe-express-scene",
    "title": "Snowglobe Winter Express",
    "category": "Christmas",
    "difficulty": "Detailed",
    "description": "Miniature holiday steam train chugging inside a carved brass snowglobe.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-snowglobe-express-scene/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-snowglobe-express-scene/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-snowglobe-express-scene/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-snowglobe-express-scene/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-snowglobe-express-scene/idmap.png",
    "metaUrl": "/assets/cbn/cbn-snowglobe-express-scene/meta.json",
    "regionCount": 241,
    "palette": [
      {
        "num": 1,
        "hex": "#6A2822",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#3F302D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#8E3727",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#512C1F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#6D3A24",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#864F30",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#BC632F",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#F76917",
        "name": "Tangerine Glow"
      },
      {
        "num": 9,
        "hex": "#B4937B",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#B87746",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#64492A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 12,
        "hex": "#926F3B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 13,
        "hex": "#E5A53D",
        "name": "Warm Honey"
      },
      {
        "num": 14,
        "hex": "#D3AE5C",
        "name": "Warm Honey"
      },
      {
        "num": 15,
        "hex": "#FDD669",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#EEE9CD",
        "name": "Soft Paper Cream"
      },
      {
        "num": 17,
        "hex": "#4F7254",
        "name": "Evergreen Pine"
      },
      {
        "num": 18,
        "hex": "#233A28",
        "name": "Charcoal Slate"
      },
      {
        "num": 19,
        "hex": "#9FDBD3",
        "name": "Ice Mint"
      },
      {
        "num": 20,
        "hex": "#C2D4D5",
        "name": "Ice Mint"
      },
      {
        "num": 21,
        "hex": "#212E57",
        "name": "Charcoal Slate"
      },
      {
        "num": 22,
        "hex": "#748C79",
        "name": "Mistletoe Sage"
      },
      {
        "num": 23,
        "hex": "#6D6058",
        "name": "Cinnamon Bark"
      },
      {
        "num": 24,
        "hex": "#1A181A",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-hot-cocoa-bar-scene",
    "title": "Hot Cocoa & Marshmallows",
    "category": "Cozy Winter",
    "difficulty": "Cozy",
    "description": "Steaming peppermint cocoa bar topped with toasted marshmallows.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-hot-cocoa-bar-scene/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-hot-cocoa-bar-scene/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-hot-cocoa-bar-scene/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-hot-cocoa-bar-scene/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-hot-cocoa-bar-scene/idmap.png",
    "metaUrl": "/assets/cbn/cbn-hot-cocoa-bar-scene/meta.json",
    "regionCount": 285,
    "palette": [
      {
        "num": 1,
        "hex": "#6F201F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#D7B8B4",
        "name": "Candy Pink"
      },
      {
        "num": 3,
        "hex": "#442A23",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#71503D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#865433",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#AB6F35",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#A58E74",
        "name": "Hearth Stone"
      },
      {
        "num": 8,
        "hex": "#D49950",
        "name": "Warm Honey"
      },
      {
        "num": 9,
        "hex": "#E3D7BC",
        "name": "Soft Paper Cream"
      },
      {
        "num": 10,
        "hex": "#F1D17E",
        "name": "Buttercream Gold"
      },
      {
        "num": 11,
        "hex": "#B2B996",
        "name": "Ice Mint"
      },
      {
        "num": 12,
        "hex": "#344429",
        "name": "Charcoal Slate"
      },
      {
        "num": 13,
        "hex": "#3D6934",
        "name": "Evergreen Pine"
      },
      {
        "num": 14,
        "hex": "#599F56",
        "name": "Mistletoe Sage"
      },
      {
        "num": 15,
        "hex": "#C0D3D2",
        "name": "Ice Mint"
      },
      {
        "num": 16,
        "hex": "#91222C",
        "name": "Holly Crimson"
      },
      {
        "num": 17,
        "hex": "#CB4A54",
        "name": "Holly Crimson"
      },
      {
        "num": 18,
        "hex": "#A0A39F",
        "name": "Frost Sky"
      },
      {
        "num": 19,
        "hex": "#7B9C7D",
        "name": "Mistletoe Sage"
      },
      {
        "num": 20,
        "hex": "#6B7657",
        "name": "Mistletoe Sage"
      }
    ]
  },
  {
    "id": "cbn-stock-burrito-weenie",
    "title": "Burrito Blanket Weenie",
    "category": "Weenie Dogs",
    "difficulty": "Masterpiece",
    "description": "Cozy dachshund tucked into a warm plaid blanket with cocoa.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-stock-burrito-weenie/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-stock-burrito-weenie/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-stock-burrito-weenie/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-stock-burrito-weenie/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-stock-burrito-weenie/idmap.png",
    "metaUrl": "/assets/cbn/cbn-stock-burrito-weenie/meta.json",
    "regionCount": 432,
    "palette": [
      {
        "num": 1,
        "hex": "#973736",
        "name": "Holly Crimson"
      },
      {
        "num": 2,
        "hex": "#7A3230",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#B66946",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#5F3A27",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#785234",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#281F16",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#A56F3D",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#C78B4E",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#846B4B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#B3A084",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#C2A06D",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#D9C5A7",
        "name": "Candy Pink"
      },
      {
        "num": 13,
        "hex": "#EFD1A2",
        "name": "Candy Pink"
      },
      {
        "num": 14,
        "hex": "#EADEC5",
        "name": "Soft Paper Cream"
      },
      {
        "num": 15,
        "hex": "#585F3A",
        "name": "Charcoal Slate"
      },
      {
        "num": 16,
        "hex": "#6A7A3E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#354730",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#85B6D0",
        "name": "Frost Sky"
      },
      {
        "num": 19,
        "hex": "#B5C5CF",
        "name": "Ice Mint"
      },
      {
        "num": 20,
        "hex": "#CEDFE9",
        "name": "Snowflake White"
      },
      {
        "num": 21,
        "hex": "#628EB5",
        "name": "Frost Sky"
      },
      {
        "num": 22,
        "hex": "#486F9E",
        "name": "Twilight Navy"
      },
      {
        "num": 23,
        "hex": "#8F856D",
        "name": "Hearth Stone"
      },
      {
        "num": 24,
        "hex": "#6F8379",
        "name": "Mistletoe Sage"
      },
      {
        "num": 25,
        "hex": "#435949",
        "name": "Evergreen Pine"
      }
    ]
  },
  {
    "id": "cbn-stock-teacup-hamster",
    "title": "Teacup Hamster Nap",
    "category": "Cozy Hamsters",
    "difficulty": "Masterpiece",
    "description": "Tiny hamster snoozing inside a floral porcelain teacup.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-stock-teacup-hamster/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-stock-teacup-hamster/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-stock-teacup-hamster/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-stock-teacup-hamster/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-stock-teacup-hamster/idmap.png",
    "metaUrl": "/assets/cbn/cbn-stock-teacup-hamster/meta.json",
    "regionCount": 364,
    "palette": [
      {
        "num": 1,
        "hex": "#CB8884",
        "name": "Candy Pink"
      },
      {
        "num": 2,
        "hex": "#C99D99",
        "name": "Candy Pink"
      },
      {
        "num": 3,
        "hex": "#A8716B",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#9B443A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#723D34",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#3A1F19",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#533525",
        "name": "Espresso Cocoa"
      },
      {
        "num": 8,
        "hex": "#C0764C",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#785239",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#A97C4D",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#DCB282",
        "name": "Candy Pink"
      },
      {
        "num": 12,
        "hex": "#C29054",
        "name": "Spiced Ginger"
      },
      {
        "num": 13,
        "hex": "#CEB695",
        "name": "Candy Pink"
      },
      {
        "num": 14,
        "hex": "#EEDDBC",
        "name": "Soft Paper Cream"
      },
      {
        "num": 15,
        "hex": "#D8B46B",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#F5EFDD",
        "name": "Soft Paper Cream"
      },
      {
        "num": 17,
        "hex": "#AC9862",
        "name": "Spiced Ginger"
      },
      {
        "num": 18,
        "hex": "#464D31",
        "name": "Charcoal Slate"
      },
      {
        "num": 19,
        "hex": "#75895B",
        "name": "Mistletoe Sage"
      },
      {
        "num": 20,
        "hex": "#516637",
        "name": "Evergreen Pine"
      },
      {
        "num": 21,
        "hex": "#6F292C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 22,
        "hex": "#C14848",
        "name": "Holly Crimson"
      },
      {
        "num": 23,
        "hex": "#A3A4A2",
        "name": "Ice Mint"
      },
      {
        "num": 24,
        "hex": "#9D9880",
        "name": "Hearth Stone"
      },
      {
        "num": 25,
        "hex": "#877866",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-stock-cookie-table",
    "title": "Holiday Cookie Decorating",
    "category": "Holiday Baking",
    "difficulty": "Masterpiece",
    "description": "Overhead baking table full of iced sugar cookies and sprinkles.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-stock-cookie-table/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-stock-cookie-table/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-stock-cookie-table/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-stock-cookie-table/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-stock-cookie-table/idmap.png",
    "metaUrl": "/assets/cbn/cbn-stock-cookie-table/meta.json",
    "regionCount": 628,
    "palette": [
      {
        "num": 1,
        "hex": "#9D524C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#3A251F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#713F2D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#6B4E38",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#886040",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#9A6839",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#A98055",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#B57F45",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#B4936D",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#CF9248",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#D09B5B",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#EDE2CA",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#F8EFD7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#61753B",
        "name": "Forest Moss"
      },
      {
        "num": 15,
        "hex": "#7E9361",
        "name": "Mistletoe Sage"
      },
      {
        "num": 16,
        "hex": "#51854D",
        "name": "Forest Moss"
      },
      {
        "num": 17,
        "hex": "#3F6C3F",
        "name": "Evergreen Pine"
      },
      {
        "num": 18,
        "hex": "#6D9B74",
        "name": "Mistletoe Sage"
      },
      {
        "num": 19,
        "hex": "#ABC7B5",
        "name": "Ice Mint"
      },
      {
        "num": 20,
        "hex": "#A5B8C6",
        "name": "Silver Mist"
      },
      {
        "num": 21,
        "hex": "#531B1F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 22,
        "hex": "#993C41",
        "name": "Cinnamon Bark"
      },
      {
        "num": 23,
        "hex": "#E4E3DF",
        "name": "Soft Paper Cream"
      },
      {
        "num": 24,
        "hex": "#AEA4A1",
        "name": "Silver Mist"
      },
      {
        "num": 25,
        "hex": "#87837D",
        "name": "Hearth Stone"
      },
      {
        "num": 26,
        "hex": "#7B6A5E",
        "name": "Hearth Stone"
      },
      {
        "num": 27,
        "hex": "#70795C",
        "name": "Hearth Stone"
      },
      {
        "num": 28,
        "hex": "#454541",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-stock-fall-cafe",
    "title": "Autumn Corner Cafe",
    "category": "2000s Fall",
    "difficulty": "Detailed",
    "description": "Warm autumn window booth with spiced lattes and falling leaves.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-stock-fall-cafe/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-stock-fall-cafe/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-stock-fall-cafe/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-stock-fall-cafe/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-stock-fall-cafe/idmap.png",
    "metaUrl": "/assets/cbn/cbn-stock-fall-cafe/meta.json",
    "regionCount": 364,
    "palette": [
      {
        "num": 1,
        "hex": "#9B4632",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#5A3423",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#865533",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#A2846E",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#A16E44",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#C28448",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#C19366",
        "name": "Warm Honey"
      },
      {
        "num": 8,
        "hex": "#CA7E31",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#CBA780",
        "name": "Candy Pink"
      },
      {
        "num": 10,
        "hex": "#E1CCAB",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#DEC18C",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#F8E6AF",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#665F35",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#92A9B3",
        "name": "Frost Sky"
      },
      {
        "num": 15,
        "hex": "#AFA899",
        "name": "Candy Pink"
      },
      {
        "num": 16,
        "hex": "#94958F",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#7C7B6F",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#5A5149",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-stock-pumpkin-carving",
    "title": "Porch Pumpkin Carving",
    "category": "2000s Halloween",
    "difficulty": "Detailed",
    "description": "Cozy lantern-lit porch with carved jack-o-lanterns and autumn gourds.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-stock-pumpkin-carving/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-stock-pumpkin-carving/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-stock-pumpkin-carving/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-stock-pumpkin-carving/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-stock-pumpkin-carving/idmap.png",
    "metaUrl": "/assets/cbn/cbn-stock-pumpkin-carving/meta.json",
    "regionCount": 364,
    "palette": [
      {
        "num": 1,
        "hex": "#B05639",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#BE551D",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#51321D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#98582B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#635347",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#E57620",
        "name": "Tangerine Glow"
      },
      {
        "num": 7,
        "hex": "#B66F33",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#AF7A49",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#D68F3E",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#DFD2C1",
        "name": "Soft Paper Cream"
      },
      {
        "num": 11,
        "hex": "#E3B574",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#EEA336",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#CBBFAD",
        "name": "Ice Mint"
      },
      {
        "num": 14,
        "hex": "#6D5531",
        "name": "Cinnamon Bark"
      },
      {
        "num": 15,
        "hex": "#EDD097",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#CFBE97",
        "name": "Candy Pink"
      },
      {
        "num": 17,
        "hex": "#EFC357",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#98853E",
        "name": "Spiced Ginger"
      },
      {
        "num": 19,
        "hex": "#50346A",
        "name": "Twilight Navy"
      },
      {
        "num": 20,
        "hex": "#49343D",
        "name": "Charcoal Slate"
      },
      {
        "num": 21,
        "hex": "#AC9F8E",
        "name": "Hearth Stone"
      },
      {
        "num": 22,
        "hex": "#8C7E70",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-flower-peony-bouquet",
    "title": "Blush Peonies & Eucalyptus Vase",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-peony-bouquet/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-peony-bouquet/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-peony-bouquet/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-peony-bouquet/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-peony-bouquet/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-peony-bouquet/meta.json",
    "regionCount": 321,
    "palette": [
      {
        "num": 1,
        "hex": "#F3C1BB",
        "name": "Soft Paper Cream"
      },
      {
        "num": 2,
        "hex": "#D89991",
        "name": "Candy Pink"
      },
      {
        "num": 3,
        "hex": "#D2A59F",
        "name": "Candy Pink"
      },
      {
        "num": 4,
        "hex": "#614540",
        "name": "Charcoal Slate"
      },
      {
        "num": 5,
        "hex": "#B8918A",
        "name": "Candy Pink"
      },
      {
        "num": 6,
        "hex": "#906C65",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#6B4329",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#A1693F",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#B8926E",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#DDA569",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#806444",
        "name": "Cinnamon Bark"
      },
      {
        "num": 12,
        "hex": "#D6B994",
        "name": "Candy Pink"
      },
      {
        "num": 13,
        "hex": "#F5CC8F",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#C7BEAD",
        "name": "Ice Mint"
      },
      {
        "num": 15,
        "hex": "#ECE4D0",
        "name": "Soft Paper Cream"
      },
      {
        "num": 16,
        "hex": "#6E814A",
        "name": "Mistletoe Sage"
      },
      {
        "num": 17,
        "hex": "#3F4830",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#5B6B41",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#96A986",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#8F8778",
        "name": "Hearth Stone"
      },
      {
        "num": 21,
        "hex": "#778369",
        "name": "Mistletoe Sage"
      },
      {
        "num": 22,
        "hex": "#626752",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-spider-mossy-twig",
    "title": "Regal Jumping Spider on Mossy Twig",
    "category": "Critters",
    "difficulty": "Detailed",
    "description": "Critters Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-spider-mossy-twig/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-spider-mossy-twig/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-spider-mossy-twig/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-spider-mossy-twig/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-spider-mossy-twig/idmap.png",
    "metaUrl": "/assets/cbn/cbn-spider-mossy-twig/meta.json",
    "regionCount": 412,
    "palette": [
      {
        "num": 1,
        "hex": "#7D281E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#A14227",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#32190E",
        "name": "Obsidian Ink"
      },
      {
        "num": 4,
        "hex": "#BC5728",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#E56021",
        "name": "Tangerine Glow"
      },
      {
        "num": 6,
        "hex": "#794326",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#AC632D",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#C97D32",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#5F4A32",
        "name": "Charcoal Slate"
      },
      {
        "num": 10,
        "hex": "#1A1712",
        "name": "Obsidian Ink"
      },
      {
        "num": 11,
        "hex": "#C89135",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#E2B867",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#91763F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#C8BFAA",
        "name": "Silver Mist"
      },
      {
        "num": 15,
        "hex": "#2E291C",
        "name": "Obsidian Ink"
      },
      {
        "num": 16,
        "hex": "#A18A3A",
        "name": "Spiced Ginger"
      },
      {
        "num": 17,
        "hex": "#C9BC77",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#797C36",
        "name": "Forest Moss"
      },
      {
        "num": 19,
        "hex": "#6B6F38",
        "name": "Forest Moss"
      },
      {
        "num": 20,
        "hex": "#9DA24A",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 21,
        "hex": "#839D63",
        "name": "Mistletoe Sage"
      },
      {
        "num": 22,
        "hex": "#61895F",
        "name": "Mistletoe Sage"
      },
      {
        "num": 23,
        "hex": "#243A29",
        "name": "Obsidian Ink"
      },
      {
        "num": 24,
        "hex": "#52B38F",
        "name": "Turquoise Gem"
      },
      {
        "num": 25,
        "hex": "#4D8F7B",
        "name": "Mistletoe Sage"
      },
      {
        "num": 26,
        "hex": "#716E61",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-spider-fern-terrarium",
    "title": "Jumping Spider in Fern Terrarium",
    "category": "Critters",
    "difficulty": "Masterpiece",
    "description": "Critters Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-spider-fern-terrarium/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-spider-fern-terrarium/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-spider-fern-terrarium/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-spider-fern-terrarium/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-spider-fern-terrarium/idmap.png",
    "metaUrl": "/assets/cbn/cbn-spider-fern-terrarium/meta.json",
    "regionCount": 573,
    "palette": [
      {
        "num": 1,
        "hex": "#D7AB88",
        "name": "Blossom Rose"
      },
      {
        "num": 2,
        "hex": "#6C5947",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#A18061",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#B8A27B",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 5,
        "hex": "#CABEA4",
        "name": "Peach Whisper"
      },
      {
        "num": 6,
        "hex": "#50493A",
        "name": "Charcoal Slate"
      },
      {
        "num": 7,
        "hex": "#E0CDA1",
        "name": "Peach Whisper"
      },
      {
        "num": 8,
        "hex": "#E6CA87",
        "name": "Peach Whisper"
      },
      {
        "num": 9,
        "hex": "#F2DDA7",
        "name": "Peach Whisper"
      },
      {
        "num": 10,
        "hex": "#F2E6C1",
        "name": "Soft Paper Cream"
      },
      {
        "num": 11,
        "hex": "#C0B973",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 12,
        "hex": "#24220C",
        "name": "Obsidian Ink"
      },
      {
        "num": 13,
        "hex": "#9D9D54",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 14,
        "hex": "#B1B257",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 15,
        "hex": "#CFD471",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#9FAA38",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 17,
        "hex": "#0D0E06",
        "name": "Obsidian Ink"
      },
      {
        "num": 18,
        "hex": "#88963E",
        "name": "Forest Moss"
      },
      {
        "num": 19,
        "hex": "#AFB595",
        "name": "Silver Mist"
      },
      {
        "num": 20,
        "hex": "#424B1F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 21,
        "hex": "#6C7942",
        "name": "Forest Moss"
      },
      {
        "num": 22,
        "hex": "#738733",
        "name": "Forest Moss"
      },
      {
        "num": 23,
        "hex": "#4D5F1E",
        "name": "Evergreen Pine"
      },
      {
        "num": 24,
        "hex": "#5E742B",
        "name": "Forest Moss"
      },
      {
        "num": 25,
        "hex": "#788B5D",
        "name": "Mistletoe Sage"
      },
      {
        "num": 26,
        "hex": "#DEE4DA",
        "name": "Soft Paper Cream"
      },
      {
        "num": 27,
        "hex": "#A8B3AB",
        "name": "Silver Mist"
      },
      {
        "num": 28,
        "hex": "#9F9D8D",
        "name": "Silver Mist"
      },
      {
        "num": 29,
        "hex": "#8F846C",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-spider-dewy-leaf",
    "title": "Jumping Spider & Morning Dewdrops",
    "category": "Critters",
    "difficulty": "Detailed",
    "description": "Critters Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-spider-dewy-leaf/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-spider-dewy-leaf/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-spider-dewy-leaf/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-spider-dewy-leaf/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-spider-dewy-leaf/idmap.png",
    "metaUrl": "/assets/cbn/cbn-spider-dewy-leaf/meta.json",
    "regionCount": 438,
    "palette": [
      {
        "num": 1,
        "hex": "#F18E21",
        "name": "Tangerine Glow"
      },
      {
        "num": 2,
        "hex": "#EFAF59",
        "name": "Warm Honey"
      },
      {
        "num": 3,
        "hex": "#DB9430",
        "name": "Warm Honey"
      },
      {
        "num": 4,
        "hex": "#AB782D",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#C39B60",
        "name": "Warm Honey"
      },
      {
        "num": 6,
        "hex": "#7E5F31",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#F2CB74",
        "name": "Buttercream Gold"
      },
      {
        "num": 8,
        "hex": "#D9B155",
        "name": "Warm Honey"
      },
      {
        "num": 9,
        "hex": "#514930",
        "name": "Charcoal Slate"
      },
      {
        "num": 10,
        "hex": "#F8E3A1",
        "name": "Peach Whisper"
      },
      {
        "num": 11,
        "hex": "#F5E8BD",
        "name": "Soft Paper Cream"
      },
      {
        "num": 12,
        "hex": "#B19C3E",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 13,
        "hex": "#CFCF88",
        "name": "Peach Whisper"
      },
      {
        "num": 14,
        "hex": "#8D943F",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 15,
        "hex": "#6C7A32",
        "name": "Forest Moss"
      },
      {
        "num": 16,
        "hex": "#799823",
        "name": "Forest Moss"
      },
      {
        "num": 17,
        "hex": "#9CBA7B",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 18,
        "hex": "#4F6637",
        "name": "Forest Moss"
      },
      {
        "num": 19,
        "hex": "#56854A",
        "name": "Forest Moss"
      },
      {
        "num": 20,
        "hex": "#2D4B2F",
        "name": "Evergreen Pine"
      },
      {
        "num": 21,
        "hex": "#B9B6AD",
        "name": "Silver Mist"
      },
      {
        "num": 22,
        "hex": "#848584",
        "name": "Hearth Stone"
      },
      {
        "num": 23,
        "hex": "#404143",
        "name": "Charcoal Slate"
      },
      {
        "num": 24,
        "hex": "#1B1B1B",
        "name": "Obsidian Ink"
      }
    ]
  },
  {
    "id": "cbn-flower-sunflowers-bees",
    "title": "Golden Sunflowers & Honeybees",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-sunflowers-bees/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-sunflowers-bees/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-sunflowers-bees/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-sunflowers-bees/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-sunflowers-bees/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-sunflowers-bees/meta.json",
    "regionCount": 443,
    "palette": [
      {
        "num": 1,
        "hex": "#884C31",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#A76B47",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#BD946A",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#765129",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#F9CE9C",
        "name": "Buttercream Gold"
      },
      {
        "num": 6,
        "hex": "#4E3921",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#30261A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 8,
        "hex": "#98692A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#8A785E",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#C18935",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#E6B872",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#D89B39",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#A9987A",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#F0DBB5",
        "name": "Soft Paper Cream"
      },
      {
        "num": 15,
        "hex": "#EAAD3B",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#D4BB89",
        "name": "Candy Pink"
      },
      {
        "num": 17,
        "hex": "#887139",
        "name": "Cinnamon Bark"
      },
      {
        "num": 18,
        "hex": "#938B4D",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#6B7343",
        "name": "Cinnamon Bark"
      },
      {
        "num": 20,
        "hex": "#5C643F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 21,
        "hex": "#404931",
        "name": "Charcoal Slate"
      },
      {
        "num": 22,
        "hex": "#2F3827",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-flower-spring-tulips",
    "title": "Spring Tulips in Terracotta Pots",
    "category": "Flowers",
    "difficulty": "Cozy",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-spring-tulips/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-spring-tulips/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-spring-tulips/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-spring-tulips/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-spring-tulips/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-spring-tulips/meta.json",
    "regionCount": 248,
    "palette": [
      {
        "num": 1,
        "hex": "#734137",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#EB866E",
        "name": "Warm Honey"
      },
      {
        "num": 3,
        "hex": "#DAA681",
        "name": "Blossom Rose"
      },
      {
        "num": 4,
        "hex": "#B69E83",
        "name": "Silver Mist"
      },
      {
        "num": 5,
        "hex": "#D3B780",
        "name": "Peach Whisper"
      },
      {
        "num": 6,
        "hex": "#EBD9B1",
        "name": "Peach Whisper"
      },
      {
        "num": 7,
        "hex": "#A08A50",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#F7E075",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#F5F4CE",
        "name": "Soft Paper Cream"
      },
      {
        "num": 10,
        "hex": "#C2CD92",
        "name": "Peach Whisper"
      },
      {
        "num": 11,
        "hex": "#9EAC80",
        "name": "Mistletoe Sage"
      },
      {
        "num": 12,
        "hex": "#6F7E5A",
        "name": "Hearth Stone"
      },
      {
        "num": 13,
        "hex": "#D4AACB",
        "name": "Blossom Rose"
      },
      {
        "num": 14,
        "hex": "#5C4354",
        "name": "Charcoal Slate"
      },
      {
        "num": 15,
        "hex": "#8A9096",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#93816E",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#5D5247",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#313225",
        "name": "Obsidian Ink"
      }
    ]
  },
  {
    "id": "cbn-flower-cherry-blossom-bird",
    "title": "Cherry Blossom & Songbird",
    "category": "Flowers",
    "difficulty": "Masterpiece",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-cherry-blossom-bird/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-cherry-blossom-bird/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-cherry-blossom-bird/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-cherry-blossom-bird/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-cherry-blossom-bird/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-cherry-blossom-bird/meta.json",
    "regionCount": 568,
    "palette": [
      {
        "num": 1,
        "hex": "#FCBD9A",
        "name": "Peach Whisper"
      },
      {
        "num": 2,
        "hex": "#947564",
        "name": "Hearth Stone"
      },
      {
        "num": 3,
        "hex": "#F1C3A7",
        "name": "Peach Whisper"
      },
      {
        "num": 4,
        "hex": "#756256",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#C6BE99",
        "name": "Silver Mist"
      },
      {
        "num": 6,
        "hex": "#A5C072",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 7,
        "hex": "#93AC69",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 8,
        "hex": "#7A9059",
        "name": "Mistletoe Sage"
      },
      {
        "num": 9,
        "hex": "#4B5C35",
        "name": "Charcoal Slate"
      },
      {
        "num": 10,
        "hex": "#667D56",
        "name": "Forest Moss"
      },
      {
        "num": 11,
        "hex": "#CAF4EE",
        "name": "Snowflake White"
      },
      {
        "num": 12,
        "hex": "#A9E5DE",
        "name": "Ice Mint"
      },
      {
        "num": 13,
        "hex": "#97BDCF",
        "name": "Ice Mint"
      },
      {
        "num": 14,
        "hex": "#6D90A2",
        "name": "Periwinkle Bloom"
      },
      {
        "num": 15,
        "hex": "#F1BABF",
        "name": "Peach Whisper"
      },
      {
        "num": 16,
        "hex": "#F8CDD1",
        "name": "Soft Paper Cream"
      },
      {
        "num": 17,
        "hex": "#E0B6BA",
        "name": "Peach Whisper"
      },
      {
        "num": 18,
        "hex": "#C9A0A3",
        "name": "Blossom Rose"
      },
      {
        "num": 19,
        "hex": "#A67E81",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#60544A",
        "name": "Charcoal Slate"
      },
      {
        "num": 21,
        "hex": "#4B433C",
        "name": "Charcoal Slate"
      },
      {
        "num": 22,
        "hex": "#353633",
        "name": "Espresso Cocoa"
      },
      {
        "num": 23,
        "hex": "#242321",
        "name": "Obsidian Ink"
      },
      {
        "num": 24,
        "hex": "#0F1111",
        "name": "Obsidian Ink"
      }
    ]
  },
  {
    "id": "cbn-flower-lavender-basket",
    "title": "French Lavender Harvest Basket",
    "category": "Flowers",
    "difficulty": "Cozy",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-lavender-basket/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-lavender-basket/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-lavender-basket/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-lavender-basket/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-lavender-basket/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-lavender-basket/meta.json",
    "regionCount": 257,
    "palette": [
      {
        "num": 1,
        "hex": "#382319",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#6E513B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#8C6544",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#4F3B2A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#A28E7B",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#AF855A",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#87755F",
        "name": "Hearth Stone"
      },
      {
        "num": 8,
        "hex": "#DCCBAA",
        "name": "Candy Pink"
      },
      {
        "num": 9,
        "hex": "#E6C464",
        "name": "Buttercream Gold"
      },
      {
        "num": 10,
        "hex": "#5A543B",
        "name": "Charcoal Slate"
      },
      {
        "num": 11,
        "hex": "#B6B17D",
        "name": "Candy Pink"
      },
      {
        "num": 12,
        "hex": "#967F8A",
        "name": "Hearth Stone"
      },
      {
        "num": 13,
        "hex": "#78666C",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#5D4C60",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-flower-sunset-dahlias",
    "title": "Sunset Dahlias & Zinnia Blooms",
    "category": "Flowers",
    "difficulty": "Masterpiece",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-sunset-dahlias/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-sunset-dahlias/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-sunset-dahlias/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-sunset-dahlias/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-sunset-dahlias/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-sunset-dahlias/meta.json",
    "regionCount": 506,
    "palette": [
      {
        "num": 1,
        "hex": "#3E1411",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#D45E49",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#F16A4A",
        "name": "Tangerine Glow"
      },
      {
        "num": 4,
        "hex": "#AE472C",
        "name": "Holly Crimson"
      },
      {
        "num": 5,
        "hex": "#CA4C29",
        "name": "Holly Crimson"
      },
      {
        "num": 6,
        "hex": "#F1835E",
        "name": "Warm Honey"
      },
      {
        "num": 7,
        "hex": "#6C4B3D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#8E451F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#B26F47",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#E47531",
        "name": "Tangerine Glow"
      },
      {
        "num": 11,
        "hex": "#B25E24",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#3A2A1E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 13,
        "hex": "#8F694F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#CC8F60",
        "name": "Warm Honey"
      },
      {
        "num": 15,
        "hex": "#EBB681",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#DC8C32",
        "name": "Warm Honey"
      },
      {
        "num": 17,
        "hex": "#5E5D43",
        "name": "Cinnamon Bark"
      },
      {
        "num": 18,
        "hex": "#3A5B2E",
        "name": "Evergreen Pine"
      },
      {
        "num": 19,
        "hex": "#2F4A28",
        "name": "Evergreen Pine"
      },
      {
        "num": 20,
        "hex": "#223724",
        "name": "Espresso Cocoa"
      },
      {
        "num": 21,
        "hex": "#952853",
        "name": "Holly Crimson"
      },
      {
        "num": 22,
        "hex": "#D64973",
        "name": "Holly Crimson"
      },
      {
        "num": 23,
        "hex": "#B63458",
        "name": "Holly Crimson"
      },
      {
        "num": 24,
        "hex": "#7D2339",
        "name": "Cinnamon Bark"
      },
      {
        "num": 25,
        "hex": "#BD4448",
        "name": "Holly Crimson"
      },
      {
        "num": 26,
        "hex": "#DE4D50",
        "name": "Tangerine Glow"
      }
    ]
  },
  {
    "id": "cbn-flower-koi-lotus-pond",
    "title": "Tranquil Koi & Lotus Pond",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-koi-lotus-pond/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-koi-lotus-pond/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-koi-lotus-pond/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-koi-lotus-pond/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-koi-lotus-pond/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-koi-lotus-pond/meta.json",
    "regionCount": 343,
    "palette": [
      {
        "num": 1,
        "hex": "#924129",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#D65B2C",
        "name": "Ladybug Scarlet"
      },
      {
        "num": 3,
        "hex": "#EF6731",
        "name": "Tangerine Glow"
      },
      {
        "num": 4,
        "hex": "#B56840",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#84553B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#413229",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#DA7C44",
        "name": "Tangerine Glow"
      },
      {
        "num": 8,
        "hex": "#CA8E66",
        "name": "Warm Honey"
      },
      {
        "num": 9,
        "hex": "#E8955C",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#E1B99E",
        "name": "Peach Whisper"
      },
      {
        "num": 11,
        "hex": "#997B67",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#F5D5B4",
        "name": "Peach Whisper"
      },
      {
        "num": 13,
        "hex": "#13100C",
        "name": "Obsidian Ink"
      },
      {
        "num": 14,
        "hex": "#6E9445",
        "name": "Forest Moss"
      },
      {
        "num": 15,
        "hex": "#5C8743",
        "name": "Forest Moss"
      },
      {
        "num": 16,
        "hex": "#4C7740",
        "name": "Forest Moss"
      },
      {
        "num": 17,
        "hex": "#264020",
        "name": "Obsidian Ink"
      },
      {
        "num": 18,
        "hex": "#58A196",
        "name": "Turquoise Gem"
      },
      {
        "num": 19,
        "hex": "#236E68",
        "name": "Twilight Navy"
      },
      {
        "num": 20,
        "hex": "#184E4B",
        "name": "Evergreen Pine"
      },
      {
        "num": 21,
        "hex": "#6E4345",
        "name": "Cinnamon Bark"
      },
      {
        "num": 22,
        "hex": "#E9A4A6",
        "name": "Blossom Rose"
      },
      {
        "num": 23,
        "hex": "#A77576",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-cat-rainy-window",
    "title": "Tabby Cat at Rainy Window",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-rainy-window/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-rainy-window/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-rainy-window/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-rainy-window/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-rainy-window/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-rainy-window/meta.json",
    "regionCount": 190,
    "palette": [
      {
        "num": 1,
        "hex": "#6C5249",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#231916",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#593628",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#8C5635",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#886B58",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#C88855",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#BC9470",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#ECBF86",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#F3E6B2",
        "name": "Soft Paper Cream"
      },
      {
        "num": 10,
        "hex": "#796F46",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#343525",
        "name": "Espresso Cocoa"
      },
      {
        "num": 12,
        "hex": "#545E41",
        "name": "Charcoal Slate"
      },
      {
        "num": 13,
        "hex": "#34637F",
        "name": "Twilight Navy"
      },
      {
        "num": 14,
        "hex": "#4D88B3",
        "name": "Frost Sky"
      },
      {
        "num": 15,
        "hex": "#63A8DA",
        "name": "Frost Sky"
      },
      {
        "num": 16,
        "hex": "#ACA39D",
        "name": "Candy Pink"
      },
      {
        "num": 17,
        "hex": "#787D82",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#3D3735",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-cat-book-stack",
    "title": "Calico Cat Napping on Books",
    "category": "Cats",
    "difficulty": "Detailed",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-book-stack/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-book-stack/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-book-stack/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-book-stack/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-book-stack/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-book-stack/meta.json",
    "regionCount": 364,
    "palette": [
      {
        "num": 1,
        "hex": "#74362D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#A95233",
        "name": "Holly Crimson"
      },
      {
        "num": 3,
        "hex": "#1A100C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#3D2B1C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#A0693A",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#7E5832",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#CB8A43",
        "name": "Warm Honey"
      },
      {
        "num": 8,
        "hex": "#B39370",
        "name": "Hearth Stone"
      },
      {
        "num": 9,
        "hex": "#5F472B",
        "name": "Espresso Cocoa"
      },
      {
        "num": 10,
        "hex": "#8F7653",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#D5AB71",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#E9D7B6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#F8CA75",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#B3A98F",
        "name": "Candy Pink"
      },
      {
        "num": 15,
        "hex": "#8D8B5F",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#6C6E30",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#414225",
        "name": "Espresso Cocoa"
      },
      {
        "num": 18,
        "hex": "#585C30",
        "name": "Charcoal Slate"
      },
      {
        "num": 19,
        "hex": "#D4E1CB",
        "name": "Soft Paper Cream"
      },
      {
        "num": 20,
        "hex": "#525E4E",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-cat-yarn-basket",
    "title": "Playful Kittens in Yarn Basket",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-yarn-basket/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-yarn-basket/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-yarn-basket/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-yarn-basket/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-yarn-basket/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-yarn-basket/meta.json",
    "regionCount": 267,
    "palette": [
      {
        "num": 1,
        "hex": "#AF4F47",
        "name": "Holly Crimson"
      },
      {
        "num": 2,
        "hex": "#4C2722",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#1A0F0C",
        "name": "Obsidian Ink"
      },
      {
        "num": 4,
        "hex": "#331E16",
        "name": "Obsidian Ink"
      },
      {
        "num": 5,
        "hex": "#9C7666",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#724632",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#88583B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#9C6D4D",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#CB884C",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#B58356",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#C89D74",
        "name": "Blossom Rose"
      },
      {
        "num": 12,
        "hex": "#EECFA0",
        "name": "Peach Whisper"
      },
      {
        "num": 13,
        "hex": "#55553C",
        "name": "Charcoal Slate"
      },
      {
        "num": 14,
        "hex": "#7C7D58",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#8587A7",
        "name": "Periwinkle Bloom"
      },
      {
        "num": 16,
        "hex": "#783032",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#9F8F88",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#52526B",
        "name": "Twilight Navy"
      }
    ]
  },
  {
    "id": "cbn-cat-ramen-chef",
    "title": "Tuxedo Cat Ramen Chef",
    "category": "Cats",
    "difficulty": "Masterpiece",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-ramen-chef/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-ramen-chef/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-ramen-chef/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-ramen-chef/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-ramen-chef/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-ramen-chef/meta.json",
    "regionCount": 225,
    "palette": [
      {
        "num": 1,
        "hex": "#EC8986",
        "name": "Candy Pink"
      },
      {
        "num": 2,
        "hex": "#C5482A",
        "name": "Holly Crimson"
      },
      {
        "num": 3,
        "hex": "#462015",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#642E1C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#E96738",
        "name": "Tangerine Glow"
      },
      {
        "num": 6,
        "hex": "#85452A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#633F30",
        "name": "Espresso Cocoa"
      },
      {
        "num": 8,
        "hex": "#89604F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#A3522A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#CD9E86",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#332821",
        "name": "Espresso Cocoa"
      },
      {
        "num": 12,
        "hex": "#B67C5A",
        "name": "Spiced Ginger"
      },
      {
        "num": 13,
        "hex": "#C26F3B",
        "name": "Spiced Ginger"
      },
      {
        "num": 14,
        "hex": "#EA8C3F",
        "name": "Warm Honey"
      },
      {
        "num": 15,
        "hex": "#CE9461",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#E3C4A7",
        "name": "Candy Pink"
      },
      {
        "num": 17,
        "hex": "#DFB175",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#F7EDD8",
        "name": "Soft Paper Cream"
      },
      {
        "num": 19,
        "hex": "#857D44",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-cat-woven-rug",
    "title": "Ginger Cat on Woven Rug",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-woven-rug/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-woven-rug/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-woven-rug/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-woven-rug/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-woven-rug/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-woven-rug/meta.json",
    "regionCount": 325,
    "palette": [
      {
        "num": 1,
        "hex": "#83452D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#A45930",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#CF743C",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#62402A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#AF6B36",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#926B4A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#3B2919",
        "name": "Espresso Cocoa"
      },
      {
        "num": 8,
        "hex": "#B6946F",
        "name": "Hearth Stone"
      },
      {
        "num": 9,
        "hex": "#B78243",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#6B5C4A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#E5A952",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#E9CB94",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#ECCB62",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#4B4922",
        "name": "Espresso Cocoa"
      },
      {
        "num": 15,
        "hex": "#888739",
        "name": "Cinnamon Bark"
      },
      {
        "num": 16,
        "hex": "#67672C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#9B9D42",
        "name": "Spiced Ginger"
      }
    ]
  },
  {
    "id": "cbn-home-reading-nook",
    "title": "Sunlit Bay-Window Reading Nook",
    "category": "Home Layouts",
    "difficulty": "Detailed",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-reading-nook/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-reading-nook/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-reading-nook/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-reading-nook/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-reading-nook/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-reading-nook/meta.json",
    "regionCount": 359,
    "palette": [
      {
        "num": 1,
        "hex": "#AF693F",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#744C30",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#8C6543",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#BA8D5B",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#897258",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#A58C6D",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#5C4C32",
        "name": "Charcoal Slate"
      },
      {
        "num": 8,
        "hex": "#946C2C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#BB8D40",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#C5B08D",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#E4B95C",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#E6DFB8",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#696748",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#F9F8DF",
        "name": "Soft Paper Cream"
      },
      {
        "num": 15,
        "hex": "#A3A576",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#C5C88C",
        "name": "Buttercream Gold"
      },
      {
        "num": 17,
        "hex": "#9DA461",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#707B3E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#859744",
        "name": "Mistletoe Sage"
      },
      {
        "num": 20,
        "hex": "#8A967F",
        "name": "Hearth Stone"
      },
      {
        "num": 21,
        "hex": "#677062",
        "name": "Hearth Stone"
      },
      {
        "num": 22,
        "hex": "#484042",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-home-japandi-kitchen",
    "title": "Warm Japandi Timber Kitchen",
    "category": "Home Layouts",
    "difficulty": "Detailed",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-japandi-kitchen/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-japandi-kitchen/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-japandi-kitchen/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-japandi-kitchen/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-japandi-kitchen/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-japandi-kitchen/meta.json",
    "regionCount": 246,
    "palette": [
      {
        "num": 1,
        "hex": "#432F22",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#5A4331",
        "name": "Charcoal Slate"
      },
      {
        "num": 3,
        "hex": "#98724F",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#AF9170",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#C09A72",
        "name": "Warm Honey"
      },
      {
        "num": 6,
        "hex": "#8F7B64",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#BCA68B",
        "name": "Candy Pink"
      },
      {
        "num": 8,
        "hex": "#E9CCA3",
        "name": "Candy Pink"
      },
      {
        "num": 9,
        "hex": "#D7C5AD",
        "name": "Candy Pink"
      },
      {
        "num": 10,
        "hex": "#655B49",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#EFE8D3",
        "name": "Soft Paper Cream"
      },
      {
        "num": 12,
        "hex": "#FDFACE",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#B4B494",
        "name": "Candy Pink"
      },
      {
        "num": 14,
        "hex": "#A7A391",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#969576",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-home-aframe-loft",
    "title": "Cozy A-Frame Timber Loft",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-aframe-loft/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-aframe-loft/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-aframe-loft/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-aframe-loft/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-aframe-loft/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-aframe-loft/meta.json",
    "regionCount": 323,
    "palette": [
      {
        "num": 1,
        "hex": "#1A0B08",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#4B261B",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#6C3922",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#895D4A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#914F2B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#A85C2E",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#C16D34",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#AB805D",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#F38C36",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#9E6B3E",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#F0A743",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#41391D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 13,
        "hex": "#1B1E26",
        "name": "Espresso Cocoa"
      },
      {
        "num": 14,
        "hex": "#34384A",
        "name": "Charcoal Slate"
      },
      {
        "num": 15,
        "hex": "#7C7B94",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#616383",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#7B6768",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#655558",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#4F5061",
        "name": "Twilight Navy"
      }
    ]
  },
  {
    "id": "cbn-home-greenhouse-studio",
    "title": "Glass Greenhouse Art Studio",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-greenhouse-studio/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-greenhouse-studio/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-greenhouse-studio/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-greenhouse-studio/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-greenhouse-studio/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-greenhouse-studio/meta.json",
    "regionCount": 514,
    "palette": [
      {
        "num": 1,
        "hex": "#6E3523",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#924D30",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#AC6339",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#6C462D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#906A4E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#D5A470",
        "name": "Warm Honey"
      },
      {
        "num": 7,
        "hex": "#F2D18A",
        "name": "Buttercream Gold"
      },
      {
        "num": 8,
        "hex": "#6C5F40",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#99875C",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#B3A069",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#CFBB7F",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#575039",
        "name": "Charcoal Slate"
      },
      {
        "num": 13,
        "hex": "#FBEEB4",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#CFC8A4",
        "name": "Ice Mint"
      },
      {
        "num": 15,
        "hex": "#F7F2C9",
        "name": "Soft Paper Cream"
      },
      {
        "num": 16,
        "hex": "#948D74",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#3F3D30",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#2C2F26",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-home-boho-living-room",
    "title": "Boho Living Room & Macrame",
    "category": "Home Layouts",
    "difficulty": "Detailed",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-boho-living-room/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-boho-living-room/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-boho-living-room/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-boho-living-room/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-boho-living-room/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-boho-living-room/meta.json",
    "regionCount": 359,
    "palette": [
      {
        "num": 1,
        "hex": "#9F4526",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#833D22",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#4F2D1E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#B75A28",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#7F4E2F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#9D6E51",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#805B44",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#B37145",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#67442D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#B88D6D",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#9D673E",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#CB8B56",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#C89D6E",
        "name": "Warm Honey"
      },
      {
        "num": 14,
        "hex": "#F8C784",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#221B0F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 16,
        "hex": "#FBDA96",
        "name": "Buttercream Gold"
      },
      {
        "num": 17,
        "hex": "#FAE4B3",
        "name": "Soft Paper Cream"
      },
      {
        "num": 18,
        "hex": "#A69537",
        "name": "Spiced Ginger"
      },
      {
        "num": 19,
        "hex": "#65602B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 20,
        "hex": "#7D7627",
        "name": "Cinnamon Bark"
      },
      {
        "num": 21,
        "hex": "#343215",
        "name": "Espresso Cocoa"
      },
      {
        "num": 22,
        "hex": "#44431B",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-home-isometric-bedroom",
    "title": "Isometric Dream Loft Bedroom",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-isometric-bedroom/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-isometric-bedroom/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-isometric-bedroom/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-isometric-bedroom/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-isometric-bedroom/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-isometric-bedroom/meta.json",
    "regionCount": 562,
    "palette": [
      {
        "num": 1,
        "hex": "#A65545",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#0F0A07",
        "name": "Obsidian Ink"
      },
      {
        "num": 3,
        "hex": "#2E221B",
        "name": "Obsidian Ink"
      },
      {
        "num": 4,
        "hex": "#483428",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#704E37",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#946742",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#C07E46",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#E9A357",
        "name": "Warm Honey"
      },
      {
        "num": 9,
        "hex": "#BB8E5A",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#615343",
        "name": "Charcoal Slate"
      },
      {
        "num": 11,
        "hex": "#B99C76",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 12,
        "hex": "#DBC9B0",
        "name": "Peach Whisper"
      },
      {
        "num": 13,
        "hex": "#806D4E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#DABE90",
        "name": "Peach Whisper"
      },
      {
        "num": 15,
        "hex": "#DFBF70",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#F5E49D",
        "name": "Peach Whisper"
      },
      {
        "num": 17,
        "hex": "#F2DB67",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#9D976D",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#BCB690",
        "name": "Silver Mist"
      },
      {
        "num": 20,
        "hex": "#817D5F",
        "name": "Hearth Stone"
      },
      {
        "num": 21,
        "hex": "#646938",
        "name": "Forest Moss"
      },
      {
        "num": 22,
        "hex": "#848B4A",
        "name": "Forest Moss"
      },
      {
        "num": 23,
        "hex": "#29313F",
        "name": "Obsidian Ink"
      },
      {
        "num": 24,
        "hex": "#FFFFFF",
        "name": "Snowflake White"
      },
      {
        "num": 25,
        "hex": "#A08D7F",
        "name": "Hearth Stone"
      },
      {
        "num": 26,
        "hex": "#6A6755",
        "name": "Forest Moss"
      },
      {
        "num": 27,
        "hex": "#4D5049",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-flower-blue-hydrangea-windowbox",
    "title": "Blue Hydrangea Windowbox",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-blue-hydrangea-windowbox/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-blue-hydrangea-windowbox/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-blue-hydrangea-windowbox/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-blue-hydrangea-windowbox/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-blue-hydrangea-windowbox/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-blue-hydrangea-windowbox/meta.json",
    "regionCount": 481,
    "palette": [
      {
        "num": 1,
        "hex": "#655543",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#9C815F",
        "name": "Hearth Stone"
      },
      {
        "num": 3,
        "hex": "#CDAE85",
        "name": "Candy Pink"
      },
      {
        "num": 4,
        "hex": "#E8E0C6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 5,
        "hex": "#D2C993",
        "name": "Candy Pink"
      },
      {
        "num": 6,
        "hex": "#6E7854",
        "name": "Mistletoe Sage"
      },
      {
        "num": 7,
        "hex": "#9CA682",
        "name": "Hearth Stone"
      },
      {
        "num": 8,
        "hex": "#88A04E",
        "name": "Mistletoe Sage"
      },
      {
        "num": 9,
        "hex": "#45572E",
        "name": "Charcoal Slate"
      },
      {
        "num": 10,
        "hex": "#5C7A38",
        "name": "Evergreen Pine"
      },
      {
        "num": 11,
        "hex": "#273A20",
        "name": "Espresso Cocoa"
      },
      {
        "num": 12,
        "hex": "#A2C3D3",
        "name": "Ice Mint"
      },
      {
        "num": 13,
        "hex": "#86A5C0",
        "name": "Frost Sky"
      },
      {
        "num": 14,
        "hex": "#6888A8",
        "name": "Frost Sky"
      },
      {
        "num": 15,
        "hex": "#303A54",
        "name": "Charcoal Slate"
      },
      {
        "num": 16,
        "hex": "#5F6E9D",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#8C96CB",
        "name": "Frost Sky"
      },
      {
        "num": 18,
        "hex": "#6F7AB9",
        "name": "Frost Sky"
      },
      {
        "num": 19,
        "hex": "#8E8C84",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#5F707F",
        "name": "Hearth Stone"
      },
      {
        "num": 21,
        "hex": "#3E4F52",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-flower-wildflower-meadow",
    "title": "Wildflower Meadow & Poppies",
    "category": "Flowers",
    "difficulty": "Masterpiece",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-wildflower-meadow/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-wildflower-meadow/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-wildflower-meadow/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-wildflower-meadow/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-wildflower-meadow/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-wildflower-meadow/meta.json",
    "regionCount": 533,
    "palette": [
      {
        "num": 1,
        "hex": "#AB362C",
        "name": "Holly Crimson"
      },
      {
        "num": 2,
        "hex": "#391612",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#6E241B",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#CA4331",
        "name": "Ladybug Scarlet"
      },
      {
        "num": 5,
        "hex": "#C95841",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#DE5A3C",
        "name": "Tangerine Glow"
      },
      {
        "num": 7,
        "hex": "#E36D47",
        "name": "Tangerine Glow"
      },
      {
        "num": 8,
        "hex": "#6E3C27",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#C28465",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#DCA986",
        "name": "Blossom Rose"
      },
      {
        "num": 11,
        "hex": "#211A12",
        "name": "Obsidian Ink"
      },
      {
        "num": 12,
        "hex": "#DBBE97",
        "name": "Peach Whisper"
      },
      {
        "num": 13,
        "hex": "#59462A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 14,
        "hex": "#DBAD39",
        "name": "Warm Honey"
      },
      {
        "num": 15,
        "hex": "#EDC757",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#F0E3A1",
        "name": "Peach Whisper"
      },
      {
        "num": 17,
        "hex": "#C4BF89",
        "name": "Peach Whisper"
      },
      {
        "num": 18,
        "hex": "#F0EEDA",
        "name": "Soft Paper Cream"
      },
      {
        "num": 19,
        "hex": "#8C894C",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#75764A",
        "name": "Forest Moss"
      },
      {
        "num": 21,
        "hex": "#59613D",
        "name": "Charcoal Slate"
      },
      {
        "num": 22,
        "hex": "#D3EBEA",
        "name": "Snowflake White"
      },
      {
        "num": 23,
        "hex": "#C1E1EB",
        "name": "Ice Mint"
      },
      {
        "num": 24,
        "hex": "#D8D5CC",
        "name": "Soft Paper Cream"
      },
      {
        "num": 25,
        "hex": "#A8A195",
        "name": "Silver Mist"
      },
      {
        "num": 26,
        "hex": "#4E4E46",
        "name": "Charcoal Slate"
      },
      {
        "num": 27,
        "hex": "#303F2F",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-flower-potted-orchids",
    "title": "Potted Phalaenopsis Orchids",
    "category": "Flowers",
    "difficulty": "Cozy",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-potted-orchids/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-potted-orchids/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-potted-orchids/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-potted-orchids/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-potted-orchids/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-potted-orchids/meta.json",
    "regionCount": 213,
    "palette": [
      {
        "num": 1,
        "hex": "#D5BBAE",
        "name": "Peach Whisper"
      },
      {
        "num": 2,
        "hex": "#4F3526",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#E4DED8",
        "name": "Soft Paper Cream"
      },
      {
        "num": 4,
        "hex": "#8E6542",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#AB845C",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#C8A16F",
        "name": "Warm Honey"
      },
      {
        "num": 7,
        "hex": "#F8F0DF",
        "name": "Soft Paper Cream"
      },
      {
        "num": 8,
        "hex": "#222019",
        "name": "Obsidian Ink"
      },
      {
        "num": 9,
        "hex": "#4B4936",
        "name": "Charcoal Slate"
      },
      {
        "num": 10,
        "hex": "#ADAF8B",
        "name": "Silver Mist"
      },
      {
        "num": 11,
        "hex": "#748445",
        "name": "Forest Moss"
      },
      {
        "num": 12,
        "hex": "#506938",
        "name": "Forest Moss"
      },
      {
        "num": 13,
        "hex": "#96526F",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#79575D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 15,
        "hex": "#88957B",
        "name": "Mistletoe Sage"
      },
      {
        "num": 16,
        "hex": "#6C7259",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-flower-hibiscus-monstera",
    "title": "Coral Hibiscus & Monstera",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-hibiscus-monstera/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-hibiscus-monstera/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-hibiscus-monstera/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-hibiscus-monstera/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-hibiscus-monstera/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-hibiscus-monstera/meta.json",
    "regionCount": 365,
    "palette": [
      {
        "num": 1,
        "hex": "#B74934",
        "name": "Holly Crimson"
      },
      {
        "num": 2,
        "hex": "#E46446",
        "name": "Tangerine Glow"
      },
      {
        "num": 3,
        "hex": "#853A26",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#E0764C",
        "name": "Tangerine Glow"
      },
      {
        "num": 5,
        "hex": "#703F28",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#EE8348",
        "name": "Warm Honey"
      },
      {
        "num": 7,
        "hex": "#331F10",
        "name": "Espresso Cocoa"
      },
      {
        "num": 8,
        "hex": "#C88737",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#FCC26B",
        "name": "Buttercream Gold"
      },
      {
        "num": 10,
        "hex": "#CCBC6E",
        "name": "Buttercream Gold"
      },
      {
        "num": 11,
        "hex": "#4A4728",
        "name": "Espresso Cocoa"
      },
      {
        "num": 12,
        "hex": "#9B995A",
        "name": "Hearth Stone"
      },
      {
        "num": 13,
        "hex": "#BFC047",
        "name": "Warm Honey"
      },
      {
        "num": 14,
        "hex": "#6F713E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 15,
        "hex": "#94A844",
        "name": "Mistletoe Sage"
      },
      {
        "num": 16,
        "hex": "#9CC95B",
        "name": "Mistletoe Sage"
      },
      {
        "num": 17,
        "hex": "#658836",
        "name": "Mistletoe Sage"
      },
      {
        "num": 18,
        "hex": "#73AC54",
        "name": "Mistletoe Sage"
      },
      {
        "num": 19,
        "hex": "#3E6A31",
        "name": "Evergreen Pine"
      },
      {
        "num": 20,
        "hex": "#35552F",
        "name": "Evergreen Pine"
      },
      {
        "num": 21,
        "hex": "#192718",
        "name": "Espresso Cocoa"
      },
      {
        "num": 22,
        "hex": "#358943",
        "name": "Evergreen Pine"
      },
      {
        "num": 23,
        "hex": "#234028",
        "name": "Charcoal Slate"
      },
      {
        "num": 24,
        "hex": "#297B41",
        "name": "Evergreen Pine"
      }
    ]
  },
  {
    "id": "cbn-flower-copper-daffodils",
    "title": "Copper Watering Can & Daffodils",
    "category": "Flowers",
    "difficulty": "Cozy",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-copper-daffodils/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-copper-daffodils/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-copper-daffodils/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-copper-daffodils/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-copper-daffodils/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-copper-daffodils/meta.json",
    "regionCount": 249,
    "palette": [
      {
        "num": 1,
        "hex": "#170B07",
        "name": "Obsidian Ink"
      },
      {
        "num": 2,
        "hex": "#764328",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#9E5934",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#543C28",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#D59159",
        "name": "Warm Honey"
      },
      {
        "num": 6,
        "hex": "#896645",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#B99165",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#C27E2B",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#E7A73B",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#EEBE51",
        "name": "Sunflower Ochre"
      },
      {
        "num": 11,
        "hex": "#CFCE7E",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#F1F3D5",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#9FAA5A",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 14,
        "hex": "#899654",
        "name": "Mistletoe Sage"
      },
      {
        "num": 15,
        "hex": "#353C22",
        "name": "Espresso Cocoa"
      },
      {
        "num": 16,
        "hex": "#66753C",
        "name": "Forest Moss"
      },
      {
        "num": 17,
        "hex": "#535E34",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#918C7D",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-flower-marigold-arch",
    "title": "Marigold & Chamomile Arch",
    "category": "Flowers",
    "difficulty": "Masterpiece",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-marigold-arch/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-marigold-arch/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-marigold-arch/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-marigold-arch/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-marigold-arch/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-marigold-arch/meta.json",
    "regionCount": 466,
    "palette": [
      {
        "num": 1,
        "hex": "#AC6A22",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#9D7341",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#C07C25",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#C89751",
        "name": "Warm Honey"
      },
      {
        "num": 5,
        "hex": "#64563D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#966D26",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#CF9C3B",
        "name": "Warm Honey"
      },
      {
        "num": 8,
        "hex": "#C0AA7E",
        "name": "Candy Pink"
      },
      {
        "num": 9,
        "hex": "#E1CEA8",
        "name": "Candy Pink"
      },
      {
        "num": 10,
        "hex": "#887856",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#D7B264",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#F5D17E",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#A18B53",
        "name": "Spiced Ginger"
      },
      {
        "num": 14,
        "hex": "#A68D38",
        "name": "Spiced Ginger"
      },
      {
        "num": 15,
        "hex": "#CAB043",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#84732E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#FBE997",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#716933",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#252411",
        "name": "Espresso Cocoa"
      },
      {
        "num": 20,
        "hex": "#535627",
        "name": "Charcoal Slate"
      },
      {
        "num": 21,
        "hex": "#40441F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 22,
        "hex": "#2D3619",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-flower-waterlily-frog",
    "title": "Water Lily Pad & Tiny Frog",
    "category": "Flowers",
    "difficulty": "Cozy",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-waterlily-frog/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-waterlily-frog/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-waterlily-frog/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-waterlily-frog/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-waterlily-frog/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-waterlily-frog/meta.json",
    "regionCount": 227,
    "palette": [
      {
        "num": 1,
        "hex": "#EA9B97",
        "name": "Blossom Rose"
      },
      {
        "num": 2,
        "hex": "#402A26",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#B2806F",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#895136",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#F2CEAB",
        "name": "Peach Whisper"
      },
      {
        "num": 6,
        "hex": "#D1E181",
        "name": "Buttercream Gold"
      },
      {
        "num": 7,
        "hex": "#90C148",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 8,
        "hex": "#609040",
        "name": "Forest Moss"
      },
      {
        "num": 9,
        "hex": "#447940",
        "name": "Forest Moss"
      },
      {
        "num": 10,
        "hex": "#0C1A0D",
        "name": "Obsidian Ink"
      },
      {
        "num": 11,
        "hex": "#305034",
        "name": "Evergreen Pine"
      },
      {
        "num": 12,
        "hex": "#2DA04D",
        "name": "Forest Moss"
      },
      {
        "num": 13,
        "hex": "#268C47",
        "name": "Evergreen Pine"
      },
      {
        "num": 14,
        "hex": "#5EB7A7",
        "name": "Turquoise Gem"
      },
      {
        "num": 15,
        "hex": "#317E78",
        "name": "Twilight Navy"
      },
      {
        "num": 16,
        "hex": "#C0EDF0",
        "name": "Snowflake White"
      }
    ]
  },
  {
    "id": "cbn-flower-cosmos-monarchs",
    "title": "Pink Cosmos & Monarchs",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-cosmos-monarchs/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-cosmos-monarchs/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-cosmos-monarchs/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-cosmos-monarchs/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-cosmos-monarchs/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-cosmos-monarchs/meta.json",
    "regionCount": 359,
    "palette": [
      {
        "num": 1,
        "hex": "#A66765",
        "name": "Hearth Stone"
      },
      {
        "num": 2,
        "hex": "#E8CBC8",
        "name": "Soft Paper Cream"
      },
      {
        "num": 3,
        "hex": "#BF5C1B",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#814E2C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#48301D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#B38965",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#BA8948",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#ECBA4C",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#D6C492",
        "name": "Candy Pink"
      },
      {
        "num": 10,
        "hex": "#A3A476",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#939652",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#777D43",
        "name": "Cinnamon Bark"
      },
      {
        "num": 13,
        "hex": "#515E33",
        "name": "Charcoal Slate"
      },
      {
        "num": 14,
        "hex": "#3B4A2A",
        "name": "Charcoal Slate"
      },
      {
        "num": 15,
        "hex": "#B43F71",
        "name": "Holly Crimson"
      },
      {
        "num": 16,
        "hex": "#BC678A",
        "name": "Candy Pink"
      },
      {
        "num": 17,
        "hex": "#8A2D50",
        "name": "Cinnamon Bark"
      },
      {
        "num": 18,
        "hex": "#DF89A4",
        "name": "Candy Pink"
      },
      {
        "num": 19,
        "hex": "#B03358",
        "name": "Holly Crimson"
      },
      {
        "num": 20,
        "hex": "#D37079",
        "name": "Candy Pink"
      },
      {
        "num": 21,
        "hex": "#653637",
        "name": "Espresso Cocoa"
      },
      {
        "num": 22,
        "hex": "#EE9093",
        "name": "Candy Pink"
      },
      {
        "num": 23,
        "hex": "#9E8988",
        "name": "Hearth Stone"
      },
      {
        "num": 24,
        "hex": "#584A41",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-flower-iris-wisteria-pergola",
    "title": "Purple Iris & Wisteria Pergola",
    "category": "Flowers",
    "difficulty": "Masterpiece",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-iris-wisteria-pergola/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-iris-wisteria-pergola/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-iris-wisteria-pergola/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-iris-wisteria-pergola/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-iris-wisteria-pergola/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-iris-wisteria-pergola/meta.json",
    "regionCount": 520,
    "palette": [
      {
        "num": 1,
        "hex": "#584538",
        "name": "Charcoal Slate"
      },
      {
        "num": 2,
        "hex": "#7C634B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#A9875D",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#D9B179",
        "name": "Buttercream Gold"
      },
      {
        "num": 5,
        "hex": "#B5AA81",
        "name": "Candy Pink"
      },
      {
        "num": 6,
        "hex": "#88845F",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#BFBE7E",
        "name": "Buttercream Gold"
      },
      {
        "num": 8,
        "hex": "#E4E4C6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 9,
        "hex": "#A5AE5D",
        "name": "Mistletoe Sage"
      },
      {
        "num": 10,
        "hex": "#989F64",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#6F7948",
        "name": "Mistletoe Sage"
      },
      {
        "num": 12,
        "hex": "#4F5E3C",
        "name": "Charcoal Slate"
      },
      {
        "num": 13,
        "hex": "#3C4831",
        "name": "Charcoal Slate"
      },
      {
        "num": 14,
        "hex": "#603F82",
        "name": "Twilight Navy"
      },
      {
        "num": 15,
        "hex": "#79549E",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#4E3565",
        "name": "Charcoal Slate"
      },
      {
        "num": 17,
        "hex": "#261C2F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 18,
        "hex": "#826894",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#A27EB1",
        "name": "Frost Sky"
      },
      {
        "num": 20,
        "hex": "#BE97B7",
        "name": "Candy Pink"
      },
      {
        "num": 21,
        "hex": "#D9B2CD",
        "name": "Candy Pink"
      },
      {
        "num": 22,
        "hex": "#BE9C9D",
        "name": "Candy Pink"
      },
      {
        "num": 23,
        "hex": "#9A7D9A",
        "name": "Hearth Stone"
      },
      {
        "num": 24,
        "hex": "#80676D",
        "name": "Hearth Stone"
      },
      {
        "num": 25,
        "hex": "#5D4B5E",
        "name": "Charcoal Slate"
      },
      {
        "num": 26,
        "hex": "#433940",
        "name": "Charcoal Slate"
      },
      {
        "num": 27,
        "hex": "#242A20",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-flower-sunflower-lavender-gate",
    "title": "Sunflower & Lavender Gate",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-sunflower-lavender-gate/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-sunflower-lavender-gate/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-sunflower-lavender-gate/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-sunflower-lavender-gate/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-sunflower-lavender-gate/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-sunflower-lavender-gate/meta.json",
    "regionCount": 358,
    "palette": [
      {
        "num": 1,
        "hex": "#6C4019",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#896F58",
        "name": "Hearth Stone"
      },
      {
        "num": 3,
        "hex": "#A48564",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#986321",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#D2AB78",
        "name": "Candy Pink"
      },
      {
        "num": 6,
        "hex": "#C1872D",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#90703A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#F6CE88",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#E0A42B",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#C2A13F",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#9A8641",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#7C6F3F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 13,
        "hex": "#AA923A",
        "name": "Spiced Ginger"
      },
      {
        "num": 14,
        "hex": "#595231",
        "name": "Charcoal Slate"
      },
      {
        "num": 15,
        "hex": "#9F9D6E",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#3F402E",
        "name": "Charcoal Slate"
      },
      {
        "num": 17,
        "hex": "#755783",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#A07293",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#B4848B",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#6C5263",
        "name": "Hearth Stone"
      },
      {
        "num": 21,
        "hex": "#67614C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 22,
        "hex": "#322925",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-cat-ragdoll-teacup",
    "title": "Ragdoll Kitten in Teacup",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-ragdoll-teacup/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-ragdoll-teacup/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-ragdoll-teacup/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-ragdoll-teacup/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-ragdoll-teacup/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-ragdoll-teacup/meta.json",
    "regionCount": 219,
    "palette": [
      {
        "num": 1,
        "hex": "#DEB0AB",
        "name": "Candy Pink"
      },
      {
        "num": 2,
        "hex": "#A18067",
        "name": "Hearth Stone"
      },
      {
        "num": 3,
        "hex": "#B7916E",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#ECCCA6",
        "name": "Candy Pink"
      },
      {
        "num": 5,
        "hex": "#D6C8B2",
        "name": "Ice Mint"
      },
      {
        "num": 6,
        "hex": "#EDE5D8",
        "name": "Soft Paper Cream"
      },
      {
        "num": 7,
        "hex": "#E4BB4C",
        "name": "Buttercream Gold"
      },
      {
        "num": 8,
        "hex": "#DFC57B",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#7D7758",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#ACBC96",
        "name": "Ice Mint"
      },
      {
        "num": 11,
        "hex": "#DEE9EB",
        "name": "Snowflake White"
      },
      {
        "num": 12,
        "hex": "#8499B5",
        "name": "Frost Sky"
      },
      {
        "num": 13,
        "hex": "#667B9B",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#D1BCD5",
        "name": "Ice Mint"
      },
      {
        "num": 15,
        "hex": "#B3BFC5",
        "name": "Ice Mint"
      },
      {
        "num": 16,
        "hex": "#B0A79C",
        "name": "Candy Pink"
      },
      {
        "num": 17,
        "hex": "#7A5E70",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#6B5C4F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#373736",
        "name": "Charcoal Slate"
      },
      {
        "num": 20,
        "hex": "#131314",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-cat-tortie-french-bakery",
    "title": "Tortoiseshell Cat at Bakery",
    "category": "Cats",
    "difficulty": "Detailed",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-tortie-french-bakery/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-tortie-french-bakery/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-tortie-french-bakery/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-tortie-french-bakery/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-tortie-french-bakery/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-tortie-french-bakery/meta.json",
    "regionCount": 340,
    "palette": [
      {
        "num": 1,
        "hex": "#953E29",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#5A2717",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#7B5741",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#956444",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#B77444",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#392F28",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#524439",
        "name": "Charcoal Slate"
      },
      {
        "num": 8,
        "hex": "#B17F55",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#9B7C5F",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#886C51",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#D0975D",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#AD9B89",
        "name": "Hearth Stone"
      },
      {
        "num": 13,
        "hex": "#CCB597",
        "name": "Candy Pink"
      },
      {
        "num": 14,
        "hex": "#F1C183",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#F6E1B7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 16,
        "hex": "#BBB78E",
        "name": "Candy Pink"
      },
      {
        "num": 17,
        "hex": "#939256",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#62623C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#44472D",
        "name": "Charcoal Slate"
      },
      {
        "num": 20,
        "hex": "#E5FBF8",
        "name": "Snowflake White"
      },
      {
        "num": 21,
        "hex": "#68212E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 22,
        "hex": "#771A24",
        "name": "Espresso Cocoa"
      },
      {
        "num": 23,
        "hex": "#7A6E5D",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-cat-black-potted-ferns",
    "title": "Black Cat Among Potted Ferns",
    "category": "Cats",
    "difficulty": "Detailed",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-black-potted-ferns/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-black-potted-ferns/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-black-potted-ferns/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-black-potted-ferns/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-black-potted-ferns/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-black-potted-ferns/meta.json",
    "regionCount": 364,
    "palette": [
      {
        "num": 1,
        "hex": "#6C3C24",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#8C5032",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#B0683D",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#AA744D",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#C18D5F",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#76583C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#F7BD80",
        "name": "Buttercream Gold"
      },
      {
        "num": 8,
        "hex": "#FCD499",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#55442A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 10,
        "hex": "#848456",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#6B6E42",
        "name": "Cinnamon Bark"
      },
      {
        "num": 12,
        "hex": "#2B301A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 13,
        "hex": "#D9E2BE",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#BCC998",
        "name": "Ice Mint"
      },
      {
        "num": 15,
        "hex": "#7C9A3C",
        "name": "Mistletoe Sage"
      },
      {
        "num": 16,
        "hex": "#5E7734",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#404E2B",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#4B6031",
        "name": "Evergreen Pine"
      },
      {
        "num": 19,
        "hex": "#958D76",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#584E61",
        "name": "Charcoal Slate"
      },
      {
        "num": 21,
        "hex": "#221F27",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-cat-siamese-lantern-rooftop",
    "title": "Siamese Cat on Lantern Rooftop",
    "category": "Cats",
    "difficulty": "Masterpiece",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-siamese-lantern-rooftop/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-siamese-lantern-rooftop/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-siamese-lantern-rooftop/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-siamese-lantern-rooftop/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-siamese-lantern-rooftop/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-siamese-lantern-rooftop/meta.json",
    "regionCount": 484,
    "palette": [
      {
        "num": 1,
        "hex": "#AA8B85",
        "name": "Hearth Stone"
      },
      {
        "num": 2,
        "hex": "#A16F67",
        "name": "Hearth Stone"
      },
      {
        "num": 3,
        "hex": "#723E34",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#924D3B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#D16F4B",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#BB6A46",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#90624D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#EE9355",
        "name": "Warm Honey"
      },
      {
        "num": 9,
        "hex": "#B57B52",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#F5A75B",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#EFD4B5",
        "name": "Peach Whisper"
      },
      {
        "num": 12,
        "hex": "#DEB466",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#F8D06B",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#FDF286",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#192436",
        "name": "Obsidian Ink"
      },
      {
        "num": 16,
        "hex": "#6A89C4",
        "name": "Periwinkle Bloom"
      },
      {
        "num": 17,
        "hex": "#253463",
        "name": "Twilight Navy"
      },
      {
        "num": 18,
        "hex": "#313F6E",
        "name": "Twilight Navy"
      },
      {
        "num": 19,
        "hex": "#16224B",
        "name": "Obsidian Ink"
      },
      {
        "num": 20,
        "hex": "#4B496D",
        "name": "Twilight Navy"
      },
      {
        "num": 21,
        "hex": "#302639",
        "name": "Obsidian Ink"
      },
      {
        "num": 22,
        "hex": "#23171C",
        "name": "Obsidian Ink"
      },
      {
        "num": 23,
        "hex": "#492A2C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 24,
        "hex": "#836163",
        "name": "Hearth Stone"
      },
      {
        "num": 25,
        "hex": "#7F7185",
        "name": "Hearth Stone"
      },
      {
        "num": 26,
        "hex": "#6A5871",
        "name": "Hearth Stone"
      },
      {
        "num": 27,
        "hex": "#4C4053",
        "name": "Charcoal Slate"
      },
      {
        "num": 28,
        "hex": "#334245",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-cat-three-plant-shelf",
    "title": "Three Cats on Plant Shelf",
    "category": "Cats",
    "difficulty": "Masterpiece",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-three-plant-shelf/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-three-plant-shelf/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-three-plant-shelf/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-three-plant-shelf/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-three-plant-shelf/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-three-plant-shelf/meta.json",
    "regionCount": 291,
    "palette": [
      {
        "num": 1,
        "hex": "#C7703B",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#412A1C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#8D522C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#A27858",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#674327",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#D5A176",
        "name": "Candy Pink"
      },
      {
        "num": 7,
        "hex": "#CC864B",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#BA9472",
        "name": "Hearth Stone"
      },
      {
        "num": 9,
        "hex": "#E29751",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#CF9457",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#A47440",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#D9B690",
        "name": "Candy Pink"
      },
      {
        "num": 13,
        "hex": "#815F38",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#EAAD66",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#CE9845",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#E8D0A9",
        "name": "Soft Paper Cream"
      },
      {
        "num": 17,
        "hex": "#D8B36E",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#443D23",
        "name": "Espresso Cocoa"
      },
      {
        "num": 19,
        "hex": "#FAEEC4",
        "name": "Soft Paper Cream"
      },
      {
        "num": 20,
        "hex": "#5B572F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 21,
        "hex": "#A19E79",
        "name": "Hearth Stone"
      },
      {
        "num": 22,
        "hex": "#6B6938",
        "name": "Cinnamon Bark"
      },
      {
        "num": 23,
        "hex": "#878648",
        "name": "Hearth Stone"
      },
      {
        "num": 24,
        "hex": "#9C9F55",
        "name": "Hearth Stone"
      },
      {
        "num": 25,
        "hex": "#7D7566",
        "name": "Hearth Stone"
      },
      {
        "num": 26,
        "hex": "#564B3F",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-cat-scarf-cocoa",
    "title": "Cozy Cat in Knit Scarf",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-scarf-cocoa/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-scarf-cocoa/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-scarf-cocoa/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-scarf-cocoa/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-scarf-cocoa/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-scarf-cocoa/meta.json",
    "regionCount": 252,
    "palette": [
      {
        "num": 1,
        "hex": "#0E0605",
        "name": "Obsidian Ink"
      },
      {
        "num": 2,
        "hex": "#35211B",
        "name": "Obsidian Ink"
      },
      {
        "num": 3,
        "hex": "#5B392D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#866456",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#7E4B33",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#9A796A",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#9D6648",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#C29E85",
        "name": "Blossom Rose"
      },
      {
        "num": 9,
        "hex": "#C28558",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#D2B69A",
        "name": "Peach Whisper"
      },
      {
        "num": 11,
        "hex": "#E9AF73",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#EBC398",
        "name": "Peach Whisper"
      },
      {
        "num": 13,
        "hex": "#ECD6BA",
        "name": "Peach Whisper"
      },
      {
        "num": 14,
        "hex": "#C6D2E2",
        "name": "Ice Mint"
      },
      {
        "num": 15,
        "hex": "#A8B3C4",
        "name": "Silver Mist"
      },
      {
        "num": 16,
        "hex": "#6A262C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 17,
        "hex": "#948684",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#7C828C",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-cat-vinyl-player",
    "title": "Ginger Cat & Vinyl Turntable",
    "category": "Cats",
    "difficulty": "Detailed",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-vinyl-player/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-vinyl-player/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-vinyl-player/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-vinyl-player/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-vinyl-player/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-vinyl-player/meta.json",
    "regionCount": 284,
    "palette": [
      {
        "num": 1,
        "hex": "#472615",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#693A1F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#25160D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#814B29",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#AA5F2C",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#D07B37",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#69482E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#98663A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#967656",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#C4894B",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#C09E75",
        "name": "Candy Pink"
      },
      {
        "num": 12,
        "hex": "#EDAB53",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#DCB980",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#DDC8A0",
        "name": "Candy Pink"
      },
      {
        "num": 15,
        "hex": "#F7D482",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#746838",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#9F995D",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#9B9536",
        "name": "Spiced Ginger"
      },
      {
        "num": 19,
        "hex": "#49481C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 20,
        "hex": "#758023",
        "name": "Cinnamon Bark"
      },
      {
        "num": 21,
        "hex": "#5B651B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 22,
        "hex": "#7E8862",
        "name": "Mistletoe Sage"
      },
      {
        "num": 23,
        "hex": "#655C4B",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-cat-laundry-basket",
    "title": "Calico Cat in Laundry Basket",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-laundry-basket/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-laundry-basket/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-laundry-basket/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-laundry-basket/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-laundry-basket/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-laundry-basket/meta.json",
    "regionCount": 212,
    "palette": [
      {
        "num": 1,
        "hex": "#190D0A",
        "name": "Obsidian Ink"
      },
      {
        "num": 2,
        "hex": "#C36C49",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#5A3A2D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#9D857A",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#8D583E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#A76B49",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#DBB298",
        "name": "Peach Whisper"
      },
      {
        "num": 8,
        "hex": "#CE7940",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#D79D6E",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#F1BD7C",
        "name": "Buttercream Gold"
      },
      {
        "num": 11,
        "hex": "#CFC3AC",
        "name": "Peach Whisper"
      },
      {
        "num": 12,
        "hex": "#FBE9C3",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#615A38",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#EDDE91",
        "name": "Peach Whisper"
      },
      {
        "num": 15,
        "hex": "#A3ABA5",
        "name": "Silver Mist"
      }
    ]
  },
  {
    "id": "cbn-cat-potting-shed",
    "title": "Tabby Cat in Potting Shed",
    "category": "Cats",
    "difficulty": "Detailed",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-potting-shed/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-potting-shed/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-potting-shed/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-potting-shed/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-potting-shed/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-potting-shed/meta.json",
    "regionCount": 366,
    "palette": [
      {
        "num": 1,
        "hex": "#714027",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#9C5631",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#BA7345",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#573924",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#302116",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#967049",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#413627",
        "name": "Espresso Cocoa"
      },
      {
        "num": 8,
        "hex": "#6F5839",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#5A4E3C",
        "name": "Charcoal Slate"
      },
      {
        "num": 10,
        "hex": "#BC9F72",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#DAC288",
        "name": "Buttercream Gold"
      },
      {
        "num": 12,
        "hex": "#887B57",
        "name": "Hearth Stone"
      },
      {
        "num": 13,
        "hex": "#A69F70",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#BEB570",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#A39C5A",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#D4D3B3",
        "name": "Ice Mint"
      },
      {
        "num": 17,
        "hex": "#727245",
        "name": "Cinnamon Bark"
      },
      {
        "num": 18,
        "hex": "#E6EED3",
        "name": "Soft Paper Cream"
      },
      {
        "num": 19,
        "hex": "#89846D",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#62614D",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-cat-white-snowy-window",
    "title": "White Cat at Snowy Window",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-white-snowy-window/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-white-snowy-window/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-white-snowy-window/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-white-snowy-window/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-white-snowy-window/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-white-snowy-window/meta.json",
    "regionCount": 241,
    "palette": [
      {
        "num": 1,
        "hex": "#553D3C",
        "name": "Charcoal Slate"
      },
      {
        "num": 2,
        "hex": "#A37664",
        "name": "Hearth Stone"
      },
      {
        "num": 3,
        "hex": "#C18060",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#DDB389",
        "name": "Peach Whisper"
      },
      {
        "num": 5,
        "hex": "#ECE8E2",
        "name": "Soft Paper Cream"
      },
      {
        "num": 6,
        "hex": "#38455C",
        "name": "Charcoal Slate"
      },
      {
        "num": 7,
        "hex": "#7087B8",
        "name": "Periwinkle Bloom"
      },
      {
        "num": 8,
        "hex": "#A6B1D9",
        "name": "Silver Mist"
      },
      {
        "num": 9,
        "hex": "#BABFDA",
        "name": "Ice Mint"
      },
      {
        "num": 10,
        "hex": "#704955",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#997B7B",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#6F677B",
        "name": "Hearth Stone"
      },
      {
        "num": 13,
        "hex": "#727255",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#553F51",
        "name": "Charcoal Slate"
      },
      {
        "num": 15,
        "hex": "#353C3A",
        "name": "Charcoal Slate"
      },
      {
        "num": 16,
        "hex": "#35272B",
        "name": "Obsidian Ink"
      },
      {
        "num": 17,
        "hex": "#19161A",
        "name": "Obsidian Ink"
      }
    ]
  },
  {
    "id": "cbn-home-scandi-dining",
    "title": "Scandinavian Oak Dining Room",
    "category": "Home Layouts",
    "difficulty": "Cozy",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-scandi-dining/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-scandi-dining/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-scandi-dining/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-scandi-dining/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-scandi-dining/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-scandi-dining/meta.json",
    "regionCount": 194,
    "palette": [
      {
        "num": 1,
        "hex": "#503A2A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#725841",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#946F4C",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#B99269",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#BDA78A",
        "name": "Candy Pink"
      },
      {
        "num": 6,
        "hex": "#D8C2A1",
        "name": "Candy Pink"
      },
      {
        "num": 7,
        "hex": "#EDCE9D",
        "name": "Buttercream Gold"
      },
      {
        "num": 8,
        "hex": "#E6D7BD",
        "name": "Soft Paper Cream"
      },
      {
        "num": 9,
        "hex": "#FBF8E9",
        "name": "Soft Paper Cream"
      },
      {
        "num": 10,
        "hex": "#B1A877",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#84805D",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#4C4A3A",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-home-cottage-entryway",
    "title": "Cottagecore Entryway & Bench",
    "category": "Home Layouts",
    "difficulty": "Cozy",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-cottage-entryway/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-cottage-entryway/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-cottage-entryway/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-cottage-entryway/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-cottage-entryway/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-cottage-entryway/meta.json",
    "regionCount": 173,
    "palette": [
      {
        "num": 1,
        "hex": "#3F2F23",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#6E533B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#856446",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#8D7051",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#B39570",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#C9A87B",
        "name": "Blossom Rose"
      },
      {
        "num": 7,
        "hex": "#4C4232",
        "name": "Charcoal Slate"
      },
      {
        "num": 8,
        "hex": "#15110B",
        "name": "Obsidian Ink"
      },
      {
        "num": 9,
        "hex": "#E3CEA6",
        "name": "Peach Whisper"
      },
      {
        "num": 10,
        "hex": "#EDCA88",
        "name": "Peach Whisper"
      },
      {
        "num": 11,
        "hex": "#F1E4AF",
        "name": "Peach Whisper"
      },
      {
        "num": 12,
        "hex": "#9F9F7A",
        "name": "Mistletoe Sage"
      },
      {
        "num": 13,
        "hex": "#FEFEF2",
        "name": "Snowflake White"
      },
      {
        "num": 14,
        "hex": "#B6B78D",
        "name": "Silver Mist"
      },
      {
        "num": 15,
        "hex": "#68684E",
        "name": "Forest Moss"
      }
    ]
  },
  {
    "id": "cbn-home-mcm-vinyl-study",
    "title": "Mid-Century Vinyl Study",
    "category": "Home Layouts",
    "difficulty": "Detailed",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-mcm-vinyl-study/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-mcm-vinyl-study/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-mcm-vinyl-study/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-mcm-vinyl-study/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-mcm-vinyl-study/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-mcm-vinyl-study/meta.json",
    "regionCount": 353,
    "palette": [
      {
        "num": 1,
        "hex": "#70381C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#AF5A2A",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#4F2F1A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#835529",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#71593F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#A78358",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#A16B29",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#C69F6E",
        "name": "Warm Honey"
      },
      {
        "num": 9,
        "hex": "#D59331",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#BF852A",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#2B261D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 12,
        "hex": "#F2D99C",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#5F5524",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#FCF2BF",
        "name": "Soft Paper Cream"
      },
      {
        "num": 15,
        "hex": "#CDBF6A",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#726E49",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#A19A56",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#62965D",
        "name": "Mistletoe Sage"
      },
      {
        "num": 19,
        "hex": "#3C7146",
        "name": "Evergreen Pine"
      },
      {
        "num": 20,
        "hex": "#21492E",
        "name": "Evergreen Pine"
      },
      {
        "num": 21,
        "hex": "#475944",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-home-rooftop-pergola",
    "title": "String-Light Rooftop Pergola",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-rooftop-pergola/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-rooftop-pergola/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-rooftop-pergola/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-rooftop-pergola/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-rooftop-pergola/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-rooftop-pergola/meta.json",
    "regionCount": 369,
    "palette": [
      {
        "num": 1,
        "hex": "#503532",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#C7887F",
        "name": "Candy Pink"
      },
      {
        "num": 3,
        "hex": "#804937",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#826256",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#EA9773",
        "name": "Candy Pink"
      },
      {
        "num": 6,
        "hex": "#AA5E3B",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#A77B64",
        "name": "Hearth Stone"
      },
      {
        "num": 8,
        "hex": "#C1784C",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#D3965C",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#F6CA9A",
        "name": "Buttercream Gold"
      },
      {
        "num": 11,
        "hex": "#504E7B",
        "name": "Twilight Navy"
      },
      {
        "num": 12,
        "hex": "#352F43",
        "name": "Charcoal Slate"
      },
      {
        "num": 13,
        "hex": "#514562",
        "name": "Charcoal Slate"
      },
      {
        "num": 14,
        "hex": "#AE6B70",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#3B2727",
        "name": "Espresso Cocoa"
      },
      {
        "num": 16,
        "hex": "#997874",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#604A4D",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#493E4D",
        "name": "Charcoal Slate"
      },
      {
        "num": 19,
        "hex": "#211920",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-home-clawfoot-spa-bath",
    "title": "Botanical Clawfoot Spa Bath",
    "category": "Home Layouts",
    "difficulty": "Detailed",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-clawfoot-spa-bath/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-clawfoot-spa-bath/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-clawfoot-spa-bath/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-clawfoot-spa-bath/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-clawfoot-spa-bath/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-clawfoot-spa-bath/meta.json",
    "regionCount": 358,
    "palette": [
      {
        "num": 1,
        "hex": "#925D40",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#C6835B",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#846C49",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#9F8A67",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#C8AC77",
        "name": "Candy Pink"
      },
      {
        "num": 6,
        "hex": "#DECB9B",
        "name": "Candy Pink"
      },
      {
        "num": 7,
        "hex": "#C4BEAA",
        "name": "Ice Mint"
      },
      {
        "num": 8,
        "hex": "#F5E9B7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 9,
        "hex": "#343120",
        "name": "Espresso Cocoa"
      },
      {
        "num": 10,
        "hex": "#D5D2B1",
        "name": "Ice Mint"
      },
      {
        "num": 11,
        "hex": "#ADAB87",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#F4F4D7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#4B4C35",
        "name": "Charcoal Slate"
      },
      {
        "num": 14,
        "hex": "#818254",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#A6AC66",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#5A6540",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#809658",
        "name": "Mistletoe Sage"
      },
      {
        "num": 18,
        "hex": "#909777",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#6D745A",
        "name": "Mistletoe Sage"
      }
    ]
  },
  {
    "id": "cbn-home-attic-craft-room",
    "title": "Skylight Attic Craft Room",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-attic-craft-room/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-attic-craft-room/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-attic-craft-room/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-attic-craft-room/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-attic-craft-room/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-attic-craft-room/meta.json",
    "regionCount": 384,
    "palette": [
      {
        "num": 1,
        "hex": "#2F2520",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#58463E",
        "name": "Charcoal Slate"
      },
      {
        "num": 3,
        "hex": "#F3B491",
        "name": "Candy Pink"
      },
      {
        "num": 4,
        "hex": "#AA846F",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#6E594C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#866955",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#D1AE88",
        "name": "Candy Pink"
      },
      {
        "num": 8,
        "hex": "#B29F89",
        "name": "Candy Pink"
      },
      {
        "num": 9,
        "hex": "#E5CCAB",
        "name": "Candy Pink"
      },
      {
        "num": 10,
        "hex": "#D5CBB9",
        "name": "Ice Mint"
      },
      {
        "num": 11,
        "hex": "#C4DADA",
        "name": "Ice Mint"
      },
      {
        "num": 12,
        "hex": "#E1EFEE",
        "name": "Snowflake White"
      },
      {
        "num": 13,
        "hex": "#CAA5C3",
        "name": "Candy Pink"
      },
      {
        "num": 14,
        "hex": "#AE889A",
        "name": "Candy Pink"
      },
      {
        "num": 15,
        "hex": "#B2BEAC",
        "name": "Ice Mint"
      },
      {
        "num": 16,
        "hex": "#9AABA6",
        "name": "Frost Sky"
      },
      {
        "num": 17,
        "hex": "#A19A93",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#938178",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#748887",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#898F6A",
        "name": "Hearth Stone"
      },
      {
        "num": 21,
        "hex": "#786F77",
        "name": "Hearth Stone"
      },
      {
        "num": 22,
        "hex": "#6F6F5B",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-home-fireplace-library",
    "title": "Fireplace Book Library",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-fireplace-library/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-fireplace-library/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-fireplace-library/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-fireplace-library/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-fireplace-library/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-fireplace-library/meta.json",
    "regionCount": 457,
    "palette": [
      {
        "num": 1,
        "hex": "#3C1F18",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#532A1D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#7F3E20",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#9E5025",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#B75E26",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#96623C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#C47A36",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#E18830",
        "name": "Warm Honey"
      },
      {
        "num": 9,
        "hex": "#B47F48",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#513E28",
        "name": "Espresso Cocoa"
      },
      {
        "num": 11,
        "hex": "#D19342",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#F5BE57",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#FCE082",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#FBE970",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#809AB9",
        "name": "Frost Sky"
      },
      {
        "num": 16,
        "hex": "#677FA0",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#909898",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#6A727A",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#52616B",
        "name": "Twilight Navy"
      },
      {
        "num": 20,
        "hex": "#664C4D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 21,
        "hex": "#332C27",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-home-breakfast-bar",
    "title": "Sunlit French Press Bar",
    "category": "Home Layouts",
    "difficulty": "Cozy",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-breakfast-bar/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-breakfast-bar/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-breakfast-bar/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-breakfast-bar/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-breakfast-bar/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-breakfast-bar/meta.json",
    "regionCount": 189,
    "palette": [
      {
        "num": 1,
        "hex": "#4D2E22",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#0F0603",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#BC8C68",
        "name": "Spiced Ginger"
      },
      {
        "num": 4,
        "hex": "#7B4F2E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#AD703F",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#CB7E3A",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#A9947D",
        "name": "Hearth Stone"
      },
      {
        "num": 8,
        "hex": "#88653A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#DBAB65",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#F0D5A6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 11,
        "hex": "#D2C4A5",
        "name": "Candy Pink"
      },
      {
        "num": 12,
        "hex": "#A08C44",
        "name": "Spiced Ginger"
      },
      {
        "num": 13,
        "hex": "#F9F7DC",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#5D5B35",
        "name": "Cinnamon Bark"
      },
      {
        "num": 15,
        "hex": "#818542",
        "name": "Mistletoe Sage"
      },
      {
        "num": 16,
        "hex": "#693942",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#8B9B98",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#807567",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#423932",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-home-wicker-veranda",
    "title": "Wicker Veranda & Planters",
    "category": "Home Layouts",
    "difficulty": "Detailed",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-wicker-veranda/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-wicker-veranda/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-wicker-veranda/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-wicker-veranda/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-wicker-veranda/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-wicker-veranda/meta.json",
    "regionCount": 357,
    "palette": [
      {
        "num": 1,
        "hex": "#927F5D",
        "name": "Hearth Stone"
      },
      {
        "num": 2,
        "hex": "#7A694C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#5E523D",
        "name": "Charcoal Slate"
      },
      {
        "num": 4,
        "hex": "#DAC18E",
        "name": "Candy Pink"
      },
      {
        "num": 5,
        "hex": "#AF9E79",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#F5EBB6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 7,
        "hex": "#D3D6BB",
        "name": "Ice Mint"
      },
      {
        "num": 8,
        "hex": "#DEE797",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#B4B89B",
        "name": "Ice Mint"
      },
      {
        "num": 10,
        "hex": "#C3CD84",
        "name": "Buttercream Gold"
      },
      {
        "num": 11,
        "hex": "#A8B270",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#BECD70",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#F2F7E4",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#7C8D51",
        "name": "Mistletoe Sage"
      },
      {
        "num": 15,
        "hex": "#C3D3AA",
        "name": "Ice Mint"
      },
      {
        "num": 16,
        "hex": "#435132",
        "name": "Charcoal Slate"
      },
      {
        "num": 17,
        "hex": "#576A41",
        "name": "Evergreen Pine"
      },
      {
        "num": 18,
        "hex": "#BBCDC7",
        "name": "Ice Mint"
      },
      {
        "num": 19,
        "hex": "#8FA092",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#9B9681",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-home-mediterranean-courtyard",
    "title": "Mediterranean Courtyard",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-mediterranean-courtyard/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-mediterranean-courtyard/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-mediterranean-courtyard/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-mediterranean-courtyard/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-mediterranean-courtyard/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-mediterranean-courtyard/meta.json",
    "regionCount": 395,
    "palette": [
      {
        "num": 1,
        "hex": "#82442C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#A85930",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#987E6F",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#E27C3A",
        "name": "Tangerine Glow"
      },
      {
        "num": 5,
        "hex": "#624A3A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#D08953",
        "name": "Warm Honey"
      },
      {
        "num": 7,
        "hex": "#B9997A",
        "name": "Candy Pink"
      },
      {
        "num": 8,
        "hex": "#8F6537",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#D6C2A4",
        "name": "Candy Pink"
      },
      {
        "num": 10,
        "hex": "#3A3020",
        "name": "Espresso Cocoa"
      },
      {
        "num": 11,
        "hex": "#E4C594",
        "name": "Candy Pink"
      },
      {
        "num": 12,
        "hex": "#CD9E33",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#F2DCA7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#A98730",
        "name": "Spiced Ginger"
      },
      {
        "num": 15,
        "hex": "#766943",
        "name": "Cinnamon Bark"
      },
      {
        "num": 16,
        "hex": "#766625",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#FEFCDE",
        "name": "Soft Paper Cream"
      },
      {
        "num": 18,
        "hex": "#839239",
        "name": "Mistletoe Sage"
      },
      {
        "num": 19,
        "hex": "#616C2D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 20,
        "hex": "#3D451F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 21,
        "hex": "#91B8BD",
        "name": "Frost Sky"
      },
      {
        "num": 22,
        "hex": "#86D0F4",
        "name": "Ice Mint"
      },
      {
        "num": 23,
        "hex": "#3B4E5D",
        "name": "Twilight Navy"
      },
      {
        "num": 24,
        "hex": "#5296CE",
        "name": "Frost Sky"
      },
      {
        "num": 25,
        "hex": "#4160A1",
        "name": "Twilight Navy"
      },
      {
        "num": 26,
        "hex": "#27396B",
        "name": "Twilight Navy"
      },
      {
        "num": 27,
        "hex": "#B19E99",
        "name": "Candy Pink"
      },
      {
        "num": 28,
        "hex": "#6E7984",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-home-tea-ceremony-room",
    "title": "Minimalist Tea Ceremony Room",
    "category": "Home Layouts",
    "difficulty": "Cozy",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-tea-ceremony-room/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-tea-ceremony-room/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-tea-ceremony-room/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-tea-ceremony-room/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-tea-ceremony-room/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-tea-ceremony-room/meta.json",
    "regionCount": 267,
    "palette": [
      {
        "num": 1,
        "hex": "#9C4F2E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#C66236",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#E08049",
        "name": "Warm Honey"
      },
      {
        "num": 4,
        "hex": "#3C291E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#553725",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#7F6854",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#E2934D",
        "name": "Warm Honey"
      },
      {
        "num": 8,
        "hex": "#765638",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#B88451",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#BFA688",
        "name": "Blossom Rose"
      },
      {
        "num": 11,
        "hex": "#97754C",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#DEB072",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#F2DFBF",
        "name": "Peach Whisper"
      },
      {
        "num": 14,
        "hex": "#DFC291",
        "name": "Peach Whisper"
      },
      {
        "num": 15,
        "hex": "#AA9C67",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 16,
        "hex": "#746839",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#B19F4F",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 18,
        "hex": "#F1F9EE",
        "name": "Snowflake White"
      },
      {
        "num": 19,
        "hex": "#373440",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-home-apothecary-pantry",
    "title": "Vintage Apothecary Pantry",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-apothecary-pantry/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-apothecary-pantry/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-apothecary-pantry/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-apothecary-pantry/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-apothecary-pantry/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-apothecary-pantry/meta.json",
    "regionCount": 386,
    "palette": [
      {
        "num": 1,
        "hex": "#7C5E54",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#271710",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#412B1F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#573B28",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#754C2E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#A15B19",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#8D6744",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#785B3F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#C0874B",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#D09E67",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#BB9367",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#CB852C",
        "name": "Spiced Ginger"
      },
      {
        "num": 13,
        "hex": "#DEBD8E",
        "name": "Candy Pink"
      },
      {
        "num": 14,
        "hex": "#F3C980",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#DAA02B",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#645833",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#F2E3B0",
        "name": "Soft Paper Cream"
      },
      {
        "num": 18,
        "hex": "#FCF8D3",
        "name": "Soft Paper Cream"
      },
      {
        "num": 19,
        "hex": "#5C474E",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-holiday-tree-farm-truck",
    "title": "Tree Farm Red Pickup Truck",
    "category": "Christmas",
    "difficulty": "Detailed",
    "description": "Christmas Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-holiday-tree-farm-truck/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-holiday-tree-farm-truck/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-holiday-tree-farm-truck/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-holiday-tree-farm-truck/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-holiday-tree-farm-truck/idmap.png",
    "metaUrl": "/assets/cbn/cbn-holiday-tree-farm-truck/meta.json",
    "regionCount": 406,
    "palette": [
      {
        "num": 1,
        "hex": "#B43130",
        "name": "Holly Crimson"
      },
      {
        "num": 2,
        "hex": "#491E1C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#BB9E98",
        "name": "Silver Mist"
      },
      {
        "num": 4,
        "hex": "#E47E62",
        "name": "Warm Honey"
      },
      {
        "num": 5,
        "hex": "#624D44",
        "name": "Charcoal Slate"
      },
      {
        "num": 6,
        "hex": "#D6A183",
        "name": "Blossom Rose"
      },
      {
        "num": 7,
        "hex": "#784E35",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#E0D2C8",
        "name": "Peach Whisper"
      },
      {
        "num": 9,
        "hex": "#F1B581",
        "name": "Buttercream Gold"
      },
      {
        "num": 10,
        "hex": "#C88B57",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#8F745C",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#F9EAD5",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#FDD48E",
        "name": "Peach Whisper"
      },
      {
        "num": 14,
        "hex": "#C1B387",
        "name": "Silver Mist"
      },
      {
        "num": 15,
        "hex": "#717250",
        "name": "Forest Moss"
      },
      {
        "num": 16,
        "hex": "#7F8349",
        "name": "Forest Moss"
      },
      {
        "num": 17,
        "hex": "#535A3F",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#394633",
        "name": "Charcoal Slate"
      },
      {
        "num": 19,
        "hex": "#5F1A23",
        "name": "Espresso Cocoa"
      },
      {
        "num": 20,
        "hex": "#7C222B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 21,
        "hex": "#9D777B",
        "name": "Hearth Stone"
      },
      {
        "num": 22,
        "hex": "#A84B50",
        "name": "Holly Crimson"
      },
      {
        "num": 23,
        "hex": "#BAB4C2",
        "name": "Silver Mist"
      },
      {
        "num": 24,
        "hex": "#888593",
        "name": "Hearth Stone"
      },
      {
        "num": 25,
        "hex": "#939471",
        "name": "Hearth Stone"
      },
      {
        "num": 26,
        "hex": "#1E1D1E",
        "name": "Obsidian Ink"
      }
    ]
  },
  {
    "id": "cbn-holiday-north-pole-post",
    "title": "North Pole Cozy Post Office",
    "category": "Christmas",
    "difficulty": "Masterpiece",
    "description": "Christmas Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-holiday-north-pole-post/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-holiday-north-pole-post/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-holiday-north-pole-post/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-holiday-north-pole-post/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-holiday-north-pole-post/idmap.png",
    "metaUrl": "/assets/cbn/cbn-holiday-north-pole-post/meta.json",
    "regionCount": 517,
    "palette": [
      {
        "num": 1,
        "hex": "#74201A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#4D3735",
        "name": "Charcoal Slate"
      },
      {
        "num": 3,
        "hex": "#902D1E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#B94726",
        "name": "Holly Crimson"
      },
      {
        "num": 5,
        "hex": "#422318",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#654334",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#5D3220",
        "name": "Espresso Cocoa"
      },
      {
        "num": 8,
        "hex": "#7B4428",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#A65D2F",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#8B5E3F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#A76D42",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#C3793B",
        "name": "Spiced Ginger"
      },
      {
        "num": 13,
        "hex": "#DBAB6E",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#B6976C",
        "name": "Spiced Ginger"
      },
      {
        "num": 15,
        "hex": "#CF9644",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#F2C33F",
        "name": "Buttercream Gold"
      },
      {
        "num": 17,
        "hex": "#E2CA7D",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#7A6E36",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#4F4926",
        "name": "Espresso Cocoa"
      },
      {
        "num": 20,
        "hex": "#7B963A",
        "name": "Mistletoe Sage"
      },
      {
        "num": 21,
        "hex": "#94B8D6",
        "name": "Frost Sky"
      },
      {
        "num": 22,
        "hex": "#55739C",
        "name": "Mistletoe Sage"
      },
      {
        "num": 23,
        "hex": "#B7B1A6",
        "name": "Ice Mint"
      },
      {
        "num": 24,
        "hex": "#9AA3B4",
        "name": "Frost Sky"
      },
      {
        "num": 25,
        "hex": "#68886F",
        "name": "Mistletoe Sage"
      },
      {
        "num": 26,
        "hex": "#846B6B",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-holiday-alpine-chalet",
    "title": "Snowy Alpine Chalet Living",
    "category": "Cozy Winter",
    "difficulty": "Detailed",
    "description": "Cozy Winter Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-holiday-alpine-chalet/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-holiday-alpine-chalet/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-holiday-alpine-chalet/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-holiday-alpine-chalet/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-holiday-alpine-chalet/idmap.png",
    "metaUrl": "/assets/cbn/cbn-holiday-alpine-chalet/meta.json",
    "regionCount": 347,
    "palette": [
      {
        "num": 1,
        "hex": "#211410",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#904A2D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#4C2D1F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#724229",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#6A5043",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#90684F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#BB692F",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#CAAB94",
        "name": "Candy Pink"
      },
      {
        "num": 9,
        "hex": "#A46C40",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#D9A26B",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#ECA056",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#F9CB69",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#C5A254",
        "name": "Warm Honey"
      },
      {
        "num": 14,
        "hex": "#62582E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 15,
        "hex": "#6D87A2",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#C4D9F0",
        "name": "Snowflake White"
      },
      {
        "num": 17,
        "hex": "#8EA9CA",
        "name": "Frost Sky"
      },
      {
        "num": 18,
        "hex": "#CFCAD6",
        "name": "Ice Mint"
      },
      {
        "num": 19,
        "hex": "#837C84",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-flower-bluebell-woodland",
    "title": "Bluebell Woodland Path",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-bluebell-woodland/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-bluebell-woodland/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-bluebell-woodland/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-bluebell-woodland/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-bluebell-woodland/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-bluebell-woodland/meta.json",
    "regionCount": 467,
    "palette": [
      {
        "num": 1,
        "hex": "#E0DCB9",
        "name": "Soft Paper Cream"
      },
      {
        "num": 2,
        "hex": "#B8B897",
        "name": "Ice Mint"
      },
      {
        "num": 3,
        "hex": "#EEF1BC",
        "name": "Soft Paper Cream"
      },
      {
        "num": 4,
        "hex": "#92A657",
        "name": "Mistletoe Sage"
      },
      {
        "num": 5,
        "hex": "#C6DB8C",
        "name": "Buttercream Gold"
      },
      {
        "num": 6,
        "hex": "#738B40",
        "name": "Mistletoe Sage"
      },
      {
        "num": 7,
        "hex": "#7B9065",
        "name": "Mistletoe Sage"
      },
      {
        "num": 8,
        "hex": "#455F32",
        "name": "Evergreen Pine"
      },
      {
        "num": 9,
        "hex": "#527639",
        "name": "Evergreen Pine"
      },
      {
        "num": 10,
        "hex": "#354C39",
        "name": "Charcoal Slate"
      },
      {
        "num": 11,
        "hex": "#41505B",
        "name": "Charcoal Slate"
      },
      {
        "num": 12,
        "hex": "#4E5278",
        "name": "Twilight Navy"
      },
      {
        "num": 13,
        "hex": "#8587B7",
        "name": "Frost Sky"
      },
      {
        "num": 14,
        "hex": "#535393",
        "name": "Twilight Navy"
      },
      {
        "num": 15,
        "hex": "#6D66C5",
        "name": "Frost Sky"
      },
      {
        "num": 16,
        "hex": "#919CA1",
        "name": "Frost Sky"
      },
      {
        "num": 17,
        "hex": "#959A87",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#777C95",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#61746A",
        "name": "Mistletoe Sage"
      },
      {
        "num": 20,
        "hex": "#627055",
        "name": "Mistletoe Sage"
      },
      {
        "num": 21,
        "hex": "#263328",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-flower-poppy-wheat-field",
    "title": "Poppy & Wheat Field",
    "category": "Flowers",
    "difficulty": "Masterpiece",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-poppy-wheat-field/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-poppy-wheat-field/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-poppy-wheat-field/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-poppy-wheat-field/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-poppy-wheat-field/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-poppy-wheat-field/meta.json",
    "regionCount": 538,
    "palette": [
      {
        "num": 1,
        "hex": "#B42620",
        "name": "Holly Crimson"
      },
      {
        "num": 2,
        "hex": "#4F110E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#741E19",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#C82D24",
        "name": "Ladybug Scarlet"
      },
      {
        "num": 5,
        "hex": "#D93A27",
        "name": "Ladybug Scarlet"
      },
      {
        "num": 6,
        "hex": "#270E0A",
        "name": "Obsidian Ink"
      },
      {
        "num": 7,
        "hex": "#EA4528",
        "name": "Ladybug Scarlet"
      },
      {
        "num": 8,
        "hex": "#C2432B",
        "name": "Ladybug Scarlet"
      },
      {
        "num": 9,
        "hex": "#673021",
        "name": "Espresso Cocoa"
      },
      {
        "num": 10,
        "hex": "#E4582E",
        "name": "Tangerine Glow"
      },
      {
        "num": 11,
        "hex": "#422316",
        "name": "Espresso Cocoa"
      },
      {
        "num": 12,
        "hex": "#DC6936",
        "name": "Tangerine Glow"
      },
      {
        "num": 13,
        "hex": "#7D4529",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#FC9058",
        "name": "Warm Honey"
      },
      {
        "num": 15,
        "hex": "#FBA263",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#845834",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#A66A36",
        "name": "Spiced Ginger"
      },
      {
        "num": 18,
        "hex": "#C5803E",
        "name": "Spiced Ginger"
      },
      {
        "num": 19,
        "hex": "#A77947",
        "name": "Spiced Ginger"
      },
      {
        "num": 20,
        "hex": "#F7B467",
        "name": "Buttercream Gold"
      },
      {
        "num": 21,
        "hex": "#E2A04F",
        "name": "Warm Honey"
      },
      {
        "num": 22,
        "hex": "#D09E58",
        "name": "Warm Honey"
      },
      {
        "num": 23,
        "hex": "#EDAE52",
        "name": "Warm Honey"
      },
      {
        "num": 24,
        "hex": "#F3CE78",
        "name": "Buttercream Gold"
      },
      {
        "num": 25,
        "hex": "#A99663",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 26,
        "hex": "#D7BC74",
        "name": "Buttercream Gold"
      },
      {
        "num": 27,
        "hex": "#97191A",
        "name": "Holly Crimson"
      }
    ]
  },
  {
    "id": "cbn-flower-camellia-tea-garden",
    "title": "Camellia & Tea Garden",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-camellia-tea-garden/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-camellia-tea-garden/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-camellia-tea-garden/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-camellia-tea-garden/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-camellia-tea-garden/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-camellia-tea-garden/meta.json",
    "regionCount": 544,
    "palette": [
      {
        "num": 1,
        "hex": "#BD6154",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#D87965",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#7D4C41",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#594E3C",
        "name": "Charcoal Slate"
      },
      {
        "num": 5,
        "hex": "#998A6D",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#D8C8A3",
        "name": "Candy Pink"
      },
      {
        "num": 7,
        "hex": "#EFE2BE",
        "name": "Soft Paper Cream"
      },
      {
        "num": 8,
        "hex": "#393528",
        "name": "Espresso Cocoa"
      },
      {
        "num": 9,
        "hex": "#ADA583",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#73724A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#7F8543",
        "name": "Mistletoe Sage"
      },
      {
        "num": 12,
        "hex": "#A1A974",
        "name": "Hearth Stone"
      },
      {
        "num": 13,
        "hex": "#70835B",
        "name": "Mistletoe Sage"
      },
      {
        "num": 14,
        "hex": "#5A7146",
        "name": "Evergreen Pine"
      },
      {
        "num": 15,
        "hex": "#3A4C32",
        "name": "Charcoal Slate"
      },
      {
        "num": 16,
        "hex": "#E1F0DA",
        "name": "Soft Paper Cream"
      },
      {
        "num": 17,
        "hex": "#232D20",
        "name": "Espresso Cocoa"
      },
      {
        "num": 18,
        "hex": "#91A383",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-flower-magnolia-branch",
    "title": "Magnolia Spring Branch",
    "category": "Flowers",
    "difficulty": "Cozy",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-magnolia-branch/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-magnolia-branch/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-magnolia-branch/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-magnolia-branch/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-magnolia-branch/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-magnolia-branch/meta.json",
    "regionCount": 228,
    "palette": [
      {
        "num": 1,
        "hex": "#D19E9A",
        "name": "Candy Pink"
      },
      {
        "num": 2,
        "hex": "#BAA699",
        "name": "Candy Pink"
      },
      {
        "num": 3,
        "hex": "#E5D6C6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 4,
        "hex": "#9EA273",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#8D9C54",
        "name": "Mistletoe Sage"
      },
      {
        "num": 6,
        "hex": "#7A884A",
        "name": "Mistletoe Sage"
      },
      {
        "num": 7,
        "hex": "#64723E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#BDC9EF",
        "name": "Ice Mint"
      },
      {
        "num": 9,
        "hex": "#D7DFFA",
        "name": "Snowflake White"
      },
      {
        "num": 10,
        "hex": "#B9BBC7",
        "name": "Ice Mint"
      },
      {
        "num": 11,
        "hex": "#7F786F",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#4F4E4B",
        "name": "Charcoal Slate"
      },
      {
        "num": 13,
        "hex": "#494936",
        "name": "Charcoal Slate"
      },
      {
        "num": 14,
        "hex": "#3A302A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 15,
        "hex": "#1A1817",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-flower-foxglove-border",
    "title": "Foxglove Cottage Border",
    "category": "Flowers",
    "difficulty": "Masterpiece",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-foxglove-border/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-foxglove-border/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-foxglove-border/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-foxglove-border/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-foxglove-border/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-foxglove-border/meta.json",
    "regionCount": 500,
    "palette": [
      {
        "num": 1,
        "hex": "#A6755F",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#D6A887",
        "name": "Candy Pink"
      },
      {
        "num": 3,
        "hex": "#6C5C49",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#EACAA3",
        "name": "Candy Pink"
      },
      {
        "num": 5,
        "hex": "#98886D",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#BAA784",
        "name": "Candy Pink"
      },
      {
        "num": 7,
        "hex": "#7C7153",
        "name": "Hearth Stone"
      },
      {
        "num": 8,
        "hex": "#292C20",
        "name": "Espresso Cocoa"
      },
      {
        "num": 9,
        "hex": "#6F874B",
        "name": "Mistletoe Sage"
      },
      {
        "num": 10,
        "hex": "#576B3E",
        "name": "Evergreen Pine"
      },
      {
        "num": 11,
        "hex": "#7D9467",
        "name": "Mistletoe Sage"
      },
      {
        "num": 12,
        "hex": "#384B31",
        "name": "Charcoal Slate"
      },
      {
        "num": 13,
        "hex": "#BFDFE9",
        "name": "Ice Mint"
      },
      {
        "num": 14,
        "hex": "#A06BA2",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#8B4F84",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#744A6E",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#996681",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#9D4C74",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#66394E",
        "name": "Charcoal Slate"
      },
      {
        "num": 20,
        "hex": "#BE8B99",
        "name": "Candy Pink"
      },
      {
        "num": 21,
        "hex": "#9D7D91",
        "name": "Hearth Stone"
      },
      {
        "num": 22,
        "hex": "#766F69",
        "name": "Hearth Stone"
      },
      {
        "num": 23,
        "hex": "#51553F",
        "name": "Charcoal Slate"
      },
      {
        "num": 24,
        "hex": "#47363E",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-flower-bird-of-paradise",
    "title": "Bird of Paradise Conservatory",
    "category": "Flowers",
    "difficulty": "Detailed",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-bird-of-paradise/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-bird-of-paradise/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-bird-of-paradise/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-bird-of-paradise/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-bird-of-paradise/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-bird-of-paradise/meta.json",
    "regionCount": 359,
    "palette": [
      {
        "num": 1,
        "hex": "#783F2C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#9F5033",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#DB6026",
        "name": "Tangerine Glow"
      },
      {
        "num": 4,
        "hex": "#BD5C29",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#4A382C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#E6772B",
        "name": "Tangerine Glow"
      },
      {
        "num": 7,
        "hex": "#D07A3B",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#6D5C4D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#A48160",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#B5B482",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#535231",
        "name": "Charcoal Slate"
      },
      {
        "num": 12,
        "hex": "#D3D49F",
        "name": "Ice Mint"
      },
      {
        "num": 13,
        "hex": "#83854B",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#E4ECD0",
        "name": "Soft Paper Cream"
      },
      {
        "num": 15,
        "hex": "#569F5C",
        "name": "Mistletoe Sage"
      },
      {
        "num": 16,
        "hex": "#2F7B52",
        "name": "Evergreen Pine"
      },
      {
        "num": 17,
        "hex": "#286648",
        "name": "Evergreen Pine"
      },
      {
        "num": 18,
        "hex": "#23503D",
        "name": "Evergreen Pine"
      },
      {
        "num": 19,
        "hex": "#3B476D",
        "name": "Twilight Navy"
      },
      {
        "num": 20,
        "hex": "#B4C6B8",
        "name": "Ice Mint"
      },
      {
        "num": 21,
        "hex": "#878A68",
        "name": "Hearth Stone"
      },
      {
        "num": 22,
        "hex": "#525A4F",
        "name": "Charcoal Slate"
      },
      {
        "num": 23,
        "hex": "#3B3B44",
        "name": "Charcoal Slate"
      },
      {
        "num": 24,
        "hex": "#1F231C",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-flower-chamomile-honey-jar",
    "title": "Chamomile & Honey Jar",
    "category": "Flowers",
    "difficulty": "Cozy",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-chamomile-honey-jar/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-chamomile-honey-jar/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-chamomile-honey-jar/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-chamomile-honey-jar/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-chamomile-honey-jar/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-chamomile-honey-jar/meta.json",
    "regionCount": 256,
    "palette": [
      {
        "num": 1,
        "hex": "#3C1C0E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#160E09",
        "name": "Obsidian Ink"
      },
      {
        "num": 3,
        "hex": "#7C441F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#BD7333",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#C66A19",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#9C7F61",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#BC8C5B",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#D58014",
        "name": "Tangerine Glow"
      },
      {
        "num": 9,
        "hex": "#61513D",
        "name": "Charcoal Slate"
      },
      {
        "num": 10,
        "hex": "#DBC8AC",
        "name": "Peach Whisper"
      },
      {
        "num": 11,
        "hex": "#E49E2F",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#996F17",
        "name": "Cinnamon Bark"
      },
      {
        "num": 13,
        "hex": "#F0E4CA",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#EAB426",
        "name": "Sunflower Ochre"
      },
      {
        "num": 15,
        "hex": "#F4DE80",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#36361E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 17,
        "hex": "#535931",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#6C7838",
        "name": "Forest Moss"
      }
    ]
  },
  {
    "id": "cbn-flower-chrysanthemum-bouquet",
    "title": "Chrysanthemum Autumn Bouquet",
    "category": "Flowers",
    "difficulty": "Masterpiece",
    "description": "Flowers Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-flower-chrysanthemum-bouquet/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-flower-chrysanthemum-bouquet/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-flower-chrysanthemum-bouquet/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-flower-chrysanthemum-bouquet/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-flower-chrysanthemum-bouquet/idmap.png",
    "metaUrl": "/assets/cbn/cbn-flower-chrysanthemum-bouquet/meta.json",
    "regionCount": 341,
    "palette": [
      {
        "num": 1,
        "hex": "#561E1C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#260C0A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#100503",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#83361D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#341D14",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#A5461F",
        "name": "Holly Crimson"
      },
      {
        "num": 7,
        "hex": "#5E3A24",
        "name": "Espresso Cocoa"
      },
      {
        "num": 8,
        "hex": "#7C614F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#784F32",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#8E6443",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#B16E2E",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#9D652D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 13,
        "hex": "#B79670",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#BD8239",
        "name": "Spiced Ginger"
      },
      {
        "num": 15,
        "hex": "#D1B188",
        "name": "Candy Pink"
      },
      {
        "num": 16,
        "hex": "#3F2E19",
        "name": "Espresso Cocoa"
      },
      {
        "num": 17,
        "hex": "#D5963F",
        "name": "Warm Honey"
      },
      {
        "num": 18,
        "hex": "#5F5134",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#4B491F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 20,
        "hex": "#69272B",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-spider-daisy-petal",
    "title": "Jumping Spider on Daisy Petal",
    "category": "Critters",
    "difficulty": "Detailed",
    "description": "Critters Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-spider-daisy-petal/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-spider-daisy-petal/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-spider-daisy-petal/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-spider-daisy-petal/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-spider-daisy-petal/idmap.png",
    "metaUrl": "/assets/cbn/cbn-spider-daisy-petal/meta.json",
    "regionCount": 349,
    "palette": [
      {
        "num": 1,
        "hex": "#D2908D",
        "name": "Blossom Rose"
      },
      {
        "num": 2,
        "hex": "#C13B1D",
        "name": "Ladybug Scarlet"
      },
      {
        "num": 3,
        "hex": "#94796D",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#E6B797",
        "name": "Peach Whisper"
      },
      {
        "num": 5,
        "hex": "#AB5E29",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#4A3526",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#875735",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#C0935F",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#D8984B",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#E19127",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#E8B93A",
        "name": "Sunflower Ochre"
      },
      {
        "num": 12,
        "hex": "#110F0A",
        "name": "Obsidian Ink"
      },
      {
        "num": 13,
        "hex": "#F5ECD3",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#F6EBAB",
        "name": "Peach Whisper"
      },
      {
        "num": 15,
        "hex": "#E9DD76",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#9F9B50",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 17,
        "hex": "#BCBD57",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 18,
        "hex": "#BDC277",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 19,
        "hex": "#828C4D",
        "name": "Forest Moss"
      },
      {
        "num": 20,
        "hex": "#647848",
        "name": "Forest Moss"
      },
      {
        "num": 21,
        "hex": "#364027",
        "name": "Espresso Cocoa"
      },
      {
        "num": 22,
        "hex": "#8AA4C4",
        "name": "Frost Sky"
      },
      {
        "num": 23,
        "hex": "#BDC0B0",
        "name": "Silver Mist"
      },
      {
        "num": 24,
        "hex": "#4B6452",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-spider-acorn-cap",
    "title": "Jumping Spider in Acorn Cap",
    "category": "Critters",
    "difficulty": "Detailed",
    "description": "Critters Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-spider-acorn-cap/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-spider-acorn-cap/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-spider-acorn-cap/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-spider-acorn-cap/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-spider-acorn-cap/idmap.png",
    "metaUrl": "/assets/cbn/cbn-spider-acorn-cap/meta.json",
    "regionCount": 341,
    "palette": [
      {
        "num": 1,
        "hex": "#A64B27",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#2F1B12",
        "name": "Obsidian Ink"
      },
      {
        "num": 3,
        "hex": "#5C301E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#0F0804",
        "name": "Obsidian Ink"
      },
      {
        "num": 5,
        "hex": "#8E552F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#D5742C",
        "name": "Tangerine Glow"
      },
      {
        "num": 7,
        "hex": "#9A6C4A",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#49311E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 9,
        "hex": "#6E4C31",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#B66F2F",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#C79563",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#C38530",
        "name": "Spiced Ginger"
      },
      {
        "num": 13,
        "hex": "#79643C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#846319",
        "name": "Cinnamon Bark"
      },
      {
        "num": 15,
        "hex": "#D4B659",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#9B8F58",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#D1CB3C",
        "name": "Sunflower Ochre"
      },
      {
        "num": 18,
        "hex": "#7F7F22",
        "name": "Forest Moss"
      },
      {
        "num": 19,
        "hex": "#575717",
        "name": "Espresso Cocoa"
      },
      {
        "num": 20,
        "hex": "#999B29",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 21,
        "hex": "#A04664",
        "name": "Holly Crimson"
      },
      {
        "num": 22,
        "hex": "#FDFCFD",
        "name": "Snowflake White"
      }
    ]
  },
  {
    "id": "cbn-cat-cardboard-box",
    "title": "Ginger Tabby in Cardboard Box",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-cardboard-box/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-cardboard-box/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-cardboard-box/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-cardboard-box/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-cardboard-box/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-cardboard-box/meta.json",
    "regionCount": 221,
    "palette": [
      {
        "num": 1,
        "hex": "#823726",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#633D2C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#956242",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#89674F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#A88872",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#CA7B40",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#CA9260",
        "name": "Warm Honey"
      },
      {
        "num": 8,
        "hex": "#2A1F14",
        "name": "Obsidian Ink"
      },
      {
        "num": 9,
        "hex": "#C8A681",
        "name": "Blossom Rose"
      },
      {
        "num": 10,
        "hex": "#F3BD7C",
        "name": "Buttercream Gold"
      },
      {
        "num": 11,
        "hex": "#D7C1A4",
        "name": "Peach Whisper"
      },
      {
        "num": 12,
        "hex": "#FEFBE4",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#4B4923",
        "name": "Espresso Cocoa"
      },
      {
        "num": 14,
        "hex": "#A4A845",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 15,
        "hex": "#677028",
        "name": "Forest Moss"
      },
      {
        "num": 16,
        "hex": "#5D6E6B",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-cat-piano-keys",
    "title": "Tuxedo Cat on Piano Keys",
    "category": "Cats",
    "difficulty": "Detailed",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-piano-keys/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-piano-keys/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-piano-keys/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-piano-keys/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-piano-keys/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-piano-keys/meta.json",
    "regionCount": 194,
    "palette": [
      {
        "num": 1,
        "hex": "#461712",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#301A15",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#6C2B1B",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#1D1412",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#8F4323",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#876351",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#B16137",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#643B24",
        "name": "Espresso Cocoa"
      },
      {
        "num": 9,
        "hex": "#B19377",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#7B5329",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#CEB698",
        "name": "Candy Pink"
      },
      {
        "num": 12,
        "hex": "#EEDFCB",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#C39243",
        "name": "Warm Honey"
      },
      {
        "num": 14,
        "hex": "#D8BB88",
        "name": "Candy Pink"
      },
      {
        "num": 15,
        "hex": "#F5D990",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#827F46",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#434425",
        "name": "Espresso Cocoa"
      },
      {
        "num": 18,
        "hex": "#9D817C",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#473D36",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-cat-calico-fairy-lights",
    "title": "Calico Cat & Fairy Lights",
    "category": "Cats",
    "difficulty": "Masterpiece",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-calico-fairy-lights/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-calico-fairy-lights/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-calico-fairy-lights/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-calico-fairy-lights/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-calico-fairy-lights/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-calico-fairy-lights/meta.json",
    "regionCount": 269,
    "palette": [
      {
        "num": 1,
        "hex": "#130D0D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#905C56",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#614339",
        "name": "Charcoal Slate"
      },
      {
        "num": 4,
        "hex": "#967367",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#AE8471",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#C79D86",
        "name": "Candy Pink"
      },
      {
        "num": 7,
        "hex": "#805841",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#AA764C",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#DAA77F",
        "name": "Candy Pink"
      },
      {
        "num": 10,
        "hex": "#3C2F25",
        "name": "Espresso Cocoa"
      },
      {
        "num": 11,
        "hex": "#CC7E3D",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#EAC9AA",
        "name": "Candy Pink"
      },
      {
        "num": 13,
        "hex": "#C28F57",
        "name": "Spiced Ginger"
      },
      {
        "num": 14,
        "hex": "#E9BD89",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#948B6C",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#515F7D",
        "name": "Twilight Navy"
      },
      {
        "num": 17,
        "hex": "#9E969A",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#988783",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#887781",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#6C727F",
        "name": "Hearth Stone"
      },
      {
        "num": 21,
        "hex": "#654E4F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 22,
        "hex": "#423F51",
        "name": "Charcoal Slate"
      },
      {
        "num": 23,
        "hex": "#382F39",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-cat-maine-coon-rocker",
    "title": "Maine Coon on Porch Rocker",
    "category": "Cats",
    "difficulty": "Detailed",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-maine-coon-rocker/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-maine-coon-rocker/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-maine-coon-rocker/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-maine-coon-rocker/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-maine-coon-rocker/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-maine-coon-rocker/meta.json",
    "regionCount": 361,
    "palette": [
      {
        "num": 1,
        "hex": "#2E1912",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#7E3C24",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#AC4C21",
        "name": "Holly Crimson"
      },
      {
        "num": 4,
        "hex": "#A65936",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#523122",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#D06B28",
        "name": "Tangerine Glow"
      },
      {
        "num": 7,
        "hex": "#7C5F49",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#67472D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 9,
        "hex": "#B16D33",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#EE852A",
        "name": "Tangerine Glow"
      },
      {
        "num": 11,
        "hex": "#B38355",
        "name": "Spiced Ginger"
      },
      {
        "num": 12,
        "hex": "#42382D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 13,
        "hex": "#AC8D6C",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#DA8D3A",
        "name": "Warm Honey"
      },
      {
        "num": 15,
        "hex": "#927B62",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#835E32",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#E4AD65",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#C2914B",
        "name": "Warm Honey"
      },
      {
        "num": 19,
        "hex": "#C2A06D",
        "name": "Warm Honey"
      },
      {
        "num": 20,
        "hex": "#EDC588",
        "name": "Buttercream Gold"
      },
      {
        "num": 21,
        "hex": "#E5CCA1",
        "name": "Candy Pink"
      },
      {
        "num": 22,
        "hex": "#A69F84",
        "name": "Hearth Stone"
      },
      {
        "num": 23,
        "hex": "#EAEAD6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 24,
        "hex": "#615546",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-cat-kittens-milk-bowl",
    "title": "Two Kittens & Milk Bowl",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-kittens-milk-bowl/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-kittens-milk-bowl/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-kittens-milk-bowl/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-kittens-milk-bowl/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-kittens-milk-bowl/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-kittens-milk-bowl/meta.json",
    "regionCount": 196,
    "palette": [
      {
        "num": 1,
        "hex": "#A26047",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#1F1510",
        "name": "Obsidian Ink"
      },
      {
        "num": 3,
        "hex": "#5D4538",
        "name": "Charcoal Slate"
      },
      {
        "num": 4,
        "hex": "#DD9B75",
        "name": "Blossom Rose"
      },
      {
        "num": 5,
        "hex": "#C68D66",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#9F775A",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#D0864C",
        "name": "Warm Honey"
      },
      {
        "num": 8,
        "hex": "#BEB2A5",
        "name": "Silver Mist"
      },
      {
        "num": 9,
        "hex": "#F1BD85",
        "name": "Peach Whisper"
      },
      {
        "num": 10,
        "hex": "#C2A27E",
        "name": "Blossom Rose"
      },
      {
        "num": 11,
        "hex": "#988771",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#EFE3CF",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#FBEAC0",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#66613B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 15,
        "hex": "#657685",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#303235",
        "name": "Obsidian Ink"
      }
    ]
  },
  {
    "id": "cbn-cat-sunlit-laundry",
    "title": "Cat Curled in Sunlit Laundry",
    "category": "Cats",
    "difficulty": "Cozy",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-sunlit-laundry/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-sunlit-laundry/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-sunlit-laundry/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-sunlit-laundry/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-sunlit-laundry/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-sunlit-laundry/meta.json",
    "regionCount": 181,
    "palette": [
      {
        "num": 1,
        "hex": "#AE877D",
        "name": "Hearth Stone"
      },
      {
        "num": 2,
        "hex": "#1A120D",
        "name": "Obsidian Ink"
      },
      {
        "num": 3,
        "hex": "#5F493B",
        "name": "Charcoal Slate"
      },
      {
        "num": 4,
        "hex": "#856C58",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#A67F5E",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#B19D86",
        "name": "Silver Mist"
      },
      {
        "num": 7,
        "hex": "#DDB885",
        "name": "Peach Whisper"
      },
      {
        "num": 8,
        "hex": "#D9B36A",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#E6D6A9",
        "name": "Peach Whisper"
      },
      {
        "num": 10,
        "hex": "#F6EDCF",
        "name": "Soft Paper Cream"
      },
      {
        "num": 11,
        "hex": "#C2BF9C",
        "name": "Silver Mist"
      },
      {
        "num": 12,
        "hex": "#C4C86D",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#68703F",
        "name": "Forest Moss"
      },
      {
        "num": 14,
        "hex": "#AEB97C",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 15,
        "hex": "#A48E9A",
        "name": "Silver Mist"
      }
    ]
  },
  {
    "id": "cbn-cat-goldfish-bowl",
    "title": "Cat Watching Goldfish Bowl",
    "category": "Cats",
    "difficulty": "Detailed",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-goldfish-bowl/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-goldfish-bowl/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-goldfish-bowl/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-goldfish-bowl/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-goldfish-bowl/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-goldfish-bowl/meta.json",
    "regionCount": 339,
    "palette": [
      {
        "num": 1,
        "hex": "#1D0E0A",
        "name": "Obsidian Ink"
      },
      {
        "num": 2,
        "hex": "#49291D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#7D3A1E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#6A402C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#DA6F32",
        "name": "Tangerine Glow"
      },
      {
        "num": 6,
        "hex": "#95725C",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#AF7A54",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#B26F3E",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#85572E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#EEA859",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#BC9D7A",
        "name": "Blossom Rose"
      },
      {
        "num": 12,
        "hex": "#F2C98C",
        "name": "Peach Whisper"
      },
      {
        "num": 13,
        "hex": "#EACDA2",
        "name": "Peach Whisper"
      },
      {
        "num": 14,
        "hex": "#655436",
        "name": "Cinnamon Bark"
      },
      {
        "num": 15,
        "hex": "#F9BE49",
        "name": "Sunflower Ochre"
      },
      {
        "num": 16,
        "hex": "#FCF7DE",
        "name": "Soft Paper Cream"
      },
      {
        "num": 17,
        "hex": "#38361F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 18,
        "hex": "#565B2C",
        "name": "Charcoal Slate"
      },
      {
        "num": 19,
        "hex": "#A0B151",
        "name": "Meadow Chartreuse"
      },
      {
        "num": 20,
        "hex": "#667B40",
        "name": "Forest Moss"
      },
      {
        "num": 21,
        "hex": "#749145",
        "name": "Forest Moss"
      },
      {
        "num": 22,
        "hex": "#AFCB9E",
        "name": "Silver Mist"
      },
      {
        "num": 23,
        "hex": "#E1F3D7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 24,
        "hex": "#92B087",
        "name": "Mistletoe Sage"
      }
    ]
  },
  {
    "id": "cbn-cat-autumn-leaves",
    "title": "Sleepy Cat in Autumn Leaves",
    "category": "Cats",
    "difficulty": "Masterpiece",
    "description": "Cats Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-cat-autumn-leaves/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-cat-autumn-leaves/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-cat-autumn-leaves/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-cat-autumn-leaves/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-cat-autumn-leaves/idmap.png",
    "metaUrl": "/assets/cbn/cbn-cat-autumn-leaves/meta.json",
    "regionCount": 227,
    "palette": [
      {
        "num": 1,
        "hex": "#8B2D20",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#190A07",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#441910",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#BA4428",
        "name": "Holly Crimson"
      },
      {
        "num": 5,
        "hex": "#74381E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#9B4B21",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#C06A2B",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#A86028",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#CBA17C",
        "name": "Candy Pink"
      },
      {
        "num": 10,
        "hex": "#8C5C2B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#61472C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 12,
        "hex": "#E99C4C",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#443422",
        "name": "Espresso Cocoa"
      },
      {
        "num": 14,
        "hex": "#D8A156",
        "name": "Warm Honey"
      },
      {
        "num": 15,
        "hex": "#937C58",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#776545",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#F7CC81",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#F7E6C7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 19,
        "hex": "#847636",
        "name": "Cinnamon Bark"
      },
      {
        "num": 20,
        "hex": "#92812C",
        "name": "Spiced Ginger"
      },
      {
        "num": 21,
        "hex": "#A99C37",
        "name": "Spiced Ginger"
      },
      {
        "num": 22,
        "hex": "#5F5A1C",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-home-sunlit-conservatory",
    "title": "Sunlit Glass Conservatory",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-sunlit-conservatory/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-sunlit-conservatory/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-sunlit-conservatory/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-sunlit-conservatory/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-sunlit-conservatory/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-sunlit-conservatory/meta.json",
    "regionCount": 513,
    "palette": [
      {
        "num": 1,
        "hex": "#B57A43",
        "name": "Spiced Ginger"
      },
      {
        "num": 2,
        "hex": "#7D5A38",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#61472C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#A58559",
        "name": "Spiced Ginger"
      },
      {
        "num": 5,
        "hex": "#C19961",
        "name": "Warm Honey"
      },
      {
        "num": 6,
        "hex": "#392F1E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#F2CF88",
        "name": "Buttercream Gold"
      },
      {
        "num": 8,
        "hex": "#E1C772",
        "name": "Buttercream Gold"
      },
      {
        "num": 9,
        "hex": "#B7AE6D",
        "name": "Warm Honey"
      },
      {
        "num": 10,
        "hex": "#A89D45",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#BFB248",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#DDD9AB",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#908B49",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#FBF8CB",
        "name": "Soft Paper Cream"
      },
      {
        "num": 15,
        "hex": "#B8B996",
        "name": "Ice Mint"
      },
      {
        "num": 16,
        "hex": "#727436",
        "name": "Cinnamon Bark"
      },
      {
        "num": 17,
        "hex": "#444527",
        "name": "Espresso Cocoa"
      },
      {
        "num": 18,
        "hex": "#7F8158",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#5D5F2E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 20,
        "hex": "#999D6B",
        "name": "Hearth Stone"
      },
      {
        "num": 21,
        "hex": "#E1E9CD",
        "name": "Soft Paper Cream"
      },
      {
        "num": 22,
        "hex": "#5E6448",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-home-coastal-sunroom",
    "title": "Coastal Driftwood Sunroom",
    "category": "Home Layouts",
    "difficulty": "Cozy",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-coastal-sunroom/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-coastal-sunroom/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-coastal-sunroom/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-coastal-sunroom/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-coastal-sunroom/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-coastal-sunroom/meta.json",
    "regionCount": 236,
    "palette": [
      {
        "num": 1,
        "hex": "#231C16",
        "name": "Obsidian Ink"
      },
      {
        "num": 2,
        "hex": "#645645",
        "name": "Charcoal Slate"
      },
      {
        "num": 3,
        "hex": "#978265",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#CAB28B",
        "name": "Blossom Rose"
      },
      {
        "num": 5,
        "hex": "#D7CBB3",
        "name": "Peach Whisper"
      },
      {
        "num": 6,
        "hex": "#E5DFCB",
        "name": "Soft Paper Cream"
      },
      {
        "num": 7,
        "hex": "#E8F8F1",
        "name": "Snowflake White"
      },
      {
        "num": 8,
        "hex": "#D4F0F5",
        "name": "Snowflake White"
      },
      {
        "num": 9,
        "hex": "#B2C0BD",
        "name": "Silver Mist"
      },
      {
        "num": 10,
        "hex": "#BDB9AF",
        "name": "Silver Mist"
      },
      {
        "num": 11,
        "hex": "#9F988B",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#919C7C",
        "name": "Mistletoe Sage"
      },
      {
        "num": 13,
        "hex": "#87857D",
        "name": "Hearth Stone"
      },
      {
        "num": 14,
        "hex": "#6E6D66",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#4A4840",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-home-parisian-balcony",
    "title": "Parisian Balcony Bistro",
    "category": "Home Layouts",
    "difficulty": "Detailed",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-parisian-balcony/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-parisian-balcony/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-parisian-balcony/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-parisian-balcony/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-parisian-balcony/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-parisian-balcony/meta.json",
    "regionCount": 355,
    "palette": [
      {
        "num": 1,
        "hex": "#6A4D45",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#4C2519",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#66382A",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#94482B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#4F372D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#7E5747",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#AB562E",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#9A6E56",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#A56846",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#B98A64",
        "name": "Spiced Ginger"
      },
      {
        "num": 11,
        "hex": "#DA945B",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#D8B392",
        "name": "Candy Pink"
      },
      {
        "num": 13,
        "hex": "#F4BC82",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#D1AE7E",
        "name": "Candy Pink"
      },
      {
        "num": 15,
        "hex": "#6F5630",
        "name": "Cinnamon Bark"
      },
      {
        "num": 16,
        "hex": "#EBC991",
        "name": "Buttercream Gold"
      },
      {
        "num": 17,
        "hex": "#72515C",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-home-nordic-sauna",
    "title": "Warm Timber Sauna & Spa",
    "category": "Home Layouts",
    "difficulty": "Cozy",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-nordic-sauna/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-nordic-sauna/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-nordic-sauna/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-nordic-sauna/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-nordic-sauna/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-nordic-sauna/meta.json",
    "regionCount": 239,
    "palette": [
      {
        "num": 1,
        "hex": "#35261F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#562F1E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#723F26",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#885131",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#D8793F",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#7A573F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#AF6B3E",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#C48351",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#AB815A",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#4D402C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 11,
        "hex": "#6F6741",
        "name": "Cinnamon Bark"
      },
      {
        "num": 12,
        "hex": "#455965",
        "name": "Twilight Navy"
      },
      {
        "num": 13,
        "hex": "#D2DDE6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#6C8199",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#9CB0C8",
        "name": "Silver Mist"
      },
      {
        "num": 16,
        "hex": "#9C9FAA",
        "name": "Silver Mist"
      },
      {
        "num": 17,
        "hex": "#847873",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-home-brick-vinyl-loft",
    "title": "Vintage Vinyl & Plant Loft",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-brick-vinyl-loft/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-brick-vinyl-loft/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-brick-vinyl-loft/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-brick-vinyl-loft/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-brick-vinyl-loft/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-brick-vinyl-loft/meta.json",
    "regionCount": 514,
    "palette": [
      {
        "num": 1,
        "hex": "#874021",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#C1663E",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#5C3727",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#6F412C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#5E4639",
        "name": "Charcoal Slate"
      },
      {
        "num": 6,
        "hex": "#8A583B",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#775842",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#AA7148",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#A48367",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#382E25",
        "name": "Espresso Cocoa"
      },
      {
        "num": 11,
        "hex": "#D69351",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#EAB178",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#BA8B5C",
        "name": "Spiced Ginger"
      },
      {
        "num": 14,
        "hex": "#EAAB53",
        "name": "Warm Honey"
      },
      {
        "num": 15,
        "hex": "#DAC79B",
        "name": "Candy Pink"
      },
      {
        "num": 16,
        "hex": "#EDE1BC",
        "name": "Soft Paper Cream"
      },
      {
        "num": 17,
        "hex": "#B7A35C",
        "name": "Warm Honey"
      },
      {
        "num": 18,
        "hex": "#746B37",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#9C9668",
        "name": "Hearth Stone"
      },
      {
        "num": 20,
        "hex": "#9F9E45",
        "name": "Spiced Ginger"
      },
      {
        "num": 21,
        "hex": "#4F5027",
        "name": "Charcoal Slate"
      },
      {
        "num": 22,
        "hex": "#A6C29D",
        "name": "Ice Mint"
      },
      {
        "num": 23,
        "hex": "#EEFAF3",
        "name": "Snowflake White"
      },
      {
        "num": 24,
        "hex": "#706658",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-home-ceramicist-studio",
    "title": "Minimalist Ceramicist Studio",
    "category": "Home Layouts",
    "difficulty": "Detailed",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-ceramicist-studio/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-ceramicist-studio/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-ceramicist-studio/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-ceramicist-studio/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-ceramicist-studio/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-ceramicist-studio/meta.json",
    "regionCount": 301,
    "palette": [
      {
        "num": 1,
        "hex": "#1B0F0B",
        "name": "Obsidian Ink"
      },
      {
        "num": 2,
        "hex": "#2F2019",
        "name": "Obsidian Ink"
      },
      {
        "num": 3,
        "hex": "#674E3C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#866248",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#977860",
        "name": "Hearth Stone"
      },
      {
        "num": 6,
        "hex": "#7E6D5D",
        "name": "Hearth Stone"
      },
      {
        "num": 7,
        "hex": "#C39972",
        "name": "Blossom Rose"
      },
      {
        "num": 8,
        "hex": "#DEBA92",
        "name": "Peach Whisper"
      },
      {
        "num": 9,
        "hex": "#B39B7E",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#DCCDB4",
        "name": "Peach Whisper"
      },
      {
        "num": 11,
        "hex": "#F7EDD2",
        "name": "Soft Paper Cream"
      },
      {
        "num": 12,
        "hex": "#FEF8E6",
        "name": "Soft Paper Cream"
      },
      {
        "num": 13,
        "hex": "#B7B295",
        "name": "Silver Mist"
      },
      {
        "num": 14,
        "hex": "#919364",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#7A7D52",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#5D623C",
        "name": "Forest Moss"
      },
      {
        "num": 17,
        "hex": "#52483E",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-home-attic-bunk-nook",
    "title": "Cozy Attic Bunk-Bed Nook",
    "category": "Home Layouts",
    "difficulty": "Cozy",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-attic-bunk-nook/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-attic-bunk-nook/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-attic-bunk-nook/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-attic-bunk-nook/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-attic-bunk-nook/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-attic-bunk-nook/meta.json",
    "regionCount": 213,
    "palette": [
      {
        "num": 1,
        "hex": "#24140D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#4D2917",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#D87234",
        "name": "Tangerine Glow"
      },
      {
        "num": 4,
        "hex": "#6C3C1F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#A36B43",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#655141",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#A0622E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#BC7434",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#896B51",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#A18361",
        "name": "Hearth Stone"
      },
      {
        "num": 11,
        "hex": "#DD9C43",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#D1A667",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#F1C169",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#4C5293",
        "name": "Twilight Navy"
      },
      {
        "num": 15,
        "hex": "#887177",
        "name": "Hearth Stone"
      },
      {
        "num": 16,
        "hex": "#303027",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-home-stone-wine-cellar",
    "title": "Rustic Stone Bread Cellar",
    "category": "Home Layouts",
    "difficulty": "Masterpiece",
    "description": "Home Layouts Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-home-stone-wine-cellar/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-home-stone-wine-cellar/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-home-stone-wine-cellar/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-home-stone-wine-cellar/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-home-stone-wine-cellar/idmap.png",
    "metaUrl": "/assets/cbn/cbn-home-stone-wine-cellar/meta.json",
    "regionCount": 314,
    "palette": [
      {
        "num": 1,
        "hex": "#512D1D",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#312118",
        "name": "Espresso Cocoa"
      },
      {
        "num": 3,
        "hex": "#1D130E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#784B2E",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#593B28",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#945C35",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#B0652F",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#A46D43",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#BB7940",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#DD8F49",
        "name": "Warm Honey"
      },
      {
        "num": 11,
        "hex": "#AA8767",
        "name": "Hearth Stone"
      },
      {
        "num": 12,
        "hex": "#D9AF81",
        "name": "Candy Pink"
      },
      {
        "num": 13,
        "hex": "#CD9559",
        "name": "Warm Honey"
      },
      {
        "num": 14,
        "hex": "#F1AF5E",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#EBA23F",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#F3CE83",
        "name": "Buttercream Gold"
      },
      {
        "num": 17,
        "hex": "#685928",
        "name": "Cinnamon Bark"
      }
    ]
  },
  {
    "id": "cbn-holiday-weenie-sweater-tree",
    "title": "Weenie Dog Sweater by Tree",
    "category": "Weenie Dogs",
    "difficulty": "Cozy",
    "description": "Weenie Dogs Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-holiday-weenie-sweater-tree/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-holiday-weenie-sweater-tree/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-holiday-weenie-sweater-tree/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-holiday-weenie-sweater-tree/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-holiday-weenie-sweater-tree/idmap.png",
    "metaUrl": "/assets/cbn/cbn-holiday-weenie-sweater-tree/meta.json",
    "regionCount": 283,
    "palette": [
      {
        "num": 1,
        "hex": "#742826",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#962E26",
        "name": "Holly Crimson"
      },
      {
        "num": 3,
        "hex": "#BA3D2F",
        "name": "Holly Crimson"
      },
      {
        "num": 4,
        "hex": "#3E1F16",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#59392C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#904D2A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#CD8F69",
        "name": "Warm Honey"
      },
      {
        "num": 8,
        "hex": "#D37232",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#AD6431",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#221A11",
        "name": "Obsidian Ink"
      },
      {
        "num": 11,
        "hex": "#D19242",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#F9DC8C",
        "name": "Buttercream Gold"
      },
      {
        "num": 13,
        "hex": "#7D6A30",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#C0BBA7",
        "name": "Silver Mist"
      },
      {
        "num": 15,
        "hex": "#3B4023",
        "name": "Espresso Cocoa"
      },
      {
        "num": 16,
        "hex": "#476337",
        "name": "Evergreen Pine"
      },
      {
        "num": 17,
        "hex": "#505B6D",
        "name": "Twilight Navy"
      },
      {
        "num": 18,
        "hex": "#373648",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-holiday-hamster-gingerbread",
    "title": "Hamster in Gingerbread House",
    "category": "Cozy Hamsters",
    "difficulty": "Detailed",
    "description": "Cozy Hamsters Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-holiday-hamster-gingerbread/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-holiday-hamster-gingerbread/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-holiday-hamster-gingerbread/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-holiday-hamster-gingerbread/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-holiday-hamster-gingerbread/idmap.png",
    "metaUrl": "/assets/cbn/cbn-holiday-hamster-gingerbread/meta.json",
    "regionCount": 197,
    "palette": [
      {
        "num": 1,
        "hex": "#C64941",
        "name": "Holly Crimson"
      },
      {
        "num": 2,
        "hex": "#D1726B",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#CF8E87",
        "name": "Candy Pink"
      },
      {
        "num": 4,
        "hex": "#5C3B31",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#7F4E39",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#B47A4B",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#EACDAC",
        "name": "Soft Paper Cream"
      },
      {
        "num": 8,
        "hex": "#DFA562",
        "name": "Warm Honey"
      },
      {
        "num": 9,
        "hex": "#F8DB99",
        "name": "Buttercream Gold"
      },
      {
        "num": 10,
        "hex": "#DCB94F",
        "name": "Buttercream Gold"
      },
      {
        "num": 11,
        "hex": "#5FB054",
        "name": "Mistletoe Sage"
      },
      {
        "num": 12,
        "hex": "#4C8844",
        "name": "Evergreen Pine"
      },
      {
        "num": 13,
        "hex": "#374A6E",
        "name": "Twilight Navy"
      },
      {
        "num": 14,
        "hex": "#9BA2C0",
        "name": "Frost Sky"
      },
      {
        "num": 15,
        "hex": "#A03639",
        "name": "Holly Crimson"
      },
      {
        "num": 16,
        "hex": "#E5DFE1",
        "name": "Soft Paper Cream"
      },
      {
        "num": 17,
        "hex": "#C5C6D4",
        "name": "Ice Mint"
      },
      {
        "num": 18,
        "hex": "#A38E8C",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#4A5B61",
        "name": "Twilight Navy"
      },
      {
        "num": 20,
        "hex": "#2B2625",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-seasonal-autumn-diner-pie",
    "title": "Autumn Diner Pie Booth",
    "category": "2000s Fall",
    "difficulty": "Detailed",
    "description": "2000s Fall Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-seasonal-autumn-diner-pie/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-seasonal-autumn-diner-pie/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-seasonal-autumn-diner-pie/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-seasonal-autumn-diner-pie/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-seasonal-autumn-diner-pie/idmap.png",
    "metaUrl": "/assets/cbn/cbn-seasonal-autumn-diner-pie/meta.json",
    "regionCount": 188,
    "palette": [
      {
        "num": 1,
        "hex": "#703D1F",
        "name": "Cinnamon Bark"
      },
      {
        "num": 2,
        "hex": "#645143",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#876E5B",
        "name": "Hearth Stone"
      },
      {
        "num": 4,
        "hex": "#A06230",
        "name": "Cinnamon Bark"
      },
      {
        "num": 5,
        "hex": "#201913",
        "name": "Espresso Cocoa"
      },
      {
        "num": 6,
        "hex": "#A27B55",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#D27D29",
        "name": "Tangerine Glow"
      },
      {
        "num": 8,
        "hex": "#BE864C",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#A28669",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#C7A475",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#DCC4A0",
        "name": "Candy Pink"
      },
      {
        "num": 12,
        "hex": "#EAAC47",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#ECCE99",
        "name": "Buttercream Gold"
      },
      {
        "num": 14,
        "hex": "#F2C467",
        "name": "Buttercream Gold"
      },
      {
        "num": 15,
        "hex": "#EFF1D7",
        "name": "Soft Paper Cream"
      },
      {
        "num": 16,
        "hex": "#67947D",
        "name": "Mistletoe Sage"
      },
      {
        "num": 17,
        "hex": "#7BAC99",
        "name": "Mistletoe Sage"
      },
      {
        "num": 18,
        "hex": "#38786C",
        "name": "Twilight Navy"
      },
      {
        "num": 19,
        "hex": "#214944",
        "name": "Evergreen Pine"
      }
    ]
  },
  {
    "id": "cbn-seasonal-halloween-porch",
    "title": "Halloween Lantern Porch",
    "category": "2000s Halloween",
    "difficulty": "Masterpiece",
    "description": "2000s Halloween Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-seasonal-halloween-porch/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-seasonal-halloween-porch/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-seasonal-halloween-porch/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-seasonal-halloween-porch/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-seasonal-halloween-porch/idmap.png",
    "metaUrl": "/assets/cbn/cbn-seasonal-halloween-porch/meta.json",
    "regionCount": 402,
    "palette": [
      {
        "num": 1,
        "hex": "#42201C",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#B26B61",
        "name": "Spiced Ginger"
      },
      {
        "num": 3,
        "hex": "#6A2A1F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#604742",
        "name": "Charcoal Slate"
      },
      {
        "num": 5,
        "hex": "#BD461D",
        "name": "Holly Crimson"
      },
      {
        "num": 6,
        "hex": "#4C3831",
        "name": "Espresso Cocoa"
      },
      {
        "num": 7,
        "hex": "#7C4027",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#AB5120",
        "name": "Holly Crimson"
      },
      {
        "num": 9,
        "hex": "#704B35",
        "name": "Cinnamon Bark"
      },
      {
        "num": 10,
        "hex": "#915832",
        "name": "Cinnamon Bark"
      },
      {
        "num": 11,
        "hex": "#D5691F",
        "name": "Tangerine Glow"
      },
      {
        "num": 12,
        "hex": "#8F6344",
        "name": "Cinnamon Bark"
      },
      {
        "num": 13,
        "hex": "#B66423",
        "name": "Spiced Ginger"
      },
      {
        "num": 14,
        "hex": "#B87D46",
        "name": "Spiced Ginger"
      },
      {
        "num": 15,
        "hex": "#EDA45C",
        "name": "Warm Honey"
      },
      {
        "num": 16,
        "hex": "#E18E31",
        "name": "Warm Honey"
      },
      {
        "num": 17,
        "hex": "#F6C26B",
        "name": "Buttercream Gold"
      },
      {
        "num": 18,
        "hex": "#363826",
        "name": "Espresso Cocoa"
      },
      {
        "num": 19,
        "hex": "#4B4578",
        "name": "Twilight Navy"
      },
      {
        "num": 20,
        "hex": "#2E2A44",
        "name": "Charcoal Slate"
      },
      {
        "num": 21,
        "hex": "#77436A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 22,
        "hex": "#8E5B6C",
        "name": "Hearth Stone"
      },
      {
        "num": 23,
        "hex": "#2A2627",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-seasonal-snowy-lighthouse",
    "title": "Snowy Lighthouse Harbor",
    "category": "Cozy Winter",
    "difficulty": "Masterpiece",
    "description": "Cozy Winter Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-seasonal-snowy-lighthouse/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-seasonal-snowy-lighthouse/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-seasonal-snowy-lighthouse/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-seasonal-snowy-lighthouse/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-seasonal-snowy-lighthouse/idmap.png",
    "metaUrl": "/assets/cbn/cbn-seasonal-snowy-lighthouse/meta.json",
    "regionCount": 509,
    "palette": [
      {
        "num": 1,
        "hex": "#452A29",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#863B32",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#703B34",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#B24637",
        "name": "Holly Crimson"
      },
      {
        "num": 5,
        "hex": "#5A433D",
        "name": "Charcoal Slate"
      },
      {
        "num": 6,
        "hex": "#BB5834",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#96553A",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#957A6E",
        "name": "Hearth Stone"
      },
      {
        "num": 9,
        "hex": "#D86F3B",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#C6A592",
        "name": "Blossom Rose"
      },
      {
        "num": 11,
        "hex": "#755D4C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 12,
        "hex": "#D99C69",
        "name": "Warm Honey"
      },
      {
        "num": 13,
        "hex": "#F2DCC8",
        "name": "Soft Paper Cream"
      },
      {
        "num": 14,
        "hex": "#A78151",
        "name": "Spiced Ginger"
      },
      {
        "num": 15,
        "hex": "#ECBB62",
        "name": "Buttercream Gold"
      },
      {
        "num": 16,
        "hex": "#FDF3AA",
        "name": "Peach Whisper"
      },
      {
        "num": 17,
        "hex": "#344D74",
        "name": "Twilight Navy"
      },
      {
        "num": 18,
        "hex": "#283E61",
        "name": "Twilight Navy"
      },
      {
        "num": 19,
        "hex": "#152644",
        "name": "Obsidian Ink"
      },
      {
        "num": 20,
        "hex": "#566683",
        "name": "Twilight Navy"
      },
      {
        "num": 21,
        "hex": "#8A98B6",
        "name": "Periwinkle Bloom"
      },
      {
        "num": 22,
        "hex": "#AEBCD9",
        "name": "Ice Mint"
      },
      {
        "num": 23,
        "hex": "#272E3F",
        "name": "Obsidian Ink"
      },
      {
        "num": 24,
        "hex": "#3F475B",
        "name": "Charcoal Slate"
      },
      {
        "num": 25,
        "hex": "#D1DBF2",
        "name": "Snowflake White"
      },
      {
        "num": 26,
        "hex": "#D9D7DF",
        "name": "Soft Paper Cream"
      },
      {
        "num": 27,
        "hex": "#817F8D",
        "name": "Hearth Stone"
      },
      {
        "num": 28,
        "hex": "#675F65",
        "name": "Hearth Stone"
      },
      {
        "num": 29,
        "hex": "#3D5043",
        "name": "Charcoal Slate"
      },
      {
        "num": 30,
        "hex": "#413A37",
        "name": "Charcoal Slate"
      }
    ]
  },
  {
    "id": "cbn-holiday-cinnamon-roll-bakery",
    "title": "Cinnamon Roll Bakery Counter",
    "category": "Holiday Baking",
    "difficulty": "Detailed",
    "description": "Holiday Baking Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-holiday-cinnamon-roll-bakery/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-holiday-cinnamon-roll-bakery/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-holiday-cinnamon-roll-bakery/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-holiday-cinnamon-roll-bakery/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-holiday-cinnamon-roll-bakery/idmap.png",
    "metaUrl": "/assets/cbn/cbn-holiday-cinnamon-roll-bakery/meta.json",
    "regionCount": 336,
    "palette": [
      {
        "num": 1,
        "hex": "#341A11",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#AD4A29",
        "name": "Holly Crimson"
      },
      {
        "num": 3,
        "hex": "#4D2617",
        "name": "Espresso Cocoa"
      },
      {
        "num": 4,
        "hex": "#6A361E",
        "name": "Espresso Cocoa"
      },
      {
        "num": 5,
        "hex": "#934E29",
        "name": "Cinnamon Bark"
      },
      {
        "num": 6,
        "hex": "#905D3D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 7,
        "hex": "#B36533",
        "name": "Spiced Ginger"
      },
      {
        "num": 8,
        "hex": "#CE702E",
        "name": "Spiced Ginger"
      },
      {
        "num": 9,
        "hex": "#B17849",
        "name": "Spiced Ginger"
      },
      {
        "num": 10,
        "hex": "#C7A486",
        "name": "Candy Pink"
      },
      {
        "num": 11,
        "hex": "#D29C67",
        "name": "Warm Honey"
      },
      {
        "num": 12,
        "hex": "#9B7D5D",
        "name": "Hearth Stone"
      },
      {
        "num": 13,
        "hex": "#6B512C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#F4DEB8",
        "name": "Soft Paper Cream"
      },
      {
        "num": 15,
        "hex": "#15120B",
        "name": "Espresso Cocoa"
      },
      {
        "num": 16,
        "hex": "#F9C764",
        "name": "Buttercream Gold"
      },
      {
        "num": 17,
        "hex": "#524D3A",
        "name": "Charcoal Slate"
      },
      {
        "num": 18,
        "hex": "#68643C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 19,
        "hex": "#FCF287",
        "name": "Buttercream Gold"
      },
      {
        "num": 20,
        "hex": "#38371F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 21,
        "hex": "#979B89",
        "name": "Hearth Stone"
      },
      {
        "num": 22,
        "hex": "#757661",
        "name": "Hearth Stone"
      }
    ]
  },
  {
    "id": "cbn-holiday-snowy-bookshop",
    "title": "Cozy Bookshop Window in Snow",
    "category": "Cozy Winter",
    "difficulty": "Detailed",
    "description": "Cozy Winter Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-holiday-snowy-bookshop/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-holiday-snowy-bookshop/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-holiday-snowy-bookshop/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-holiday-snowy-bookshop/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-holiday-snowy-bookshop/idmap.png",
    "metaUrl": "/assets/cbn/cbn-holiday-snowy-bookshop/meta.json",
    "regionCount": 370,
    "palette": [
      {
        "num": 1,
        "hex": "#5B3B2F",
        "name": "Espresso Cocoa"
      },
      {
        "num": 2,
        "hex": "#8B563C",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#C19E88",
        "name": "Candy Pink"
      },
      {
        "num": 4,
        "hex": "#9E775C",
        "name": "Hearth Stone"
      },
      {
        "num": 5,
        "hex": "#AF7349",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#BC8C5D",
        "name": "Spiced Ginger"
      },
      {
        "num": 7,
        "hex": "#DCAA73",
        "name": "Buttercream Gold"
      },
      {
        "num": 8,
        "hex": "#5C513E",
        "name": "Charcoal Slate"
      },
      {
        "num": 9,
        "hex": "#90794C",
        "name": "Hearth Stone"
      },
      {
        "num": 10,
        "hex": "#FBE4A0",
        "name": "Soft Paper Cream"
      },
      {
        "num": 11,
        "hex": "#8997B8",
        "name": "Frost Sky"
      },
      {
        "num": 12,
        "hex": "#A7B5D9",
        "name": "Ice Mint"
      },
      {
        "num": 13,
        "hex": "#515F8A",
        "name": "Twilight Navy"
      },
      {
        "num": 14,
        "hex": "#BEC3DC",
        "name": "Ice Mint"
      },
      {
        "num": 15,
        "hex": "#D4D3E0",
        "name": "Soft Paper Cream"
      },
      {
        "num": 16,
        "hex": "#9E8E8F",
        "name": "Hearth Stone"
      },
      {
        "num": 17,
        "hex": "#887D89",
        "name": "Hearth Stone"
      },
      {
        "num": 18,
        "hex": "#716778",
        "name": "Hearth Stone"
      },
      {
        "num": 19,
        "hex": "#6E5955",
        "name": "Cinnamon Bark"
      },
      {
        "num": 20,
        "hex": "#5C4C51",
        "name": "Charcoal Slate"
      },
      {
        "num": 21,
        "hex": "#45485D",
        "name": "Charcoal Slate"
      },
      {
        "num": 22,
        "hex": "#44443C",
        "name": "Charcoal Slate"
      },
      {
        "num": 23,
        "hex": "#3C2F30",
        "name": "Espresso Cocoa"
      }
    ]
  },
  {
    "id": "cbn-holiday-mistletoe-doorway",
    "title": "Mistletoe Doorway Garlands",
    "category": "Christmas",
    "difficulty": "Cozy",
    "description": "Christmas Color-by-Number illustration.",
    "kind": "baked",
    "artImageUrl": "/assets/cbn/cbn-holiday-mistletoe-doorway/art.jpg",
    "thumbUrl": "/assets/cbn/cbn-holiday-mistletoe-doorway/thumb.webp",
    "stockImageUrl": "/assets/cbn/cbn-holiday-mistletoe-doorway/art.jpg",
    "referenceColorUrl": "/assets/cbn/cbn-holiday-mistletoe-doorway/art.jpg",
    "idMapUrl": "/assets/cbn/cbn-holiday-mistletoe-doorway/idmap.png",
    "metaUrl": "/assets/cbn/cbn-holiday-mistletoe-doorway/meta.json",
    "regionCount": 212,
    "palette": [
      {
        "num": 1,
        "hex": "#574238",
        "name": "Charcoal Slate"
      },
      {
        "num": 2,
        "hex": "#68432D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 3,
        "hex": "#8B5C3D",
        "name": "Cinnamon Bark"
      },
      {
        "num": 4,
        "hex": "#BF9772",
        "name": "Candy Pink"
      },
      {
        "num": 5,
        "hex": "#B08447",
        "name": "Spiced Ginger"
      },
      {
        "num": 6,
        "hex": "#F7BE61",
        "name": "Buttercream Gold"
      },
      {
        "num": 7,
        "hex": "#645C33",
        "name": "Cinnamon Bark"
      },
      {
        "num": 8,
        "hex": "#313021",
        "name": "Espresso Cocoa"
      },
      {
        "num": 9,
        "hex": "#3D4128",
        "name": "Espresso Cocoa"
      },
      {
        "num": 10,
        "hex": "#E0E5EA",
        "name": "Snowflake White"
      },
      {
        "num": 11,
        "hex": "#C2C9D4",
        "name": "Ice Mint"
      },
      {
        "num": 12,
        "hex": "#551D26",
        "name": "Espresso Cocoa"
      },
      {
        "num": 13,
        "hex": "#812A34",
        "name": "Cinnamon Bark"
      },
      {
        "num": 14,
        "hex": "#9A887C",
        "name": "Hearth Stone"
      },
      {
        "num": 15,
        "hex": "#756055",
        "name": "Cinnamon Bark"
      },
      {
        "num": 16,
        "hex": "#464355",
        "name": "Charcoal Slate"
      },
      {
        "num": 17,
        "hex": "#201C19",
        "name": "Espresso Cocoa"
      }
    ]
  }
];
