import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Recycle,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  GreenSpot,
  Language,
  SpotCategory,
  SpotPriority,
  SpotStatus,
} from '../../types';
import {
  getSproutCopy,
  SPOT_CATEGORY_LABELS,
  SPOT_PRIORITY_LABELS,
  SPOT_STATUS_LABELS,
} from '../../data/sproutI18n';
import {
  MAP_PRESETS,
  MAP_PRESET_MAP,
  MapPresetKey,
} from '../../data/egyptGovernorates';
import { compressImageFile, todayYmd } from '../../lib/sproutStorage';
import { EditableTextKey, getTextOverride, OwnerEditsState } from '../../lib/ownerEdits';

interface MapTabProps {
  language: Language;
  spots: GreenSpot[];
  hasMapsKey: boolean;
  onAddSpot: (spot: Omit<GreenSpot, 'id'>) => void;
  onUpdateSpot: (spot: GreenSpot) => void;
  onDeleteSpot: (id: string) => void;
  ownerEdits?: OwnerEditsState;
  ownerMode?: boolean;
  onQuickEditText?: (key: EditableTextKey) => void;
}

type SpotFilter = 'all' | 'open' | 'planted';

interface PanTarget {
  lat: number;
  lng: number;
  zoom: number;
  nonce: number;
}

type PlaceKind = 'recycling' | 'nursery' | 'park';

interface RecyclingPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  googleMapsURI?: string;
  governorateKey?: MapPresetKey;
  kind: PlaceKind;
}

interface SearchQueryItem {
  textQuery: string;
  fallbackQueries?: string[];
  locationBias?: { lat: number; lng: number } | google.maps.LatLngBoundsLiteral;
  governorateKey?: MapPresetKey;
  label?: string;
  minWanted?: number;
  kind: PlaceKind;
}

const PLACE_PIN_STYLES: Record<PlaceKind, { background: string; borderColor: string; badgeClass: string }> = {
  recycling: {
    background: '#0284c7',
    borderColor: '#0369a1',
    badgeClass: 'text-sky-800 bg-sky-100',
  },
  nursery: {
    background: '#0d9488',
    borderColor: '#115e59',
    badgeClass: 'text-teal-800 bg-teal-100',
  },
  park: {
    background: '#65a30d',
    borderColor: '#4d7c0f',
    badgeClass: 'text-lime-900 bg-lime-100',
  },
};

interface SearchRequest {
  queries: SearchQueryItem[];
  nonce: number;
}

interface SearchProgress {
  done: number;
  total: number;
  label: string;
}

const CATEGORIES: SpotCategory[] = ['Schoolyard', 'Street Corner', 'Park', 'Rooftop'];
const PRIORITIES: SpotPriority[] = ['High', 'Medium', 'Low'];
const MAP_PRESET_STORAGE_KEY = 'sprout_map_governorate_v1';

const PORT_SAID_CENTER = { lat: 31.2653, lng: 32.3019 };
const PORT_FOUAD_CENTER = { lat: 31.2442, lng: 32.3175 };
const PORT_SAID_INDUSTRIAL_CENTER = { lat: 31.2200, lng: 32.2700 };
const PORT_SAID_WEST_CENTER = { lat: 31.2580, lng: 32.2480 };
const PORT_SAID_BOUNDS: google.maps.LatLngBoundsLiteral = {
  south: 31.12,
  north: 31.34,
  west: 32.12,
  east: 32.42,
};

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const EGYPT_27_GOVS = MAP_PRESETS.filter((p) => p.key !== 'world' && p.key !== 'all');

