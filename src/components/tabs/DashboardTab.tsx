import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  DatabaseBackup,
  Droplets,
  Flame,
  Flower2,
  Leaf,
  MapPin,
  Pencil,
  Plus,
  Share2,
  ThermometerSnowflake,
  Trash2,
  TreeDeciduous,
} from 'lucide-react';
import { Language, SproutStore, TabId } from '../../types';
import { SPROUT_IMAGES } from '../../data/sproutData';
import { getSproutCopy } from '../../data/sproutI18n';
import { computeImpactEstimates, todayYmd } from '../../lib/sproutStorage';
import {
  EditableTextKey,
  getTextOverride,
  getToneClasses,
  OwnerEditsState,
} from '../../lib/ownerEdits';

interface DashboardTabProps {
  store: SproutStore;
  language: Language;
  onNavigate: (tab: TabId) => void;
  onOpenShare: () => void;
  onOpenBackup: () => void;
  onStartLogPlant: () => void;
  ownerEdits?: OwnerEditsState;
  ownerMode?: boolean;
  onQuickEditText?: (key: EditableTextKey) => void;
  onRemoveCustomCard?: (id: string) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  store,
  language,
  onNavigate,
  onOpenShare,
  onOpenBackup,
  onStartLogPlant,
  ownerEdits,
  ownerMode = false,
  onQuickEditText,
  onRemoveCustomCard,
}) => {
  const copy = getSproutCopy(language).dashboard;
  const isAr = language === 'ar';
  const hidden = ownerEdits?.hiddenSections || {};
  const txt = (key: EditableTextKey, fallback: string) =>
    ownerEdits ? getTextOverride(ownerEdits, key, fallback) : fallback;
  const customCards = ownerEdits?.customCards || [];

  const estimates = useMemo(() => computeImpactEstimates(store), [store]);

  const progressPct = Math.min(100, Math.round((estimates.totalCo2Kg / Math.max(1, store.monthlyGoalKg)) * 100));
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  const [activityView, setActivityView] = useState<'day' | 'month'>('day');
  const today = todayYmd();
  const currentYm = today.slice(0, 7);

  const monthDaysInfo = useMemo(() => {
    const [yearNum, monthNum] = currentYm.split('-').map(Number);
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
    const loginSet = new Set(store.loginDates || []);
    const monthName = new Date(yearNum, monthNum - 1, 1).toLocaleDateString(
      isAr ? 'ar-EG' : 'en-US',
      { month: 'long', year: 'numeric' },
    );

    const days: Array<{
      ymd: string;
      day: number;
      loggedIn: boolean;
      isToday: boolean;
      points: number;
      plants: number;
    }> = [];

    for (let d = 1; d <= daysInMonth; d += 1) {
      const ymd = `${currentYm}-${String(d).padStart(2, '0')}`;
      const plants = store.plants.filter((p) => (p.datePlanted || '').slice(0, 10) === ymd).length;
      days.push({
        ymd,
        day: d,
        loggedIn: loginSet.has(ymd),
        isToday: ymd === today,
        points: store.dailyPoints?.[ymd] || 0,
        plants,
      });
    }

    const activeDaysCount = days.filter((d) => d.loggedIn).length;
    const todayPoints = store.dailyPoints?.[today] || 0;

    return { monthName, daysInMonth, days, activeDaysCount, todayPoints };
  }, [currentYm, today, store.loginDates, store.dailyPoints, store.plants, isAr]);

  const dailyChartData = useMemo(
    () =>
      monthDaysInfo.days.map((d) => ({
        label: String(d.day),
        [copy.pointsSeries]: d.points,
        [copy.plantsSeries]: d.plants,
      })),
    [monthDaysInfo.days, copy.pointsSeries, copy.plantsSeries],
  );

  const monthlyChartData = useMemo(() => {
    const labelsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const labelsAr = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
    const labels = isAr ? labelsAr : labelsEn;

    const monthsSet = new Set<string>([currentYm]);
    for (const ymd of store.loginDates || []) {
      if (ymd.length >= 7) monthsSet.add(ymd.slice(0, 7));
    }
    for (const ym of Object.keys(store.monthlyPoints || {})) {
      if ((store.monthlyPoints[ym] || 0) > 0) monthsSet.add(ym);
    }
    for (const p of store.plants) {
      if (p.datePlanted && p.datePlanted.length >= 7) monthsSet.add(p.datePlanted.slice(0, 7));
    }

    return Array.from(monthsSet)
      .sort()
      .map((ym) => {
        const [yStr, mStr] = ym.split('-');
        const mIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
        const monthPlants = store.plants.filter((p) => (p.datePlanted || '').startsWith(ym)).length;
        return {
          label: `${labels[mIdx]} ${yStr.slice(2)}`,
          [copy.pointsSeries]: store.monthlyPoints?.[ym] || 0,
          [copy.plantsSeries]: monthPlants,
        };
      });
  }, [currentYm, store.loginDates, store.monthlyPoints, store.plants, isAr, copy.pointsSeries, copy.plantsSeries]);

  const activeChartData = activityView === 'day' ? dailyChartData : monthlyChartData;

  const baselineTemp = 39.0;
  const cooledTemp = Number((baselineTemp - estimates.estimatedCoolingC).toFixed(1));

  return (
    <div className="space-y-6 sp-fade">
      {/* Hero Summary Card with Green Score Ring */}
      {!hidden.hero && (
      <section className="sp-card rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight inline-flex items-center gap-2">
                <span>{txt('dashboard.heroTitle', copy.heroTitle)}</span>
                {ownerMode && onQuickEditText && (
                  <button
                    type="button"
                    aria-label="Edit hero title"
                    onClick={() => onQuickEditText('dashboard.heroTitle')}
                    className="w-6 h-6 rounded-lg sp-btn-secondary inline-flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                )}
              </h1>
              <p className="text-sm sp-muted mt-1.5 max-w-xl leading-relaxed inline-flex items-start gap-1.5">
                <span>{txt('dashboard.heroSub', copy.heroSub)}</span>
                {ownerMode && onQuickEditText && (
                  <button
                    type="button"
                    aria-label="Edit hero subtitle"
                    onClick={() => onQuickEditText('dashboard.heroSub')}
                    className="w-5 h-5 mt-0.5 rounded-md sp-btn-secondary inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-2.5 h-2.5" />
                  </button>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              {/* Animated CO2 Progress Ring */}
              <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--sp-border)"
                    strokeWidth="9"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    style={{ transition: 'stroke-dashoffset 500ms ease' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-lg font-extrabold font-mono-num leading-none">
                    {progressPct}%
                  </span>
                  <span className="text-[11px] sp-muted mt-0.5 font-mono-num">
                    {estimates.totalCo2Kg}/{store.monthlyGoalKg} {copy.kgUnit}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                <div>
                  <p className="text-xs sp-muted font-medium">{copy.greenScore}</p>
                  <p className="text-2xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400">
                    {store.points}
                  </p>
                </div>
                <div>
                  <p className="text-xs sp-muted font-medium">{copy.streakLabel}</p>
                  <p className="text-2xl font-extrabold font-mono-num inline-flex items-center gap-1">
                    <Flame className="w-5 h-5 text-amber-500 shrink-0" />
                    {store.streakDays}
                    <span className="text-xs font-medium sp-muted">{copy.daysUnit}</span>
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs sp-muted font-medium">{copy.co2Goal}</p>
                  <p className="text-xs font-mono-num mt-0.5">
                    {estimates.totalCo2Kg} {copy.kgUnit} / {store.monthlyGoalKg} {copy.kgUnit}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[180px] lg:min-h-full bg-emerald-900">
            <img
              src={SPROUT_IMAGES.hero}
              alt="Lush urban rooftop and balcony garden"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </section>
      )}

      {/* Main Action Buttons */}
      {!hidden.actionButtons && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={onStartLogPlant}
          className="sp-btn-primary rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap min-h-[46px]"
        >
          <Plus className="w-4 h-4 shrink-0" />
          {txt('dashboard.logPlant', copy.logPlant)}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('map')}
          className="sp-btn-secondary rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap min-h-[46px]"
        >
          <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          {txt('dashboard.reportSpot', copy.reportSpot)}
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          className="sp-btn-secondary rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap min-h-[46px]"
        >
          <Share2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          {txt('dashboard.shareCard', copy.shareCard)}
        </button>

        <button
          type="button"
          onClick={onOpenBackup}
          className="sp-btn-secondary rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap min-h-[46px]"
        >
          <DatabaseBackup className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          {txt('dashboard.backupBtn', copy.backupBtn)}
        </button>
      </div>
      )}

      {/* Owner Custom Cards */}
      {!hidden.customCards && customCards.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {customCards.map((card) => (
            <article
              key={card.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-3 ${getToneClasses(card.tone)}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-bold leading-snug">{card.title}</h3>
                  <p className="text-xs opacity-85 mt-1 leading-relaxed">{card.body}</p>
                </div>
                {ownerMode && onRemoveCustomCard && (
                  <button
                    type="button"
                    aria-label="Delete custom card"
                    onClick={() => onRemoveCustomCard(card.id)}
                    className="p-1.5 rounded-lg bg-black/5 hover:bg-black/10 dark:bg-white/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {card.ctaLabel && card.ctaTab && (
                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate(card.ctaTab!)}
                    className="sp-btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {card.ctaLabel}
                    <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      {/* Feature 4: 3 Clean Shade, Cooling & CO2 Impact Estimate Cards beneath main buttons */}
      {!hidden.estimates && (
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight">{copy.estHeading}</h2>
          <p className="text-xs sp-muted">{copy.estNote}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="sp-card rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Leaf className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                {copy.estBadge}
              </span>
            </div>
            <div>
              <p className="text-xs font-semibold sp-muted">{copy.estCo2Title}</p>
              <p className="text-3xl font-extrabold font-mono-num mt-1">
                {estimates.totalCo2Kg}{' '}
                <span className="text-base font-medium sp-muted">{copy.kgUnit}</span>
              </p>
              <p className="text-xs sp-muted mt-1.5 leading-snug">{copy.estCo2Sub}</p>
            </div>
          </div>

          <div className="sp-card rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Flower2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold sp-muted">{copy.estBioTitle}</p>
              <p className="text-3xl font-extrabold font-mono-num mt-1">
                {estimates.activeBenefitPlantsCount}
              </p>
              <p className="text-xs sp-muted font-mono-num mt-1.5">
                {estimates.pollinatorCount} {copy.estBioSubPrefix} · {estimates.shadeCount}{' '}
                {copy.estBioSubMid}
              </p>
            </div>
          </div>

          <div className="sp-card rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <TreeDeciduous className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold sp-muted">{copy.estSpotsTitle}</p>
              <p className="text-3xl font-extrabold font-mono-num mt-1">
                {estimates.plantedSpotsCount}
                <span className="text-lg font-medium sp-muted">
                  {' '}
                  / {estimates.reportedTotalCount}
                </span>
              </p>
              <p className="text-xs sp-muted font-mono-num mt-1.5">
                {estimates.openSpotsCount} {copy.openWord} · {estimates.plantedSpotsCount}{' '}
                {copy.plantedWord}
              </p>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Watering Queue Notice (if plants are due) */}
      {estimates.dueWateringCount > 0 && (
        <div className="rounded-2xl p-4 sm:px-5 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 flex items-center justify-center shrink-0">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-950 dark:text-amber-100">
                {copy.dueNoticeTitle}
              </p>
              <p className="text-xs text-amber-900/80 dark:text-amber-200/80 font-mono-num">
                {estimates.dueWateringCount}{' '}
                {estimates.dueWateringCount === 1 ? copy.dueNoticeSingle : copy.dueNoticeMulti}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('garden')}
            className="rounded-xl px-3.5 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copy.openGarden}
            <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
          </button>
        </div>
      )}

      {/* Cooling Estimate + Monthly Bar Chart */}
      {(!hidden.cooling || !hidden.monthlyActivity) && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {!hidden.cooling && (
        <section className={`${hidden.monthlyActivity ? 'lg:col-span-12' : 'lg:col-span-5'} sp-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4`}>
          <div>
            <div className="flex items-center gap-2">
              <ThermometerSnowflake className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-base font-bold tracking-tight">{copy.coolingTitle}</h2>
            </div>
            <p className="text-xs sp-muted mt-1 leading-relaxed">{copy.coolingSub}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl p-4 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/60">
              <p className="text-xs font-semibold text-orange-900 dark:text-orange-200">
                {copy.beforeTemp}
              </p>
              <p className="text-2xl font-extrabold font-mono-num text-orange-800 dark:text-orange-300 mt-1">
                {baselineTemp.toFixed(1)}°C
              </p>
            </div>
            <div className="rounded-xl p-4 bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900/60">
              <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                {copy.afterTemp}
              </p>
              <p className="text-2xl font-extrabold font-mono-num text-emerald-800 dark:text-emerald-300 mt-1">
                {cooledTemp.toFixed(1)}°C
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t sp-border text-sm">
            <span className="sp-muted font-medium">{copy.coolingDrop}</span>
            <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
              -{estimates.estimatedCoolingC.toFixed(1)}°C ({copy.estBadge})
            </span>
          </div>
        </section>
        )}

        {!hidden.monthlyActivity && (
        <section className={`${hidden.cooling ? 'lg:col-span-12' : 'lg:col-span-7'} sp-card rounded-2xl p-5 sm:p-6 space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight">
                {copy.chartTitle} · <span className="font-semibold sp-muted">{monthDaysInfo.monthName}</span>
              </h2>
              <p className="text-xs sp-muted mt-0.5">{copy.chartSub}</p>
            </div>
            <div className="inline-flex rounded-xl p-0.5 bg-[var(--sp-surface-soft)] border sp-border shrink-0">
              <button
                type="button"
                onClick={() => setActivityView('day')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activityView === 'day'
                    ? 'bg-emerald-700 text-white'
                    : 'sp-muted hover:text-[var(--sp-ink)]'
                }`}
              >
                {copy.byDayBtn}
              </button>
              <button
                type="button"
                onClick={() => setActivityView('month')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activityView === 'month'
                    ? 'bg-emerald-700 text-white'
                    : 'sp-muted hover:text-[var(--sp-ink)]'
                }`}
              >
                {copy.byMonthBtn}
              </button>
            </div>
          </div>

          {/* Real Login Days Strip (current month) */}
          <div className="rounded-xl p-3 bg-[var(--sp-surface-soft)] border sp-border space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold">{copy.loginDaysLabel}</span>
              <div className="flex flex-wrap items-center gap-3 font-mono-num sp-muted">
                <span>
                  {copy.activeDaysStat}: <strong className="text-[var(--sp-ink)]">{monthDaysInfo.activeDaysCount}/{monthDaysInfo.daysInMonth}</strong>
                </span>
                <span>
                  {copy.todayPtsStat}: <strong className="text-emerald-700 dark:text-emerald-400">{monthDaysInfo.todayPoints}</strong>
                </span>
                <span>
                  {copy.totalLoginsStat}: <strong className="text-[var(--sp-ink)]">{store.loginDates.length}</strong>
                </span>
              </div>
            </div>
            <div className="grid grid-cols-11 sm:grid-cols-[repeat(16,minmax(0,1fr))] gap-1.5" dir="ltr">
              {monthDaysInfo.days.map((d) => (
                <div
                  key={d.ymd}
                  title={`${d.ymd} · ${d.loggedIn ? copy.loggedInWord : copy.notLoggedWord} · ${d.points} ${copy.pointsSeries}${d.plants > 0 ? ` · ${d.plants} ${copy.plantsSeries}` : ''}`}
                  className={`h-6 rounded-md text-[10px] font-mono-num font-semibold flex items-center justify-center transition-colors ${
                    d.loggedIn
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--sp-surface)] sp-muted border sp-border'
                  } ${d.isToday ? 'ring-2 ring-emerald-800 dark:ring-emerald-300 ring-offset-1 ring-offset-[var(--sp-surface-soft)]' : ''}`}
                >
                  {d.day}
                </div>
              ))}
            </div>
          </div>

          <div className="w-full h-[190px]" dir="ltr">
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={activeChartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--sp-border)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--sp-muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--sp-border)' }}
                  tickLine={false}
                  interval={activityView === 'day' ? 2 : 0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--sp-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={34}
                />
                <Tooltip
                  cursor={{ fill: 'var(--sp-surface-soft)' }}
                  contentStyle={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-border)',
                    borderRadius: '10px',
                    color: 'var(--sp-ink)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey={copy.pointsSeries} fill="#16a34a" radius={[5, 5, 0, 0]} maxBarSize={activityView === 'day' ? 16 : 36} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {activityView === 'month' && monthlyChartData.length === 1 && (
            <p className="text-[11px] sp-muted text-center">{copy.noMonthHistory}</p>
          )}
        </section>
        )}
      </div>
      )}
    </div>
  );
};
