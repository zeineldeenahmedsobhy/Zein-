export type MapPresetKey =
  | 'world'
  | 'all'
  | 'cairo'
  | 'giza'
  | 'alexandria'
  | 'qalyubia'
  | 'port_said'
  | 'suez'
  | 'dakahlia'
  | 'sharkia'
  | 'gharbia'
  | 'monufia'
  | 'beheira'
  | 'kafr_el_sheikh'
  | 'damietta'
  | 'ismailia'
  | 'faiyum'
  | 'beni_suef'
  | 'minya'
  | 'asyut'
  | 'sohag'
  | 'qena'
  | 'luxor'
  | 'aswan'
  | 'red_sea'
  | 'new_valley'
  | 'matrouh'
  | 'north_sinai'
  | 'south_sinai';

export interface MapPresetItem {
  key: MapPresetKey;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const MAP_PRESETS: readonly MapPresetItem[] = [
  { key: 'world', nameEn: 'World', nameAr: 'العالم', lat: 20, lng: 10, zoom: 2 },
  { key: 'all', nameEn: 'All Egypt', nameAr: 'كل مصر', lat: 26.8206, lng: 30.8025, zoom: 6 },
  { key: 'cairo', nameEn: 'Cairo', nameAr: 'القاهرة', lat: 30.0444, lng: 31.2357, zoom: 11 },
  { key: 'giza', nameEn: 'Giza', nameAr: 'الجيزة', lat: 30.0131, lng: 31.2089, zoom: 11 },
  { key: 'alexandria', nameEn: 'Alexandria', nameAr: 'الإسكندرية', lat: 31.2001, lng: 29.9187, zoom: 11 },
  { key: 'qalyubia', nameEn: 'Qalyubia', nameAr: 'القليوبية', lat: 30.466, lng: 31.1848, zoom: 10 },
  { key: 'port_said', nameEn: 'Port Said', nameAr: 'بورسعيد', lat: 31.2653, lng: 32.3019, zoom: 11 },
  { key: 'suez', nameEn: 'Suez', nameAr: 'السويس', lat: 29.9668, lng: 32.5498, zoom: 11 },
  { key: 'dakahlia', nameEn: 'Dakahlia', nameAr: 'الدقهلية', lat: 31.0409, lng: 31.3785, zoom: 10 },
  { key: 'sharkia', nameEn: 'Sharkia', nameAr: 'الشرقية', lat: 30.5765, lng: 31.5041, zoom: 10 },
  { key: 'gharbia', nameEn: 'Gharbia', nameAr: 'الغربية', lat: 30.7865, lng: 31.0004, zoom: 10 },
  { key: 'monufia', nameEn: 'Monufia', nameAr: 'المنوفية', lat: 30.5503, lng: 31.0106, zoom: 10 },
  { key: 'beheira', nameEn: 'Beheira', nameAr: 'البحيرة', lat: 31.0379, lng: 30.4726, zoom: 10 },
  { key: 'kafr_el_sheikh', nameEn: 'Kafr El Sheikh', nameAr: 'كفر الشيخ', lat: 31.1107, lng: 30.9388, zoom: 10 },
  { key: 'damietta', nameEn: 'Damietta', nameAr: 'دمياط', lat: 31.4175, lng: 31.8144, zoom: 11 },
  { key: 'ismailia', nameEn: 'Ismailia', nameAr: 'الإسماعيلية', lat: 30.5965, lng: 32.2715, zoom: 11 },
  { key: 'faiyum', nameEn: 'Faiyum', nameAr: 'الفيوم', lat: 29.3084, lng: 30.8428, zoom: 10 },
  { key: 'beni_suef', nameEn: 'Beni Suef', nameAr: 'بني سويف', lat: 29.0661, lng: 31.0994, zoom: 10 },
  { key: 'minya', nameEn: 'Minya', nameAr: 'المنيا', lat: 28.0871, lng: 30.7618, zoom: 10 },
  { key: 'asyut', nameEn: 'Asyut', nameAr: 'أسيوط', lat: 27.1809, lng: 31.1837, zoom: 10 },
  { key: 'sohag', nameEn: 'Sohag', nameAr: 'سوهاج', lat: 26.5591, lng: 31.6948, zoom: 10 },
  { key: 'qena', nameEn: 'Qena', nameAr: 'قنا', lat: 26.1551, lng: 32.716, zoom: 10 },
  { key: 'luxor', nameEn: 'Luxor', nameAr: 'الأقصر', lat: 25.6872, lng: 32.6396, zoom: 11 },
  { key: 'aswan', nameEn: 'Aswan', nameAr: 'أسوان', lat: 24.0889, lng: 32.8998, zoom: 10 },
  { key: 'red_sea', nameEn: 'Red Sea', nameAr: 'البحر الأحمر', lat: 27.2579, lng: 33.8116, zoom: 8 },
  { key: 'new_valley', nameEn: 'New Valley', nameAr: 'الوادي الجديد', lat: 25.439, lng: 30.5503, zoom: 8 },
  { key: 'matrouh', nameEn: 'Matrouh', nameAr: 'مطروح', lat: 31.3543, lng: 27.2373, zoom: 9 },
  { key: 'north_sinai', nameEn: 'North Sinai', nameAr: 'شمال سيناء', lat: 31.1321, lng: 33.8033, zoom: 9 },
  { key: 'south_sinai', nameEn: 'South Sinai', nameAr: 'جنوب سيناء', lat: 28.2364, lng: 33.6254, zoom: 9 },
] as const;

export const MAP_PRESET_MAP: Record<MapPresetKey, MapPresetItem> =
  MAP_PRESETS.reduce(
    (acc, item) => {
      acc[item.key] = item;
      return acc;
    },
    {} as Record<MapPresetKey, MapPresetItem>,
  );
