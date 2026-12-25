import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Megaphone,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import {
  ChallengeMission,
  GuideSunlight,
  Language,
  PlantType,
  TabId,
  ThemeMode,
} from '../types';
import { DEFAULT_CHALLENGES, GUIDE_PLANTS } from '../data/sproutData';
import {
  ACCENT_PRESETS,
  countOwnerChanges,
  downloadOwnerEditsJson,
  EditableTextKey,
  EDITABLE_TEXT_FIELDS,
  exportOwnerEditsJson,
  OWNER_SECTIONS,
  OwnerAction,
  OwnerEditsState,
  parseLocalOwnerCommand,
} from '../lib/ownerEdits';

interface OwnerEditOverlayProps {
  unlocked: boolean;
  sessionToken: string | null;
  geminiEnabled: boolean;
  hasCustomPin: boolean;
  edits: OwnerEditsState;
  undoCount: number;
  theme: ThemeMode;
  language: Language;
  pinModalOpen: boolean;
  setPinModalOpen: (open: boolean) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  editingTextKey: EditableTextKey | null;
  onClearEditingTextKey: () => void;
  onUnlock: (token: string, geminiEnabled: boolean, hasCustomPin: boolean) => void;
  onRotateToken: (token: string, hasCustomPin: boolean) => void;
  onLock: () => void;
  onApplyActions: (actions: OwnerAction[], summary: string) => void;
  onRestoreChallenge: (id: string) => void;
  onRestorePlant: (id: string) => void;
  onUndo: () => void;
  onReset: () => void;
  onNotify: (msg: string) => void;
}

type DrawerTab = 'command' | 'add' | 'text' | 'theme' | 'items' | 'pin';

const SAMPLE_COMMANDS = [
  'Add announcement Port Said Meetup - Join us Friday at 10 AM',
  'Switch theme color to teal',
  'Add mission Plant a balcony herb 50 pts',
  'Add plant Rosemary herb - Drought-tolerant aromatic herb',
  'Hide cooling section',
];

