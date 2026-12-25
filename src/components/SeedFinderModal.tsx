import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  Droplets,
  ExternalLink,
  HeartHandshake,
  Loader2,
  MapPin,
  Search,
  Sprout,
  Store,
  Sun,
  X,
} from 'lucide-react';
import { Language, PlantRecord, PlantType } from '../types';
import { GUIDE_PLANTS } from '../data/sproutData';
import {
  getSproutCopy,
  PLANT_TYPE_LABELS,
  SEED_CARE_GUIDES,
  SUNLIGHT_LABELS,
} from '../data/sproutI18n';
import {
  MAP_PRESETS,
  MAP_PRESET_MAP,
  MapPresetKey,
} from '../data/egyptGovernorates';

interface SeedFinderModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  plant: PlantRecord | null;
  hasMapsKey: boolean;
}

interface NurseryShop {
  id: string;
  name: string;
  address: string;
  googleMapsURI?: string;
}

const EGYPT_27_GOVS = MAP_PRESETS.filter((p) => p.key !== 'world' && p.key !== 'all');
const PLANT_TYPES: PlantType[] = ['Shade Tree', 'Balcony Plant', 'Herb', 'Vegetable', 'Flower'];

interface PlacesNurserySearchProps {
  searchNonce: number;
  govKey: MapPresetKey;
  plantType: PlantType;
  language: Language;
  onResults: (shops: NurseryShop[]) => void;
  onLoading: (loading: boolean) => void;
  onError: (msg: string | null) => void;
  errorFallback: string;
}

