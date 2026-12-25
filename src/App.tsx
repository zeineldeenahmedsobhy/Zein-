import React, { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  BookOpen,
  DatabaseBackup,
  Flame,
  Globe,
  LayoutDashboard,
  Leaf,
  Lock,
  MapPin,
  Megaphone,
  Moon,
  Plus,
  Share2,
  Sprout,
  Store,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import {
  ChallengeMission,
  GreenSpot,
  GuidePlant,
  NewPlantDraft,
  PlantRecord,
  SproutStore,
  TabId,
} from './types';
import { DEFAULT_CHALLENGES, SPROUT_IMAGES } from './data/sproutData';
import { getSproutCopy } from './data/sproutI18n';
import {
  computeImpactEstimates,
  computeStreakFromDates,
  deriveMonthlyPointsFromDaily,
  loadSproutStore,
  normalizeLoginDates,
  recordDailyLogin,
  saveSproutStore,
  todayYmd,
} from './lib/sproutStorage';
import {
  applyAccentCssVars,
  applyOwnerActions,
  clearOwnerEditsStorage,
  createEmptyOwnerEdits,
  EditableTextKey,
  getTextOverride,
  getToneClasses,
  loadOwnerEdits,
  OwnerAction,
  OwnerEditsState,
  saveOwnerEdits,
} from './lib/ownerEdits';
import { DashboardTab } from './components/tabs/DashboardTab';
import { GardenTab } from './components/tabs/GardenTab';
import { GuideTab } from './components/tabs/GuideTab';
import { MapTab } from './components/tabs/MapTab';
import { ChallengesTab } from './components/tabs/ChallengesTab';
import { ShareImpactModal } from './components/ShareImpactModal';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { OwnerEditOverlay } from './components/OwnerEditOverlay';

function addPoints(
  prev: SproutStore,
  delta: number,
): Pick<SproutStore, 'points' | 'dailyPoints' | 'monthlyPoints' | 'loginDates' | 'streakDays' | 'lastActiveDate'> {
  const today = todayYmd();
  const nextPoints = Math.max(0, prev.points + delta);
  const nextDailyPts = Math.max(0, (prev.dailyPoints[today] || 0) + delta);
  const nextDailyPoints: Record<string, number> = { ...prev.dailyPoints };
  if (nextDailyPts > 0) {
    nextDailyPoints[today] = nextDailyPts;
  } else {
    delete nextDailyPoints[today];
  }
  const nextLoginDates = normalizeLoginDates(prev.loginDates, today);
  return {
    points: nextPoints,
    dailyPoints: nextDailyPoints,
    monthlyPoints: deriveMonthlyPointsFromDaily(nextDailyPoints),
    loginDates: nextLoginDates,
    streakDays: computeStreakFromDates(nextLoginDates, today),
    lastActiveDate: today,
  };
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export default function App() {
  const [store, setStore] = useState<SproutStore>(() => loadSproutStore());
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [shareOpen, setShareOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [prefillDraft, setPrefillDraft] = useState<NewPlantDraft | null>(null);
  const [openCreateSignal, setOpenCreateSignal] = useState(0);
  const [openSeedFinderSignal, setOpenSeedFinderSignal] = useState(0);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const initialMapsLangRef = useRef(store.language);

  // Private Owner Edit Mode state (edits persisted in localStorage; session token in memory ONLY)
  const [ownerEdits, setOwnerEdits] = useState<OwnerEditsState>(() => loadOwnerEdits());
  const [ownerUndoStack, setOwnerUndoStack] = useState<OwnerEditsState[]>([]);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerGeminiEnabled, setOwnerGeminiEnabled] = useState(false);
  const [ownerHasCustomPin, setOwnerHasCustomPin] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [ownerDrawerOpen, setOwnerDrawerOpen] = useState(false);
  const [editingTextKey, setEditingTextKey] = useState<EditableTextKey | null>(null);
  const ownerUnlocked = Boolean(ownerToken);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const isAr = store.language === 'ar';
  const copy = getSproutCopy(store.language);
  const brandText = getTextOverride(ownerEdits, 'brand', copy.brand);
  const taglineText = getTextOverride(ownerEdits, 'tagline', copy.tagline);

  // Sync localStorage cleanly
  useEffect(() => {
    saveSproutStore(store);
  }, [store]);

  useEffect(() => {
    saveOwnerEdits(ownerEdits);
  }, [ownerEdits]);

  // Record a real login day if user returns on a new calendar day
  useEffect(() => {
    const checkDay = () => {
      setStore((prev) => recordDailyLogin(prev, todayYmd()));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkDay();
    };
    window.addEventListener('focus', checkDay);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', checkDay);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Apply Dark Mode, RTL direction, and Owner Accent CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', store.theme === 'dark');
    root.dir = store.language === 'ar' ? 'rtl' : 'ltr';
    root.lang = store.language;
    applyAccentCssVars(ownerEdits.accent, store.theme);
  }, [store.theme, store.language, ownerEdits.accent]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 2800);
  }, []);

  const handleApplyOwnerActions = useCallback(
    (actions: OwnerAction[], summary: string) => {
      if (actions.length === 0) return;
      setOwnerEdits((prev) => {
        const { next, appliedCount } = applyOwnerActions(prev, actions);
        if (appliedCount > 0) {
          setOwnerUndoStack((stack) => [...stack.slice(-24), prev]);
        }
        return next;
      });
      if (summary) showToast(summary);
    },
    [showToast],
  );

  const handleUndoOwnerEdit = useCallback(() => {
    setOwnerUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setOwnerEdits(previous);
      showToast('Undid last change.');
      return stack.slice(0, -1);
    });
  }, [showToast]);

  const handleResetOwnerEdits = useCallback(() => {
    setOwnerUndoStack((stack) => [...stack.slice(-24), ownerEdits]);
    clearOwnerEditsStorage();
    setOwnerEdits(createEmptyOwnerEdits());
    showToast('Reset all owner edits to original.');
  }, [ownerEdits, showToast]);

  const handleRestoreChallenge = useCallback(
    (id: string) => {
      setOwnerEdits((prev) => {
        setOwnerUndoStack((stack) => [...stack.slice(-24), prev]);
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          hiddenChallengeIds: prev.hiddenChallengeIds.filter((x) => x !== id),
        };
      });
      showToast('Challenge restored.');
    },
    [showToast],
  );

  const handleRestorePlant = useCallback(
    (id: string) => {
      setOwnerEdits((prev) => {
        setOwnerUndoStack((stack) => [...stack.slice(-24), prev]);
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          hiddenGuidePlantIds: prev.hiddenGuidePlantIds.filter((x) => x !== id),
        };
      });
      showToast('Guide plant restored.');
    },
    [showToast],
  );

  const handleLockOwnerMode = useCallback(() => {
    const token = ownerToken;
    setOwnerToken(null);
    setOwnerDrawerOpen(false);
    setOwnerGeminiEnabled(false);
    setOwnerHasCustomPin(false);
    setEditingTextKey(null);
    if (token) {
      void fetch('/api/owner/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    showToast('Owner Edit Mode locked.');
  }, [ownerToken, showToast]);

  const impact = computeImpactEstimates(store);
  const dueCount = impact.dueWateringCount;
  const openSpotsCount = impact.openSpotsCount;
  const visibleChallenges = [
    ...ownerEdits.addedChallenges,
    ...DEFAULT_CHALLENGES.filter((c) => !ownerEdits.hiddenChallengeIds.includes(c.id)),
  ];
  const remainingChallengesCount = Math.max(
    0,
    visibleChallenges.length -
      visibleChallenges.filter((c) => store.completedChallengeIds.includes(c.id)).length,
  );

  // Garden handlers
  const handleAddPlant = (draft: Omit<PlantRecord, 'id'>) => {
    const nextPlant: PlantRecord = {
      ...draft,
      id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => ({
      ...prev,
      ...addPoints(prev, 30),
      plants: [nextPlant, ...prev.plants],
    }));
    showToast(isAr ? `تمت إضافة ${nextPlant.name} (+٣٠ نقطة)` : `Added ${nextPlant.name} (+30 pts)`);
  };

  const handleUpdatePlant = (updated: PlantRecord) => {
    setStore((prev) => ({
      ...prev,
      plants: prev.plants.map((p) => (p.id === updated.id ? updated : p)),
    }));
  };

  const handleDeletePlant = (id: string) => {
    setStore((prev) => ({
      ...prev,
      plants: prev.plants.filter((p) => p.id !== id),
    }));
    showToast(isAr ? 'تم حذف النبتة.' : 'Plant removed.');
  };

  const handleWaterPlant = (id: string) => {
    const target = store.plants.find((p) => p.id === id);
    if (!target) return;
    setStore((prev) => ({
      ...prev,
      ...addPoints(prev, 15),
      plants: prev.plants.map((p) =>
        p.id === id ? { ...p, lastWateredDate: todayYmd() } : p,
      ),
    }));
    showToast(isAr ? `تم ري ${target.name} (+١٥ نقطة)` : `Watered ${target.name} (+15 pts)`);
  };

  // Plant Guide -> pre-fill Log New Plant form
  const handleAddFromGuide = (gp: GuidePlant) => {
    setPrefillDraft({
      name: isAr ? gp.nameAr : gp.nameEn,
      type: gp.type,
      location: gp.spaces[0] || 'Balcony/Pot',
      waterEveryDays: gp.waterEveryDays,
      co2PerYear: gp.co2PerYear,
      pollinatorFriendly: gp.pollinatorFriendly,
      shadeProviding: gp.shadeProviding,
      notes: isAr ? gp.careTipAr : gp.careTipEn,
      imageUrl: SPROUT_IMAGES[gp.imageKey],
    });
    setActiveTab('garden');
  };

  // Green Map handlers
  const handleAddSpot = (draft: Omit<GreenSpot, 'id'>) => {
    const nextSpot: GreenSpot = {
      ...draft,
      id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => ({
      ...prev,
      ...addPoints(prev, 35),
      spots: [nextSpot, ...prev.spots],
    }));
    showToast(isAr ? 'تم حفظ الموقع الجديد (+٣٥ نقطة)' : 'Barren spot reported (+35 pts)');
  };

  const handleUpdateSpot = (updated: GreenSpot) => {
    const previous = store.spots.find((s) => s.id === updated.id);
    const becamePlanted = previous && previous.status !== 'Planted' && updated.status === 'Planted';
    setStore((prev) => ({
      ...prev,
      ...(becamePlanted ? addPoints(prev, 60) : {}),
      spots: prev.spots.map((s) => (s.id === updated.id ? updated : s)),
    }));
    if (becamePlanted) {
      showToast(isAr ? 'تم تحويل الموقع إلى مُشجّر (+٦٠ نقطة)' : 'Converted to Planted (+60 pts)');
    }
  };

  const handleDeleteSpot = (id: string) => {
    setStore((prev) => ({
      ...prev,
      spots: prev.spots.filter((s) => s.id !== id),
    }));
    showToast(isAr ? 'تم حذف الموقع.' : 'Spot removed.');
  };

  // Challenge handler
  const handleToggleChallenge = (mission: ChallengeMission) => {
    const alreadyDone = store.completedChallengeIds.includes(mission.id);
    setStore((prev) => ({
      ...prev,
      ...addPoints(prev, alreadyDone ? -mission.points : mission.points),
      completedChallengeIds: alreadyDone
        ? prev.completedChallengeIds.filter((id) => id !== mission.id)
        : [...prev.completedChallengeIds, mission.id],
    }));
    showToast(
      alreadyDone
        ? isAr ? 'تم التراجع عن التحدي.' : 'Challenge reopened.'
        : isAr ? `تم إتمام التحدي (+${mission.points} نقطة)` : `Challenge done (+${mission.points} pts)`,
    );
  };

  const navItems: { id: TabId; label: string; Icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: copy.tabs.dashboard, Icon: LayoutDashboard },
    { id: 'garden', label: copy.tabs.garden, Icon: Sprout },
    { id: 'guide', label: copy.tabs.guide, Icon: BookOpen },
    { id: 'map', label: copy.tabs.map, Icon: MapPin },
    { id: 'challenges', label: copy.tabs.challenges, Icon: Trophy },
  ];

  const appContent = (
    <div
      className={`min-h-dvh bg-[var(--sp-canvas)] text-[var(--sp-ink)] transition-colors ${
        ownerUnlocked ? 'pt-10' : ''
      }`}
    >
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Sticky Top Header */}
      <header
        className={`sticky ${ownerUnlocked ? 'top-10' : 'top-0'} z-30 h-14 bg-[var(--sp-surface)]/92 backdrop-blur-md border-b sp-border`}
      >
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-[var(--sp-accent)] text-white flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </div>
            <span className="font-display font-extrabold text-lg tracking-tight whitespace-nowrap">
              {brandText}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setStore((prev) => ({
                  ...prev,
                  language: prev.language === 'en' ? 'ar' : 'en',
                }))
              }
              aria-label="Toggle language"
              className="sp-btn-secondary h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              {store.language === 'en' ? 'AR' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() =>
                setStore((prev) => ({
                  ...prev,
                  theme: prev.theme === 'light' ? 'dark' : 'light',
                }))
              }
              aria-label="Toggle theme"
              className="sp-btn-secondary h-9 w-9 rounded-xl flex items-center justify-center cursor-pointer"
            >
              {store.theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-36 lg:pb-28">
        {/* Owner Announcements Banner */}
        {!ownerEdits.hiddenSections.announcements && ownerEdits.announcements.length > 0 && (
          <div className="mb-5 space-y-2">
            {ownerEdits.announcements.map((ann) => (
              <div
                key={ann.id}
                className={`rounded-2xl border px-4 py-3 flex items-start justify-between gap-3 ${getToneClasses(ann.tone)}`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Megaphone className="w-4 h-4 mt-0.5 shrink-0" />
                  <div className="min-w-0 text-xs sm:text-sm">
                    <span className="font-bold me-1.5">{ann.title}</span>
                    {ann.body && ann.body !== ann.title && (
                      <span className="opacity-90">{ann.body}</span>
                    )}
                  </div>
                </div>
                {ownerUnlocked && (
                  <button
                    type="button"
                    aria-label="Remove announcement"
                    onClick={() =>
                      handleApplyOwnerActions(
                        [{ type: 'remove_announcement', id: ann.id }],
                        'Removed announcement.',
                      )
                    }
                    className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardTab
            store={store}
            language={store.language}
            onNavigate={setActiveTab}
            onOpenShare={() => setShareOpen(true)}
            onOpenBackup={() => setBackupOpen(true)}
            onStartLogPlant={() => {
              setPrefillDraft(null);
              setOpenCreateSignal((n) => n + 1);
              setActiveTab('garden');
            }}
            ownerEdits={ownerEdits}
            ownerMode={ownerUnlocked}
            onQuickEditText={setEditingTextKey}
            onRemoveCustomCard={(id) =>
              handleApplyOwnerActions([{ type: 'remove_custom_card', id }], 'Removed custom card.')
            }
          />
        )}

        {activeTab === 'garden' && (
          <GardenTab
            language={store.language}
            plants={store.plants}
            hasMapsKey={Boolean(MAPS_API_KEY)}
            prefillDraft={prefillDraft}
            openCreateSignal={openCreateSignal}
            openSeedFinderSignal={openSeedFinderSignal}
            onClearPrefill={() => setPrefillDraft(null)}
            onAddPlant={handleAddPlant}
            onUpdatePlant={handleUpdatePlant}
            onDeletePlant={handleDeletePlant}
            onWaterPlant={handleWaterPlant}
            onNavigate={setActiveTab}
            ownerEdits={ownerEdits}
            ownerMode={ownerUnlocked}
            onQuickEditText={setEditingTextKey}
          />
        )}

        {activeTab === 'guide' && (
          <GuideTab
            language={store.language}
            onAddToGarden={handleAddFromGuide}
            ownerEdits={ownerEdits}
            ownerMode={ownerUnlocked}
            onQuickEditText={setEditingTextKey}
            onRemoveGuidePlant={(id) =>
              handleApplyOwnerActions([{ type: 'remove_guide_plant', id }], 'Guide plant removed/hidden.')
            }
          />
        )}

        {activeTab === 'map' && (
          <MapTab
            language={store.language}
            spots={store.spots}
            hasMapsKey={Boolean(MAPS_API_KEY)}
            onAddSpot={handleAddSpot}
            onUpdateSpot={handleUpdateSpot}
            onDeleteSpot={handleDeleteSpot}
            ownerEdits={ownerEdits}
            ownerMode={ownerUnlocked}
            onQuickEditText={setEditingTextKey}
          />
        )}

        {activeTab === 'challenges' && (
          <ChallengesTab
            language={store.language}
            completedIds={store.completedChallengeIds}
            onToggleChallenge={handleToggleChallenge}
            ownerEdits={ownerEdits}
            ownerMode={ownerUnlocked}
            onQuickEditText={setEditingTextKey}
            onRemoveChallenge={(id) =>
              handleApplyOwnerActions([{ type: 'remove_challenge', id }], 'Challenge removed/hidden.')
            }
          />
        )}

        {/* Tasteful Compact Footer with Real Stats, Quick Actions & Subtle Owner Lock Button */}
        {!ownerEdits.hiddenSections.footer && (
        <footer className="mt-10 pt-5 border-t sp-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[var(--sp-accent)] text-white flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm leading-none">{brandText}</p>
              <p className="sp-muted text-[11px] truncate mt-0.5">{taglineText}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg sp-soft border sp-border font-mono-num sp-muted inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <strong className="text-[var(--sp-ink)]">{store.streakDays}</strong>
              {isAr ? 'يوم' : 'd'}
            </span>
            <span className="px-2.5 py-1 rounded-lg sp-soft border sp-border font-mono-num sp-muted">
              <strong className="text-emerald-700 dark:text-emerald-400">{store.points}</strong>{' '}
              {isAr ? 'نقطة' : 'pts'}
            </span>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="sp-btn-secondary rounded-lg px-2.5 py-1.5 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              {copy.dashboard.shareCard}
            </button>
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="sp-btn-secondary rounded-lg px-2.5 py-1.5 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <DatabaseBackup className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              {copy.dashboard.backupBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                if (ownerUnlocked) setOwnerDrawerOpen((v) => !v);
                else setPinModalOpen(true);
              }}
              aria-label="Owner access"
              title="Owner access"
              className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-opacity cursor-pointer ${
                ownerUnlocked
                  ? 'bg-[var(--sp-accent-soft)] text-[var(--sp-accent)] opacity-100'
                  : 'sp-muted opacity-40 hover:opacity-100 hover:bg-[var(--sp-surface-soft)]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          </div>
        </footer>
        )}
      </main>

      {/* Fallback subtle lock icon if footer is hidden so owner can always unlock */}
      {ownerEdits.hiddenSections.footer && (
        <button
          type="button"
          onClick={() => {
            if (ownerUnlocked) setOwnerDrawerOpen((v) => !v);
            else setPinModalOpen(true);
          }}
          aria-label="Owner access"
          className={`fixed bottom-24 ${
            isAr ? 'left-3' : 'right-3'
          } z-30 w-8 h-8 rounded-full sp-card flex items-center justify-center shadow-sm transition-opacity cursor-pointer ${
            ownerUnlocked ? 'opacity-100 text-[var(--sp-accent)]' : 'opacity-35 hover:opacity-90 sp-muted'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
        </button>
      )}

      {/* Floating Rounded Bottom Navigation Dock (responsive, zero edge clipping) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-3 inset-x-3 z-30 pointer-events-none"
      >
        <div className="pointer-events-auto max-w-6xl mx-auto rounded-2xl bg-[var(--sp-surface)]/94 backdrop-blur-xl border sp-border shadow-[0_10px_32px_rgba(10,48,28,0.13)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.48)] px-2 sm:px-3 py-1.5 flex flex-col lg:flex-row lg:items-center gap-1.5 lg:gap-2.5">
          {/* Compact Quick Bar (mobile/tablet, cleanly stacked inside dock) */}
          <div className="flex lg:hidden items-center justify-between gap-2 pb-1.5 border-b sp-border">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              title={copy.dashboard.greenScore}
              className="rounded-lg px-2 py-1 sp-soft border sp-border text-[11px] font-mono-num inline-flex items-center gap-2 cursor-pointer whitespace-nowrap min-w-0"
            >
              <span className="inline-flex items-center gap-0.5 font-bold text-amber-600 dark:text-amber-400">
                <Flame className="w-3 h-3" />
                {store.streakDays}
              </span>
              <span className="w-px h-3 bg-[var(--sp-border)]" />
              <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                {store.points} <span className="text-[10px] font-semibold sp-muted">{isAr ? 'نقطة' : 'pts'}</span>
              </span>
              <span className="hidden sm:inline-block w-px h-3 bg-[var(--sp-border)]" />
              <span className="hidden sm:inline-flex items-center gap-0.5 font-semibold sp-muted">
                <Leaf className="w-3 h-3 text-[var(--sp-accent)]" />
                {impact.totalCo2Kg} kg
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOpenSeedFinderSignal((n) => n + 1);
                  setActiveTab('garden');
                }}
                aria-label={copy.garden.seedsCareBtn}
                title={copy.garden.seedsCareBtn}
                className="sp-btn-secondary w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <Store className="w-3.5 h-3.5 text-[var(--sp-accent)]" />
              </button>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                aria-label={copy.dashboard.shareCard}
                title={copy.dashboard.shareCard}
                className="sp-btn-secondary w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[var(--sp-accent)]" />
              </button>
              <button
                type="button"
                onClick={() => setBackupOpen(true)}
                aria-label={copy.dashboard.backupBtn}
                title={copy.dashboard.backupBtn}
                className="sp-btn-secondary w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <DatabaseBackup className="w-3.5 h-3.5 text-[var(--sp-accent)]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrefillDraft(null);
                  setOpenCreateSignal((n) => n + 1);
                  setActiveTab('garden');
                }}
                aria-label={copy.dashboard.logPlant}
                title={copy.dashboard.logPlant}
                className="sp-btn-primary w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (ownerUnlocked) setOwnerDrawerOpen((v) => !v);
                  else setPinModalOpen(true);
                }}
                aria-label="Owner access"
                title="Owner access"
                className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                  ownerUnlocked
                    ? 'bg-[var(--sp-accent-soft)] text-[var(--sp-accent)]'
                    : 'sp-btn-secondary sp-muted'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary 5 Tabs */}
          <div className="flex-1 min-w-0 grid grid-cols-5 gap-1">
            {navItems.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              const badgeCount =
                id === 'garden'
                  ? dueCount
                  : id === 'map'
                    ? openSpotsCount
                    : id === 'challenges'
                      ? remainingChallengesCount
                      : 0;
              const badgeClass =
                id === 'garden'
                  ? 'bg-amber-500 text-white'
                  : id === 'map'
                    ? 'bg-rose-600 text-white'
                    : 'bg-[var(--sp-accent)] text-white';

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[11px] font-semibold transition-all duration-200 cursor-pointer min-w-0 ${
                    active
                      ? 'bg-[var(--sp-accent-soft)] text-[var(--sp-accent)] shadow-xs'
                      : 'sp-muted hover:bg-[var(--sp-surface-soft)] hover:text-[var(--sp-ink)]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 w-6 h-0.5 rounded-full bg-[var(--sp-accent)]"
                    />
                  )}
                  <div className={`relative transition-transform duration-200 ${active ? 'scale-105' : ''}`}>
                    <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.3 : 1.9} />
                    {badgeCount > 0 && (
                      <span
                        className={`absolute -top-1.5 -end-2.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold font-mono-num flex items-center justify-center ring-2 ring-[var(--sp-surface)] ${badgeClass}`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </div>
                  <span className="truncate max-w-full px-0.5 whitespace-nowrap leading-tight">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop Quick Actions, Live Stats & Always-Reachable Owner Lock */}
          <div className="hidden lg:flex items-center gap-1.5 ps-2.5 border-s sp-border shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              title={copy.dashboard.greenScore}
              className="rounded-xl px-2.5 py-1.5 sp-soft border sp-border text-xs font-mono-num inline-flex items-center gap-2 hover:border-[var(--sp-accent)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5" />
                {store.streakDays}
              </span>
              <span className="w-px h-3.5 bg-[var(--sp-border)]" />
              <span className="font-extrabold text-[var(--sp-accent)]">
                {store.points} <span className="text-[10px] font-semibold sp-muted">{isAr ? 'نقطة' : 'pts'}</span>
              </span>
              <span className="w-px h-3.5 bg-[var(--sp-border)]" />
              <span className="inline-flex items-center gap-1 font-semibold sp-muted">
                <Leaf className="w-3.5 h-3.5 text-[var(--sp-accent)]" />
                {impact.totalCo2Kg}<span className="text-[10px]">kg</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenSeedFinderSignal((n) => n + 1);
                setActiveTab('garden');
              }}
              aria-label={copy.garden.seedsCareBtn}
              title={copy.garden.seedsCareBtn}
              className="sp-btn-secondary w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
            >
              <Store className="w-4 h-4 text-[var(--sp-accent)]" />
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label={copy.dashboard.shareCard}
              title={copy.dashboard.shareCard}
              className="sp-btn-secondary w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[var(--sp-accent)]" />
            </button>

            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              aria-label={copy.dashboard.backupBtn}
              title={copy.dashboard.backupBtn}
              className="sp-btn-secondary w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
            >
              <DatabaseBackup className="w-4 h-4 text-[var(--sp-accent)]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPrefillDraft(null);
                setOpenCreateSignal((n) => n + 1);
                setActiveTab('garden');
              }}
              aria-label={copy.dashboard.logPlant}
              title={copy.dashboard.logPlant}
              className="sp-btn-primary w-9 h-9 rounded-xl shadow-sm flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (ownerUnlocked) setOwnerDrawerOpen((v) => !v);
                else setPinModalOpen(true);
              }}
              aria-label="Owner access"
              title="Owner access"
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                ownerUnlocked
                  ? 'bg-[var(--sp-accent-soft)] text-[var(--sp-accent)] border border-[var(--sp-accent)]/40'
                  : 'sp-btn-secondary sp-muted opacity-70 hover:opacity-100'
              }`}
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 rounded-xl bg-emerald-900 dark:bg-emerald-100 text-white dark:text-emerald-950 px-4 py-2.5 text-sm font-semibold shadow-lg whitespace-nowrap sp-fade"
        >
          {toast}
        </div>
      )}

      {/* Share Impact Card Modal */}
      <ShareImpactModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        store={store}
        language={store.language}
      />

      {/* Backup / Restore JSON Modal */}
      <BackupRestoreModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        store={store}
        language={store.language}
        onRestore={(restored) => setStore(restored)}
        onNotify={showToast}
      />

      {/* Private Owner Edit Mode (PIN Modal + Top Banner + Slide-Over Drawer) */}
      <OwnerEditOverlay
        unlocked={ownerUnlocked}
        sessionToken={ownerToken}
        geminiEnabled={ownerGeminiEnabled}
        hasCustomPin={ownerHasCustomPin}
        edits={ownerEdits}
        undoCount={ownerUndoStack.length}
        theme={store.theme}
        language={store.language}
        pinModalOpen={pinModalOpen}
        setPinModalOpen={setPinModalOpen}
        drawerOpen={ownerDrawerOpen}
        setDrawerOpen={setOwnerDrawerOpen}
        editingTextKey={editingTextKey}
        onClearEditingTextKey={() => setEditingTextKey(null)}
        onUnlock={(token, geminiEnabled, hasCustomPin) => {
          setOwnerToken(token);
          setOwnerGeminiEnabled(geminiEnabled);
          setOwnerHasCustomPin(hasCustomPin);
          showToast('Owner Edit Mode unlocked.');
        }}
        onRotateToken={(token, hasCustomPin) => {
          setOwnerToken(token);
          setOwnerHasCustomPin(hasCustomPin);
        }}
        onLock={handleLockOwnerMode}
        onApplyActions={handleApplyOwnerActions}
        onRestoreChallenge={handleRestoreChallenge}
        onRestorePlant={handleRestorePlant}
        onUndo={handleUndoOwnerEdit}
        onReset={handleResetOwnerEdits}
        onNotify={showToast}
      />
    </div>
  );

  if (MAPS_API_KEY) {
    return (
      <APIProvider
        apiKey={MAPS_API_KEY}
        region="EG"
        language={initialMapsLangRef.current}
      >
        {appContent}
      </APIProvider>
    );
  }

  return appContent;
}
