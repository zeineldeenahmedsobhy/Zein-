import {
  ChallengeMission,
  GuidePlant,
  GuideSunlight,
  Language,
  PlantType,
  TabId,
  ThemeMode,
} from '../types';
import { DEFAULT_CHALLENGES, GUIDE_PLANTS } from '../data/sproutData';

export const OWNER_EDITS_STORAGE_KEY = 'planet_savers_owner_edits_v1';

export type OwnerAccent =
  | 'emerald'
  | 'teal'
  | 'ocean'
  | 'amber'
  | 'rose'
  | 'indigo'
  | 'lime';

export type OwnerSectionKey =
  | 'hero'
  | 'actionButtons'
  | 'estimates'
  | 'cooling'
  | 'monthlyActivity'
  | 'announcements'
  | 'customCards'
  | 'footer';

export type EditableTextKey =
  | 'brand'
  | 'tagline'
  | 'dashboard.heroTitle'
  | 'dashboard.heroSub'
  | 'dashboard.logPlant'
  | 'dashboard.reportSpot'
  | 'dashboard.shareCard'
  | 'dashboard.backupBtn'
  | 'garden.title'
  | 'garden.subtitle'
  | 'garden.logBtn'
  | 'guide.title'
  | 'guide.subtitle'
  | 'map.title'
  | 'map.subtitle'
  | 'map.reportBtn'
  | 'challenges.title'
  | 'challenges.subtitle';

export interface OwnerAnnouncement {
  id: string;
  title: string;
  body: string;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
  createdAt: string;
}

export interface OwnerCustomCard {
  id: string;
  title: string;
  body: string;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
  ctaLabel?: string;
  ctaTab?: TabId;
  createdAt: string;
}

export interface OwnerAction {
  type:
    | 'set_text'
    | 'set_accent'
    | 'set_section_visibility'
    | 'add_announcement'
    | 'remove_announcement'
    | 'clear_announcements'
    | 'add_challenge'
    | 'remove_challenge'
    | 'add_guide_plant'
    | 'remove_guide_plant'
    | 'add_custom_card'
    | 'remove_custom_card';
  key?: string;
  value?: string;
  accent?: OwnerAccent;
  section?: OwnerSectionKey;
  hidden?: boolean;
  id?: string;
  titleContains?: string;
  title?: string;
  body?: string;
  tone?: 'emerald' | 'amber' | 'sky' | 'rose';
  points?: number;
  category?: ChallengeMission['category'];
  nameEn?: string;
  nameAr?: string;
  plantType?: PlantType;
  sunlight?: GuideSunlight;
  waterEveryDays?: number;
  co2PerYear?: number;
  whyItHelps?: string;
  ctaLabel?: string;
  ctaTab?: TabId;
}

export interface OwnerEditsState {
  version: number;
  updatedAt: string;
  accent: OwnerAccent;
  textOverrides: Partial<Record<EditableTextKey, string>>;
  hiddenSections: Partial<Record<OwnerSectionKey, boolean>>;
  announcements: OwnerAnnouncement[];
  customCards: OwnerCustomCard[];
  addedChallenges: ChallengeMission[];
  hiddenChallengeIds: string[];
  addedGuidePlants: GuidePlant[];
  hiddenGuidePlantIds: string[];
}

