export type Language = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark';
export type TabId = 'dashboard' | 'garden' | 'guide' | 'map' | 'challenges';

export type PlantType = 'Shade Tree' | 'Balcony Plant' | 'Herb' | 'Vegetable' | 'Flower';
export type GrowthStage = 'Seed' | 'Sprout' | 'Growing' | 'Thriving';
export type HealthStatus = 'Healthy' | 'Yellow Leaves' | 'Dry Soil' | 'Pests';

export type GuideSpace = 'Balcony/Pot' | 'Indoor Window' | 'Street/Sidewalk' | 'Yard/Garden';
export type GuideSunlight = 'Full Sun' | 'Partial Shade' | 'Low Light';
export type GuideMaintenance = 'Easy/Beginner' | 'Drought-Tolerant' | 'Fast-Growing';

export interface HealthNoteEntry {
  id: string;
  text: string;
  createdAt: string; // ISO
}

export interface GrowthPhotoEntry {
  id: string;
  imageUrl: string;
  date: string; // YYYY-MM-DD
  caption: string;
  createdAt: string; // ISO
}

export interface PlantRecord {
  id: string;
  name: string;
  type: PlantType;
  location: string;
  datePlanted: string; // YYYY-MM-DD
  stage: GrowthStage;
  waterEveryDays: number;
  lastWateredDate: string; // YYYY-MM-DD
  health: HealthStatus;
  co2PerYear: number; // estimated kg/yr
  pollinatorFriendly?: boolean;
  shadeProviding?: boolean;
  notes?: string;
  seedSource?: string;
  imageUrl?: string;
  healthNotes: HealthNoteEntry[];
  photoTimeline: GrowthPhotoEntry[];
}

export interface NewPlantDraft {
  name: string;
  type: PlantType;
  location: string;
  waterEveryDays: number;
  co2PerYear: number;
  pollinatorFriendly: boolean;
  shadeProviding: boolean;
  notes: string;
  imageUrl?: string;
}

export interface GuidePlant {
  id: string;
  nameEn: string;
  nameAr: string;
  type: PlantType;
  spaces: GuideSpace[];
  sunlight: GuideSunlight;
  maintenance: GuideMaintenance[];
  waterEveryDays: number;
  co2PerYear: number;
  pollinatorFriendly: boolean;
  shadeProviding: boolean;
  whyItHelpsEn: string;
  whyItHelpsAr: string;
  careTipEn: string;
  careTipAr: string;
  imageKey: 'shade' | 'balcony' | 'rooftop' | 'hero';
}

export type SpotCategory = 'Schoolyard' | 'Street Corner' | 'Park' | 'Rooftop';
export type SpotPriority = 'Low' | 'Medium' | 'High';
export type SpotStatus = 'Reported' | 'Planned' | 'Planted';

export interface GreenSpot {
  id: string;
  name: string;
  locationDesc: string;
  category: SpotCategory;
  priority: SpotPriority;
  status: SpotStatus;
  notes: string;
  reportedAt: string; // YYYY-MM-DD
  plantedDate?: string; // YYYY-MM-DD
  plantedSummary?: string;
  beforePhoto?: string;
  afterPhoto?: string;
  lat: number;
  lng: number;
  mapX?: number; // legacy percentage fallback
  mapY?: number; // legacy percentage fallback
}

export interface ChallengeMission {
  id: string;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  points: number;
  category: 'Water' | 'Shade' | 'Pollinators' | 'Community';
}

export interface SproutStore {
  schemaVersion: number;
  language: Language;
  theme: ThemeMode;
  displayName: string;
  points: number;
  streakDays: number;
  monthlyGoalKg: number;
  lastActiveDate: string;
  loginDates: string[]; // unique local YYYY-MM-DD dates user opened the app
  dailyPoints: Record<string, number>; // real points earned per local YYYY-MM-DD
  monthlyPoints: Record<string, number>;
  plants: PlantRecord[];
  spots: GreenSpot[];
  completedChallengeIds: string[];
}
