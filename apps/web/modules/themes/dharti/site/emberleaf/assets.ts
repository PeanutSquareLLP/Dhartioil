export type ElementId =
  | 'i_kernels'
  | 'i_hearts'
  | 'i_filter'
  | 'i_vit_a'
  | 'i_vit_d'
  | 'i_vit_e';

export type LabelId =
  | 't_kernels'
  | 't_hearts'
  | 't_filter'
  | 't_vit_a'
  | 't_vit_d'
  | 't_vit_e';

export type VitaminId = 'i_vit_a' | 'i_vit_d' | 'i_vit_e';

export type FilterAngleIndex = 0 | 1 | 2 | 3;

export type StageItemId =
  | ElementId
  | 'drop'
  | 'prod_l' // 5 Litre Bhumi Jar
  | 'prod_m' // 1 Litre Bhumi Bottle (capless threaded body)
  | 'cap_m'  // 1 Litre Bhumi Yellow Screw Cap
  | 'prod_r'; // 15 Litre Bhumi Tin

export type SkuLabelId = 's_l' | 's_m' | 's_r';

export interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
  refWidth: number;
}

export interface CircleCrop {
  cx: number;
  cy: number;
  r: number;
  refWidth: number;
}

export const DHARTI_ASSETS = {
  heroField: '/assets/images/opt/hero-field.webp',
  foliageLeft: '/assets/images/opt/foliage-left.webp',
  foliageRight: '/assets/images/opt/foliage-right.webp',
  funnel: '/assets/images/opt/funnel.webp',
  logoColor: '/assets/images/opt/logo-color.webp',
  seedPng: '/assets/images/opt/seed-kernels.webp',
  peeledHearts: '/assets/images/opt/peeled-hearts.webp',
  filterAngle0: '/assets/images/opt/filter-0.webp',
  filterAngle1: '/assets/images/opt/filter-1.webp',
  filterAngle2: '/assets/images/opt/filter-2.webp',
  filterAngle3: '/assets/images/opt/filter-3.webp',
  vitA: '/assets/images/opt/vit-a.webp',
  vitD: '/assets/images/opt/vit-d.webp',
  vitE: '/assets/images/opt/vit-e.webp',
  dropPng: '/assets/images/opt/oil-drop.webp',
  jar5L: '/assets/images/opt/jar-5l.webp',
  bottle1LCapless: '/assets/images/opt/bottle-body.webp',
  bottleCap: '/assets/images/opt/bottle-cap.webp',
  bottleLabelBand: '/assets/images/opt/bottle-label-band.webp',
  tin15L: '/assets/images/opt/tin-15l.webp',
  stage7Ground: '/assets/images/opt/stage7-ground.webp',
  whatsappFab: '/assets/images/opt/whatsapp-fab.webp',
  clientCargill: '/assets/images/clients/cargill.png',
  clientPatanjali: '/assets/images/clients/patanjali.png',
  clientRajOilMills: '/assets/images/clients/raj-oil-mills.png',
} as const;

export const HERO_CREST_RATIO = 0.34;
export const HERO_ASPECT = 768 / 1360; // 0.56470588

// Measured carved travertine plinth anchors inside 4096x2048 (2:1) wide studio stage.
// xf / topYf = balanced mid-front top-face resting points (side tops 0.592–0.632, center 0.708–0.772)
// labelXf / labelYf = measured centers of each stone's front vertical face (sides y 0.635–0.825, center y 0.772–0.865).
export const STAGE7_GROUND_ASPECT = 2048 / 4096; // 0.5
export const STAGE7_PLINTH_ANCHORS = {
  left: { xf: 0.271, topYf: 0.617, labelXf: 0.265, labelYf: 0.73 },
  center: { xf: 0.5, topYf: 0.748, labelXf: 0.5, labelYf: 0.814 },
  right: { xf: 0.724, topYf: 0.617, labelXf: 0.727, labelYf: 0.73 },
} as const;

export const FOLIAGE_CROPS: { left: CropBox; right: CropBox } = {
  left: { x: 0, y: 400, w: 545, h: 624, refWidth: 1824 },
  right: { x: 1254, y: 410, w: 570, h: 614, refWidth: 1824 },
};

export const FUNNEL_CROP: CropBox = {
  x: 100,
  y: 36,
  w: 824,
  h: 952,
  refWidth: 1024,
};

export const FUNNEL_ASPECT = FUNNEL_CROP.h / FUNNEL_CROP.w;

// Measured funnel spout tip geometry inside FUNNEL_CROP (1024px ref):
// Spout stem width is 109px out of 824px crop width; bottom rim sits at 98.6% down crop height.
export const FUNNEL_SPOUT_TIP_Y_RATIO = 0.986;
export const FUNNEL_SPOUT_FILTER_WIDTH_RATIO = 0.185;

