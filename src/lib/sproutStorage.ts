import { GreenSpot, PlantRecord, SproutStore } from '../types';
import { DEFAULT_CHALLENGES, createStarterStore } from '../data/sproutData';

export const SPROUT_STORAGE_KEY = 'sprout_app_store_v1';

export function todayYmd(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isValidYmd(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function computeStreakFromDates(loginDates: string[], today = todayYmd()): number {
  const unique = new Set(loginDates.filter(isValidYmd));
  if (unique.size === 0) return 0;

  let cursor = unique.has(today) ? today : shiftYmd(today, -1);
  if (!unique.has(cursor)) return 0;

  let streak = 0;
  while (unique.has(cursor)) {
    streak += 1;
    cursor = shiftYmd(cursor, -1);
  }
  return streak;
}

export function normalizeLoginDates(rawDates: unknown, today = todayYmd()): string[] {
  const valid = Array.isArray(rawDates) ? rawDates.filter(isValidYmd) : [];
  const set = new Set(valid);
  set.add(today);
  return Array.from(set).sort();
}

export function normalizeDailyPoints(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidYmd(key)) {
      const n = Math.round(Number(val) || 0);
      if (n > 0) result[key] = n;
    }
  }
  return result;
}

export function deriveMonthlyPointsFromDaily(dailyPoints: Record<string, number>): Record<string, number> {
  const monthly: Record<string, number> = {};
  for (const [ymd, pts] of Object.entries(dailyPoints)) {
    if (!isValidYmd(ymd)) continue;
    const ym = ymd.slice(0, 7);
    const n = Math.round(Number(pts) || 0);
    if (n > 0) {
      monthly[ym] = (monthly[ym] || 0) + n;
    }
  }
  return monthly;
}

export function recordDailyLogin(store: SproutStore, today = todayYmd()): SproutStore {
  const hasToday = store.loginDates.includes(today);
  const nextLoginDates = hasToday ? store.loginDates : normalizeLoginDates(store.loginDates, today);
  const nextStreak = computeStreakFromDates(nextLoginDates, today);
  if (hasToday && store.streakDays === nextStreak && store.lastActiveDate === today) {
    return store;
  }
  return {
    ...store,
    loginDates: nextLoginDates,
    streakDays: nextStreak,
    lastActiveDate: today,
  };
}

export function normalizePlant(raw: Partial<PlantRecord>, index: number): PlantRecord {
  const today = todayYmd();
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `pl-${Date.now()}-${index}`,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Unnamed Plant',
    type: raw.type ?? 'Balcony Plant',
    location: typeof raw.location === 'string' && raw.location.trim() ? raw.location.trim() : 'Home',
    datePlanted: typeof raw.datePlanted === 'string' && raw.datePlanted ? raw.datePlanted : today,
    stage: raw.stage ?? 'Sprout',
    waterEveryDays: Math.max(1, Math.min(60, Math.round(Number(raw.waterEveryDays) || 3))),
    lastWateredDate:
      typeof raw.lastWateredDate === 'string' && raw.lastWateredDate
        ? raw.lastWateredDate.slice(0, 10)
        : today,
    health: raw.health ?? 'Healthy',
    co2PerYear: Math.max(0, Math.min(500, Number(raw.co2PerYear) || 0)),
    pollinatorFriendly: Boolean(raw.pollinatorFriendly),
    shadeProviding: Boolean(raw.shadeProviding),
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    seedSource: typeof raw.seedSource === 'string' ? raw.seedSource : undefined,
    imageUrl: typeof raw.imageUrl === 'string' ? raw.imageUrl : undefined,
    healthNotes: Array.isArray(raw.healthNotes) ? raw.healthNotes : [],
    photoTimeline: Array.isArray(raw.photoTimeline) ? raw.photoTimeline : [],
  };
}