const PORT_SAID_INITIAL_QUERIES: SearchQueryItem[] = [
  { textQuery: 'recycling center Port Said Egypt', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'إعادة تدوير بورسعيد', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'تدوير مخلفات بورسعيد', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'خردة ومعادن بورسعيد', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'recycling Port Fouad Egypt', locationBias: PORT_FOUAD_CENTER, governorateKey: 'port_said', label: 'Port Fouad', kind: 'recycling' },
  { textQuery: 'plant nursery Port Said Egypt', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said Nurseries', kind: 'nursery' },
  { textQuery: 'مشتل زراعي بورسعيد', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said Nurseries', kind: 'nursery' },
  { textQuery: 'public park Port Said Egypt', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said Parks', kind: 'park' },
  { textQuery: 'حديقة عامة بورسعيد', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said Parks', kind: 'park' },
  { textQuery: 'حديقة بورفؤاد', locationBias: PORT_FOUAD_CENTER, governorateKey: 'port_said', label: 'Port Fouad Parks', kind: 'park' },
];

const PORT_SAID_QUERIES: SearchQueryItem[] = [
  ...PORT_SAID_INITIAL_QUERIES,
  { textQuery: 'تدوير بلاستيك ورق بورسعيد', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'تدوير بلاستيك بورسعيد', locationBias: PORT_SAID_CENTER, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'تدوير ورق وكرتون بورسعيد', locationBias: PORT_SAID_CENTER, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'تدوير إلكترونيات بورسعيد', locationBias: PORT_SAID_CENTER, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'إدارة المخلفات بورسعيد', locationBias: PORT_SAID_CENTER, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'مصنع تدوير بورسعيد', locationBias: PORT_SAID_INDUSTRIAL_CENTER, governorateKey: 'port_said', label: 'Port Said Industrial', kind: 'recycling' },
  { textQuery: 'تدوير مخلفات المنطقة الصناعية جنوب بورسعيد', locationBias: PORT_SAID_INDUSTRIAL_CENTER, governorateKey: 'port_said', label: 'South Port Said', kind: 'recycling' },
  { textQuery: 'إعادة تدوير بورفؤاد', locationBias: PORT_FOUAD_CENTER, governorateKey: 'port_said', label: 'Port Fouad', kind: 'recycling' },
  { textQuery: 'تدوير مخلفات حي الزهور حي المناخ بورسعيد', locationBias: PORT_SAID_WEST_CENTER, governorateKey: 'port_said', label: 'Al-Zohour / Al-Manakh', kind: 'recycling' },
  { textQuery: 'روبابيكيا بورسعيد', locationBias: PORT_SAID_CENTER, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'waste recycling company Port Said', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'scrap yard metal plastic Port Said', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said', kind: 'recycling' },
  { textQuery: 'plastic paper recycling factory Port Said', locationBias: PORT_SAID_INDUSTRIAL_CENTER, governorateKey: 'port_said', label: 'South Port Said', kind: 'recycling' },
  { textQuery: 'بذور ومستلزمات زراعية بورسعيد', locationBias: PORT_SAID_BOUNDS, governorateKey: 'port_said', label: 'Port Said Seeds', kind: 'nursery' },
  { textQuery: 'flower shop nursery Port Fouad', locationBias: PORT_FOUAD_CENTER, governorateKey: 'port_said', label: 'Port Fouad Nurseries', kind: 'nursery' },
  { textQuery: 'garden center Port Said Egypt', locationBias: PORT_SAID_CENTER, governorateKey: 'port_said', label: 'Port Said Nurseries', kind: 'nursery' },
  { textQuery: 'حدائق ومنتزهات بورسعيد', locationBias: PORT_SAID_WEST_CENTER, governorateKey: 'port_said', label: 'Port Said Parks', kind: 'park' },
  { textQuery: 'park garden Al Zohour Port Said', locationBias: PORT_SAID_WEST_CENTER, governorateKey: 'port_said', label: 'Port Said Parks', kind: 'park' },
];

function buildAll27GovernorateQueries(language: Language): SearchQueryItem[] {
  // Put Port Said first so its pins appear immediately on the map
  const ordered = [
    ...EGYPT_27_GOVS.filter((g) => g.key === 'port_said'),
    ...EGYPT_27_GOVS.filter((g) => g.key !== 'port_said'),
  ];
  const queries: SearchQueryItem[] = [];
  for (const gov of ordered) {
    const label = language === 'ar' ? gov.nameAr : gov.nameEn;
    const bias = { lat: gov.lat, lng: gov.lng };
    queries.push({
      textQuery: `recycling center ${gov.nameEn} Egypt`,
      fallbackQueries: [
        `إعادة تدوير ${gov.nameAr}`,
        `تدوير مخلفات ${gov.nameAr}`,
      ],
      locationBias: bias,
      governorateKey: gov.key,
      label,
      minWanted: 3,
      kind: 'recycling',
    });
    queries.push({
      textQuery: `plant nursery ${gov.nameEn} Egypt`,
      fallbackQueries: [`مشتل زراعي ${gov.nameAr}`],
      locationBias: bias,
      governorateKey: gov.key,
      label,
      minWanted: 3,
      kind: 'nursery',
    });
    queries.push({
      textQuery: `public park ${gov.nameEn} Egypt`,
      fallbackQueries: [`حديقة عامة ${gov.nameAr}`],
      locationBias: bias,
      governorateKey: gov.key,
      label,
      minWanted: 3,
      kind: 'park',
    });
  }
  return queries;
}

function loadSavedPreset(): MapPresetKey {
  try {
    const saved = localStorage.getItem(MAP_PRESET_STORAGE_KEY) as MapPresetKey | null;
    if (saved && saved in MAP_PRESET_MAP) return saved;
  } catch {
    // Ignore storage error
  }
  return 'world';
}

const PIN_STYLES: Record<SpotStatus, { background: string; borderColor: string }> = {
  Reported: { background: '#e11d48', borderColor: '#9f1239' },
  Planned: { background: '#d97706', borderColor: '#92400e' },
  Planted: { background: '#16a34a', borderColor: '#166534' },
};

interface MapCameraControllerProps {
  panTarget: PanTarget | null;
}

const MapCameraController: React.FC<MapCameraControllerProps> = ({ panTarget }) => {
  const map = useMap();
  const nonce = panTarget?.nonce;
  const lat = panTarget?.lat;
  const lng = panTarget?.lng;
  const zoom = panTarget?.zoom;

  useEffect(() => {
    if (!map || nonce === undefined || lat === undefined || lng === undefined || zoom === undefined) {
      return;
    }
    map.panTo({ lat, lng });
    map.setZoom(zoom);
  }, [map, nonce, lat, lng, zoom]);

  return null;
};

interface RecyclingSearchBridgeProps {
  request: SearchRequest | null;
  language: Language;
  onResults: (places: RecyclingPlace[]) => void;
  onLoadingChange: (loading: boolean) => void;
  onProgress: (progress: SearchProgress | null) => void;
  onError: (msg: string | null) => void;
  errorFallback: string;
}

const RecyclingSearchBridge: React.FC<RecyclingSearchBridgeProps> = ({
  request,
  language,
  onResults,
  onLoadingChange,
  onProgress,
  onError,
  errorFallback,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const nonce = request?.nonce;
  const queriesRef = useRef(request?.queries);
  queriesRef.current = request?.queries;

  useEffect(() => {
    if (!placesLib || nonce === undefined || !queriesRef.current?.length) return;
    let cancelled = false;
    const activeQueries = queriesRef.current;

    const extractPlaces = (
      raw: google.maps.places.Place[] | undefined,
      kind: PlaceKind,
      governorateKey?: MapPresetKey,
    ): RecyclingPlace[] => {
      const out: RecyclingPlace[] = [];
      for (const p of raw ?? []) {
        const loc = p.location;
        if (!loc || !p.id) continue;
        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const resolvedGovKey =
          governorateKey === 'port_said' && distanceKm(lat, lng, PORT_SAID_CENTER.lat, PORT_SAID_CENTER.lng) > 35
            ? undefined
            : governorateKey;
        out.push({
          id: p.id,
          name:
            p.displayName ||
            (kind === 'nursery' ? 'Nursery / Seed Shop' : kind === 'park' ? 'Park' : 'Recycling Place'),
          address: p.formattedAddress || '',
          lat,
          lng,
          googleMapsURI: p.googleMapsURI ?? undefined,
          governorateKey: resolvedGovKey,
          kind,
        });
      }
      return out;
    };

    const run = async () => {
      onLoadingChange(true);
      onError(null);
      let anyCollected = false;
      let sawError = false;
      const total = activeQueries.length;

      try {
        for (let idx = 0; idx < total; idx += 1) {
          if (cancelled) return;
          const item = activeQueries[idx];
          onProgress({ done: idx + 1, total, label: item.label || '' });

          const seenForItem = new Set<string>();
          const itemResults: RecyclingPlace[] = [];
          const candidateTexts = [item.textQuery, ...(item.fallbackQueries ?? [])];
          const minWanted = item.minWanted ?? 1;
          let hitQuota = false;

          for (let qIdx = 0; qIdx < candidateTexts.length; qIdx += 1) {
            if (cancelled) return;
            // Only query fallback Arabic/waste terms if we still have fewer than minWanted real results
            if (qIdx > 0 && itemResults.length >= minWanted) break;

            try {
              const bounds = map?.getBounds()?.toJSON();
              const searchReq: google.maps.places.SearchByTextRequest = {
                textQuery: candidateTexts[qIdx],
                fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
                maxResultCount: 20,
                language,
                region: 'EG',
                ...(item.locationBias
                  ? { locationBias: item.locationBias }
                  : bounds
                    ? { locationBias: bounds }
                    : {}),
              };
              const { places } = await placesLib.Place.searchByText(searchReq);
              if (cancelled) return;
              for (const parsed of extractPlaces(places, item.kind, item.governorateKey)) {
                if (!seenForItem.has(parsed.id)) {
                  seenForItem.add(parsed.id);
                  itemResults.push(parsed);
                }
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
                hitQuota = true;
                sawError = true;
                break;
              }
              sawError = true;
            }
          }

          if (!cancelled && itemResults.length > 0) {
            anyCollected = true;
            // Stream pins onto the map immediately as each governorate completes
            onResults(itemResults);
          }
          if (hitQuota) break;
        }

        if (!cancelled) {
          if (!anyCollected && sawError) {
            onError(errorFallback);
          } else if (!anyCollected) {
            onResults([]);
          }
        }
      } finally {
        if (!cancelled) {
          onLoadingChange(false);
          onProgress(null);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [placesLib, map, nonce, language, onResults, onLoadingChange, onProgress, onError, errorFallback]);

  return null;
};

export const MapTab: React.FC<MapTabProps> = ({
  language,
  spots,
  hasMapsKey,
  onAddSpot,
  onUpdateSpot,
  onDeleteSpot,
  ownerEdits,
  ownerMode = false,
  onQuickEditText,
}) => {
  const copy = getSproutCopy(language).map;

  const [filter, setFilter] = useState<SpotFilter>('all');
  const [activePreset, setActivePreset] = useState<MapPresetKey>(() => loadSavedPreset());
  const [panTarget, setPanTarget] = useState<PanTarget | null>(null);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Live Google Places recycling centers state
  const [recyclingPlaces, setRecyclingPlaces] = useState<RecyclingPlace[]>([]);
  const [showRecyclingPins, setShowRecyclingPins] = useState(true);
  const [selectedRecyclingId, setSelectedRecyclingId] = useState<string | null>(null);
  const [recyclingQuery, setRecyclingQuery] = useState('');
  const [recyclingLoading, setRecyclingLoading] = useState(false);
  const [searchProgress, setSearchProgress] = useState<SearchProgress | null>(null);
  const [recyclingError, setRecyclingError] = useState<string | null>(null);
  const [recyclingGovFilter, setRecyclingGovFilter] = useState<MapPresetKey>('all');
  const [placeKindFilter, setPlaceKindFilter] = useState<'all' | PlaceKind>('all');
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);
  const [searchRequest, setSearchRequest] = useState<SearchRequest | null>(null);
  const autoSearchTriggeredRef = useRef(false);

  // Add spot form state
  const [name, setName] = useState('');
  const [locationDesc, setLocationDesc] = useState('');
  const [category, setCategory] = useState<SpotCategory>('Street Corner');
  const [priority, setPriority] = useState<SpotPriority>('Medium');
  const [notes, setNotes] = useState('');
  const [pinPos, setPinPos] = useState({ lat: 30.0444, lng: 31.2357 });
  const [latInput, setLatInput] = useState('30.04440');
  const [lngInput, setLngInput] = useState('31.23570');
  const [addError, setAddError] = useState<string | null>(null);

  // Convert to Planted state
  const [convertingSpotId, setConvertingSpotId] = useState<string | null>(null);
  const [whatPlanted, setWhatPlanted] = useState('');
  const [beforePhoto, setBeforePhoto] = useState<string | undefined>(undefined);
  const [afterPhoto, setAfterPhoto] = useState<string | undefined>(undefined);
  const [convertError, setConvertError] = useState<string | null>(null);
  const beforeInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);
  const mapSectionRef = useRef<HTMLElement>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openCount = spots.filter((s) => s.status !== 'Planted').length;
  const plannedCount = spots.filter((s) => s.status === 'Planned').length;
  const plantedCount = spots.filter((s) => s.status === 'Planted').length;

  const filteredSpots = spots.filter((s) => {
    if (filter === 'open') return s.status !== 'Planted';
    if (filter === 'planted') return s.status === 'Planted';
    return true;
  });

  const selectedSpot = filteredSpots.find((s) => s.id === selectedSpotId) || null;
  const selectedRecycling =
    showRecyclingPins ? recyclingPlaces.find((p) => p.id === selectedRecyclingId) || null : null;

  const mergeRecyclingResults = useCallback((incoming: RecyclingPlace[]) => {
    setHasSearchedOnce(true);
    if (incoming.length === 0) return;
    setRecyclingPlaces((prev) => {
      const seen = new Set(prev.map((item) => item.id));
      const added = incoming.filter((item) => !seen.has(item.id));
      return added.length > 0 ? [...prev, ...added] : prev;
    });
  }, []);

  // On mount, run a rich set of live Port Said & Port Fouad recycling searches immediately
  useEffect(() => {
    if (!hasMapsKey || autoSearchTriggeredRef.current) return;
    autoSearchTriggeredRef.current = true;
    setSearchRequest({
      queries: PORT_SAID_INITIAL_QUERIES,
      nonce: Date.now(),
    });
  }, [hasMapsKey]);

  const handleSearchRecyclingHere = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const preset = MAP_PRESET_MAP[activePreset];
    const custom = recyclingQuery.trim();
    const areaEn =
      activePreset === 'world' || activePreset === 'all'
        ? 'Egypt'
        : `${preset.nameEn}, Egypt`;
    const queries: SearchQueryItem[] = custom
      ? [
          {
            textQuery: `${custom} ${areaEn}`,
            locationBias:
              activePreset === 'world' ? undefined : { lat: preset.lat, lng: preset.lng },
            governorateKey:
              activePreset === 'world' || activePreset === 'all' ? undefined : activePreset,
            label: language === 'ar' ? preset.nameAr : preset.nameEn,
            kind: /park|garden|حديق|منتز/i.test(custom)
              ? 'park'
              : /nursery|seed|plant|مشتل|بذور|نبات/i.test(custom)
                ? 'nursery'
                : 'recycling',
          },
        ]
      : activePreset === 'port_said'
        ? PORT_SAID_QUERIES
        : [
            {
              textQuery: `recycling center ${areaEn}`,
              fallbackQueries:
                activePreset !== 'world' && activePreset !== 'all'
                  ? [`إعادة تدوير ${preset.nameAr}`, `تدوير مخلفات ${preset.nameAr}`]
                  : undefined,
              locationBias:
                activePreset === 'world' ? undefined : { lat: preset.lat, lng: preset.lng },
              governorateKey:
                activePreset === 'world' || activePreset === 'all' ? undefined : activePreset,
              label: language === 'ar' ? preset.nameAr : preset.nameEn,
              minWanted: 3,
              kind: 'recycling',
            },
            {
              textQuery: `plant nursery ${areaEn}`,
              fallbackQueries:
                activePreset !== 'world' && activePreset !== 'all'
                  ? [`مشتل زراعي ${preset.nameAr}`]
                  : undefined,
              locationBias:
                activePreset === 'world' ? undefined : { lat: preset.lat, lng: preset.lng },
              governorateKey:
                activePreset === 'world' || activePreset === 'all' ? undefined : activePreset,
              label: language === 'ar' ? preset.nameAr : preset.nameEn,
              minWanted: 3,
              kind: 'nursery',
            },
            {
              textQuery: `public park ${areaEn}`,
              fallbackQueries:
                activePreset !== 'world' && activePreset !== 'all'
                  ? [`حديقة عامة ${preset.nameAr}`]
                  : undefined,
              locationBias:
                activePreset === 'world' ? undefined : { lat: preset.lat, lng: preset.lng },
              governorateKey:
                activePreset === 'world' || activePreset === 'all' ? undefined : activePreset,
              label: language === 'ar' ? preset.nameAr : preset.nameEn,
              minWanted: 3,
              kind: 'park',
            },
          ];

    setShowRecyclingPins(true);
    setSelectedRecyclingId(null);
    setSearchRequest({ queries, nonce: Date.now() });
  };

  const handleLoadPortSaid = () => {
    setShowRecyclingPins(true);
    setSelectedRecyclingId(null);
    setSelectedSpotId(null);
    setRecyclingGovFilter('port_said');
    setActivePreset('port_said');
    try {
      localStorage.setItem(MAP_PRESET_STORAGE_KEY, 'port_said');
    } catch {
      // Ignore storage error
    }
    setPanTarget({ lat: PORT_SAID_CENTER.lat, lng: PORT_SAID_CENTER.lng, zoom: 12, nonce: Date.now() });
    setSearchRequest({
      queries: PORT_SAID_QUERIES,
      nonce: Date.now(),
    });
  };

  const handleLoadAllGovernorates = () => {
    setShowRecyclingPins(true);
    setSelectedRecyclingId(null);
    setRecyclingGovFilter('all');
    setActivePreset('all');
    setPanTarget({ lat: 27.6, lng: 31.0, zoom: 6, nonce: Date.now() });
    setSearchRequest({
      queries: buildAll27GovernorateQueries(language),
      nonce: Date.now(),
    });
  };

  const handleStopSearch = () => {
    setSearchRequest(null);
    setRecyclingLoading(false);
    setSearchProgress(null);
  };

  const portSaidCount = recyclingPlaces.filter((p) => p.governorateKey === 'port_said').length;
  const recyclingKindCount = recyclingPlaces.filter((p) => p.kind === 'recycling').length;
  const nurseryKindCount = recyclingPlaces.filter((p) => p.kind === 'nursery').length;
  const parkKindCount = recyclingPlaces.filter((p) => p.kind === 'park').length;

  const visibleMapPlaces =
    placeKindFilter === 'all'
      ? recyclingPlaces
      : recyclingPlaces.filter((p) => p.kind === placeKindFilter);

  const filteredRecyclingPlaces = visibleMapPlaces.filter((p) =>
    recyclingGovFilter === 'all' ? true : p.governorateKey === recyclingGovFilter,
  );

  const getKindBadge = (kind: PlaceKind) =>
    kind === 'nursery'
      ? copy.nurseryBadge
      : kind === 'park'
        ? copy.parkBadge
        : copy.recyclingBadge;

  const focusRecyclingOnMap = (place: RecyclingPlace) => {
    setShowRecyclingPins(true);
    setSelectedSpotId(null);
    setSelectedRecyclingId(place.id);
    setPanTarget({ lat: place.lat, lng: place.lng, zoom: 14, nonce: Date.now() });
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const jumpToPreset = (key: MapPresetKey) => {
    const preset = MAP_PRESET_MAP[key];
    setActivePreset(key);
    try {
      localStorage.setItem(MAP_PRESET_STORAGE_KEY, key);
    } catch {
      // Ignore storage error
    }
    setSelectedSpotId(null);
    setSelectedRecyclingId(null);
    setPanTarget({ lat: preset.lat, lng: preset.lng, zoom: preset.zoom, nonce: Date.now() });
  };

  const focusSpotOnMap = (spot: GreenSpot) => {
    setSelectedRecyclingId(null);
    setSelectedSpotId(spot.id);
    setPanTarget({ lat: spot.lat, lng: spot.lng, zoom: 14, nonce: Date.now() });
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const setDraftCoords = (lat: number, lng: number) => {
    const fixedLat = Number(lat.toFixed(5));
    const fixedLng = Number(lng.toFixed(5));
    setPinPos({ lat: fixedLat, lng: fixedLng });
    setLatInput(fixedLat.toFixed(5));
    setLngInput(fixedLng.toFixed(5));
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setAddError(copy.validationName);
      return;
    }
    const parsedLat = Number(latInput);
    const parsedLng = Number(lngInput);
    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      setAddError(copy.validationCoords);
      return;
    }

    onAddSpot({
      name: name.trim(),
      locationDesc: locationDesc.trim(),
      category,
      priority,
      status: 'Reported',
      notes: notes.trim(),
      reportedAt: todayYmd(),
      lat: Number(parsedLat.toFixed(5)),
      lng: Number(parsedLng.toFixed(5)),
    });
    setName('');
    setLocationDesc('');
    setNotes('');
    setAddError(null);
    setShowAddForm(false);
    setPanTarget({ lat: parsedLat, lng: parsedLng, zoom: 13, nonce: Date.now() });
  };

  const openConvert = (spot: GreenSpot) => {
    setConvertingSpotId(spot.id);
    setSelectedSpotId(null);
    setWhatPlanted(spot.plantedSummary || '');
    setBeforePhoto(spot.beforePhoto);
    setAfterPhoto(spot.afterPhoto);
    setConvertError(null);
  };

  const handlePhotoUpload = async (
    file: File | undefined,
    which: 'before' | 'after',
  ) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setConvertError(copy.photoError);
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      if (which === 'before') setBeforePhoto(compressed);
      else setAfterPhoto(compressed);
      setConvertError(null);
    } catch {
      setConvertError(copy.photoError);
    }
  };

  const handleConvertSubmit = (spot: GreenSpot, e: React.FormEvent) => {
    e.preventDefault();
    if (!whatPlanted.trim()) {
      setConvertError(copy.validationWhatPlanted);
      return;
    }
    onUpdateSpot({
      ...spot,
      status: 'Planted',
      plantedDate: todayYmd(),
      plantedSummary: whatPlanted.trim(),
      beforePhoto,
      afterPhoto,
    });
    setConvertingSpotId(null);
    setWhatPlanted('');
    setBeforePhoto(undefined);
    setAfterPhoto(undefined);
    setConvertError(null);
  };

  const handleStatusChange = (spot: GreenSpot, status: SpotStatus) => {
    onUpdateSpot({ ...spot, status });
  };

  return (
    <div className="space-y-6 sp-fade">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight inline-flex items-center gap-2">
            <span>{ownerEdits ? getTextOverride(ownerEdits, 'map.title', copy.title) : copy.title}</span>
            {ownerMode && onQuickEditText && (
              <button
                type="button"
                aria-label="Edit map heading"
                onClick={() => onQuickEditText('map.title')}
                className="w-6 h-6 rounded-lg sp-btn-secondary inline-flex items-center justify-center cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
          </h1>
          <p className="text-sm sp-muted mt-1 inline-flex items-center gap-1.5">
            <span>{ownerEdits ? getTextOverride(ownerEdits, 'map.subtitle', copy.subtitle) : copy.subtitle}</span>
            {ownerMode && onQuickEditText && (
              <button
                type="button"
                aria-label="Edit map subtitle"
                onClick={() => onQuickEditText('map.subtitle')}
                className="w-5 h-5 rounded-md sp-btn-secondary inline-flex items-center justify-center cursor-pointer"
              >
                <Pencil className="w-2.5 h-2.5" />
              </button>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className={`${showAddForm ? 'sp-btn-secondary' : 'sp-btn-primary'} rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0`}
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAddForm
            ? copy.cancel
            : ownerEdits
              ? getTextOverride(ownerEdits, 'map.reportBtn', copy.reportBtn)
              : copy.reportBtn}
        </button>
      </div>

      {/* Summary Counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="sp-card rounded-2xl p-4">
          <p className="text-xs sp-muted font-semibold">{copy.summaryReported}</p>
          <p className="text-2xl font-extrabold font-mono-num text-rose-700 dark:text-rose-400 mt-1">
            {openCount}
          </p>
        </div>
        <div className="sp-card rounded-2xl p-4">
          <p className="text-xs sp-muted font-semibold">{copy.summaryPlanned}</p>
          <p className="text-2xl font-extrabold font-mono-num text-amber-700 dark:text-amber-400 mt-1">
            {plannedCount}
          </p>
        </div>
        <div className="sp-card rounded-2xl p-4">
          <p className="text-xs sp-muted font-semibold">{copy.summaryPlanted}</p>
          <p className="text-2xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400 mt-1">
            {plantedCount}
          </p>
        </div>
      </div>

      {/* Report New Barren Spot Form */}
      {showAddForm && (
        <form onSubmit={handleAddSubmit} className="sp-card rounded-2xl p-5 sm:p-6 space-y-4 sp-fade">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="spot-name" className="block text-xs font-semibold mb-1.5">
                {copy.spotName}
              </label>
              <input
                id="spot-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.spotNamePlaceholder}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="spot-loc" className="block text-xs font-semibold mb-1.5">
                {copy.locationDesc}
              </label>
              <input
                id="spot-loc"
                type="text"
                value={locationDesc}
                onChange={(e) => setLocationDesc(e.target.value)}
                placeholder={copy.locationDescPlaceholder}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="spot-cat" className="block text-xs font-semibold mb-1.5">
                {copy.category}
              </label>
              <select
                id="spot-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as SpotCategory)}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {SPOT_CATEGORY_LABELS[c][language]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="spot-prio" className="block text-xs font-semibold mb-1.5">
                {copy.priority}
              </label>
              <select
                id="spot-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as SpotPriority)}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {SPOT_PRIORITY_LABELS[p][language]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="spot-lat" className="block text-xs font-semibold mb-1.5">
                {copy.latLabel}
              </label>
              <input
                id="spot-lat"
                type="number"
                step="0.00001"
                value={latInput}
                onChange={(e) => {
                  setLatInput(e.target.value);
                  const num = Number(e.target.value);
                  if (Number.isFinite(num) && num >= -90 && num <= 90) {
                    setPinPos((prev) => ({ ...prev, lat: num }));
                  }
                }}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm font-mono-num"
              />
            </div>

            <div>
              <label htmlFor="spot-lng" className="block text-xs font-semibold mb-1.5">
                {copy.lngLabel}
              </label>
              <input
                id="spot-lng"
                type="number"
                step="0.00001"
                value={lngInput}
                onChange={(e) => {
                  setLngInput(e.target.value);
                  const num = Number(e.target.value);
                  if (Number.isFinite(num) && num >= -180 && num <= 180) {
                    setPinPos((prev) => ({ ...prev, lng: num }));
                  }
                }}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label htmlFor="spot-notes" className="block text-xs font-semibold mb-1.5">
              {copy.notes}
            </label>
            <input
              id="spot-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={copy.notesPlaceholder}
              className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
            />
          </div>

          {addError && <p className="text-sm font-medium text-red-700 dark:text-red-400">{addError}</p>}

          <div className="flex flex-wrap gap-2.5">
            <button type="submit" className="sp-btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer">
              {copy.saveSpot}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="sp-btn-secondary rounded-xl px-4 py-2.5 text-sm font-medium cursor-pointer"
            >
              {copy.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Real Interactive Google Map of Egypt */}
      <section ref={mapSectionRef} className="sp-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold sp-muted">{copy.governoratesLabel}</span>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label={copy.selectGovernorate}
                value={activePreset}
                onChange={(e) => jumpToPreset(e.target.value as MapPresetKey)}
                className="sp-input rounded-lg px-2.5 py-1.5 text-xs font-semibold min-w-[175px]"
              >
                {MAP_PRESETS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {language === 'ar' ? item.nameAr : item.nameEn}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center gap-3 text-xs sp-muted">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> {SPOT_STATUS_LABELS.Reported[language]}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> {SPOT_STATUS_LABELS.Planned[language]}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> {SPOT_STATUS_LABELS.Planted[language]}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-600" /> {copy.recyclingLegend}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-600" /> {copy.nurseryLegend}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-lime-600" /> {copy.parkLegend}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {MAP_PRESETS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => jumpToPreset(item.key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  activePreset === item.key ? 'sp-btn-primary' : 'sp-btn-secondary'
                }`}
              >
                {language === 'ar' ? item.nameAr : item.nameEn}
              </button>
            ))}
          </div>

          {/* Live Google Places Recycling Center Search Bar */}
          {hasMapsKey && (
            <form
              onSubmit={handleSearchRecyclingHere}
              className="flex flex-col lg:flex-row lg:items-center gap-2 pt-2 border-t sp-border"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 sp-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={recyclingQuery}
                  onChange={(e) => setRecyclingQuery(e.target.value)}
                  placeholder={copy.recyclingSearchPlaceholder}
                  className="sp-input w-full rounded-xl ps-9 pe-3 py-2 text-xs sm:text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={recyclingLoading}
                  className="rounded-xl px-3.5 py-2 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {recyclingLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  {recyclingLoading ? copy.recyclingLoading : copy.recyclingSearchBtn}
                </button>

                <button
                  type="button"
                  disabled={recyclingLoading}
                  onClick={handleLoadPortSaid}
                  className="sp-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60 border-sky-300 dark:border-sky-800 text-sky-900 dark:text-sky-200"
                >
                  <MapPin className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                  {copy.recyclingPortSaidBtn}
                  {portSaidCount > 0 ? ` (${portSaidCount})` : ''}
                </button>

                <button
                  type="button"
                  disabled={recyclingLoading}
                  onClick={handleLoadAllGovernorates}
                  className="sp-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Recycle className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                  {copy.recyclingLoadEgyptBtn}
                </button>

                {recyclingLoading && searchProgress && searchProgress.total > 1 && (
                  <button
                    type="button"
                    onClick={handleStopSearch}
                    className="sp-btn-secondary rounded-xl px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-400 cursor-pointer whitespace-nowrap"
                  >
                    {copy.recyclingStopBtn} ({searchProgress.done}/{searchProgress.total})
                  </button>
                )}

                {recyclingPlaces.length > 0 && (
                  <>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer px-2">
                      <input
                        type="checkbox"
                        checked={showRecyclingPins}
                        onChange={(e) => {
                          setShowRecyclingPins(e.target.checked);
                          if (!e.target.checked) setSelectedRecyclingId(null);
                        }}
                        className="accent-sky-700"
                      />
                      <span className="font-mono-num">
                        {copy.recyclingToggleShow} ({recyclingPlaces.length})
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setRecyclingPlaces([]);
                        setSelectedRecyclingId(null);
                        setRecyclingError(null);
                      }}
                      className="sp-btn-secondary rounded-xl px-3 py-2 text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      {copy.recyclingClearBtn}
                    </button>
                  </>
                )}
              </div>
            </form>
          )}
          {recyclingLoading && searchProgress && searchProgress.total > 1 && (
            <p className="text-xs sp-muted font-mono-num">
              {copy.recyclingLoading} {searchProgress.label} ({searchProgress.done}/{searchProgress.total})
            </p>
          )}
          {recyclingError && (
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">{recyclingError}</p>
          )}
        </div>

        {hasMapsKey ? (
          <div className="w-full h-[500px] sm:h-[580px] rounded-xl overflow-hidden border sp-border">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={{
                lat: MAP_PRESET_MAP[activePreset].lat,
                lng: MAP_PRESET_MAP[activePreset].lng,
              }}
              defaultZoom={MAP_PRESET_MAP[activePreset].zoom}
              minZoom={2}
              maxZoom={20}
              gestureHandling="greedy"
              mapTypeControl={true}
              streetViewControl={false}
              fullscreenControl={true}
              onClick={(ev) => {
                const latLng = ev.detail.latLng;
                if (latLng) {
                  setDraftCoords(latLng.lat, latLng.lng);
                  setSelectedSpotId(null);
                  setShowAddForm(true);
                }
              }}
              className="w-full h-full"
            >
              <MapCameraController panTarget={panTarget} />
              <RecyclingSearchBridge
                request={searchRequest}
                language={language}
                onResults={mergeRecyclingResults}
                onLoadingChange={setRecyclingLoading}
                onProgress={setSearchProgress}
                onError={setRecyclingError}
                errorFallback={copy.recyclingError}
              />

              {showRecyclingPins &&
                visibleMapPlaces.map((place) => {
                  const style = PLACE_PIN_STYLES[place.kind];
                  return (
                    <AdvancedMarker
                      key={`rec-${place.id}`}
                      position={{ lat: place.lat, lng: place.lng }}
                      title={place.name}
                      onClick={() => {
                        setSelectedSpotId(null);
                        setSelectedRecyclingId(place.id);
                      }}
                    >
                      <Pin
                        background={style.background}
                        borderColor={style.borderColor}
                        glyphColor="#ffffff"
                        scale={0.95}
                      />
                    </AdvancedMarker>
                  );
                })}

              {filteredSpots.map((spot) => {
                const pinStyle = PIN_STYLES[spot.status];
                return (
                  <AdvancedMarker
                    key={spot.id}
                    position={{ lat: spot.lat, lng: spot.lng }}
                    title={spot.name}
                    onClick={() => {
                      setSelectedRecyclingId(null);
                      setSelectedSpotId(spot.id);
                    }}
                  >
                    <Pin
                      background={pinStyle.background}
                      borderColor={pinStyle.borderColor}
                      glyphColor="#ffffff"
                    />
                  </AdvancedMarker>
                );
              })}

              {showAddForm && (
                <AdvancedMarker position={pinPos} title={copy.draftPinTitle}>
                  <Pin
                    background="#064e3b"
                    borderColor="#022c22"
                    glyphColor="#ffffff"
                    scale={1.15}
                  />
                </AdvancedMarker>
              )}

              {selectedRecycling && (
                <InfoWindow
                  position={{ lat: selectedRecycling.lat, lng: selectedRecycling.lng }}
                  pixelOffset={[0, -34]}
                  onCloseClick={() => setSelectedRecyclingId(null)}
                >
                  <div
                    className="text-slate-900 max-w-[240px] p-0.5 space-y-1.5"
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                  >
                    <span
                      className={`inline-block text-[10px] font-bold uppercase tracking-wide rounded px-1.5 py-0.5 ${PLACE_PIN_STYLES[selectedRecycling.kind].badgeClass}`}
                    >
                      {getKindBadge(selectedRecycling.kind)}
                    </span>
                    <p className="font-bold text-sm leading-snug">{selectedRecycling.name}</p>
                    {selectedRecycling.address && (
                      <p className="text-xs text-slate-700 leading-snug">{selectedRecycling.address}</p>
                    )}
                    <p className="text-[11px] font-mono text-slate-500" dir="ltr">
                      {selectedRecycling.lat.toFixed(4)}, {selectedRecycling.lng.toFixed(4)}
                    </p>
                    {selectedRecycling.googleMapsURI && (
                      <a
                        href={selectedRecycling.googleMapsURI}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 underline pt-0.5"
                      >
                        {copy.recyclingOpenMaps}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </InfoWindow>
              )}

              {selectedSpot && (
                <InfoWindow
                  position={{ lat: selectedSpot.lat, lng: selectedSpot.lng }}
                  pixelOffset={[0, -34]}
                  onCloseClick={() => setSelectedSpotId(null)}
                >
                  <div className="text-slate-900 max-w-[230px] p-0.5 space-y-1.5" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-sm leading-snug">{selectedSpot.name}</p>
                    </div>
                    <p className="text-xs text-slate-600">
                      {SPOT_STATUS_LABELS[selectedSpot.status][language]} ·{' '}
                      {SPOT_CATEGORY_LABELS[selectedSpot.category][language]} ·{' '}
                      {SPOT_PRIORITY_LABELS[selectedSpot.priority][language]}
                    </p>
                    {selectedSpot.locationDesc && (
                      <p className="text-xs text-slate-700">{selectedSpot.locationDesc}</p>
                    )}
                    <p className="text-[11px] font-mono text-slate-500" dir="ltr">
                      {selectedSpot.lat.toFixed(4)}, {selectedSpot.lng.toFixed(4)}
                    </p>
                    <div className="pt-1 flex flex-wrap gap-1.5">
                      {selectedSpot.status === 'Reported' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(selectedSpot, 'Planned')}
                          className="rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          {copy.moveToPlanned}
                        </button>
                      )}
                      {selectedSpot.status !== 'Planted' && (
                        <button
                          type="button"
                          onClick={() => openConvert(selectedSpot)}
                          className="rounded-md bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          {copy.convertBtn}
                        </button>
                      )}
                    </div>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </div>
        ) : (
          <div className="w-full h-56 rounded-xl border sp-border sp-soft flex flex-col items-center justify-center p-6 text-center gap-2">
            <MapPin className="w-7 h-7 text-emerald-700 dark:text-emerald-400" />
            <p className="font-bold text-sm">{copy.missingKeyTitle}</p>
            <p className="text-xs sp-muted max-w-md">{copy.missingKeyDesc}</p>
          </div>
        )}
      </section>

      {/* Found Real Recycling Places Directory */}
      {hasMapsKey && (recyclingPlaces.length > 0 || (hasSearchedOnce && !recyclingLoading)) && (
        <section className="sp-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <Recycle className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                {copy.recyclingTitle}
              </h2>
              <p className="text-xs sp-muted mt-0.5">{copy.recyclingHint}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {recyclingPlaces.length > 0 && (
                <select
                  aria-label={copy.selectGovernorate}
                  value={recyclingGovFilter}
                  onChange={(e) => setRecyclingGovFilter(e.target.value as MapPresetKey)}
                  className="sp-input rounded-lg px-2.5 py-1 text-xs font-semibold"
                >
                  <option value="all">
                    {copy.recyclingAllGovsFilter} ({recyclingPlaces.length})
                  </option>
                  {EGYPT_27_GOVS.map((gov) => {
                    const count = recyclingPlaces.filter((p) => p.governorateKey === gov.key).length;
                    if (count === 0 && gov.key !== 'port_said') return null;
                    return (
                      <option key={gov.key} value={gov.key}>
                        {language === 'ar' ? gov.nameAr : gov.nameEn} ({count})
                      </option>
                    );
                  })}
                </select>
              )}
              <span className="text-xs font-mono-num font-bold text-sky-700 dark:text-sky-400">
                {filteredRecyclingPlaces.length} {copy.recyclingPlacesFound}
              </span>
            </div>
          </div>

          {recyclingPlaces.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaceKindFilter('all')}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                  placeKindFilter === 'all' ? 'sp-btn-primary' : 'sp-btn-secondary'
                }`}
              >
                {copy.kindAll} ({recyclingPlaces.length})
              </button>
              <button
                type="button"
                onClick={() => setPlaceKindFilter('recycling')}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                  placeKindFilter === 'recycling' ? 'bg-sky-700 text-white' : 'sp-btn-secondary'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-sky-500" />
                {copy.recyclingLegend} ({recyclingKindCount})
              </button>
              <button
                type="button"
                onClick={() => setPlaceKindFilter('nursery')}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                  placeKindFilter === 'nursery' ? 'bg-teal-700 text-white' : 'sp-btn-secondary'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-teal-500" />
                {copy.nurseryLegend} ({nurseryKindCount})
              </button>
              <button
                type="button"
                onClick={() => setPlaceKindFilter('park')}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                  placeKindFilter === 'park' ? 'bg-lime-700 text-white' : 'sp-btn-secondary'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-lime-500" />
                {copy.parkLegend} ({parkKindCount})
              </button>
            </div>
          )}

          {filteredRecyclingPlaces.length === 0 ? (
            <p className="text-xs sp-muted py-2">{copy.recyclingEmpty}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pe-1">
              {filteredRecyclingPlaces.map((place) => (
                <div
                  key={place.id}
                  className="sp-soft border sp-border rounded-xl p-3 flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1 min-w-0">
                    <span
                      className={`inline-block text-[10px] font-bold rounded px-1.5 py-0.5 ${PLACE_PIN_STYLES[place.kind].badgeClass}`}
                    >
                      {getKindBadge(place.kind)}
                    </span>
                    <p className="text-sm font-bold leading-snug truncate" title={place.name}>
                      {place.name}
                    </p>
                    {place.address && (
                      <p className="text-xs sp-muted leading-snug line-clamp-2">{place.address}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => focusRecyclingOnMap(place)}
                      className="sp-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      {copy.viewOnMap}
                    </button>
                    {place.googleMapsURI && (
                      <a
                        href={place.googleMapsURI}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                      >
                        {copy.recyclingOpenMaps}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Filter Bar (All / Open Barren Spots / Planted Successes) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
            filter === 'all' ? 'sp-btn-primary' : 'sp-btn-secondary'
          }`}
        >
          {copy.filterAll} ({spots.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('open')}
          className={`rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
            filter === 'open' ? 'sp-btn-primary' : 'sp-btn-secondary'
          }`}
        >
          {copy.filterOpen} ({openCount})
        </button>
        <button
          type="button"
          onClick={() => setFilter('planted')}
          className={`rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
            filter === 'planted' ? 'sp-btn-primary' : 'sp-btn-secondary'
          }`}
        >
          {copy.filterPlanted} ({plantedCount})
        </button>
      </div>

      {/* Spots List */}
      {filteredSpots.length === 0 ? (
        <div className="sp-card rounded-2xl p-8 text-center text-sm sp-muted">
          {copy.emptyFilter}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSpots.map((spot) => {
            const isConverting = convertingSpotId === spot.id;
            const statusClass =
              spot.status === 'Planted'
                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700'
                : spot.status === 'Planned'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                  : 'bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200 border-rose-300 dark:border-rose-700';

            return (
              <article key={spot.id} className="sp-card rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold">{spot.name}</h3>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusClass}`}>
                        {SPOT_STATUS_LABELS[spot.status][language]}
                      </span>
                    </div>
                    <p className="text-xs sp-muted">
                      {SPOT_CATEGORY_LABELS[spot.category][language]} ·{' '}
                      {SPOT_PRIORITY_LABELS[spot.priority][language]} ·{' '}
                      <span className="font-mono-num">{spot.reportedAt}</span>
                      {spot.locationDesc ? ` · ${spot.locationDesc}` : ''}
                    </p>
                    <p className="text-[11px] sp-muted font-mono-num inline-flex items-center gap-1" dir="ltr">
                      <MapPin className="w-3 h-3" />
                      {spot.lat.toFixed(4)}, {spot.lng.toFixed(4)}
                    </p>
                    {spot.notes && <p className="text-sm mt-1.5 leading-relaxed">{spot.notes}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hasMapsKey && (
                      <button
                        type="button"
                        onClick={() => focusSpotOnMap(spot)}
                        className="sp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        {copy.viewOnMap}
                      </button>
                    )}

                    {spot.status === 'Reported' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(spot, 'Planned')}
                        className="sp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {copy.moveToPlanned}
                      </button>
                    )}

                    {spot.status !== 'Planted' ? (
                      <button
                        type="button"
                        onClick={() => openConvert(spot)}
                        className="sp-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {copy.convertBtn}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(spot, 'Reported')}
                        className="sp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {copy.reopenBtn}
                      </button>
                    )}

                    {confirmDeleteId === spot.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSpot(spot.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg px-2.5 py-1.5 bg-red-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          {copy.confirmDelete}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="sp-btn-secondary rounded-lg px-2 py-1.5 text-xs cursor-pointer"
                        >
                          {copy.cancel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(spot.id)}
                        aria-label={copy.deleteBtn}
                        className="sp-btn-secondary rounded-lg p-2 text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Workflow indicator */}
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  {(['Reported', 'Planned', 'Planted'] as SpotStatus[]).map((st, idx) => {
                    const currentIdx = ['Reported', 'Planned', 'Planted'].indexOf(spot.status);
                    return (
                      <div
                        key={st}
                        className={`flex-1 text-center py-1 rounded-lg border ${
                          idx <= currentIdx
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'sp-soft sp-muted sp-border'
                        }`}
                      >
                        {SPOT_STATUS_LABELS[st][language]}
                      </div>
                    );
                  })}
                </div>

                {/* Convert to Planted inline form */}
                {isConverting && (
                  <form
                    onSubmit={(e) => handleConvertSubmit(spot, e)}
                    className="sp-soft border sp-border rounded-xl p-4 space-y-4 sp-fade"
                  >
                    <h4 className="text-sm font-bold">{copy.convertTitle}</h4>
                    <div>
                      <label htmlFor={`what-${spot.id}`} className="block text-xs font-semibold mb-1.5">
                        {copy.whatPlanted}
                      </label>
                      <input
                        id={`what-${spot.id}`}
                        type="text"
                        value={whatPlanted}
                        onChange={(e) => setWhatPlanted(e.target.value)}
                        placeholder={copy.whatPlantedPlaceholder}
                        className="sp-input w-full rounded-xl px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <span className="block text-xs font-semibold">{copy.beforePhoto}</span>
                        <input
                          ref={beforeInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => void handlePhotoUpload(e.target.files?.[0], 'before')}
                        />
                        {beforePhoto ? (
                          <div className="relative rounded-xl overflow-hidden border sp-border aspect-[4/3]">
                            <img src={beforePhoto} alt={copy.beforeLabel} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            <button
                              type="button"
                              onClick={() => setBeforePhoto(undefined)}
                              className="absolute top-2 right-2 rounded-lg px-2 py-1 text-[11px] font-semibold bg-black/65 text-white cursor-pointer"
                            >
                              {copy.removePhoto}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => beforeInputRef.current?.click()}
                            className="sp-btn-secondary w-full rounded-xl py-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="w-4 h-4" />
                            {copy.uploadPhoto}
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        <span className="block text-xs font-semibold">{copy.afterPhoto}</span>
                        <input
                          ref={afterInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => void handlePhotoUpload(e.target.files?.[0], 'after')}
                        />
                        {afterPhoto ? (
                          <div className="relative rounded-xl overflow-hidden border sp-border aspect-[4/3]">
                            <img src={afterPhoto} alt={copy.afterLabel} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            <button
                              type="button"
                              onClick={() => setAfterPhoto(undefined)}
                              className="absolute top-2 right-2 rounded-lg px-2 py-1 text-[11px] font-semibold bg-black/65 text-white cursor-pointer"
                            >
                              {copy.removePhoto}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => afterInputRef.current?.click()}
                            className="sp-btn-secondary w-full rounded-xl py-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="w-4 h-4" />
                            {copy.uploadPhoto}
                          </button>
                        )}
                      </div>
                    </div>

                    {convertError && (
                      <p className="text-xs font-medium text-red-700 dark:text-red-400">
                        {convertError}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button type="submit" className="sp-btn-primary rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer">
                        {copy.confirmPlanted}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConvertingSpotId(null)}
                        className="sp-btn-secondary rounded-xl px-4 py-2 text-xs font-medium cursor-pointer"
                      >
                        {copy.cancel}
                      </button>
                    </div>
                  </form>
                )}

                {/* Planted Proof (Before / After side-by-side) */}
                {spot.status === 'Planted' && !isConverting && (spot.plantedSummary || spot.beforePhoto || spot.afterPhoto) && (
                  <div className="sp-soft border sp-border rounded-xl p-4 space-y-3">
                    {spot.plantedSummary && (
                      <p className="text-sm font-medium">
                        {spot.plantedSummary}
                        {spot.plantedDate && (
                          <span className="text-xs sp-muted font-mono-num ms-2">
                            ({copy.plantedOn} {spot.plantedDate})
                          </span>
                        )}
                      </p>
                    )}

                    {(spot.beforePhoto || spot.afterPhoto) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {spot.beforePhoto && (
                          <figure className="rounded-xl overflow-hidden border sp-border bg-[var(--sp-surface)]">
                            <div className="aspect-[4/3]">
                              <img src={spot.beforePhoto} alt={`${spot.name} — ${copy.beforeLabel}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            </div>
                            <figcaption className="px-3 py-1.5 text-xs font-semibold sp-muted">
                              {copy.beforeLabel}
                            </figcaption>
                          </figure>
                        )}
                        {spot.afterPhoto && (
                          <figure className="rounded-xl overflow-hidden border sp-border bg-[var(--sp-surface)]">
                            <div className="aspect-[4/3]">
                              <img src={spot.afterPhoto} alt={`${spot.name} — ${copy.afterLabel}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            </div>
                            <figcaption className="px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              {copy.afterLabel}
                            </figcaption>
                          </figure>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