// Measured crops inside the 1360x768 multi-angle stainless micro-filter sheet
// (0: face-on top-left, 1: 35° tilt top-center, 2: 55° tilt bottom-left)
export const FILTER_SHEET_CROPS: readonly [CropBox, CropBox, CropBox] = [
  { x: 55, y: 19, w: 370, h: 366, refWidth: 1360 },
  { x: 534, y: 34, w: 337, h: 344, refWidth: 1360 },
  { x: 37, y: 456, w: 392, h: 273, refWidth: 1360 },
];

// Measured tight opaque crop of the 6th-angle flat horizontal micro-filter PNG (1932x880)
export const FILTER_FLAT_CROP: CropBox = {
  x: 118,
  y: 232,
  w: 1717,
  h: 382,
  refWidth: 1932,
};

export const FILTER_FLAT_ASPECT = FILTER_FLAT_CROP.h / FILTER_FLAT_CROP.w;

// Measured perfect circular bounds of Vitamin A, D, and E pearls in 1376x768 sheet
export const VITAMIN_CIRCLES: Record<VitaminId, CircleCrop> = {
  i_vit_a: { cx: 229, cy: 591.5, r: 86, refWidth: 1376 },
  i_vit_d: { cx: 687.5, cy: 592, r: 86, refWidth: 1376 },
  i_vit_e: { cx: 1146.5, cy: 591.5, r: 86, refWidth: 1376 },
};

// Measured tight opaque crop of the new Vitamin A & D golden oil drop PNG (1072x960)
export const DROP_CROP: CropBox = {
  x: 218,
  y: 16,
  w: 622,
  h: 898,
  refWidth: 1072,
};

// Measured opaque crops:
// High-res ribbed yellow screw cap from 1183x3801 studio 1L bottle PNG (bottleHiRes): x 392..803 (w 412), y 24..289 (h 266)
// Real capless threaded 1L bottle PNG (303x972): opaque body x 4..299 (w 296), y 2..970 (h 969)
// Exposed PET threads end at neck collar flange y = 46 (44px down from top of crop -> ratio 44/969).
export const BOTTLE_CAP_CROP: CropBox = {
  x: 392,
  y: 24,
  w: 412,
  h: 266,
  refWidth: 1183,
};

export const BOTTLE_BODY_CROP: CropBox = {
  x: 4,
  y: 2,
  w: 296,
  h: 969,
  refWidth: 303,
};

// Exact cap-to-body width ratio & neck-collar seating depth so the yellow cap slides directly over the clear threads
export const BOTTLE_CAP_WIDTH_RATIO = 0.382;
export const BOTTLE_NECK_COLLAR_Y_RATIO = 44 / BOTTLE_BODY_CROP.h;

export const ELEMENT_ORDER: readonly ElementId[] = [
  'i_kernels',
  'i_hearts',
  'i_filter',
  'i_vit_a',
  'i_vit_d',
  'i_vit_e',
];

export const ELEMENT_LABELS: ReadonlyArray<{
  id: LabelId;
  elementId: ElementId;
  text: string;
}> = [
  { id: 't_kernels', elementId: 'i_kernels', text: 'GUJARAT KERNELS' },
  { id: 't_hearts', elementId: 'i_hearts', text: 'PURE HEARTS' },
  { id: 't_filter', elementId: 'i_filter', text: 'MICRO-FILTERED' },
  { id: 't_vit_a', elementId: 'i_vit_a', text: 'ADDED VITAMIN A' },
  { id: 't_vit_d', elementId: 'i_vit_d', text: 'ADDED VITAMIN D' },
  { id: 't_vit_e', elementId: 'i_vit_e', text: 'NATURAL VITAMIN E' },
];

export const SKU_LABELS: ReadonlyArray<{
  id: SkuLabelId;
  text: string;
}> = [
  { id: 's_l', text: '5 Litre Jar' },
  { id: 's_m', text: '1 Litre Bottle' },
  { id: 's_r', text: '15 Litre Tin' },
];

export const ITEM_ASPECTS: Record<StageItemId, number> = {
  i_kernels: 251 / 469,
  i_hearts: 0.72,
  i_filter: 1, // Square host box holding the 4 centered multi-angle canvases
  i_vit_a: 1,
  i_vit_d: 1,
  i_vit_e: 1,
  drop: DROP_CROP.h / DROP_CROP.w,
  prod_l: 2873 / 2012, // 5L Jar
  prod_m: BOTTLE_BODY_CROP.h / BOTTLE_BODY_CROP.w, // 1L Bottle body
  cap_m: BOTTLE_CAP_CROP.h / BOTTLE_CAP_CROP.w, // 1L Bottle yellow cap
  prod_r: 530 / 405, // 15L Tin
};

export const ITEM_BASE_UNITS = 400;
