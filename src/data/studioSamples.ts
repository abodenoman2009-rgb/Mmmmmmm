import type { GarmentCategory } from '../types/vton';

export interface StudioSamplePerson {
  id: string;
  labelEn: string;
  labelAr: string;
  image: string;
  width: number;
  height: number;
}

export interface StudioSampleGarment {
  id: string;
  labelEn: string;
  labelAr: string;
  category: Exclude<GarmentCategory, 'auto'>;
  image: string;
  width: number;
  height: number;
}

export const HERO_ATELIER_IMAGE = '/src/assets/images/hero_atelier_showcase_1796682882533.jpg';

export const SAMPLE_PERSONS: StudioSamplePerson[] = [
  {
    id: 'person_man',
    labelEn: 'Studio Male Model',
    labelAr: 'عارض استوديو (رجل)',
    image: '/src/assets/images/sample_person_man_1796682880296.jpg',
    width: 896,
    height: 1152,
  },
  {
    id: 'person_woman',
    labelEn: 'Studio Female Model',
    labelAr: 'عارضة استوديو (امرأة)',
    image: '/src/assets/images/sample_person_woman_1796682880448.jpg',
    width: 896,
    height: 1152,
  },
];

export const SAMPLE_GARMENTS: StudioSampleGarment[] = [
  {
    id: 'garment_blazer',
    labelEn: 'Midnight Double-Breasted Blazer',
    labelAr: 'بليزر صوف داكن بياقة ساتان',
    category: 'upper',
    image: '/src/assets/images/sample_garment_blazer_1796682881231.jpg',
    width: 896,
    height: 1152,
  },
  {
    id: 'garment_abaya',
    labelEn: 'Embroidered Silk Champagne Abaya',
    labelAr: 'عباية حرير مطرزة بالذهبي',
    category: 'dress_abaya',
    image: '/src/assets/images/sample_garment_abaya_1796682881362.jpg',
    width: 896,
    height: 1152,
  },
  {
    id: 'garment_jacket',
    labelEn: 'Cognac Suede Aviator & Knit Layer',
    labelAr: 'جاكيت سويد مع كنزة صوفية',
    category: 'jacket_layer',
    image: '/src/assets/images/sample_garment_jacket_1796682881852.jpg',
    width: 896,
    height: 1152,
  },
];
