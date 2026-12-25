import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Pencil,
  Plus,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { SeedFinderModal } from '../SeedFinderModal';
import {
  GrowthStage,
  HealthStatus,
  Language,
  NewPlantDraft,
  PlantRecord,
  PlantType,
  TabId,
} from '../../types';
import { SPROUT_IMAGES } from '../../data/sproutData';
import {
  getSproutCopy,
  HEALTH_LABELS,
  HEALTH_TIPS,
  PLANT_TYPE_LABELS,
  QUICK_HEALTH_NOTES,
  STAGE_LABELS,
} from '../../data/sproutI18n';
import {
  compressImageFile,
  getWateringStatus,
  todayYmd,
} from '../../lib/sproutStorage';
import { EditableTextKey, getTextOverride, OwnerEditsState } from '../../lib/ownerEdits';

interface GardenTabProps {
  language: Language;
  plants: PlantRecord[];
  hasMapsKey: boolean;
  prefillDraft: NewPlantDraft | null;
  openCreateSignal: number;
  openSeedFinderSignal?: number;
  onClearPrefill: () => void;
  onAddPlant: (plant: Omit<PlantRecord, 'id'>) => void;
  onUpdatePlant: (plant: PlantRecord) => void;
  onDeletePlant: (id: string) => void;
  onWaterPlant: (id: string) => void;
  onNavigate: (tab: TabId) => void;
  ownerEdits?: OwnerEditsState;
  ownerMode?: boolean;
  onQuickEditText?: (key: EditableTextKey) => void;
}

const PLANT_TYPES: PlantType[] = ['Shade Tree', 'Balcony Plant', 'Herb', 'Vegetable', 'Flower'];
const STAGES: GrowthStage[] = ['Seed', 'Sprout', 'Growing', 'Thriving'];
const HEALTH_OPTIONS: HealthStatus[] = ['Healthy', 'Yellow Leaves', 'Dry Soil', 'Pests'];
const FREQ_PRESETS = [2, 3, 7];