export interface AccentPreset {
  id: OwnerAccent;
  labelEn: string;
  labelAr: string;
  swatch: string;
  light: { accent: string; hover: string; soft: string };
  dark: { accent: string; hover: string; soft: string; ink: string };
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'emerald',
    labelEn: 'Emerald',
    labelAr: 'زمردي',
    swatch: '#15803d',
    light: { accent: '#15803d', hover: '#166534', soft: '#e2f4e8' },
    dark: { accent: '#22c55e', hover: '#16a34a', soft: 'rgba(34,197,94,0.14)', ink: '#052e16' },
  },
  {
    id: 'teal',
    labelEn: 'Teal',
    labelAr: 'أزرق مخضر',
    swatch: '#0f766e',
    light: { accent: '#0f766e', hover: '#115e59', soft: '#e0f5f3' },
    dark: { accent: '#2dd4bf', hover: '#14b8a6', soft: 'rgba(45,212,191,0.14)', ink: '#042f2e' },
  },
  {
    id: 'ocean',
    labelEn: 'Ocean',
    labelAr: 'محيطي',
    swatch: '#0369a1',
    light: { accent: '#0369a1', hover: '#075985', soft: '#e0f2fe' },
    dark: { accent: '#38bdf8', hover: '#0ea5e9', soft: 'rgba(56,189,248,0.14)', ink: '#082f49' },
  },
  {
    id: 'lime',
    labelEn: 'Lime',
    labelAr: 'ليموني',
    swatch: '#4d7c0f',
    light: { accent: '#4d7c0f', hover: '#3f6212', soft: '#ecfccb' },
    dark: { accent: '#a3e635', hover: '#84cc16', soft: 'rgba(163,230,53,0.14)', ink: '#1a2e05' },
  },
  {
    id: 'amber',
    labelEn: 'Amber',
    labelAr: 'كهرماني',
    swatch: '#b45309',
    light: { accent: '#b45309', hover: '#92400e', soft: '#fef3c7' },
    dark: { accent: '#fbbf24', hover: '#f59e0b', soft: 'rgba(251,191,36,0.16)', ink: '#451a03' },
  },
  {
    id: 'rose',
    labelEn: 'Rose',
    labelAr: 'وردي',
    swatch: '#be123c',
    light: { accent: '#be123c', hover: '#9f1239', soft: '#ffe4e6' },
    dark: { accent: '#fb7185', hover: '#f43f5e', soft: 'rgba(251,113,133,0.15)', ink: '#4c0519' },
  },
  {
    id: 'indigo',
    labelEn: 'Indigo',
    labelAr: 'نيلي',
    swatch: '#4338ca',
    light: { accent: '#4338ca', hover: '#3730a3', soft: '#e0e7ff' },
    dark: { accent: '#818cf8', hover: '#6366f1', soft: 'rgba(129,140,248,0.16)', ink: '#1e1b4b' },
  },
];

export const OWNER_SECTIONS: Array<{
  key: OwnerSectionKey;
  labelEn: string;
  labelAr: string;
}> = [
  { key: 'announcements', labelEn: 'Announcements Banner', labelAr: 'شريط الإعلانات' },
  { key: 'hero', labelEn: 'Dashboard Hero', labelAr: 'البطاقة الرئيسية' },
  { key: 'actionButtons', labelEn: 'Dashboard Action Buttons', labelAr: 'أزرار الإجراءات السريعة' },
  { key: 'customCards', labelEn: 'Custom Owner Cards', labelAr: 'البطاقات المخصصة' },
  { key: 'estimates', labelEn: 'Impact Estimate Cards', labelAr: 'بطاقات الأثر البيئي' },
  { key: 'cooling', labelEn: 'Cooling Estimate Panel', labelAr: 'لوحة التبريد المتوقع' },
  { key: 'monthlyActivity', labelEn: 'Daily/Monthly Activity', labelAr: 'النشاط اليومي والشهري' },
  { key: 'footer', labelEn: 'Compact Footer', labelAr: 'التذييل' },
];