export function normalizeSpot(raw: Partial<GreenSpot>, index: number): GreenSpot {
  const rawStatus = String(raw.status || 'Reported');
  const status =
    rawStatus === 'Planted' || rawStatus === 'Greened!'
      ? 'Planted'
      : rawStatus === 'Planned'
        ? 'Planned'
        : 'Reported';

  const rawLat = Number(raw.lat);
  const rawLng = Number(raw.lng);
  const hasRealCoords =
    Number.isFinite(rawLat) &&
    Number.isFinite(rawLng) &&
    rawLat >= -90 &&
    rawLat <= 90 &&
    rawLng >= -180 &&
    rawLng <= 180 &&
    !(rawLat === 0 && rawLng === 0);

  // Deterministic upgrade for legacy percentage-only saved spots (places them gently across Egypt)
  const fallbackPresets: Array<{ lat: number; lng: number }> = [
    { lat: 30.0444, lng: 31.2357 }, // Cairo
    { lat: 31.2001, lng: 29.9187 }, // Alexandria
    { lat: 30.0131, lng: 31.2089 }, // Giza
    { lat: 25.6872, lng: 32.6396 }, // Luxor
    { lat: 24.0889, lng: 32.8998 }, // Aswan
  ];
  const base = fallbackPresets[index % fallbackPresets.length];
  const offsetLat = hasRealCoords ? 0 : (((Number(raw.mapY) || 50) - 50) / 100) * 0.08;
  const offsetLng = hasRealCoords ? 0 : (((Number(raw.mapX) || 50) - 50) / 100) * 0.08;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `sp-${Date.now()}-${index}`,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Green Spot',
    locationDesc: typeof raw.locationDesc === 'string' ? raw.locationDesc : '',
    category: raw.category ?? 'Street Corner',
    priority: raw.priority ?? 'Medium',
    status,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    reportedAt: typeof raw.reportedAt === 'string' && raw.reportedAt ? raw.reportedAt : todayYmd(),
    plantedDate: typeof raw.plantedDate === 'string' ? raw.plantedDate : undefined,
    plantedSummary: typeof raw.plantedSummary === 'string' ? raw.plantedSummary : undefined,
    beforePhoto: typeof raw.beforePhoto === 'string' ? raw.beforePhoto : undefined,
    afterPhoto: typeof raw.afterPhoto === 'string' ? raw.afterPhoto : undefined,
    lat: hasRealCoords ? Number(rawLat.toFixed(5)) : Number((base.lat + offsetLat).toFixed(5)),
    lng: hasRealCoords ? Number(rawLng.toFixed(5)) : Number((base.lng + offsetLng).toFixed(5)),
    mapX: raw.mapX !== undefined ? Math.max(8, Math.min(92, Number(raw.mapX) || 50)) : undefined,
    mapY: raw.mapY !== undefined ? Math.max(12, Math.min(88, Number(raw.mapY) || 50)) : undefined,
  };
}

const LEGACY_SEEDED_PLANT_IDS = new Set([
  'pl-neem-1',
  'pl-rosemary-1',
  'pl-mint-1',
  'pl-olive-1',
]);

const LEGACY_SAMPLE_SPOTS: Record<string, string> = {
  'sp-1': 'Cairo Schoolyard Strip (Sample)',
  'sp-2': 'Alexandria Sidewalk Pit (Sample)',
  'sp-3': 'Giza Pollinator Bed (Sample)',
  'sp-4': 'Luxor Rooftop Edge (Sample)',
};

function isLegacySampleSpot(raw: Partial<GreenSpot>): boolean {
  if (!raw || typeof raw.id !== 'string') return false;
  const expectedName = LEGACY_SAMPLE_SPOTS[raw.id];
  if (!expectedName) return false;
  return raw.name === expectedName || String(raw.locationDesc || '').includes('sample starter spot');
}

const RECOVERY_STORAGE_KEY = 'sprout_app_store_v1_recovery';