export const GardenTab: React.FC<GardenTabProps> = ({
  language,
  plants,
  hasMapsKey,
  prefillDraft,
  openCreateSignal,
  openSeedFinderSignal = 0,
  onClearPrefill,
  onAddPlant,
  onUpdatePlant,
  onDeletePlant,
  onWaterPlant,
  onNavigate,
  ownerEdits,
  ownerMode = false,
  onQuickEditText,
}) => {
  const copy = getSproutCopy(language).garden;
  const isAr = language === 'ar';
  const title = ownerEdits ? getTextOverride(ownerEdits, 'garden.title', copy.title) : copy.title;
  const subtitle = ownerEdits ? getTextOverride(ownerEdits, 'garden.subtitle', copy.subtitle) : copy.subtitle;
  const logBtnLabel = ownerEdits ? getTextOverride(ownerEdits, 'garden.logBtn', copy.logBtn) : copy.logBtn;

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fromGuideBanner, setFromGuideBanner] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(plants[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Plant form fields
  const [name, setName] = useState('');
  const [type, setType] = useState<PlantType>('Balcony Plant');
  const [location, setLocation] = useState('');
  const [datePlanted, setDatePlanted] = useState(todayYmd());
  const [stage, setStage] = useState<GrowthStage>('Sprout');
  const [waterEveryDays, setWaterEveryDays] = useState(3);
  const [co2PerYear, setCo2PerYear] = useState(2.5);
  const [health, setHealth] = useState<HealthStatus>('Healthy');
  const [pollinatorFriendly, setPollinatorFriendly] = useState(false);
  const [shadeProviding, setShadeProviding] = useState(false);
  const [notes, setNotes] = useState('');
  const [seedSource, setSeedSource] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [seedModalOpen, setSeedModalOpen] = useState(false);
  const [seedModalPlant, setSeedModalPlant] = useState<PlantRecord | null>(null);

  // Per-plant health note input
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  // Per-plant photo timeline inputs
  const [timelineCaptions, setTimelineCaptions] = useState<Record<string, string>>({});
  const [timelineDates, setTimelineDates] = useState<Record<string, string>>({});
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const timelineFileRef = useRef<HTMLInputElement>(null);
  const pendingTimelinePlantRef = useRef<string | null>(null);

  useEffect(() => {
    if (openCreateSignal > 0 && !prefillDraft) {
      resetForm();
      setShowForm(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateSignal]);

  useEffect(() => {
    if (openSeedFinderSignal > 0) {
      setSeedModalPlant(null);
      setSeedModalOpen(true);
    }
  }, [openSeedFinderSignal]);

  useEffect(() => {
    if (!prefillDraft) return;
    setEditingId(null);
    setName(prefillDraft.name);
    setType(prefillDraft.type);
    setLocation(prefillDraft.location);
    setDatePlanted(todayYmd());
    setStage('Seed');
    setWaterEveryDays(prefillDraft.waterEveryDays);
    setCo2PerYear(prefillDraft.co2PerYear);
    setHealth('Healthy');
    setPollinatorFriendly(prefillDraft.pollinatorFriendly);
    setShadeProviding(prefillDraft.shadeProviding);
    setNotes(prefillDraft.notes);
    setSeedSource('');
    setImageUrl(prefillDraft.imageUrl);
    setFromGuideBanner(true);
    setFormError(null);
    setShowForm(true);
    onClearPrefill();
  }, [prefillDraft, onClearPrefill]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setType('Balcony Plant');
    setLocation('');
    setDatePlanted(todayYmd());
    setStage('Sprout');
    setWaterEveryDays(3);
    setCo2PerYear(2.5);
    setHealth('Healthy');
    setPollinatorFriendly(false);
    setShadeProviding(false);
    setNotes('');
    setSeedSource('');
    setImageUrl(undefined);
    setFromGuideBanner(false);
    setFormError(null);
  };

  const openEdit = (plant: PlantRecord) => {
    setEditingId(plant.id);
    setName(plant.name);
    setType(plant.type);
    setLocation(plant.location);
    setDatePlanted(plant.datePlanted);
    setStage(plant.stage);
    setWaterEveryDays(plant.waterEveryDays);
    setCo2PerYear(plant.co2PerYear);
    setHealth(plant.health);
    setPollinatorFriendly(Boolean(plant.pollinatorFriendly));
    setShadeProviding(Boolean(plant.shadeProviding));
    setNotes(plant.notes || '');
    setSeedSource(plant.seedSource || '');
    setImageUrl(plant.imageUrl);
    setFromGuideBanner(false);
    setFormError(null);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError(copy.validationName);
      return;
    }
    if (!location.trim()) {
      setFormError(copy.validationLocation);
      return;
    }

    const fallbackImg =
      type === 'Shade Tree'
        ? SPROUT_IMAGES.shade
        : type === 'Vegetable'
          ? SPROUT_IMAGES.rooftop
          : SPROUT_IMAGES.balcony;

    if (editingId) {
      const existing = plants.find((p) => p.id === editingId);
      if (existing) {
        onUpdatePlant({
          ...existing,
          name: name.trim(),
          type,
          location: location.trim(),
          datePlanted,
          stage,
          waterEveryDays: Math.max(1, Math.min(60, Number(waterEveryDays) || 3)),
          co2PerYear: Math.max(0, Number(co2PerYear) || 0),
          health,
          pollinatorFriendly,
          shadeProviding,
          notes: notes.trim(),
          seedSource: seedSource.trim() || undefined,
          imageUrl: imageUrl || existing.imageUrl || fallbackImg,
        });
      }
    } else {
      onAddPlant({
        name: name.trim(),
        type,
        location: location.trim(),
        datePlanted,
        stage,
        waterEveryDays: Math.max(1, Math.min(60, Number(waterEveryDays) || 3)),
        lastWateredDate: todayYmd(),
        health,
        co2PerYear: Math.max(0, Number(co2PerYear) || 0),
        pollinatorFriendly,
        shadeProviding,
        notes: notes.trim(),
        seedSource: seedSource.trim() || undefined,
        imageUrl: imageUrl || fallbackImg,
        healthNotes: [],
        photoTimeline: [],
      });
    }

    resetForm();
    setShowForm(false);
  };

  const handleAddHealthNote = (plant: PlantRecord, textToAdd?: string) => {
    const text = (textToAdd ?? noteInputs[plant.id] ?? '').trim();
    if (!text) return;
    onUpdatePlant({
      ...plant,
      healthNotes: [
        {
          id: `hn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          text,
          createdAt: new Date().toISOString(),
        },
        ...plant.healthNotes,
      ],
    });
    if (!textToAdd) {
      setNoteInputs((prev) => ({ ...prev, [plant.id]: '' }));
    }
  };

  const handleDeleteHealthNote = (plant: PlantRecord, noteId: string) => {
    onUpdatePlant({
      ...plant,
      healthNotes: plant.healthNotes.filter((n) => n.id !== noteId),
    });
  };

  const triggerTimelineUpload = (plantId: string) => {
    pendingTimelinePlantRef.current = plantId;
    setTimelineError(null);
    timelineFileRef.current?.click();
  };

  const handleTimelineFileChange = async (file: File | undefined) => {
    const plantId = pendingTimelinePlantRef.current;
    if (!file || !plantId) return;
    const target = plants.find((p) => p.id === plantId);
    if (!target) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setTimelineError(copy.timelineError);
      return;
    }

    try {
      const compressed = await compressImageFile(file);
      const caption = (timelineCaptions[plantId] || '').trim();
      const date = timelineDates[plantId] || todayYmd();
      onUpdatePlant({
        ...target,
        photoTimeline: [
          {
            id: `pt-${Date.now()}`,
            imageUrl: compressed,
            date,
            caption,
            createdAt: new Date().toISOString(),
          },
          ...target.photoTimeline,
        ],
      });
      setTimelineCaptions((prev) => ({ ...prev, [plantId]: '' }));
      setTimelineError(null);
    } catch {
      setTimelineError(copy.timelineError);
    } finally {
      if (timelineFileRef.current) timelineFileRef.current.value = '';
    }
  };

  const handleDeleteSnapshot = (plant: PlantRecord, snapId: string) => {
    onUpdatePlant({
      ...plant,
      photoTimeline: plant.photoTimeline.filter((s) => s.id !== snapId),
    });
  };

  const duePlants = plants.filter((p) => getWateringStatus(p).isDueToday);

  return (
    <div className="space-y-6 sp-fade">
      <input
        ref={timelineFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void handleTimelineFileChange(e.target.files?.[0]);
        }}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight inline-flex items-center gap-2">
            <span>{title}</span>
            {ownerMode && onQuickEditText && (
              <button
                type="button"
                aria-label="Edit garden heading"
                onClick={() => onQuickEditText('garden.title')}
                className="w-6 h-6 rounded-lg sp-btn-secondary inline-flex items-center justify-center cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
          </h1>
          <p className="text-sm sp-muted mt-1 inline-flex items-center gap-1.5">
            <span>{subtitle}</span>
            {ownerMode && onQuickEditText && (
              <button
                type="button"
                aria-label="Edit garden subtitle"
                onClick={() => onQuickEditText('garden.subtitle')}
                className="w-5 h-5 rounded-md sp-btn-secondary inline-flex items-center justify-center cursor-pointer"
              >
                <Pencil className="w-2.5 h-2.5" />
              </button>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSeedModalPlant(null);
              setSeedModalOpen(true);
            }}
            className="sp-btn-secondary rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Store className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            {copy.seedsCareBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
                setShowForm(false);
              } else {
                resetForm();
                setShowForm(true);
              }
            }}
            className={`${showForm ? 'sp-btn-secondary' : 'sp-btn-primary'} rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap`}
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? copy.cancel : logBtnLabel}
          </button>
        </div>
      </div>

      {/* Add / Edit Plant Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="sp-card rounded-2xl p-5 sm:p-6 space-y-4 sp-fade">
          {fromGuideBanner && (
            <div className="rounded-xl p-3 bg-emerald-50 dark:bg-emerald-900/35 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
              {copy.prefilledBanner}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="plant-name" className="block text-xs font-semibold mb-1.5">
                {copy.nameLabel}
              </label>
              <input
                id="plant-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.namePlaceholder}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="plant-type" className="block text-xs font-semibold mb-1.5">
                {copy.typeLabel}
              </label>
              <select
                id="plant-type"
                value={type}
                onChange={(e) => setType(e.target.value as PlantType)}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              >
                {PLANT_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {PLANT_TYPE_LABELS[pt][language]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="plant-location" className="block text-xs font-semibold mb-1.5">
                {copy.locationLabel}
              </label>
              <input
                id="plant-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={copy.locationPlaceholder}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="plant-date" className="block text-xs font-semibold mb-1.5">
                {copy.dateLabel}
              </label>
              <input
                id="plant-date"
                type="date"
                value={datePlanted}
                onChange={(e) => setDatePlanted(e.target.value)}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm font-mono-num"
              />
            </div>

            <div>
              <label htmlFor="plant-stage" className="block text-xs font-semibold mb-1.5">
                {copy.stageLabel}
              </label>
              <select
                id="plant-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as GrowthStage)}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {STAGE_LABELS[st][language]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="plant-co2" className="block text-xs font-semibold mb-1.5">
                {copy.co2Label}
              </label>
              <input
                id="plant-co2"
                type="number"
                min={0}
                step={0.1}
                value={co2PerYear}
                onChange={(e) => setCo2PerYear(Number(e.target.value))}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold mb-1.5">{copy.freqLabel}</span>
              <div className="flex flex-wrap items-center gap-2">
                {FREQ_PRESETS.map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => setWaterEveryDays(freq)}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                      waterEveryDays === freq ? 'sp-btn-primary' : 'sp-btn-secondary'
                    }`}
                  >
                    {copy.frequency} {freq} {copy.freqCustom}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={waterEveryDays}
                  onChange={(e) => setWaterEveryDays(Number(e.target.value) || 1)}
                  aria-label={copy.freqLabel}
                  className="sp-input w-20 rounded-lg px-2.5 py-2 text-xs font-mono-num"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold mb-1.5">{copy.healthLabel}</span>
              <div className="flex flex-wrap gap-2">
                {HEALTH_OPTIONS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHealth(h)}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                      health === h ? 'sp-btn-primary' : 'sp-btn-secondary'
                    }`}
                  >
                    {HEALTH_LABELS[h][language]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={pollinatorFriendly}
                onChange={(e) => setPollinatorFriendly(e.target.checked)}
                className="w-4 h-4 accent-emerald-700"
              />
              {copy.pollinatorCheck}
            </label>
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={shadeProviding}
                onChange={(e) => setShadeProviding(e.target.checked)}
                className="w-4 h-4 accent-emerald-700"
              />
              {copy.shadeCheck}
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="plant-notes" className="block text-xs font-semibold mb-1.5">
                {copy.notesLabel}
              </label>
              <input
                id="plant-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={copy.notesPlaceholder}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="plant-seed-source" className="block text-xs font-semibold mb-1.5">
                {copy.seedSourceLabel}
              </label>
              <input
                id="plant-seed-source"
                type="text"
                value={seedSource}
                onChange={(e) => setSeedSource(e.target.value)}
                placeholder={copy.seedSourcePlaceholder}
                className="sp-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          {formError && <p className="text-sm font-medium text-red-700 dark:text-red-400">{formError}</p>}

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button type="submit" className="sp-btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer">
              {editingId ? copy.updatePlant : copy.savePlant}
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="sp-btn-secondary rounded-xl px-4 py-2.5 text-sm font-medium cursor-pointer"
            >
              {copy.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Feature 1: Watering & Care Reminder Queue */}
      {plants.length > 0 && (
        <section className="sp-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Droplets className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-base font-bold tracking-tight">{copy.queueTitle}</h2>
            </div>
            <span className="text-xs font-mono-num font-semibold sp-muted">
              {duePlants.length} {copy.queueDueCount}
            </span>
          </div>

          {duePlants.length === 0 ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">
              {copy.queueAllGood}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {duePlants.map((plant) => {
                const status = getWateringStatus(plant);
                return (
                  <div
                    key={plant.id}
                    className="rounded-xl p-3 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate text-amber-950 dark:text-amber-100">
                        {plant.name}
                      </p>
                      <p className="text-xs text-amber-900/80 dark:text-amber-200/80 font-mono-num">
                        {status.isOverdue
                          ? `${copy.dueOver} ${Math.abs(status.daysUntilDue)} ${Math.abs(status.daysUntilDue) === 1 ? copy.day : copy.days}`
                          : copy.needsWaterBadge}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onWaterPlant(plant.id)}
                      className="rounded-lg px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copy.markWatered}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Plant Cards List */}
      {plants.length === 0 ? (
        <div className="sp-card rounded-2xl p-10 text-center space-y-3">
          <h3 className="text-lg font-bold">{copy.emptyTitle}</h3>
          <p className="text-sm sp-muted max-w-md mx-auto">{copy.emptyDesc}</p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="sp-btn-primary rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer"
            >
              {copy.logBtn}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('guide')}
              className="sp-btn-secondary rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer"
            >
              {copy.goToGuide}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {plants.map((plant) => {
            const watering = getWateringStatus(plant);
            const isExpanded = expandedId === plant.id;
            const stageIdx = STAGES.indexOf(plant.stage);
            const isConfirmDel = confirmDeleteId === plant.id;

            return (
              <article key={plant.id} className="sp-card rounded-2xl overflow-hidden">
                <div className="p-4 sm:p-5 flex flex-col md:flex-row gap-4">
                  <div className="w-full md:w-36 h-32 md:h-28 rounded-xl overflow-hidden shrink-0 sp-soft border sp-border">
                    <img
                      src={plant.imageUrl || SPROUT_IMAGES.balcony}
                      alt={plant.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold tracking-tight">{plant.name}</h3>
                          {watering.isDueToday && (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 border border-amber-300 dark:border-amber-700">
                              {copy.needsWaterBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sp-muted mt-0.5">
                          {PLANT_TYPE_LABELS[plant.type][language]} · {plant.location} ·{' '}
                          <span className="font-mono-num">{plant.co2PerYear} kg CO₂/yr</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onWaterPlant(plant.id)}
                          className="sp-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Droplets className="w-3.5 h-3.5" />
                          {copy.markWatered}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(plant)}
                          aria-label={copy.editBtn}
                          className="sp-btn-secondary rounded-lg p-2 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {isConfirmDel ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePlant(plant.id);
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
                            onClick={() => setConfirmDeleteId(plant.id)}
                            aria-label={copy.deleteBtn}
                            className="sp-btn-secondary rounded-lg p-2 text-red-700 dark:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Watering metadata & Growth Stage Stepper */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="sp-soft rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 border sp-border">
                        <span className="font-mono-num">
                          <span className="sp-muted font-sans">{copy.lastWatered}: </span>
                          <strong>{plant.lastWateredDate}</strong>
                        </span>
                        <span className="font-mono-num font-semibold text-emerald-800 dark:text-emerald-300">
                          {copy.frequency} {plant.waterEveryDays} {copy.days}
                          {!watering.isDueToday
                            ? ` · ${copy.waterIn} ${watering.daysUntilDue} ${watering.daysUntilDue === 1 ? copy.day : copy.days}`
                            : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {STAGES.map((st, idx) => (
                          <div
                            key={st}
                            className={`flex-1 text-center py-1.5 rounded-lg text-[11px] font-semibold border ${
                              idx <= stageIdx
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'sp-soft sp-muted sp-border'
                            }`}
                          >
                            {STAGE_LABELS[st][language]}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Quick Health Selector + Tip + Details toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {HEALTH_OPTIONS.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => onUpdatePlant({ ...plant, health: h })}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                              plant.health === h ? 'sp-btn-primary' : 'sp-btn-secondary'
                            }`}
                          >
                            {HEALTH_LABELS[h][language]}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSeedModalPlant(plant);
                            setSeedModalOpen(true);
                          }}
                          className="sp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Store className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          {copy.seedsCareBtn}
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : plant.id)}
                          className="sp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          {isExpanded ? copy.hideDetails : copy.detailsBtn}
                          <span className="font-mono-num sp-muted">
                            ({plant.healthNotes.length + plant.photoTimeline.length})
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {plant.health !== 'Healthy' && (
                      <p className="text-xs sp-muted leading-relaxed">
                        <strong className="text-amber-800 dark:text-amber-300">
                          {HEALTH_LABELS[plant.health][language]}:{' '}
                        </strong>
                        {HEALTH_TIPS[plant.health][language]}
                      </p>
                    )}
                  </div>
                </div>

                {/* Expanded: Health Note Log + Growth Photo Timeline */}
                {isExpanded && (
                  <div className="border-t sp-border sp-soft p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 sp-fade">
                    {/* Health Note Log */}
                    <div className="space-y-3">
                      <h4 className="text-sm font-bold">{copy.healthLogTitle}</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_HEALTH_NOTES[language].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleAddHealthNote(plant, chip)}
                            className="sp-btn-secondary rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                          >
                            + {chip}
                          </button>
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAddHealthNote(plant);
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={noteInputs[plant.id] || ''}
                          onChange={(e) =>
                            setNoteInputs((prev) => ({ ...prev, [plant.id]: e.target.value }))
                          }
                          placeholder={copy.healthLogPlaceholder}
                          className="sp-input flex-1 rounded-xl px-3 py-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="sp-btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {copy.addNoteBtn}
                        </button>
                      </form>

                      {plant.healthNotes.length === 0 ? (
                        <p className="text-xs sp-muted">{copy.noHealthNotes}</p>
                      ) : (
                        <ul className="space-y-2 max-h-52 overflow-y-auto">
                          {plant.healthNotes.map((entry) => (
                            <li
                              key={entry.id}
                              className="rounded-xl bg-[var(--sp-surface)] border sp-border p-3 flex items-start justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium leading-snug">{entry.text}</p>
                                <p className="sp-muted font-mono-num mt-1">
                                  {new Date(entry.createdAt).toLocaleString(
                                    isAr ? 'ar-EG' : 'en-US',
                                    { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
                                  )}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteHealthNote(plant, entry.id)}
                                aria-label={copy.deleteBtn}
                                className="sp-muted hover:text-red-600 cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Feature 5: Growth Photo Timeline */}
                    <div className="space-y-3">
                      <h4 className="text-sm font-bold">{copy.timelineTitle}</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="date"
                          value={timelineDates[plant.id] || todayYmd()}
                          onChange={(e) =>
                            setTimelineDates((prev) => ({ ...prev, [plant.id]: e.target.value }))
                          }
                          className="sp-input sm:col-span-4 rounded-xl px-2.5 py-2 text-xs font-mono-num"
                        />
                        <input
                          type="text"
                          value={timelineCaptions[plant.id] || ''}
                          onChange={(e) =>
                            setTimelineCaptions((prev) => ({ ...prev, [plant.id]: e.target.value }))
                          }
                          placeholder={copy.timelineCaptionPlaceholder}
                          className="sp-input sm:col-span-5 rounded-xl px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => triggerTimelineUpload(plant.id)}
                          className="sp-btn-primary sm:col-span-3 rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          {copy.timelineAddBtn}
                        </button>
                      </div>
                      {timelineError && (
                        <p className="text-xs font-medium text-red-700 dark:text-red-400">
                          {timelineError}
                        </p>
                      )}

                      {plant.photoTimeline.length === 0 ? (
                        <div className="rounded-xl border border-dashed sp-border p-5 text-center text-xs sp-muted">
                          {copy.timelineEmpty}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {plant.photoTimeline.map((snap) => (
                            <figure
                              key={snap.id}
                              className="rounded-xl overflow-hidden bg-[var(--sp-surface)] border sp-border flex flex-col"
                            >
                              <div className="relative aspect-[4/3] bg-emerald-50 dark:bg-emerald-950">
                                <img
                                  src={snap.imageUrl}
                                  alt={snap.caption || snap.date}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSnapshot(plant, snap.id)}
                                  aria-label={copy.deleteBtn}
                                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <figcaption className="p-2 text-[11px]">
                                <p className="font-mono-num font-semibold">{snap.date}</p>
                                {snap.caption && (
                                  <p className="sp-muted truncate mt-0.5">{snap.caption}</p>
                                )}
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <SeedFinderModal
        open={seedModalOpen}
        onClose={() => setSeedModalOpen(false)}
        language={language}
        plant={seedModalPlant}
        hasMapsKey={hasMapsKey}
      />
    </div>
  );
};
