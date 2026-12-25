import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { Language, SproutStore } from '../types';
import { getSproutCopy } from '../data/sproutI18n';
import { computeImpactEstimates } from '../lib/sproutStorage';

interface ShareImpactModalProps {
  open: boolean;
  onClose: () => void;
  store: SproutStore;
  language: Language;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const ShareImpactModal: React.FC<ShareImpactModalProps> = ({
  open,
  onClose,
  store,
  language,
}) => {
  const copy = getSproutCopy(language).share;
  const brand = getSproutCopy(language).brand;
  const isAr = language === 'ar';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);

  const estimates = computeImpactEstimates(store);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 960;
    canvas.width = size;
    canvas.height = size;

    const render = () => {
      const font = isAr ? 'Cairo, "Public Sans", sans-serif' : 'Manrope, "Public Sans", sans-serif';
      const mono = isAr ? 'Cairo, sans-serif' : '"IBM Plex Mono", monospace';
      const startX = isAr ? size - 72 : 72;
      const align: CanvasTextAlign = isAr ? 'right' : 'left';
      const oppX = isAr ? 72 : size - 72;
      const oppAlign: CanvasTextAlign = isAr ? 'left' : 'right';

      ctx.direction = isAr ? 'rtl' : 'ltr';
      ctx.fillStyle = '#0e3b25';
      ctx.fillRect(0, 0, size, size);

      ctx.fillStyle = '#155033';
      ctx.beginPath();
      ctx.arc(isAr ? 120 : size - 120, 120, 260, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, 40, 40, size - 80, size - 80, 28);
      ctx.stroke();

      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#86efac';
      ctx.font = `800 32px ${font}`;
      ctx.fillText(brand, startX, 82);

      const dateStr = new Date().toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
      ctx.textAlign = oppAlign;
      ctx.fillStyle = '#b9dec8';
      ctx.font = `500 22px ${mono}`;
      ctx.fillText(dateStr, oppX, 88);

      ctx.textAlign = align;
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 52px ${font}`;
      ctx.fillText(copy.cardHeadline, startX, 152);

      const cards = [
        { label: copy.plants, value: String(store.plants.length) },
        { label: copy.co2, value: `${estimates.totalCo2Kg} kg` },
        { label: copy.spots, value: `${estimates.plantedSpotsCount} / ${estimates.reportedTotalCount}` },
        { label: copy.points, value: String(store.points) },
      ];

      const gap = 24;
      const boxW = (size - 144 - gap) / 2;
      const boxH = 190;

      cards.forEach((c, i) => {
        const row = Math.floor(i / 2);
        const rawCol = i % 2;
        const col = isAr ? 1 - rawCol : rawCol;
        const bx = 72 + col * (boxW + gap);
        const by = 278 + row * (boxH + gap);

        ctx.fillStyle = '#12462d';
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, bx, by, boxW, boxH, 20);
        ctx.fill();
        ctx.stroke();

        const tx = isAr ? bx + boxW - 30 : bx + 30;
        ctx.textAlign = align;
        ctx.fillStyle = '#b9dec8';
        ctx.font = `600 24px ${font}`;
        ctx.fillText(c.label, tx, by + 32);

        ctx.fillStyle = i === 1 ? '#86efac' : '#ffffff';
        ctx.font = `800 52px ${mono}`;
        ctx.fillText(c.value, tx, by + 84);
      });

      ctx.textAlign = align;
      ctx.fillStyle = '#dcfce7';
      ctx.font = `600 26px ${font}`;
      ctx.fillText(
        isAr
          ? `تبريد تقديري: -${estimates.estimatedCoolingC}°C · نباتات الملقحات والظل: ${estimates.activeBenefitPlantsCount}`
          : `Estimated cooling: -${estimates.estimatedCoolingC}°C · Pollinator & shade plants: ${estimates.activeBenefitPlantsCount}`,
        startX,
        740,
      );

      ctx.fillStyle = '#a7d3b8';
      ctx.font = `500 22px ${mono}`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(
        isAr ? 'Planet Savers · سجل التشجير الحضري' : 'Planet Savers · Urban Greening Impact Log',
        startX,
        size - 72,
      );
    };

    render();
    if (document.fonts?.ready) {
      void document.fonts.ready.then(render);
    }
  }, [open, store, language, brand, copy, isAr, estimates]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `planet-savers-impact-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  const handleCopy = async () => {
    const summary = isAr
      ? `${brand} — ${copy.cardHeadline}\n- ${copy.plants}: ${store.plants.length}\n- ${copy.co2}: ${estimates.totalCo2Kg} kg\n- ${copy.spots}: ${estimates.plantedSpotsCount}/${estimates.reportedTotalCount}\n- ${copy.points}: ${store.points}`
      : `${brand} — ${copy.cardHeadline}\n- ${copy.plants}: ${store.plants.length}\n- ${copy.co2}: ${estimates.totalCo2Kg} kg\n- ${copy.spots}: ${estimates.plantedSpotsCount}/${estimates.reportedTotalCount}\n- ${copy.points}: ${store.points}`;
    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = summary;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg sp-card rounded-2xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto sp-fade">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight">{copy.title}</h2>
            <p className="text-sm sp-muted mt-0.5">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="sp-btn-secondary rounded-xl p-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl overflow-hidden border sp-border aspect-square w-full bg-[#0e3b25]">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="sp-btn-primary rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer flex-1 justify-center"
          >
            <Download className="w-4 h-4" />
            {copy.downloadBtn}
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="sp-btn-secondary rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? copy.copied : copy.copyBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
