import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, BookOpen, Loader2, Palette, Image as ImageIcon } from 'lucide-react';
import {
  QiraatPageNotes,
  fetchQiraatPageNotes,
  getMushafPageImageCandidates,
} from '../lib/quranCatalog';
import { TajweedLegendBar } from './TajweedLegendBar';

interface MushafPagesViewerProps {
  qiraatId: string;
  qiraatName: string;
  pageNumber: number;
  isTajweed: boolean;
  onToggleTajweed: () => void;
  onOpenFullGuide: () => void;
  onPageChange: (page: number) => void;
}

export const MushafPagesViewer: React.FC<MushafPagesViewerProps> = ({
  qiraatId,
  qiraatName,
  pageNumber,
  isTajweed,
  onToggleTajweed,
  onOpenFullGuide,
  onPageChange,
}) => {
  const [imgLoading, setImgLoading] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [pageInput, setPageInput] = useState(String(pageNumber));

  const candidates = getMushafPageImageCandidates(qiraatId, pageNumber, isTajweed);
  const imageUrl = candidates.urls[candidateIndex] || null;

  useEffect(() => {
    setPageInput(String(pageNumber));
    setCandidateIndex(0);
    setImgLoading(true);
    setImgError(false);
  }, [pageNumber, qiraatId, isTajweed]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' && pageNumber < 604) {
        e.preventDefault();
        onPageChange(pageNumber + 1);
      } else if (e.key === 'ArrowRight' && pageNumber > 1) {
        e.preventDefault();
        onPageChange(pageNumber - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pageNumber, onPageChange]);

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(pageInput, 10);
    if (Number.isFinite(num)) {
      onPageChange(Math.max(1, Math.min(604, num)));
    }
  };

  const handleImageError = () => {
    if (candidateIndex + 1 < candidates.urls.length) {
      setCandidateIndex((idx) => idx + 1);
      setImgLoading(true);
      setImgError(false);
      return;
    }
    setImgLoading(false);
    setImgError(true);
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full" dir="rtl">
      {/* Switch between Plain Mushaf Pages & Colored Tajweed Mushaf Pages */}
      <div className="flex flex-wrap items-center justify-center gap-2 w-full">
        <div
          className="inline-flex rounded-xl border border-emerald-900/15 dark:border-white/[0.12] bg-[#f4f1e8] dark:bg-[#0b1412] p-1"
          role="group"
          aria-label="نوع صور المصحف"
        >
          <button
            type="button"
            onClick={() => {
              if (isTajweed) onToggleTajweed();
            }}
            aria-pressed={!isTajweed}
            className={`min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              !isTajweed
                ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016]'
                : 'text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-[#f3efe6]'
            }`}
          >
            <ImageIcon size={15} />
            <span>رسم المصحف العادي</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isTajweed) onToggleTajweed();
            }}
            aria-pressed={isTajweed}
            className={`min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              isTajweed
                ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016]'
                : 'text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-[#f3efe6]'
            }`}
          >
            <Palette size={15} />
            <span>مصحف التجويد الملوّن</span>
          </button>
        </div>
      </div>

      {isTajweed && (
        <div className="w-full max-w-[654px]">
          <TajweedLegendBar onOpenFullGuide={onOpenFullGuide} />
        </div>
      )}

      {candidates.isQiraatFallback && (
        <div className="w-full max-w-2xl rounded-xl border border-[#b68a38]/35 bg-[#c9a45c]/10 px-4 py-2 text-center text-xs sm:text-sm font-bold text-[#8a6523] dark:text-[#e6c687]">
          {candidates.isTajweedImage
            ? `تُعرض صفحات مصحف التجويد الملوّن برواية حفص حالياً مع حواشي القراءات العشر أدناه (أوقف التلوين لعرض رسم ${qiraatName}).`
            : 'صور الصفحات المطبوعة متوفرة حالياً لست روايات (حفص، ورش، قالون، شعبة، الدوري، السوسي)؛ تُعرض الآن صفحة المصحف برسم حفص مع حواشي القراءات العشر أدناه.'}
        </div>
      )}

      {/* Navigation Header */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 w-full">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
          disabled={pageNumber <= 1}
          className="min-h-[38px] inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.12] text-sm font-bold text-[#11221d] dark:text-[#f3efe6] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-[#0d8a60] transition-colors"
        >
          <ChevronRight size={18} />
          السابقة
        </button>

        <form onSubmit={handleJump} className="min-h-[38px] inline-flex items-center gap-2 bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.12] rounded-xl px-2.5 py-1">
          <span className="text-xs font-bold text-[#526860] dark:text-[#9fb1ab]">صفحة</span>
          <input
            type="number"
            min={1}
            max={604}
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            aria-label="رقم صفحة المصحف"
            className="w-14 text-center bg-transparent font-mono font-bold text-sm text-[#11221d] dark:text-[#e6c687] outline-none"
          />
          <span className="text-xs font-bold text-[#526860] dark:text-[#9fb1ab]">/ 604</span>
          <button
            type="submit"
            className="px-2.5 py-1 rounded-lg bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 text-[#0c7f57] dark:text-[#34f5a8] hover:bg-[#0d8a60]/20 dark:hover:bg-[#2bd496]/25 text-xs font-bold transition-colors cursor-pointer"
          >
            انتقال
          </button>
        </form>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(604, pageNumber + 1))}
          disabled={pageNumber >= 604}
          className="min-h-[38px] inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.12] text-sm font-bold text-[#11221d] dark:text-[#f3efe6] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-[#0d8a60] transition-colors"
        >
          التالية
          <ChevronLeft size={18} />
        </button>
      </div>

      {/* Mushaf Page Image */}
      <div className="relative w-full max-w-[654px] min-h-[420px] flex items-center justify-center rounded-2xl overflow-hidden border border-[#b68a38]/30 bg-[#fbfaf6] shadow-xl">
        {imgLoading && !imgError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#8a6523] bg-[#fbfaf6]/90 z-10">
            <Loader2 size={28} className="animate-spin" />
            <span className="text-sm font-bold">
              جارٍ تحميل صفحة {pageNumber} ({candidates.isTajweedImage ? 'مصحف التجويد الملوّن' : qiraatName})...
            </span>
          </div>
        )}
        {imgError ? (
          <div className="p-8 text-center text-sm font-bold text-[#8a6523] dark:text-[#e6c687] space-y-3">
            <p>تعذر تحميل صورة الصفحة {pageNumber}. يرجى التحقق من الاتصال أو المحاولة مجدداً.</p>
            <button
              type="button"
              onClick={() => {
                setCandidateIndex(0);
                setImgError(false);
                setImgLoading(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#0d8a60] text-white text-xs font-bold cursor-pointer hover:opacity-90"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : (
          imageUrl && (
            <img
              key={imageUrl}
              src={imageUrl}
              alt={`${candidates.isTajweedImage ? 'مصحف التجويد الملون' : `مصحف ${qiraatName}`} - صفحة ${pageNumber}`}
              loading="lazy"
              onLoad={() => setImgLoading(false)}
              onError={handleImageError}
              className="w-full h-auto block select-none"
            />
          )
        )}
      </div>
    </div>
  );
};

interface QiraatNotesPanelProps {
  pageNumber: number;
  qiraatName: string;
}

export const QiraatNotesPanel: React.FC<QiraatNotesPanelProps> = ({
  pageNumber,
  qiraatName,
}) => {
  const [notes, setNotes] = useState<QiraatPageNotes | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchQiraatPageNotes(pageNumber)
      .then((res) => {
        if (active) setNotes(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pageNumber]);

  if (loading && !notes) return null;
  if (!notes || (notes.farsh.length === 0 && notes.usul.length === 0)) return null;

  return (
    <div
      dir="rtl"
      className="w-full rounded-2xl border border-[#b68a38]/30 dark:border-[#e6c687]/25 bg-[#fbf8f0] dark:bg-[#101917] overflow-hidden shadow-sm"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-right hover:bg-[#c9a45c]/10 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#8a6523] dark:text-[#e6c687]">
          <BookOpen size={16} />
          <span>حواشي القراءات العشر — صفحة {pageNumber} ({qiraatName})</span>
        </div>
        <span className="text-xs font-bold text-[#526860] dark:text-[#9fb1ab]">
          {expanded ? 'إخفاء' : 'عرض الفرش والأصول'}
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 text-xs sm:text-sm leading-relaxed text-[#243731] dark:text-[#d9e4e0] border-t border-[#b68a38]/20">
          {notes.farsh.length > 0 && (
            <div className="pt-3 space-y-1.5">
              <div className="font-bold text-[#0c7f57] dark:text-[#34f5a8]">فرش الحروف:</div>
              {notes.farsh.map((line, i) => (
                <p key={`f-${i}`} className="pr-3 border-r-2 border-[#0d8a60]/35">{line}</p>
              ))}
            </div>
          )}
          {notes.usul.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="font-bold text-[#8a6523] dark:text-[#e6c687]">الأصول والأوجه:</div>
              {notes.usul.map((line, i) => (
                <p key={`u-${i}`} className="pr-3 border-r-2 border-[#b68a38]/40">{line}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