export const OwnerEditOverlay: React.FC<OwnerEditOverlayProps> = ({
  unlocked,
  sessionToken,
  geminiEnabled,
  hasCustomPin,
  edits,
  undoCount,
  language,
  pinModalOpen,
  setPinModalOpen,
  drawerOpen,
  setDrawerOpen,
  editingTextKey,
  onClearEditingTextKey,
  onUnlock,
  onRotateToken,
  onLock,
  onApplyActions,
  onRestoreChallenge,
  onRestorePlant,
  onUndo,
  onReset,
  onNotify,
}) => {
  const isAr = language === 'ar';

  // PIN modal state (zero hints about passcode anywhere)
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Drawer state
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('command');
  const [commandInput, setCommandInput] = useState('');
  const [commandStatus, setCommandStatus] = useState<{
    text: string;
    tone: 'ok' | 'warn' | 'err';
  } | null>(null);
  const [runningAi, setRunningAi] = useState(false);

  // Change PIN form state (never stores plaintext in localStorage)
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinChangeStatus, setPinChangeStatus] = useState<{
    text: string;
    tone: 'ok' | 'warn' | 'err';
  } | null>(null);
  const [updatingPin, setUpdatingPin] = useState(false);
  const [confirmResetPin, setConfirmResetPin] = useState(false);

  // Export & Reset confirmation states (no window.confirm)
  const [confirmReset, setConfirmReset] = useState(false);
  const [showExportBox, setShowExportBox] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  // Quick Add forms state
  const [addKind, setAddKind] = useState<'announcement' | 'card' | 'mission' | 'plant'>('announcement');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annTone, setAnnTone] = useState<'emerald' | 'amber' | 'sky' | 'rose'>('emerald');

  const [cardTitle, setCardTitle] = useState('');
  const [cardBody, setCardBody] = useState('');
  const [cardTone, setCardTone] = useState<'emerald' | 'amber' | 'sky' | 'rose'>('emerald');
  const [cardCtaLabel, setCardCtaLabel] = useState('');
  const [cardCtaTab, setCardCtaTab] = useState<TabId>('garden');

  const [missionTitle, setMissionTitle] = useState('');
  const [missionDesc, setMissionDesc] = useState('');
  const [missionPts, setMissionPts] = useState('45');
  const [missionCat, setMissionCat] = useState<ChallengeMission['category']>('Community');

  const [plantNameEn, setPlantNameEn] = useState('');
  const [plantNameAr, setPlantNameAr] = useState('');
  const [plantType, setPlantType] = useState<PlantType>('Balcony Plant');
  const [plantSun, setPlantSun] = useState<GuideSunlight>('Full Sun');
  const [plantWater, setPlantWater] = useState('3');
  const [plantCo2, setPlantCo2] = useState('4.5');
  const [plantWhy, setPlantWhy] = useState('');

  // Open Text tab automatically when user triggers inline edit on a heading/button
  useEffect(() => {
    if (unlocked && editingTextKey) {
      setDrawerTab('text');
      setDrawerOpen(true);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(`owner-field-${editingTextKey}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.focus();
        }
        onClearEditingTextKey();
      }, 100);
      return () => window.clearTimeout(timer);
    }
  }, [unlocked, editingTextKey, setDrawerOpen, onClearEditingTextKey]);

  // Escape closes PIN modal or drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pinModalOpen) setPinModalOpen(false);
        else if (drawerOpen) setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pinModalOpen, drawerOpen, setPinModalOpen, setDrawerOpen]);

  const changesCount = useMemo(() => countOwnerChanges(edits), [edits]);
  const exportedJson = useMemo(() => exportOwnerEditsJson(edits), [edits]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) {
      setPinError('Please enter the passcode.');
      return;
    }
    setVerifying(true);
    setPinError('');
    try {
      const resp = await fetch('/api/owner/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: cleaned }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        geminiEnabled?: boolean;
        hasCustomPin?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.token) {
        setPinError(data.error || 'Incorrect passcode.');
        return;
      }
      setPinInput('');
      setPinError('');
      setPinModalOpen(false);
      onUnlock(data.token, Boolean(data.geminiEnabled), Boolean(data.hasCustomPin));
      setDrawerOpen(true);
    } catch {
      setPinError('Unable to reach server. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) {
      setPinChangeStatus({ text: 'Owner session expired. Please unlock again.', tone: 'err' });
      return;
    }
    const cur = currentPinInput.trim();
    const next = newPinInput.trim();
    const conf = confirmPinInput.trim();
    if (!cur) {
      setPinChangeStatus({ text: 'Enter your current passcode.', tone: 'err' });
      return;
    }
    if (next.length < 4 || next.length > 64) {
      setPinChangeStatus({ text: 'New passcode must be 4 to 64 characters.', tone: 'err' });
      return;
    }
    if (next !== conf) {
      setPinChangeStatus({ text: 'New passcode and confirmation do not match.', tone: 'err' });
      return;
    }

    setUpdatingPin(true);
    setPinChangeStatus(null);
    try {
      const resp = await fetch('/api/owner/change-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ currentPin: cur, newPin: next }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        persisted?: boolean;
        hasCustomPin?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.token) {
        if (resp.status === 401 && data.error?.includes('expired')) {
          onLock();
          return;
        }
        setPinChangeStatus({ text: data.error || 'Could not update passcode.', tone: 'err' });
        return;
      }
      onRotateToken(data.token, Boolean(data.hasCustomPin));
      setCurrentPinInput('');
      setNewPinInput('');
      setConfirmPinInput('');
      setConfirmResetPin(false);
      setPinChangeStatus({
        text: data.persisted
          ? 'Passcode updated and saved on the server. Older sessions were signed out.'
          : 'Passcode updated for this server run. Older sessions were signed out.',
        tone: data.persisted ? 'ok' : 'warn',
      });
      onNotify('Owner passcode updated.');
    } catch {
      setPinChangeStatus({ text: 'Network error. Please try again.', tone: 'err' });
    } finally {
      setUpdatingPin(false);
    }
  };

  const handleResetPinToDefault = async () => {
    if (!sessionToken) {
      setPinChangeStatus({ text: 'Owner session expired. Please unlock again.', tone: 'err' });
      return;
    }
    const cur = currentPinInput.trim();
    if (!cur) {
      setPinChangeStatus({ text: 'Enter your current passcode above to reset.', tone: 'err' });
      setConfirmResetPin(false);
      return;
    }
    setUpdatingPin(true);
    setPinChangeStatus(null);
    try {
      const resp = await fetch('/api/owner/reset-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ currentPin: cur }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        hasCustomPin?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.token) {
        if (resp.status === 401 && data.error?.includes('expired')) {
          onLock();
          return;
        }
        setPinChangeStatus({ text: data.error || 'Could not reset passcode.', tone: 'err' });
        return;
      }
      onRotateToken(data.token, Boolean(data.hasCustomPin));
      setCurrentPinInput('');
      setNewPinInput('');
      setConfirmPinInput('');
      setConfirmResetPin(false);
      setPinChangeStatus({
        text: 'Passcode reset back to the server default.',
        tone: 'ok',
      });
      onNotify('Owner passcode reset to default.');
    } catch {
      setPinChangeStatus({ text: 'Network error. Please try again.', tone: 'err' });
    } finally {
      setUpdatingPin(false);
    }
  };

  const runOfflineCommand = (text: string) => {
    const result = parseLocalOwnerCommand(text);
    if (result.actions.length === 0) {
      setCommandStatus({ text: result.summary, tone: 'warn' });
      return;
    }
    onApplyActions(result.actions, result.summary);
    setCommandStatus({ text: result.summary, tone: 'ok' });
    setCommandInput('');
  };

  const handleRunAiCommand = async () => {
    const text = commandInput.trim();
    if (!text) return;
    if (!sessionToken) {
      setCommandStatus({ text: 'Owner session expired. Please unlock again.', tone: 'err' });
      return;
    }

    setRunningAi(true);
    setCommandStatus(null);
    try {
      const context = {
        language,
        currentAccent: edits.accent,
        hiddenSections: Object.entries(edits.hiddenSections)
          .filter(([, h]) => h)
          .map(([k]) => k),
        announcementTitles: edits.announcements.map((a) => a.title),
        challengeTitles: [
          ...edits.addedChallenges.map((c) => c.titleEn),
          ...DEFAULT_CHALLENGES.filter((c) => !edits.hiddenChallengeIds.includes(c.id)).map(
            (c) => c.titleEn,
          ),
        ],
        plantNames: [
          ...edits.addedGuidePlants.map((p) => p.nameEn),
          ...GUIDE_PLANTS.filter((p) => !edits.hiddenGuidePlantIds.includes(p.id)).map(
            (p) => p.nameEn,
          ),
        ],
        cardTitles: edits.customCards.map((c) => c.title),
      };

      const resp = await fetch('/api/owner/command', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ command: text, context }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        summary?: string;
        actions?: OwnerAction[];
        error?: string;
        fallback?: boolean;
      };

      if (!resp.ok) {
        if (resp.status === 401) {
          setCommandStatus({ text: data.error || 'Session expired. Please unlock again.', tone: 'err' });
          onLock();
          return;
        }
        if (data.fallback) {
          const local = parseLocalOwnerCommand(text);
          if (local.actions.length > 0) {
            onApplyActions(local.actions, local.summary);
            setCommandStatus({
              text: `${data.error || 'AI unavailable.'} Applied offline: ${local.summary}`,
              tone: 'warn',
            });
            setCommandInput('');
          } else {
            setCommandStatus({
              text: `${data.error || 'AI unavailable.'} ${local.summary}`,
              tone: 'warn',
            });
          }
          return;
        }
        setCommandStatus({ text: data.error || 'Could not process command.', tone: 'err' });
        return;
      }

      const actions = Array.isArray(data.actions) ? data.actions : [];
      if (actions.length === 0) {
        setCommandStatus({
          text: data.summary || 'No matching edits were generated.',
          tone: 'warn',
        });
        return;
      }
      onApplyActions(actions, data.summary || `Applied ${actions.length} edit(s).`);
      setCommandStatus({ text: data.summary || `Applied ${actions.length} edit(s).`, tone: 'ok' });
      setCommandInput('');
    } catch {
      const local = parseLocalOwnerCommand(text);
      if (local.actions.length > 0) {
        onApplyActions(local.actions, local.summary);
        setCommandStatus({
          text: `Network unavailable — applied offline: ${local.summary}`,
          tone: 'warn',
        });
        setCommandInput('');
      } else {
        setCommandStatus({
          text: `Network unavailable. ${local.summary}`,
          tone: 'err',
        });
      }
    } finally {
      setRunningAi(false);
    }
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (addKind === 'announcement') {
      if (!annTitle.trim() && !annBody.trim()) return;
      onApplyActions(
        [{ type: 'add_announcement', title: annTitle.trim(), body: annBody.trim(), tone: annTone }],
        `Added announcement "${annTitle.trim() || annBody.trim()}".`,
      );
      setAnnTitle('');
      setAnnBody('');
    } else if (addKind === 'card') {
      if (!cardTitle.trim() && !cardBody.trim()) return;
      onApplyActions(
        [
          {
            type: 'add_custom_card',
            title: cardTitle.trim(),
            body: cardBody.trim(),
            tone: cardTone,
            ctaLabel: cardCtaLabel.trim() || undefined,
            ctaTab: cardCtaLabel.trim() ? cardCtaTab : undefined,
          },
        ],
        `Added custom card "${cardTitle.trim() || cardBody.trim()}".`,
      );
      setCardTitle('');
      setCardBody('');
      setCardCtaLabel('');
    } else if (addKind === 'mission') {
      if (!missionTitle.trim()) return;
      const pts = Math.max(5, Math.min(500, Number(missionPts) || 40));
      onApplyActions(
        [
          {
            type: 'add_challenge',
            title: missionTitle.trim(),
            body: missionDesc.trim() || undefined,
            points: pts,
            category: missionCat,
          },
        ],
        `Added mission "${missionTitle.trim()}" (+${pts} pts).`,
      );
      setMissionTitle('');
      setMissionDesc('');
    } else if (addKind === 'plant') {
      if (!plantNameEn.trim()) return;
      onApplyActions(
        [
          {
            type: 'add_guide_plant',
            nameEn: plantNameEn.trim(),
            nameAr: plantNameAr.trim() || plantNameEn.trim(),
            plantType,
            sunlight: plantSun,
            waterEveryDays: Math.max(1, Math.min(30, Number(plantWater) || 3)),
            co2PerYear: Math.max(0.1, Math.min(200, Number(plantCo2) || 4.5)),
            whyItHelps: plantWhy.trim() || undefined,
          },
        ],
        `Added "${plantNameEn.trim()}" to Plant Guide.`,
      );
      setPlantNameEn('');
      setPlantNameAr('');
      setPlantWhy('');
    }
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedJson);
      setCopiedJson(true);
      onNotify('Copied edits JSON to clipboard.');
      window.setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      setShowExportBox(true);
      onNotify('Select and copy the JSON below.');
    }
  };

  const hiddenDefaultChallenges = DEFAULT_CHALLENGES.filter((c) =>
    edits.hiddenChallengeIds.includes(c.id),
  );
  const hiddenDefaultPlants = GUIDE_PLANTS.filter((p) =>
    edits.hiddenGuidePlantIds.includes(p.id),
  );

  return (
    <>
      {/* PIN Modal (strictly zero passcode hints) */}
      {pinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs sp-fade"
          onClick={() => setPinModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Owner Edit Mode"
        >
          <div
            className="w-full max-w-sm rounded-2xl sp-card p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--sp-accent-soft)] text-[var(--sp-accent)] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold leading-tight">Owner Edit Mode</h2>
                  <p className="text-xs sp-muted mt-0.5">Enter Owner Passcode to continue</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg sp-btn-secondary flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-3">
              <div>
                <label htmlFor="owner-pin-input" className="block text-xs font-semibold sp-muted mb-1.5">
                  Owner Passcode
                </label>
                <input
                  id="owner-pin-input"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (pinError) setPinError('');
                  }}
                  placeholder="••••"
                  className="sp-input w-full rounded-xl px-3.5 py-2.5 text-base tracking-[0.25em] font-mono-num"
                />
              </div>

              {pinError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {pinError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="sp-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={verifying}
                  className="sp-btn-primary rounded-xl px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {verifying ? 'Checking…' : 'Unlock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slim Top Banner (Only Visible When Unlocked) */}
      {unlocked && (
        <div
          role="region"
          aria-label="Owner Edit Mode Active"
          className="fixed top-0 inset-x-0 z-40 h-10 bg-slate-900 dark:bg-slate-950 text-white border-b border-white/10 shadow-md flex items-center justify-between px-3 sm:px-5 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="font-bold truncate">Owner Edit Mode Active</span>
            {changesCount > 0 && (
              <span className="hidden sm:inline font-mono-num text-[11px] text-white/70">
                · {changesCount} saved
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {undoCount > 0 && (
              <button
                type="button"
                onClick={onUndo}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(!drawerOpen)}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {drawerOpen ? 'Hide Drawer' : 'Edit Drawer'}
            </button>
            <button
              type="button"
              onClick={onLock}
              className="px-2.5 py-1 rounded-lg bg-rose-500/90 hover:bg-rose-500 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock & Exit</span>
              <span className="sm:hidden">Lock</span>
            </button>
          </div>
        </div>
      )}

      {/* Slide-Over Live Owner Edit Drawer (Only When Unlocked & Open) */}
      {unlocked && drawerOpen && (
        <aside
          aria-label="Owner Edit Drawer"
          className={`fixed top-10 bottom-0 ${
            isAr ? 'left-0 border-r' : 'right-0 border-l'
          } z-40 w-full max-w-[420px] bg-[var(--sp-surface)] border-[var(--sp-border)] shadow-2xl flex flex-col sp-fade`}
        >
          {/* Drawer Header */}
          <div className="px-4 py-3 border-b sp-border flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold tracking-tight truncate">Live Owner Editor</h2>
              <p className="text-[11px] sp-muted">
                {geminiEnabled ? 'AI + Offline parser ready' : 'Offline parser ready'} · Auto-saved locally
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close drawer"
              className="w-8 h-8 rounded-lg sp-btn-secondary flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Tabs */}
          <div className="grid grid-cols-6 gap-1 p-2 border-b sp-border bg-[var(--sp-surface-soft)] shrink-0">
            {(
              [
                { id: 'command', label: 'AI', Icon: Sparkles },
                { id: 'add', label: 'Add', Icon: Plus },
                { id: 'text', label: 'Text', Icon: Type },
                { id: 'theme', label: 'Theme', Icon: Palette },
                { id: 'items', label: 'Items', Icon: Eye },
                { id: 'pin', label: 'PIN', Icon: KeyRound },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = drawerTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDrawerTab(id)}
                  className={`py-1.5 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    active ? 'sp-btn-primary shadow-xs' : 'sp-muted hover:text-[var(--sp-ink)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* COMMAND TAB */}
            {drawerTab === 'command' && (
              <div className="space-y-4">
                <div>
                  <label htmlFor="owner-cmd-box" className="block text-xs font-bold mb-1.5">
                    Type an edit command
                  </label>
                  <textarea
                    id="owner-cmd-box"
                    rows={3}
                    value={commandInput}
                    onChange={(e) => setCommandInput(e.target.value)}
                    placeholder="e.g. Add announcement Tree Planting Day - Meet Saturday 9 AM"
                    className="sp-input w-full rounded-xl p-3 text-xs leading-relaxed resize-none"
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        if (geminiEnabled) void handleRunAiCommand();
                        else runOfflineCommand(commandInput);
                      }
                    }}
                  />
                  <div className="flex flex-wrap gap-2 mt-2">
                    <button
                      type="button"
                      disabled={runningAi || !commandInput.trim()}
                      onClick={() => void handleRunAiCommand()}
                      className="sp-btn-primary flex-1 rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {runningAi ? 'Running…' : 'Run with AI'}
                    </button>
                    <button
                      type="button"
                      disabled={!commandInput.trim()}
                      onClick={() => runOfflineCommand(commandInput)}
                      className="sp-btn-secondary rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Run Offline
                    </button>
                  </div>
                </div>

                {commandStatus && (
                  <div
                    role="status"
                    className={`rounded-xl p-3 text-xs border leading-relaxed ${
                      commandStatus.tone === 'ok'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                        : commandStatus.tone === 'warn'
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                          : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
                    }`}
                  >
                    {commandStatus.text}
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-[11px] font-bold sp-muted uppercase tracking-wide">
                    Quick command ideas
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {SAMPLE_COMMANDS.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => setCommandInput(cmd)}
                        className="text-start sp-soft hover:border-[var(--sp-accent)] border sp-border rounded-xl px-3 py-2 text-xs transition-colors cursor-pointer"
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* QUICK ADD TAB */}
            {drawerTab === 'add' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['announcement', 'Announcement'],
                      ['card', 'Custom Card'],
                      ['mission', 'Challenge'],
                      ['plant', 'Guide Plant'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setAddKind(k)}
                      className={`rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                        addKind === k ? 'sp-btn-primary' : 'sp-btn-secondary'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleQuickAddSubmit} className="space-y-3">
                  {addKind === 'announcement' && (
                    <>
                      <input
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                        placeholder="Announcement title"
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                      />
                      <textarea
                        rows={2}
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                        placeholder="Short message"
                        value={annBody}
                        onChange={(e) => setAnnBody(e.target.value)}
                      />
                      <select
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                        value={annTone}
                        onChange={(e) => setAnnTone(e.target.value as typeof annTone)}
                      >
                        <option value="emerald">Green banner</option>
                        <option value="amber">Amber highlight</option>
                        <option value="sky">Sky blue info</option>
                        <option value="rose">Rose urgent</option>
                      </select>
                    </>
                  )}

                  {addKind === 'card' && (
                    <>
                      <input
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                        placeholder="Card title"
                        value={cardTitle}
                        onChange={(e) => setCardTitle(e.target.value)}
                      />
                      <textarea
                        rows={2}
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                        placeholder="Card description"
                        value={cardBody}
                        onChange={(e) => setCardBody(e.target.value)}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                          placeholder="Optional button label"
                          value={cardCtaLabel}
                          onChange={(e) => setCardCtaLabel(e.target.value)}
                        />
                        <select
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                          value={cardCtaTab}
                          onChange={(e) => setCardCtaTab(e.target.value as TabId)}
                        >
                          <option value="dashboard">Go: Dashboard</option>
                          <option value="garden">Go: My Garden</option>
                          <option value="guide">Go: Plant Guide</option>
                          <option value="map">Go: Green Map</option>
                          <option value="challenges">Go: Challenges</option>
                        </select>
                      </div>
                      <select
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                        value={cardTone}
                        onChange={(e) => setCardTone(e.target.value as typeof cardTone)}
                      >
                        <option value="emerald">Green card</option>
                        <option value="amber">Amber card</option>
                        <option value="sky">Sky card</option>
                        <option value="rose">Rose card</option>
                      </select>
                    </>
                  )}

                  {addKind === 'mission' && (
                    <>
                      <input
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                        placeholder="Challenge title"
                        value={missionTitle}
                        onChange={(e) => setMissionTitle(e.target.value)}
                      />
                      <textarea
                        rows={2}
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                        placeholder="Short description"
                        value={missionDesc}
                        onChange={(e) => setMissionDesc(e.target.value)}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={5}
                          max={500}
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs font-mono-num"
                          placeholder="Points"
                          value={missionPts}
                          onChange={(e) => setMissionPts(e.target.value)}
                        />
                        <select
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                          value={missionCat}
                          onChange={(e) =>
                            setMissionCat(e.target.value as ChallengeMission['category'])
                          }
                        >
                          <option value="Community">Community</option>
                          <option value="Water">Water</option>
                          <option value="Shade">Shade</option>
                          <option value="Pollinators">Pollinators</option>
                        </select>
                      </div>
                    </>
                  )}

                  {addKind === 'plant' && (
                    <>
                      <input
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                        placeholder="Plant name (English)"
                        value={plantNameEn}
                        onChange={(e) => setPlantNameEn(e.target.value)}
                      />
                      <input
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                        placeholder="Plant name (Arabic, optional)"
                        value={plantNameAr}
                        onChange={(e) => setPlantNameAr(e.target.value)}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                          value={plantType}
                          onChange={(e) => setPlantType(e.target.value as PlantType)}
                        >
                          <option value="Balcony Plant">Balcony Plant</option>
                          <option value="Shade Tree">Shade Tree</option>
                          <option value="Herb">Herb</option>
                          <option value="Vegetable">Vegetable</option>
                          <option value="Flower">Flower</option>
                        </select>
                        <select
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                          value={plantSun}
                          onChange={(e) => setPlantSun(e.target.value as GuideSunlight)}
                        >
                          <option value="Full Sun">Full Sun</option>
                          <option value="Partial Shade">Partial Shade</option>
                          <option value="Low Light">Low Light</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={1}
                          max={30}
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs font-mono-num"
                          placeholder="Water every N days"
                          value={plantWater}
                          onChange={(e) => setPlantWater(e.target.value)}
                        />
                        <input
                          type="number"
                          step="0.1"
                          min={0.1}
                          max={200}
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs font-mono-num"
                          placeholder="CO2 kg/yr"
                          value={plantCo2}
                          onChange={(e) => setPlantCo2(e.target.value)}
                        />
                      </div>
                      <textarea
                        rows={2}
                        className="sp-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                        placeholder="Why it helps (optional)"
                        value={plantWhy}
                        onChange={(e) => setPlantWhy(e.target.value)}
                      />
                    </>
                  )}

                  <button
                    type="submit"
                    className="sp-btn-primary w-full rounded-xl px-4 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add to App
                  </button>
                </form>
              </div>
            )}

            {/* INLINE TEXT TAB */}
            {drawerTab === 'text' && (
              <div className="space-y-4">
                <p className="text-xs sp-muted">
                  Edit titles, descriptions, or button labels live. Leave blank to use the default text.
                </p>
                {EDITABLE_TEXT_FIELDS.map((field) => {
                  const val = edits.textOverrides[field.key] ?? '';
                  return (
                    <div key={field.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`owner-field-${field.key}`}
                          className="text-xs font-bold"
                        >
                          {field.labelEn}{' '}
                          <span className="font-normal sp-muted">({field.group})</span>
                        </label>
                        {val && (
                          <button
                            type="button"
                            onClick={() =>
                              onApplyActions(
                                [{ type: 'set_text', key: field.key, value: '' }],
                                `Reset ${field.labelEn} to default.`,
                              )
                            }
                            className="text-[11px] font-semibold sp-muted hover:text-rose-600 cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      {field.multiline ? (
                        <textarea
                          id={`owner-field-${field.key}`}
                          rows={2}
                          value={val}
                          onChange={(e) =>
                            onApplyActions(
                              [{ type: 'set_text', key: field.key, value: e.target.value }],
                              '',
                            )
                          }
                          placeholder="Using default text"
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                        />
                      ) : (
                        <input
                          id={`owner-field-${field.key}`}
                          type="text"
                          value={val}
                          onChange={(e) =>
                            onApplyActions(
                              [{ type: 'set_text', key: field.key, value: e.target.value }],
                              '',
                            )
                          }
                          placeholder="Using default text"
                          className="sp-input w-full rounded-xl px-3 py-2 text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* THEME & SECTIONS TAB */}
            {drawerTab === 'theme' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-bold">Accent Color</p>
                  <div className="grid grid-cols-2 gap-2">
                    {ACCENT_PRESETS.map((preset) => {
                      const active = edits.accent === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            onApplyActions(
                              [{ type: 'set_accent', accent: preset.id }],
                              `Switched accent to ${preset.labelEn}.`,
                            )
                          }
                          className={`rounded-xl px-3 py-2.5 border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-soft)]'
                              : 'sp-border bg-[var(--sp-surface)] hover:bg-[var(--sp-surface-soft)]'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: preset.swatch }}
                          />
                          <span className="flex-1 text-start">{preset.labelEn}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[var(--sp-accent)]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold">Show / Hide Sections</p>
                  <div className="space-y-1.5">
                    {OWNER_SECTIONS.map((sec) => {
                      const hidden = Boolean(edits.hiddenSections[sec.key]);
                      return (
                        <div
                          key={sec.key}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl sp-soft border sp-border text-xs"
                        >
                          <span className={`font-semibold ${hidden ? 'line-through sp-muted' : ''}`}>
                            {sec.labelEn}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onApplyActions(
                                [
                                  {
                                    type: 'set_section_visibility',
                                    section: sec.key,
                                    hidden: !hidden,
                                  },
                                ],
                                `${hidden ? 'Shown' : 'Hidden'} ${sec.labelEn}.`,
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer ${
                              hidden ? 'sp-btn-secondary' : 'sp-btn-primary'
                            }`}
                          >
                            {hidden ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Hidden
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Visible
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ITEMS MANAGER TAB */}
            {drawerTab === 'items' && (
              <div className="space-y-5 text-xs">
                {/* Announcements */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-bold inline-flex items-center gap-1.5">
                      <Megaphone className="w-3.5 h-3.5" />
                      Announcements ({edits.announcements.length})
                    </p>
                    {edits.announcements.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onApplyActions(
                            [{ type: 'clear_announcements' }],
                            'Cleared all announcements.',
                          )
                        }
                        className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                  {edits.announcements.length === 0 ? (
                    <p className="sp-muted text-[11px]">No announcements added yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {edits.announcements.map((a) => (
                        <div
                          key={a.id}
                          className="p-2.5 rounded-xl sp-soft border sp-border flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-bold truncate">{a.title}</p>
                            <p className="sp-muted text-[11px] line-clamp-2">{a.body}</p>
                          </div>
                          <button
                            type="button"
                            aria-label="Delete announcement"
                            onClick={() =>
                              onApplyActions(
                                [{ type: 'remove_announcement', id: a.id }],
                                'Removed announcement.',
                              )
                            }
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Custom Cards */}
                <div className="space-y-2">
                  <p className="font-bold">Custom Cards ({edits.customCards.length})</p>
                  {edits.customCards.length === 0 ? (
                    <p className="sp-muted text-[11px]">No custom dashboard cards yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {edits.customCards.map((c) => (
                        <div
                          key={c.id}
                          className="p-2.5 rounded-xl sp-soft border sp-border flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-bold truncate">{c.title}</p>
                            <p className="sp-muted text-[11px] line-clamp-2">{c.body}</p>
                          </div>
                          <button
                            type="button"
                            aria-label="Delete card"
                            onClick={() =>
                              onApplyActions(
                                [{ type: 'remove_custom_card', id: c.id }],
                                'Removed custom card.',
                              )
                            }
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Added / Hidden Challenges */}
                <div className="space-y-2">
                  <p className="font-bold">
                    Custom Challenges ({edits.addedChallenges.length})
                  </p>
                  {edits.addedChallenges.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-xl sp-soft border sp-border flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold truncate">{c.titleEn}</span>
                      <button
                        type="button"
                        aria-label="Delete challenge"
                        onClick={() =>
                          onApplyActions(
                            [{ type: 'remove_challenge', id: c.id }],
                            'Removed challenge.',
                          )
                        }
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {hiddenDefaultChallenges.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="sp-muted text-[11px] font-semibold">Hidden default challenges</p>
                      {hiddenDefaultChallenges.map((c) => (
                        <div
                          key={c.id}
                          className="p-2 rounded-xl border sp-border flex items-center justify-between gap-2"
                        >
                          <span className="sp-muted line-through truncate">{c.titleEn}</span>
                          <button
                            type="button"
                            onClick={() => onRestoreChallenge(c.id)}
                            className="px-2 py-1 rounded-lg sp-btn-secondary font-semibold cursor-pointer"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Added / Hidden Guide Plants */}
                <div className="space-y-2">
                  <p className="font-bold">
                    Custom Guide Plants ({edits.addedGuidePlants.length})
                  </p>
                  {edits.addedGuidePlants.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl sp-soft border sp-border flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold truncate">{p.nameEn}</span>
                      <button
                        type="button"
                        aria-label="Delete guide plant"
                        onClick={() =>
                          onApplyActions(
                            [{ type: 'remove_guide_plant', id: p.id }],
                            'Removed guide plant.',
                          )
                        }
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {hiddenDefaultPlants.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="sp-muted text-[11px] font-semibold">Hidden default guide plants</p>
                      {hiddenDefaultPlants.map((p) => (
                        <div
                          key={p.id}
                          className="p-2 rounded-xl border sp-border flex items-center justify-between gap-2"
                        >
                          <span className="sp-muted line-through truncate">{p.nameEn}</span>
                          <button
                            type="button"
                            onClick={() => onRestorePlant(p.id)}
                            className="px-2 py-1 rounded-lg sp-btn-secondary font-semibold cursor-pointer"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* CHANGE PASSCODE (PIN) TAB */}
            {drawerTab === 'pin' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-xs font-bold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[var(--sp-accent)]" />
                    Change Owner Passcode
                  </h3>
                  <p className="text-[11px] sp-muted leading-relaxed">
                    Update your passcode anytime. It is stored securely as a salted hash on the server — never in browser storage — and changing it signs out any other open owner sessions.
                  </p>
                </div>

                <form onSubmit={handleChangePinSubmit} className="space-y-3">
                  <div>
                    <label htmlFor="owner-current-pin" className="block text-xs font-semibold sp-muted mb-1">
                      Current Passcode
                    </label>
                    <input
                      id="owner-current-pin"
                      type="password"
                      autoComplete="current-password"
                      value={currentPinInput}
                      onChange={(e) => {
                        setCurrentPinInput(e.target.value);
                        if (pinChangeStatus) setPinChangeStatus(null);
                      }}
                      placeholder="••••"
                      className="sp-input w-full rounded-xl px-3 py-2 text-sm font-mono-num"
                    />
                  </div>

                  <div>
                    <label htmlFor="owner-new-pin" className="block text-xs font-semibold sp-muted mb-1">
                      New Passcode (4–64 characters)
                    </label>
                    <input
                      id="owner-new-pin"
                      type="password"
                      autoComplete="new-password"
                      value={newPinInput}
                      onChange={(e) => {
                        setNewPinInput(e.target.value);
                        if (pinChangeStatus) setPinChangeStatus(null);
                      }}
                      placeholder="Enter new passcode"
                      className="sp-input w-full rounded-xl px-3 py-2 text-sm font-mono-num"
                    />
                  </div>

                  <div>
                    <label htmlFor="owner-confirm-pin" className="block text-xs font-semibold sp-muted mb-1">
                      Confirm New Passcode
                    </label>
                    <input
                      id="owner-confirm-pin"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPinInput}
                      onChange={(e) => {
                        setConfirmPinInput(e.target.value);
                        if (pinChangeStatus) setPinChangeStatus(null);
                      }}
                      placeholder="Repeat new passcode"
                      className="sp-input w-full rounded-xl px-3 py-2 text-sm font-mono-num"
                    />
                  </div>

                  {pinChangeStatus && (
                    <div
                      role="status"
                      className={`rounded-xl p-2.5 text-xs border leading-relaxed ${
                        pinChangeStatus.tone === 'ok'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                          : pinChangeStatus.tone === 'warn'
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
                      }`}
                    >
                      {pinChangeStatus.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={updatingPin}
                    className="sp-btn-primary w-full rounded-xl px-4 py-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {updatingPin ? 'Saving…' : 'Save New Passcode'}
                  </button>
                </form>

                {hasCustomPin && (
                  <div className="pt-3 border-t sp-border space-y-2">
                    <p className="text-[11px] sp-muted">
                      A custom passcode is currently active. Enter your current passcode above if you want to revert to the server default.
                    </p>
                    {!confirmResetPin ? (
                      <button
                        type="button"
                        disabled={updatingPin}
                        onClick={() => setConfirmResetPin(true)}
                        className="sp-btn-secondary w-full rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset to Server Default
                      </button>
                    ) : (
                      <div className="rounded-xl p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2">
                        <p className="text-[11px] font-bold text-amber-950 dark:text-amber-100">
                          Revert passcode back to the server default?
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={updatingPin}
                            onClick={() => void handleResetPinToDefault()}
                            className="flex-1 rounded-lg px-2.5 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer"
                          >
                            Yes, Revert
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmResetPin(false)}
                            className="sp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Export JSON Inline Box */}
            {showExportBox && (
              <div className="space-y-2 pt-3 border-t sp-border">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold">Export Changes JSON</p>
                  <button
                    type="button"
                    onClick={() => setShowExportBox(false)}
                    className="text-[11px] sp-muted hover:underline cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={6}
                  value={exportedJson}
                  onFocus={(e) => e.currentTarget.select()}
                  className="sp-input w-full rounded-xl p-2.5 text-[11px] font-mono-num"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyExport()}
                    className="sp-btn-primary flex-1 rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedJson ? 'Copied!' : 'Copy JSON'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadOwnerEditsJson(edits)}
                    className="sp-btn-secondary rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Safety Footer */}
          <div className="p-3 border-t sp-border bg-[var(--sp-surface-soft)] space-y-2 shrink-0">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={undoCount === 0}
                onClick={onUndo}
                className="sp-btn-secondary rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo Last Change
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExportBox(true);
                  void handleCopyExport();
                }}
                className="sp-btn-secondary rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Export Changes JSON
              </button>
            </div>

            {!confirmReset ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={changesCount === 0}
                  onClick={() => setConfirmReset(true)}
                  className="sp-btn-secondary rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset to Original
                </button>
                <button
                  type="button"
                  onClick={onLock}
                  className="rounded-xl px-3 py-2 text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Lock & Exit Edit Mode
                </button>
              </div>
            ) : (
              <div className="rounded-xl p-2.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 space-y-2">
                <p className="text-[11px] font-bold text-rose-900 dark:text-rose-100">
                  Reset all owner edits back to the original published look?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onReset();
                      setConfirmReset(false);
                    }}
                    className="flex-1 rounded-lg px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Yes, Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="sp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
};