export const EDITABLE_TEXT_FIELDS: Array<{
  key: EditableTextKey;
  labelEn: string;
  labelAr: string;
  group: string;
  multiline?: boolean;
}> = [
  { key: 'brand', labelEn: 'App Name', labelAr: 'اسم التطبيق', group: 'Global' },
  { key: 'tagline', labelEn: 'Footer Tagline', labelAr: 'الشعار المختصر', group: 'Global' },
  { key: 'dashboard.heroTitle', labelEn: 'Hero Title', labelAr: 'عنوان البطاقة الرئيسية', group: 'Dashboard' },
  { key: 'dashboard.heroSub', labelEn: 'Hero Subtitle', labelAr: 'وصف البطاقة الرئيسية', group: 'Dashboard', multiline: true },
  { key: 'dashboard.logPlant', labelEn: 'Log Plant Button', labelAr: 'زر تسجيل نبتة', group: 'Dashboard' },
  { key: 'dashboard.reportSpot', labelEn: 'Report Spot Button', labelAr: 'زر الإبلاغ عن موقع', group: 'Dashboard' },
  { key: 'dashboard.shareCard', labelEn: 'Share Button', labelAr: 'زر المشاركة', group: 'Dashboard' },
  { key: 'dashboard.backupBtn', labelEn: 'Backup Button', labelAr: 'زر النسخ الاحتياطي', group: 'Dashboard' },
  { key: 'garden.title', labelEn: 'Garden Heading', labelAr: 'عنوان حديقتي', group: 'My Garden' },
  { key: 'garden.subtitle', labelEn: 'Garden Subtitle', labelAr: 'وصف حديقتي', group: 'My Garden' },
  { key: 'garden.logBtn', labelEn: 'Garden Add Button', labelAr: 'زر إضافة في حديقتي', group: 'My Garden' },
  { key: 'guide.title', labelEn: 'Guide Heading', labelAr: 'عنوان الدليل', group: 'Plant Guide' },
  { key: 'guide.subtitle', labelEn: 'Guide Subtitle', labelAr: 'وصف الدليل', group: 'Plant Guide' },
  { key: 'map.title', labelEn: 'Map Heading', labelAr: 'عنوان الخريطة', group: 'Green Map' },
  { key: 'map.subtitle', labelEn: 'Map Subtitle', labelAr: 'وصف الخريطة', group: 'Green Map' },
  { key: 'map.reportBtn', labelEn: 'Map Report Button', labelAr: 'زر الإبلاغ في الخريطة', group: 'Green Map' },
  { key: 'challenges.title', labelEn: 'Challenges Heading', labelAr: 'عنوان التحديات', group: 'Challenges' },
  { key: 'challenges.subtitle', labelEn: 'Challenges Subtitle', labelAr: 'وصف التحديات', group: 'Challenges' },
];

const VALID_TEXT_KEYS = new Set<string>(EDITABLE_TEXT_FIELDS.map((f) => f.key));
const VALID_ACCENTS = new Set<OwnerAccent>(ACCENT_PRESETS.map((a) => a.id));
const VALID_SECTIONS = new Set<OwnerSectionKey>(OWNER_SECTIONS.map((s) => s.key));

export function createEmptyOwnerEdits(): OwnerEditsState {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    accent: 'emerald',
    textOverrides: {},
    hiddenSections: {},
    announcements: [],
    customCards: [],
    addedChallenges: [],
    hiddenChallengeIds: [],
    addedGuidePlants: [],
    hiddenGuidePlantIds: [],
  };
}

export function loadOwnerEdits(): OwnerEditsState {
  try {
    const raw = window.localStorage.getItem(OWNER_EDITS_STORAGE_KEY);
    if (!raw) return createEmptyOwnerEdits();
    const parsed = JSON.parse(raw) as Partial<OwnerEditsState>;
    const base = createEmptyOwnerEdits();
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : base.updatedAt,
      accent: parsed.accent && VALID_ACCENTS.has(parsed.accent) ? parsed.accent : 'emerald',
      textOverrides:
        parsed.textOverrides && typeof parsed.textOverrides === 'object'
          ? parsed.textOverrides
          : {},
      hiddenSections:
        parsed.hiddenSections && typeof parsed.hiddenSections === 'object'
          ? parsed.hiddenSections
          : {},
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      customCards: Array.isArray(parsed.customCards) ? parsed.customCards : [],
      addedChallenges: Array.isArray(parsed.addedChallenges) ? parsed.addedChallenges : [],
      hiddenChallengeIds: Array.isArray(parsed.hiddenChallengeIds) ? parsed.hiddenChallengeIds : [],
      addedGuidePlants: Array.isArray(parsed.addedGuidePlants) ? parsed.addedGuidePlants : [],
      hiddenGuidePlantIds: Array.isArray(parsed.hiddenGuidePlantIds) ? parsed.hiddenGuidePlantIds : [],
    };
  } catch {
    return createEmptyOwnerEdits();
  }
}

