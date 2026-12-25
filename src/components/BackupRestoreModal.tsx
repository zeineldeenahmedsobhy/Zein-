import React, { useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { Language, SproutStore } from '../types';
import { getSproutCopy } from '../data/sproutI18n';
import { exportGardenBackupJson, parseGardenBackupJson } from '../lib/sproutStorage';

interface BackupRestoreModalProps {
  open: boolean;
  onClose: () => void;
  store: SproutStore;
  language: Language;
  onRestore: (next: SproutStore) => void;
  onNotify: (msg: string) => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  open,
  onClose,
  store,
  language,
  onRestore,
  onNotify,
}) => {
  const copy = getSproutCopy(language).backup;
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleExport = () => {
    exportGardenBackupJson(store);
    onNotify(copy.exportedToast);
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onerror = () => setError(copy.invalidFile);
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const restored = parseGardenBackupJson(text, store);
        onRestore(restored);
        onNotify(copy.restoredToast);
        onClose();
      } catch {
        setError(copy.invalidFile);
      } finally {
        if (fileRef.current) fileRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setError(null);
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md sp-card rounded-2xl p-5 sm:p-6 space-y-5 sp-fade">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight">{copy.title}</h2>
            <p className="text-sm sp-muted mt-1 leading-relaxed">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setError(null);
              onClose();
            }}
            aria-label={copy.close}
            className="sp-btn-secondary rounded-xl p-2 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="sp-soft rounded-xl p-3.5 text-sm font-mono-num flex flex-wrap items-center justify-between gap-2 border sp-border">
          <span className="text-xs sp-muted font-sans font-semibold">{copy.countsPreview}</span>
          <span className="text-xs font-semibold">
            {store.plants.length} {copy.plantsCount} · {store.spots.length} {copy.spotsCount} ·{' '}
            {store.completedChallengeIds.length} {copy.challengesCount}
          </span>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={handleExport}
              className="sp-btn-primary w-full rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {copy.exportBtn}
            </button>
            <p className="text-xs sp-muted">{copy.exportDesc}</p>
          </div>

          <div className="pt-3 border-t sp-border space-y-1.5">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => handleImportFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="sp-btn-secondary w-full rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {copy.importBtn}
            </button>
            <p className="text-xs sp-muted">{copy.importDesc}</p>
          </div>

          {error && (
            <p className="text-sm font-medium text-red-700 dark:text-red-400">{error}</p>
          )}
        </div>
      </div>
    </div>
  );
};
