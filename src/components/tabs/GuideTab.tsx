import React, { useMemo, useState } from 'react';
import {
  Droplets,
  Flower2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  TreeDeciduous,
} from 'lucide-react';
import {
  GuideMaintenance,
  GuidePlant,
  GuideSpace,
  GuideSunlight,
  Language,
} from '../../types';
import { GUIDE_PLANTS, SPROUT_IMAGES } from '../../data/sproutData';
import {
  getSproutCopy,
  MAINTENANCE_LABELS,
  PLANT_TYPE_LABELS,
  SPACE_LABELS,
  SUNLIGHT_LABELS,
} from '../../data/sproutI18n';
import { EditableTextKey, getTextOverride, OwnerEditsState } from '../../lib/ownerEdits';

interface GuideTabProps {
  language: Language;
  onAddToGarden: (plant: GuidePlant) => void;
  ownerEdits?: OwnerEditsState;
  ownerMode?: boolean;
  onQuickEditText?: (key: EditableTextKey) => void;
  onRemoveGuidePlant?: (id: string) => void;
}

const SPACES: GuideSpace[] = ['Balcony/Pot', 'Indoor Window', 'Street/Sidewalk', 'Yard/Garden'];
const SUNLIGHTS: GuideSunlight[] = ['Full Sun', 'Partial Shade', 'Low Light'];
const MAINTENANCE: GuideMaintenance[] = ['Easy/Beginner', 'Drought-Tolerant', 'Fast-Growing'];