export function saveOwnerEdits(state: OwnerEditsState): void {
  try {
    window.localStorage.setItem(OWNER_EDITS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function clearOwnerEditsStorage(): void {
  try {
    window.localStorage.removeItem(OWNER_EDITS_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function getTextOverride(
  edits: OwnerEditsState,
  key: EditableTextKey,
  fallback: string,
): string {
  const value = edits.textOverrides[key];
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

export function applyAccentCssVars(accent: OwnerAccent, theme: ThemeMode): void {
  const preset = ACCENT_PRESETS.find((p) => p.id === accent) || ACCENT_PRESETS[0];
  const root = document.documentElement;
  if (theme === 'dark') {
    root.style.setProperty('--sp-accent', preset.dark.accent);
    root.style.setProperty('--sp-accent-hover', preset.dark.hover);
    root.style.setProperty('--sp-accent-soft', preset.dark.soft);
    root.style.setProperty('--sp-accent-ink', preset.dark.ink);
  } else {
    root.style.setProperty('--sp-accent', preset.light.accent);
    root.style.setProperty('--sp-accent-hover', preset.light.hover);
    root.style.setProperty('--sp-accent-soft', preset.light.soft);
    root.style.removeProperty('--sp-accent-ink');
  }
}

export function countOwnerChanges(edits: OwnerEditsState): number {
  const textCount = Object.values(edits.textOverrides).filter((v) => v && v.trim()).length;
  const hiddenSecCount = Object.values(edits.hiddenSections).filter(Boolean).length;
  return (
    (edits.accent !== 'emerald' ? 1 : 0) +
    textCount +
    hiddenSecCount +
    edits.announcements.length +
    edits.customCards.length +
    edits.addedChallenges.length +
    edits.hiddenChallengeIds.length +
    edits.addedGuidePlants.length +
    edits.hiddenGuidePlantIds.length
  );
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function applyOwnerActions(
  prev: OwnerEditsState,
  actions: OwnerAction[],
): { next: OwnerEditsState; appliedCount: number } {
  const next: OwnerEditsState = {
    ...prev,
    updatedAt: new Date().toISOString(),
    textOverrides: { ...prev.textOverrides },
    hiddenSections: { ...prev.hiddenSections },
    announcements: [...prev.announcements],
    customCards: [...prev.customCards],
    addedChallenges: [...prev.addedChallenges],
    hiddenChallengeIds: [...prev.hiddenChallengeIds],
    addedGuidePlants: [...prev.addedGuidePlants],
    hiddenGuidePlantIds: [...prev.hiddenGuidePlantIds],
  };

  let appliedCount = 0;

  for (const action of actions) {
    switch (action.type) {
      case 'set_text': {
        if (action.key && VALID_TEXT_KEYS.has(action.key)) {
          const k = action.key as EditableTextKey;
          const v = (action.value ?? '').trim();
          if (v) {
            next.textOverrides[k] = v;
          } else {
            delete next.textOverrides[k];
          }
          appliedCount += 1;
        }
        break;
      }

      case 'set_accent': {
        if (action.accent && VALID_ACCENTS.has(action.accent)) {
          next.accent = action.accent;
          appliedCount += 1;
        }
        break;
      }

      case 'set_section_visibility': {
        if (action.section && VALID_SECTIONS.has(action.section)) {
          if (action.hidden) {
            next.hiddenSections[action.section] = true;
          } else {
            delete next.hiddenSections[action.section];
          }
          appliedCount += 1;
        }
        break;
      }

      case 'add_announcement': {
        const title = (action.title || '').trim();
        const body = (action.body || '').trim();
        if (title || body) {
          next.announcements.unshift({
            id: makeId('ann'),
            title: title || 'Announcement',
            body: body || title,
            tone: action.tone || 'emerald',
            createdAt: new Date().toISOString(),
          });
          // Automatically ensure announcements banner is visible when adding one
          delete next.hiddenSections.announcements;
          appliedCount += 1;
        }
        break;
      }

      case 'remove_announcement': {
        const before = next.announcements.length;
        if (action.id) {
          next.announcements = next.announcements.filter((a) => a.id !== action.id);
        } else if (action.titleContains) {
          const q = action.titleContains.toLowerCase();
          next.announcements = next.announcements.filter(
            (a) => !a.title.toLowerCase().includes(q) && !a.body.toLowerCase().includes(q),
          );
        }
        if (next.announcements.length !== before) appliedCount += 1;
        break;
      }

      case 'clear_announcements': {
        if (next.announcements.length > 0) {
          next.announcements = [];
          appliedCount += 1;
        }
        break;
      }

      case 'add_challenge': {
        const title = (action.title || '').trim();
        if (title) {
          const mission: ChallengeMission = {
            id: makeId('och'),
            titleEn: title,
            titleAr: title,
            descEn: (action.body || 'Complete this mission to earn bonus green points.').trim(),
            descAr: (action.body || 'أكمل هذا التحدي لكسب نقاط خضراء إضافية.').trim(),
            points: Math.max(5, Math.min(500, Math.round(action.points ?? 40))),
            category: action.category || 'Community',
          };
          next.addedChallenges.unshift(mission);
          appliedCount += 1;
        }
        break;
      }

      case 'remove_challenge': {
        if (action.id) {
          const wasAdded = next.addedChallenges.some((c) => c.id === action.id);
          if (wasAdded) {
            next.addedChallenges = next.addedChallenges.filter((c) => c.id !== action.id);
            appliedCount += 1;
          } else if (!next.hiddenChallengeIds.includes(action.id)) {
            next.hiddenChallengeIds.push(action.id);
            appliedCount += 1;
          }
        } else if (action.titleContains) {
          const q = action.titleContains.toLowerCase();
          const beforeAdded = next.addedChallenges.length;
          next.addedChallenges = next.addedChallenges.filter(
            (c) => !c.titleEn.toLowerCase().includes(q) && !c.titleAr.toLowerCase().includes(q),
          );
          let removedAny = next.addedChallenges.length !== beforeAdded;
          for (const def of DEFAULT_CHALLENGES) {
            if (
              (def.titleEn.toLowerCase().includes(q) || def.titleAr.toLowerCase().includes(q)) &&
              !next.hiddenChallengeIds.includes(def.id)
            ) {
              next.hiddenChallengeIds.push(def.id);
              removedAny = true;
            }
          }
          if (removedAny) appliedCount += 1;
        }
        break;
      }

      case 'add_guide_plant': {
        const nameEn = (action.nameEn || action.title || '').trim();
        const nameAr = (action.nameAr || nameEn).trim();
        if (nameEn) {
          const pType: PlantType = action.plantType || 'Balcony Plant';
          const imageKey: GuidePlant['imageKey'] =
            pType === 'Shade Tree'
              ? 'shade'
              : pType === 'Herb' || pType === 'Vegetable'
                ? 'rooftop'
                : 'balcony';
          const plant: GuidePlant = {
            id: makeId('ogp'),
            nameEn,
            nameAr,
            type: pType,
            spaces: pType === 'Shade Tree' ? ['Street/Sidewalk', 'Yard/Garden'] : ['Balcony/Pot', 'Yard/Garden'],
            sunlight: action.sunlight || 'Full Sun',
            maintenance: ['Easy/Beginner'],
            waterEveryDays: Math.max(1, Math.min(30, Math.round(action.waterEveryDays ?? 3))),
            co2PerYear: Math.max(0.1, Math.min(200, Number((action.co2PerYear ?? 4.5).toFixed(1)))),
            pollinatorFriendly: pType === 'Flower' || pType === 'Herb',
            shadeProviding: pType === 'Shade Tree',
            whyItHelpsEn: (action.whyItHelps || action.body || 'Adds greenery and helps cool your neighborhood.').trim(),
            whyItHelpsAr: (action.whyItHelps || action.body || 'يضيف مساحات خضراء ويساعد على تبريد المكان.').trim(),
            careTipEn: 'Water early in the morning and check soil moisture regularly.',
            careTipAr: 'اسقِ النبتة صباحاً باكراً وتابع رطوبة التربة بانتظام.',
            imageKey,
          };
          next.addedGuidePlants.unshift(plant);
          appliedCount += 1;
        }
        break;
      }

      case 'remove_guide_plant': {
        if (action.id) {
          const wasAdded = next.addedGuidePlants.some((p) => p.id === action.id);
          if (wasAdded) {
            next.addedGuidePlants = next.addedGuidePlants.filter((p) => p.id !== action.id);
            appliedCount += 1;
          } else if (!next.hiddenGuidePlantIds.includes(action.id)) {
            next.hiddenGuidePlantIds.push(action.id);
            appliedCount += 1;
          }
        } else if (action.titleContains) {
          const q = action.titleContains.toLowerCase();
          const beforeAdded = next.addedGuidePlants.length;
          next.addedGuidePlants = next.addedGuidePlants.filter(
            (p) => !p.nameEn.toLowerCase().includes(q) && !p.nameAr.toLowerCase().includes(q),
          );
          let removedAny = next.addedGuidePlants.length !== beforeAdded;
          for (const def of GUIDE_PLANTS) {
            if (
              (def.nameEn.toLowerCase().includes(q) || def.nameAr.toLowerCase().includes(q)) &&
              !next.hiddenGuidePlantIds.includes(def.id)
            ) {
              next.hiddenGuidePlantIds.push(def.id);
              removedAny = true;
            }
          }
          if (removedAny) appliedCount += 1;
        }
        break;
      }

      case 'add_custom_card': {
        const title = (action.title || '').trim();
        const body = (action.body || '').trim();
        if (title || body) {
          next.customCards.unshift({
            id: makeId('ocd'),
            title: title || 'Featured Update',
            body: body || title,
            tone: action.tone || 'emerald',
            ctaLabel: action.ctaLabel?.trim() || undefined,
            ctaTab: action.ctaTab,
            createdAt: new Date().toISOString(),
          });
          delete next.hiddenSections.customCards;
          appliedCount += 1;
        }
        break;
      }

      case 'remove_custom_card': {
        const before = next.customCards.length;
        if (action.id) {
          next.customCards = next.customCards.filter((c) => c.id !== action.id);
        } else if (action.titleContains) {
          const q = action.titleContains.toLowerCase();
          next.customCards = next.customCards.filter(
            (c) => !c.title.toLowerCase().includes(q) && !c.body.toLowerCase().includes(q),
          );
        }
        if (next.customCards.length !== before) appliedCount += 1;
        break;
      }
    }
  }

  return { next, appliedCount };
}

function splitTitleBody(raw: string): { title: string; body: string } {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  const dashIdx = cleaned.indexOf(' - ');
  if (dashIdx > 0) {
    return {
      title: cleaned.slice(0, dashIdx).trim(),
      body: cleaned.slice(dashIdx + 3).trim(),
    };
  }
  const colonIdx = cleaned.indexOf(':');
  if (colonIdx > 0 && colonIdx < 50) {
    return {
      title: cleaned.slice(0, colonIdx).trim(),
      body: cleaned.slice(colonIdx + 1).trim(),
    };
  }
  return { title: cleaned, body: '' };
}

function detectSection(text: string): OwnerSectionKey | null {
  const s = text.toLowerCase();
  if (s.includes('hero')) return 'hero';
  if (s.includes('action button') || s.includes('buttons')) return 'actionButtons';
  if (s.includes('estimate') || s.includes('impact card')) return 'estimates';
  if (s.includes('cool')) return 'cooling';
  if (s.includes('activity') || s.includes('chart') || s.includes('calendar')) return 'monthlyActivity';
  if (s.includes('announcement') || s.includes('banner')) return 'announcements';
  if (s.includes('custom card') || s.includes('cards')) return 'customCards';
  if (s.includes('footer')) return 'footer';
  return null;
}

function detectAccent(text: string): OwnerAccent | null {
  const s = text.toLowerCase();
  if (s.includes('ocean') || s.includes('blue') || s.includes('sky')) return 'ocean';
  if (s.includes('teal') || s.includes('cyan') || s.includes('aqua')) return 'teal';
  if (s.includes('amber') || s.includes('orange') || s.includes('gold') || s.includes('yellow')) return 'amber';
  if (s.includes('rose') || s.includes('pink') || s.includes('red')) return 'rose';
  if (s.includes('indigo') || s.includes('purple') || s.includes('violet')) return 'indigo';
  if (s.includes('lime')) return 'lime';
  if (s.includes('emerald') || s.includes('green')) return 'emerald';
  return null;
}

export function parseLocalOwnerCommand(rawInput: string): {
  summary: string;
  actions: OwnerAction[];
} {
  const input = rawInput.trim();
  const lower = input.toLowerCase();
  if (!input) {
    return { summary: 'Enter a command first.', actions: [] };
  }

  // Clear announcements
  if (/^(clear|remove all|delete all)\s+announcements?/.test(lower)) {
    return {
      summary: 'Cleared all announcements.',
      actions: [{ type: 'clear_announcements' }],
    };
  }

  // Theme / Accent color
  if (
    /(theme|color|accent|switch to|change to)/.test(lower) &&
    detectAccent(lower) &&
    !/^(add|remove|delete|hide|show|rename)/.test(lower)
  ) {
    const accent = detectAccent(lower)!;
    return {
      summary: `Switched theme accent to ${accent}.`,
      actions: [{ type: 'set_accent', accent }],
    };
  }

  // Rename / edit text
  const renameMatch = input.match(
    /^(?:rename|change|set|edit)\s+(?:the\s+)?(app|brand|tagline|hero title|title|hero subtitle|subtitle|log plant button|report button|share button|backup button|garden title|guide title|map title|challenges title)\s+(?:to|=|:)\s+(.+)$/i,
  );
  if (renameMatch) {
    const target = renameMatch[1].toLowerCase();
    const val = renameMatch[2].trim().replace(/^["']|["']$/g, '');
    const map: Record<string, EditableTextKey> = {
      app: 'brand',
      brand: 'brand',
      tagline: 'tagline',
      'hero title': 'dashboard.heroTitle',
      title: 'dashboard.heroTitle',
      'hero subtitle': 'dashboard.heroSub',
      subtitle: 'dashboard.heroSub',
      'log plant button': 'dashboard.logPlant',
      'report button': 'dashboard.reportSpot',
      'share button': 'dashboard.shareCard',
      'backup button': 'dashboard.backupBtn',
      'garden title': 'garden.title',
      'guide title': 'guide.title',
      'map title': 'map.title',
      'challenges title': 'challenges.title',
    };
    const key = map[target];
    if (key) {
      return {
        summary: `Updated ${target} text.`,
        actions: [{ type: 'set_text', key, value: val }],
      };
    }
  }

  // Add announcement
  const addAnn = input.match(/^add\s+(?:an?\s+)?announcement\s*:?\s+(.+)$/i);
  if (addAnn) {
    const { title, body } = splitTitleBody(addAnn[1]);
    return {
      summary: `Added announcement "${title}".`,
      actions: [{ type: 'add_announcement', title, body: body || title, tone: 'emerald' }],
    };
  }

  // Remove announcement
  const remAnn = input.match(/^(?:remove|delete|hide)\s+(?:the\s+)?announcement\s*:?\s+(.+)$/i);
  if (remAnn) {
    const q = remAnn[1].trim().replace(/^["']|["']$/g, '');
    return {
      summary: `Removed announcement matching "${q}".`,
      actions: [{ type: 'remove_announcement', titleContains: q }],
    };
  }

  // Add custom card
  const addCard = input.match(/^add\s+(?:a\s+)?(?:custom\s+)?card\s*:?\s+(.+)$/i);
  if (addCard) {
    const { title, body } = splitTitleBody(addCard[1]);
    return {
      summary: `Added custom card "${title}".`,
      actions: [{ type: 'add_custom_card', title, body: body || title, tone: 'emerald' }],
    };
  }

  // Remove custom card
  const remCard = input.match(/^(?:remove|delete|hide)\s+(?:the\s+)?(?:custom\s+)?card\s*:?\s+(.+)$/i);
  if (remCard) {
    const q = remCard[1].trim().replace(/^["']|["']$/g, '');
    return {
      summary: `Removed custom card matching "${q}".`,
      actions: [{ type: 'remove_custom_card', titleContains: q }],
    };
  }

  // Add challenge / mission
  const addMission = input.match(/^add\s+(?:a\s+)?(?:challenge|mission)\s*:?\s+(.+)$/i);
  if (addMission) {
    let rest = addMission[1].trim();
    let points = 40;
    const ptsMatch = rest.match(/(\d{1,3})\s*(?:pts?|points?)/i);
    if (ptsMatch) {
      points = Math.max(5, Math.min(500, Number(ptsMatch[1])));
      rest = rest.replace(ptsMatch[0], '').replace(/\(\s*\)|\[\s*\]/g, '').trim();
    }
    const { title, body } = splitTitleBody(rest);
    return {
      summary: `Added mission "${title}" (+${points} pts).`,
      actions: [
        {
          type: 'add_challenge',
          title,
          body: body || 'Complete this mission to earn bonus green points.',
          points,
          category: 'Community',
        },
      ],
    };
  }

  // Remove / hide challenge / mission
  const remMission = input.match(/^(?:remove|delete|hide)\s+(?:the\s+)?(?:challenge|mission)\s*:?\s+(.+)$/i);
  if (remMission) {
    const q = remMission[1].trim().replace(/^["']|["']$/g, '');
    return {
      summary: `Removed/hidden mission matching "${q}".`,
      actions: [{ type: 'remove_challenge', titleContains: q }],
    };
  }

  // Add plant to guide
  const addPlant = input.match(/^add\s+(?:a\s+)?(?:guide\s+)?plant\s*:?\s+(.+)$/i);
  if (addPlant) {
    const raw = addPlant[1].trim();
    let plantType: PlantType = 'Balcony Plant';
    if (/\btree\b/i.test(raw)) plantType = 'Shade Tree';
    else if (/\bherb\b/i.test(raw)) plantType = 'Herb';
    else if (/\bflower\b/i.test(raw)) plantType = 'Flower';
    else if (/\bvegetable|veg\b/i.test(raw)) plantType = 'Vegetable';
    const { title, body } = splitTitleBody(raw);
    return {
      summary: `Added "${title}" to the Plant Guide.`,
      actions: [
        {
          type: 'add_guide_plant',
          nameEn: title,
          nameAr: title,
          plantType,
          sunlight: 'Full Sun',
          waterEveryDays: plantType === 'Shade Tree' ? 4 : 2,
          co2PerYear: plantType === 'Shade Tree' ? 18 : 4,
          whyItHelps: body || undefined,
        },
      ],
    };
  }

  // Remove / hide guide plant
  const remPlant = input.match(/^(?:remove|delete|hide)\s+(?:the\s+)?(?:guide\s+)?plant\s*:?\s+(.+)$/i);
  if (remPlant) {
    const q = remPlant[1].trim().replace(/^["']|["']$/g, '');
    return {
      summary: `Removed/hidden plant matching "${q}".`,
      actions: [{ type: 'remove_guide_plant', titleContains: q }],
    };
  }

  // Hide / Show section
  const visMatch = input.match(/^(hide|show|unhide)\s+(?:the\s+)?(.+)$/i);
  if (visMatch) {
    const hide = visMatch[1].toLowerCase() === 'hide';
    const sec = detectSection(visMatch[2]);
    if (sec) {
      return {
        summary: `${hide ? 'Hidden' : 'Shown'} ${sec} section.`,
        actions: [{ type: 'set_section_visibility', section: sec, hidden: hide }],
      };
    }
  }

  return {
    summary:
      'Offline parser could not understand that phrase. Try e.g. "add announcement Title - Body", "switch theme to teal", "add mission Water 3 trees 50 pts", or "hide cooling".',
    actions: [],
  };
}

export function exportOwnerEditsJson(edits: OwnerEditsState): string {
  return JSON.stringify(
    {
      app: 'Planet Savers',
      exportedAt: new Date().toISOString(),
      edits,
    },
    null,
    2,
  );
}

export function downloadOwnerEditsJson(edits: OwnerEditsState): void {
  const json = exportOwnerEditsJson(edits);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `planet-savers-owner-edits-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getToneClasses(tone: 'emerald' | 'amber' | 'sky' | 'rose'): string {
  switch (tone) {
    case 'amber':
      return 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-100';
    case 'sky':
      return 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/70 text-sky-950 dark:text-sky-100';
    case 'rose':
      return 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-950 dark:text-rose-100';
    default:
      return 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-100';
  }
}

export function getAccentLabel(id: OwnerAccent, language: Language): string {
  const found = ACCENT_PRESETS.find((p) => p.id === id);
  if (!found) return id;
  return language === 'ar' ? found.labelAr : found.labelEn;
}
