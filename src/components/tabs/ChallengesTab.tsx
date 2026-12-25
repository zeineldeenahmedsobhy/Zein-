import React, { useMemo } from 'react';
import { Check, Droplets, Flower2, Pencil, RotateCcw, Trash2, TreeDeciduous, Users } from 'lucide-react';
import { ChallengeMission, Language } from '../../types';
import { DEFAULT_CHALLENGES } from '../../data/sproutData';
import { getSproutCopy } from '../../data/sproutI18n';
import { EditableTextKey, getTextOverride, OwnerEditsState } from '../../lib/ownerEdits';

interface ChallengesTabProps {
  language: Language;
  completedIds: string[];
  onToggleChallenge: (mission: ChallengeMission) => void;
  ownerEdits?: OwnerEditsState;
  ownerMode?: boolean;
  onQuickEditText?: (key: EditableTextKey) => void;
  onRemoveChallenge?: (id: string) => void;
}

const CAT_ICON: Record<ChallengeMission['category'], typeof Droplets> = {
  Water: Droplets,
  Shade: TreeDeciduous,
  Pollinators: Flower2,
  Community: Users,
};

export const ChallengesTab: React.FC<ChallengesTabProps> = ({
  language,
  completedIds,
  onToggleChallenge,
  ownerEdits,
  ownerMode = false,
  onQuickEditText,
  onRemoveChallenge,
}) => {
  const copy = getSproutCopy(language).challenges;
  const isAr = language === 'ar';

  const missions = useMemo(() => {
    const added = ownerEdits?.addedChallenges || [];
    const hidden = new Set(ownerEdits?.hiddenChallengeIds || []);
    return [...added, ...DEFAULT_CHALLENGES.filter((m) => !hidden.has(m.id))];
  }, [ownerEdits]);

  const title = ownerEdits ? getTextOverride(ownerEdits, 'challenges.title', copy.title) : copy.title;
  const subtitle = ownerEdits
    ? getTextOverride(ownerEdits, 'challenges.subtitle', copy.subtitle)
    : copy.subtitle;

  const completedCount = missions.filter((m) => completedIds.includes(m.id)).length;
  const pct = missions.length > 0 ? Math.round((completedCount / missions.length) * 100) : 0;

  return (
    <div className="space-y-6 sp-fade">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight inline-flex items-center gap-2">
            <span>{title}</span>
            {ownerMode && onQuickEditText && (
              <button
                type="button"
                aria-label="Edit challenges heading"
                onClick={() => onQuickEditText('challenges.title')}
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
                aria-label="Edit challenges subtitle"
                onClick={() => onQuickEditText('challenges.subtitle')}
                className="w-5 h-5 rounded-md sp-btn-secondary inline-flex items-center justify-center cursor-pointer"
              >
                <Pencil className="w-2.5 h-2.5" />
              </button>
            )}
          </p>
        </div>
        <div className="text-sm font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
          {completedCount} / {missions.length} {copy.completedLabel} ({pct}%)
        </div>
      </div>

      <div className="h-2.5 w-full rounded-full sp-soft border sp-border overflow-hidden">
        <div
          className="h-full bg-[var(--sp-accent)] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {missions.length === 0 ? (
        <div className="sp-card rounded-2xl p-8 text-center text-sm sp-muted">
          {isAr ? 'لا توجد تحديات حالياً.' : 'No challenges are currently visible.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {missions.map((mission) => {
            const done = completedIds.includes(mission.id);
            const Icon = CAT_ICON[mission.category];
            return (
              <article
                key={mission.id}
                className={`sp-card rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  done ? 'opacity-85' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-[var(--sp-accent)] text-white'
                        : 'bg-[var(--sp-accent-soft)] text-[var(--sp-accent)]'
                    }`}
                  >
                    {done ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className={`text-base font-bold leading-snug ${done ? 'line-through sp-muted' : ''}`}>
                        {isAr ? mission.titleAr : mission.titleEn}
                      </h2>
                      {ownerMode && onRemoveChallenge && (
                        <button
                          type="button"
                          aria-label="Hide or delete challenge"
                          onClick={() => onRemoveChallenge(mission.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs sp-muted mt-1 leading-relaxed">
                      {isAr ? mission.descAr : mission.descEn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t sp-border">
                  <span className="text-xs font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                    +{mission.points} {copy.pointsUnit}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleChallenge(mission)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      done ? 'sp-btn-secondary' : 'sp-btn-primary'
                    }`}
                  >
                    {done ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        {copy.undoBtn}
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        {copy.completeBtn}
                      </>
                    )}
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