export function loadSproutStore(): SproutStore {
  let raw: string | null = null;
  const today = todayYmd();
  try {
    raw = localStorage.getItem(SPROUT_STORAGE_KEY);
    if (!raw) return createStarterStore();
    const parsed = JSON.parse(raw) as Partial<SproutStore>;
    const normalizedPlants = Array.isArray(parsed.plants)
      ? parsed.plants
          .map((p, i) => normalizePlant(p, i))
          .filter((p) => !LEGACY_SEEDED_PLANT_IDS.has(p.id))
      : [];

    const normalizedSpots = Array.isArray(parsed.spots)
      ? parsed.spots
          .filter((s) => !isLegacySampleSpot(s))
          .map((s, i) => normalizeSpot(s, i))
      : [];

    const isLegacySchema = (Number(parsed.schemaVersion) || 1) < 2;

    if (isLegacySchema) {
      // One-time migration: remove fake seeded starter data while keeping all real user actions
      const rawChallenges = Array.isArray(parsed.completedChallengeIds)
        ? parsed.completedChallengeIds.filter((id): id is string => typeof id === 'string')
        : [];
      const isDefaultFakeChallenges =
        rawChallenges.length === 2 &&
        rawChallenges.includes('ch-water-morning') &&
        rawChallenges.includes('ch-report-spot');
      const realChallenges = isDefaultFakeChallenges ? [] : rawChallenges;

      const dailyPoints: Record<string, number> = {};
      const addDaily = (ymd: string | undefined, pts: number) => {
        const key = isValidYmd(ymd) ? ymd : today;
        dailyPoints[key] = (dailyPoints[key] || 0) + pts;
      };

      for (const p of normalizedPlants) {
        addDaily(p.datePlanted, 30);
      }
      for (const s of normalizedSpots) {
        addDaily(s.reportedAt, 35);
        if (s.status === 'Planted') {
          addDaily(s.plantedDate || s.reportedAt, 60);
        }
      }

      const challengePts = realChallenges.reduce((sum, id) => {
        const found = DEFAULT_CHALLENGES.find((c) => c.id === id);
        return sum + (found ? found.points : 0);
      }, 0);
      if (challengePts > 0) {
        addDaily(today, challengePts);
      }

      const totalRealPoints = Object.values(dailyPoints).reduce((sum, v) => sum + v, 0);
      const loginDates = normalizeLoginDates([], today);
      const monthlyPoints = deriveMonthlyPointsFromDaily(dailyPoints);

      return {
        schemaVersion: 2,
        language: parsed.language === 'ar' ? 'ar' : 'en',
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : 'Green Explorer',
        points: totalRealPoints,
        streakDays: computeStreakFromDates(loginDates, today),
        monthlyGoalKg: Math.max(10, Math.round(Number(parsed.monthlyGoalKg) || 60)),
        lastActiveDate: today,
        loginDates,
        dailyPoints,
        monthlyPoints,
        plants: normalizedPlants,
        spots: normalizedSpots,
        completedChallengeIds: realChallenges,
      };
    }

    const dailyPoints = normalizeDailyPoints(parsed.dailyPoints);
    const loginDates = normalizeLoginDates(parsed.loginDates, today);
    const monthlyPoints = deriveMonthlyPointsFromDaily(dailyPoints);

    return {
      schemaVersion: 2,
      language: parsed.language === 'ar' ? 'ar' : 'en',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : 'Green Explorer',
      points: Math.max(0, Math.round(Number(parsed.points) || 0)),
      streakDays: computeStreakFromDates(loginDates, today),
      monthlyGoalKg: Math.max(10, Math.round(Number(parsed.monthlyGoalKg) || 60)),
      lastActiveDate: today,
      loginDates,
      dailyPoints,
      monthlyPoints,
      plants: normalizedPlants,
      spots: normalizedSpots,
      completedChallengeIds: Array.isArray(parsed.completedChallengeIds)
        ? parsed.completedChallengeIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    if (raw) {
      try {
        localStorage.setItem(RECOVERY_STORAGE_KEY, raw);
      } catch {
        // Ignore storage error
      }
    }
    return createStarterStore();
  }
}

export function saveSproutStore(store: SproutStore): void {
  try {
    localStorage.setItem(SPROUT_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Gracefully strip large uploaded inline photos if localStorage quota is hit
    try {
      const compact: SproutStore = {
        ...store,
        plants: store.plants.map((p) => ({
          ...p,
          photoTimeline: p.photoTimeline.slice(0, 2),
        })),
        spots: store.spots.map((s) => ({
          ...s,
          beforePhoto: s.beforePhoto?.startsWith('data:image/') ? undefined : s.beforePhoto,
          afterPhoto: s.afterPhoto?.startsWith('data:image/') ? undefined : s.afterPhoto,
        })),
      };
      localStorage.setItem(SPROUT_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Storage unavailable
    }
  }
}

export function getWateringStatus(plant: PlantRecord): {
  daysUntilDue: number;
  isDueToday: boolean;
  isOverdue: boolean;
} {
  const lastMs = Date.parse(`${plant.lastWateredDate.slice(0, 10)}T00:00:00`);
  const todayMs = Date.parse(`${todayYmd()}T00:00:00`);
  if (Number.isNaN(lastMs)) {
    return { daysUntilDue: 0, isDueToday: true, isOverdue: false };
  }
  const daysSince = Math.floor((todayMs - lastMs) / 86400000);
  const daysUntilDue = plant.waterEveryDays - daysSince;
  return {
    daysUntilDue,
    isDueToday: daysUntilDue <= 0,
    isOverdue: daysUntilDue < 0,
  };
}

export function computeImpactEstimates(store: SproutStore) {
  const totalCo2Kg = Number(
    store.plants.reduce((sum, p) => sum + (Number(p.co2PerYear) || 0), 0).toFixed(1),
  );
  const pollinatorCount = store.plants.filter((p) => p.pollinatorFriendly).length;
  const shadeCount = store.plants.filter((p) => p.shadeProviding || p.type === 'Shade Tree').length;
  const activeBenefitPlantsCount = store.plants.filter(
    (p) => p.pollinatorFriendly || p.shadeProviding || p.type === 'Shade Tree',
  ).length;
  const openSpotsCount = store.spots.filter((s) => s.status !== 'Planted').length;
  const plannedSpotsCount = store.spots.filter((s) => s.status === 'Planned').length;
  const plantedSpotsCount = store.spots.filter((s) => s.status === 'Planted').length;
  const reportedTotalCount = store.spots.length;
  const dueWateringCount = store.plants.filter((p) => getWateringStatus(p).isDueToday).length;

  const estimatedCoolingC = Number(
    Math.min(4.8, shadeCount * 0.9 + store.plants.length * 0.15 + plantedSpotsCount * 0.6).toFixed(1),
  );

  return {
    totalCo2Kg,
    pollinatorCount,
    shadeCount,
    activeBenefitPlantsCount,
    openSpotsCount,
    plannedSpotsCount,
    plantedSpotsCount,
    reportedTotalCount,
    dueWateringCount,
    estimatedCoolingC,
  };
}

export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read error'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty file'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const maxW = 760;
        const ratio = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function exportGardenBackupJson(store: SproutStore): void {
  const payload = {
    app: 'Planet Savers',
    exportedAt: new Date().toISOString(),
    data: store,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `planet-savers-garden-backup-${todayYmd()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseGardenBackupJson(rawText: string, current: SproutStore): SproutStore {
  const parsed = JSON.parse(rawText) as { app?: string; data?: Partial<SproutStore> } & Partial<SproutStore>;
  const source = parsed && typeof parsed === 'object' && parsed.data ? parsed.data : parsed;
  if (!source || (!Array.isArray(source.plants) && !Array.isArray(source.spots))) {
    throw new Error('Invalid backup structure');
  }
  const today = todayYmd();
  const dailyPoints = normalizeDailyPoints(source.dailyPoints);
  const loginDates = normalizeLoginDates(source.loginDates, today);
  const monthlyPoints = deriveMonthlyPointsFromDaily(dailyPoints);
  const normalizedPlants = Array.isArray(source.plants)
    ? source.plants.map((p, i) => normalizePlant(p, i)).filter((p) => !LEGACY_SEEDED_PLANT_IDS.has(p.id))
    : [];
  const normalizedSpots = Array.isArray(source.spots)
    ? source.spots.filter((s) => !isLegacySampleSpot(s)).map((s, i) => normalizeSpot(s, i))
    : [];

  return {
    schemaVersion: 2,
    language: source.language === 'ar' ? 'ar' : current.language,
    theme: source.theme === 'dark' ? 'dark' : source.theme === 'light' ? 'light' : current.theme,
    displayName: typeof source.displayName === 'string' ? source.displayName : current.displayName,
    points: Math.max(0, Math.round(Number(source.points) || 0)),
    streakDays: computeStreakFromDates(loginDates, today),
    monthlyGoalKg: Math.max(10, Math.round(Number(source.monthlyGoalKg) || 60)),
    lastActiveDate: today,
    loginDates,
    dailyPoints,
    monthlyPoints,
    plants: normalizedPlants,
    spots: normalizedSpots,
    completedChallengeIds: Array.isArray(source.completedChallengeIds)
      ? source.completedChallengeIds.filter((id): id is string => typeof id === 'string')
      : [],
  };
}