const PlacesNurserySearch: React.FC<PlacesNurserySearchProps> = ({
  searchNonce,
  govKey,
  plantType,
  language,
  onResults,
  onLoading,
  onError,
  errorFallback,
}) => {
  const placesLib = useMapsLibrary('places');
  const lastRunRef = useRef<number | null>(null);

  useEffect(() => {
    if (!placesLib || searchNonce === 0 || lastRunRef.current === searchNonce) return;
    lastRunRef.current = searchNonce;
    let cancelled = false;

    const gov = MAP_PRESET_MAP[govKey] || MAP_PRESET_MAP.port_said;
    const guide = SEED_CARE_GUIDES[plantType];
    const candidateQueries = [
      `${guide.searchKeywordEn} ${gov.nameEn} Egypt`,
      `${guide.searchKeywordAr} ${gov.nameAr}`,
      `مشتل زراعي ${gov.nameAr}`,
    ];

    const run = async () => {
      onLoading(true);
      onError(null);
      const seen = new Set<string>();
      const found: NurseryShop[] = [];
      let sawError = false;

      try {
        for (let i = 0; i < candidateQueries.length; i += 1) {
          if (cancelled) return;
          if (i > 0 && found.length >= 6) break;
          try {
            const { places } = await placesLib.Place.searchByText({
              textQuery: candidateQueries[i],
              fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
              maxResultCount: 15,
              language,
              region: 'EG',
              locationBias: { lat: gov.lat, lng: gov.lng },
            });
            if (cancelled) return;
            for (const p of places ?? []) {
              if (!p.id || seen.has(p.id)) continue;
              seen.add(p.id);
              found.push({
                id: p.id,
                name: p.displayName || 'Nursery / Seed Shop',
                address: p.formattedAddress || '',
                googleMapsURI: p.googleMapsURI ?? undefined,
              });
            }
          } catch (err: unknown) {
            const msg = String(err ?? '');
            if (
              msg.includes('RESOURCE_EXHAUSTED') ||
              msg.includes('OVER_QUERY_LIMIT') ||
              msg.includes('QuotaExceededError') ||
              msg.includes('429')
            ) {
              window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
              sawError = true;
              break;
            }
            sawError = true;
          }
        }

        if (!cancelled) {
          if (found.length === 0 && sawError) {
            onError(errorFallback);
            onResults([]);
          } else {
            onResults(found);
          }
        }
      } finally {
        if (!cancelled) onLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [placesLib, searchNonce, govKey, plantType, language, onResults, onLoading, onError, errorFallback]);

  return null;
};

export const SeedFinderModal: React.FC<SeedFinderModalProps> = ({
  open,
  onClose,
  language,
  plant,
  hasMapsKey,
}) => {
  const copy = getSproutCopy(language).garden;
  const isAr = language === 'ar';

  const [selectedType, setSelectedType] = useState<PlantType>(plant?.type || 'Herb');
  const [govKey, setGovKey] = useState<MapPresetKey>('port_said');
  const [searchNonce, setSearchNonce] = useState(0);
  const [shops, setShops] = useState<NurseryShop[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchedOnce, setSearchedOnce] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedType(plant?.type || 'Herb');
    setShops([]);
    setError(null);
    setSearchedOnce(false);
    if (hasMapsKey) {
      setSearchNonce(Date.now());
    }
  }, [open, plant, hasMapsKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const matchedGuide = useMemo(() => {
    if (!plant) return null;
    const needle = plant.name.trim().toLowerCase();
    if (!needle) return null;
    return (
      GUIDE_PLANTS.find(
        (gp) =>
          gp.nameEn.toLowerCase() === needle ||
          gp.nameAr.toLowerCase() === needle ||
          needle.includes(gp.nameEn.toLowerCase()) ||
          needle.includes(gp.nameAr.toLowerCase()),
      ) || null
    );
  }, [plant]);

  if (!open) return null;

  const activeType = plant ? plant.type : selectedType;
  const guide = SEED_CARE_GUIDES[activeType];

  const handleSearch = (nextGov?: MapPresetKey) => {
    const targetGov = nextGov || govKey;
    if (nextGov) setGovKey(nextGov);
    setShops([]);
    setError(null);
    setSearchedOnce(true);
    setSearchNonce(Date.now());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-label={copy.findSeedsTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {hasMapsKey && (
        <PlacesNurserySearch
          searchNonce={searchNonce}
          govKey={govKey}
          plantType={activeType}
          language={language}
          onResults={(results) => {
            setSearchedOnce(true);
            setShops(results);
          }}
          onLoading={setLoading}
          onError={setError}
          errorFallback={copy.shopsError}
        />
      )}

      <div className="w-full max-w-2xl sp-card rounded-2xl p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto sp-fade">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <Sprout className="w-5 h-5 shrink-0" />
              <h2 className="text-lg font-extrabold tracking-tight leading-snug">
                {plant ? `${plant.name} · ${copy.seedsCareBtn}` : copy.findSeedsTitle}
              </h2>
            </div>
            <p className="text-xs sp-muted mt-1 leading-relaxed">{copy.findSeedsSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.cancel}
            className="sp-btn-secondary rounded-xl p-2 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Plant type selector when opened generically from My Garden header */}
        {!plant && (
          <div className="flex flex-wrap gap-1.5">
            {PLANT_TYPES.map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => {
                  setSelectedType(pt);
                  if (hasMapsKey) {
                    setShops([]);
                    setError(null);
                    setSearchNonce(Date.now());
                  }
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  selectedType === pt ? 'sp-btn-primary' : 'sp-btn-secondary'
                }`}
              >
                {PLANT_TYPE_LABELS[pt][language]}
              </button>
            ))}
          </div>
        )}

        {/* Section 1: Where to get this seed */}
        <section className="sp-soft border sp-border rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h3 className="text-sm font-bold">{copy.whereToGetHeading}</h3>
          </div>
          <p className="text-xs leading-relaxed">
            {isAr ? guide.whereToGet.ar : guide.whereToGet.en}
          </p>
          {plant?.seedSource && (
            <p className="text-xs rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-emerald-950 dark:text-emerald-200">
              <strong>{copy.yourSeedNoteLabel}: </strong>
              {plant.seedSource}
            </p>
          )}
        </section>

        {/* Section 2: Real nearby nurseries & seed shops via Google Maps */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
              <h3 className="text-sm font-bold">{copy.nearbyShopsHeading}</h3>
            </div>
            {hasMapsKey && (
              <div className="flex items-center gap-2">
                <select
                  value={govKey}
                  onChange={(e) => handleSearch(e.target.value as MapPresetKey)}
                  aria-label={copy.nearbyShopsHeading}
                  className="sp-input rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                >
                  {EGYPT_27_GOVS.map((gov) => (
                    <option key={gov.key} value={gov.key}>
                      {isAr ? gov.nameAr : gov.nameEn}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSearch()}
                  className="rounded-lg px-3 py-1.5 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {loading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  {loading ? copy.searchingShops : copy.searchShopsBtn}
                </button>
              </div>
            )}
          </div>

          {!hasMapsKey ? (
            <p className="text-xs sp-muted rounded-xl border sp-border sp-soft p-3">
              {copy.missingKeyShops}
            </p>
          ) : loading ? (
            <div className="rounded-xl border sp-border sp-soft p-5 flex items-center justify-center gap-2 text-xs sp-muted">
              <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
              {copy.searchingShops}
            </div>
          ) : error ? (
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-3">
              {error}
            </p>
          ) : shops.length === 0 && searchedOnce ? (
            <p className="text-xs sp-muted rounded-xl border sp-border sp-soft p-3">
              {copy.noShopsFound}
            </p>
          ) : shops.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pe-1">
              {shops.map((shop) => (
                <div
                  key={shop.id}
                  className="sp-soft border sp-border rounded-xl p-3 flex flex-col justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold leading-snug line-clamp-2">{shop.name}</p>
                    {shop.address && (
                      <p className="text-[11px] sp-muted leading-snug line-clamp-2">
                        {shop.address}
                      </p>
                    )}
                  </div>
                  {shop.googleMapsURI && (
                    <a
                      href={shop.googleMapsURI}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline pt-0.5"
                    >
                      {copy.openInMaps}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : null}
        </section>

        {/* Section 3: How to plant & take care of it */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-xl border sp-border p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <Sprout className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <h3 className="text-sm font-bold">{copy.howToPlantHeading}</h3>
            </div>
            <ol className="space-y-2 text-xs leading-relaxed list-decimal list-inside">
              {(isAr ? guide.howToPlant.ar : guide.howToPlant.en).map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>

          <section className="rounded-xl border sp-border p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <h3 className="text-sm font-bold">{copy.howToCareHeading}</h3>
            </div>
            {(plant || matchedGuide) && (
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold pb-1">
                {plant && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-mono-num">
                    <Droplets className="w-3 h-3" />
                    {copy.frequency} {plant.waterEveryDays} {copy.days}
                  </span>
                )}
                {matchedGuide && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    <Sun className="w-3 h-3" />
                    {SUNLIGHT_LABELS[matchedGuide.sunlight][language]}
                  </span>
                )}
              </div>
            )}
            <ul className="space-y-2 text-xs leading-relaxed list-disc list-inside">
              {matchedGuide && (
                <li className="font-semibold text-emerald-900 dark:text-emerald-200">
                  {isAr ? matchedGuide.careTipAr : matchedGuide.careTipEn}
                </li>
              )}
              {(isAr ? guide.howToCare.ar : guide.howToCare.en).map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