export const GuideTab: React.FC<GuideTabProps> = ({
  language,
  onAddToGarden,
  ownerEdits,
  ownerMode = false,
  onQuickEditText,
  onRemoveGuidePlant,
}) => {
  const copy = getSproutCopy(language).guide;
  const isAr = language === 'ar';

  const [query, setQuery] = useState('');
  const [space, setSpace] = useState<GuideSpace | 'all'>('all');
  const [sunlight, setSunlight] = useState<GuideSunlight | 'all'>('all');
  const [maintenance, setMaintenance] = useState<GuideMaintenance | 'all'>('all');

  const allPlants = useMemo(() => {
    const added = ownerEdits?.addedGuidePlants || [];
    const hidden = new Set(ownerEdits?.hiddenGuidePlantIds || []);
    return [...added, ...GUIDE_PLANTS.filter((p) => !hidden.has(p.id))];
  }, [ownerEdits]);

  const title = ownerEdits ? getTextOverride(ownerEdits, 'guide.title', copy.title) : copy.title;
  const subtitle = ownerEdits
    ? getTextOverride(ownerEdits, 'guide.subtitle', copy.subtitle)
    : copy.subtitle;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPlants.filter((p) => {
      if (space !== 'all' && !p.spaces.includes(space)) return false;
      if (sunlight !== 'all' && p.sunlight !== sunlight) return false;
      if (maintenance !== 'all' && !p.maintenance.includes(maintenance)) return false;
      if (!q) return true;
      return (
        p.nameEn.toLowerCase().includes(q) ||
        p.nameAr.toLowerCase().includes(q) ||
        p.whyItHelpsEn.toLowerCase().includes(q) ||
        p.whyItHelpsAr.toLowerCase().includes(q)
      );
    });
  }, [allPlants, query, space, sunlight, maintenance]);

  const hasFilters =
    Boolean(query.trim()) || space !== 'all' || sunlight !== 'all' || maintenance !== 'all';

  return (
    <div className="space-y-6 sp-fade">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight inline-flex items-center gap-2">
          <span>{title}</span>
          {ownerMode && onQuickEditText && (
            <button
              type="button"
              aria-label="Edit guide heading"
              onClick={() => onQuickEditText('guide.title')}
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
              aria-label="Edit guide subtitle"
              onClick={() => onQuickEditText('guide.subtitle')}
              className="w-5 h-5 rounded-md sp-btn-secondary inline-flex items-center justify-center cursor-pointer"
            >
              <Pencil className="w-2.5 h-2.5" />
            </button>
          )}
        </p>
      </div>

      {/* Feature 2: Interactive Space & Climate Filter Pills */}
      <section className="sp-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search
            className={`w-4 h-4 sp-muted absolute top-1/2 -translate-y-1/2 pointer-events-none ${
              isAr ? 'right-3' : 'left-3'
            }`}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className={`sp-input w-full rounded-xl py-2.5 text-sm ${
              isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'
            }`}
          />
        </div>

        <div className="space-y-3">
          {/* Space */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold sp-muted w-24 shrink-0">{copy.spaceLabel}</span>
            <button
              type="button"
              onClick={() => setSpace('all')}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                space === 'all' ? 'sp-btn-primary' : 'sp-btn-secondary'
              }`}
            >
              {copy.all}
            </button>
            {SPACES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpace(s)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  space === s ? 'sp-btn-primary' : 'sp-btn-secondary'
                }`}
              >
                {SPACE_LABELS[s][language]}
              </button>
            ))}
          </div>

          {/* Sunlight */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold sp-muted w-24 shrink-0">{copy.sunLabel}</span>
            <button
              type="button"
              onClick={() => setSunlight('all')}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                sunlight === 'all' ? 'sp-btn-primary' : 'sp-btn-secondary'
              }`}
            >
              {copy.all}
            </button>
            {SUNLIGHTS.map((sun) => (
              <button
                key={sun}
                type="button"
                onClick={() => setSunlight(sun)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  sunlight === sun ? 'sp-btn-primary' : 'sp-btn-secondary'
                }`}
              >
                {SUNLIGHT_LABELS[sun][language]}
              </button>
            ))}
          </div>

          {/* Maintenance */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold sp-muted w-24 shrink-0">{copy.maintLabel}</span>
            <button
              type="button"
              onClick={() => setMaintenance('all')}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                maintenance === 'all' ? 'sp-btn-primary' : 'sp-btn-secondary'
              }`}
            >
              {copy.all}
            </button>
            {MAINTENANCE.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMaintenance(m)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  maintenance === m ? 'sp-btn-primary' : 'sp-btn-secondary'
                }`}
              >
                {MAINTENANCE_LABELS[m][language]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t sp-border text-xs">
          <span className="font-mono-num sp-muted">
            {filtered.length} {copy.showing}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSpace('all');
                setSunlight('all');
                setMaintenance('all');
              }}
              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {copy.clearFilters}
            </button>
          )}
        </div>
      </section>

      {/* Plant Grid */}
      {filtered.length === 0 ? (
        <div className="sp-card rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-medium sp-muted">{copy.noMatches}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((plant) => {
            const imgSrc = SPROUT_IMAGES[plant.imageKey];
            return (
              <article
                key={plant.id}
                className="sp-card rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="h-40 w-full sp-soft overflow-hidden border-b sp-border">
                  <img
                    src={imgSrc}
                    alt={isAr ? plant.nameAr : plant.nameEn}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold tracking-tight">
                          {isAr ? plant.nameAr : plant.nameEn}
                        </h2>
                        <p className="text-xs sp-muted mt-0.5">
                          {PLANT_TYPE_LABELS[plant.type][language]} ·{' '}
                          {plant.spaces.map((s) => SPACE_LABELS[s][language]).join(', ')}
                        </p>
                      </div>
                      {ownerMode && onRemoveGuidePlant && (
                        <button
                          type="button"
                          aria-label="Hide or delete guide plant"
                          onClick={() => onRemoveGuidePlant(plant.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Why It Helps line */}
                    <div className="sp-soft rounded-xl p-3 border sp-border text-xs leading-relaxed">
                      <span className="font-bold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1 me-1">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        {copy.whyItHelps}:
                      </span>
                      {isAr ? plant.whyItHelpsAr : plant.whyItHelpsEn}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sp-muted">
                      <span className="inline-flex items-center gap-1">
                        <Sun className="w-3.5 h-3.5 text-amber-500" />
                        {SUNLIGHT_LABELS[plant.sunlight][language]}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Droplets className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        {copy.every} {plant.waterEveryDays} {copy.days}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      <span className="font-mono-num sp-muted">
                        ~{plant.co2PerYear} {copy.kgYear}
                      </span>
                      {plant.pollinatorFriendly && (
                        <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300">
                          · <Flower2 className="w-3 h-3" /> {copy.pollinatorTag}
                        </span>
                      )}
                      {plant.shadeProviding && (
                        <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300">
                          · <TreeDeciduous className="w-3 h-3" /> {copy.shadeTag}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddToGarden(plant)}
                    className="sp-btn-primary w-full rounded-xl px-4 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {copy.addToGarden}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
