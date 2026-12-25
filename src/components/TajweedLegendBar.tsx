import React, { useState } from 'react';
import { BookOpen, Eye, EyeOff, X } from 'lucide-react';
import { TAJWEED_RULES, TajweedRuleInfo } from '../services/tajweedService';
import { safeLocalStorageGet, safeLocalStorageSet } from '../lib/utils';

interface TajweedLegendBarProps {
  onOpenFullGuide: () => void;
}

export const TajweedLegendBar: React.FC<TajweedLegendBarProps> = ({ onOpenFullGuide }) => {
  const [selectedRule, setSelectedRule] = useState<TajweedRuleInfo | null>(null);
  const [isHidden, setIsHidden] = useState(() => {
    return safeLocalStorageGet('quran_hideTajweedLegend') === 'true';
  });

  const toggleHidden = (next: boolean) => {
    setIsHidden(next);
    safeLocalStorageSet('quran_hideTajweedLegend', next ? 'true' : 'false');
    if (next) setSelectedRule(null);
  };

  if (isHidden) {
    return (
      <div dir="rtl" className="mb-3 flex items-center justify-end">
        <button
          type="button"
          onClick={() => toggleHidden(false)}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-xl border border-emerald-900/12 dark:border-white/[0.08] bg-[#f4f1e8]/90 dark:bg-[#0b1412]/90 text-xs font-bold text-[#526860] dark:text-[#9fb1ab] hover:text-[#0c7f57] dark:hover:text-[#34f5a8] transition-colors cursor-pointer"
        >
          <Eye size={14} />
          <span>إظهار دليل الألوان</span>
        </button>
      </div>
    );
  }

  // Key high-frequency rules shown in the slim bar
  const compactRules = TAJWEED_RULES.slice(0, 9);

  return (
    <div
      dir="rtl"
      className="mb-5 rounded-2xl border border-emerald-900/12 dark:border-white/[0.08] bg-[#f4f1e8]/92 dark:bg-[#0b1412]/92 px-3.5 py-3 shadow-xs space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-900/8 dark:border-white/[0.06]">
        <span className="text-xs font-extrabold text-[#526860] dark:text-[#9fb1ab]">
          دليل ألوان أحكام التجويد
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenFullGuide}
            className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-extrabold text-[#0c7f57] dark:text-[#34f5a8] hover:bg-[#0d8a60]/10 dark:hover:bg-[#2bd496]/12 transition-colors cursor-pointer"
          >
            <BookOpen size={14} />
            <span>الدليل الكامل</span>
          </button>
          <button
            type="button"
            onClick={() => toggleHidden(true)}
            aria-label="إخفاء دليل الألوان"
            title="إخفاء دليل الألوان"
            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-emerald-900/10 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.05] text-xs font-bold text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-white transition-colors cursor-pointer"
          >
            <EyeOff size={14} />
            <span>إخفاء</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {compactRules.map((rule) => {
          const isSelected = selectedRule?.id === rule.id;
          const shortLabel = rule.name.split('(')[0].trim();
          return (
            <button
              key={rule.id}
              type="button"
              onClick={() => setSelectedRule(isSelected ? null : rule)}
              className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border whitespace-nowrap ${
                isSelected
                  ? 'bg-white dark:bg-[#142420] border-[#0d8a60] dark:border-[#34f5a8] text-[#11221d] dark:text-[#f3efe6] shadow-xs'
                  : 'bg-white/65 dark:bg-white/[0.04] border-emerald-900/10 dark:border-white/[0.06] text-[#11221d] dark:text-[#e8e4da] hover:bg-white dark:hover:bg-white/[0.08]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: rule.colorHex }}
              />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </div>

      {selectedRule && (
        <div className="mt-2.5 pt-2.5 border-t border-emerald-900/10 dark:border-white/[0.08] flex items-start justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: selectedRule.colorHex }}
              />
              <span className="font-extrabold text-[#11221d] dark:text-[#e6c687]">
                {selectedRule.name}
              </span>
              <span className="font-quran text-base px-2 py-0.5 rounded-md bg-white/80 dark:bg-black/30">
                <span className={selectedRule.class}>{selectedRule.example}</span>
              </span>
            </div>
            <p className="text-[#526860] dark:text-[#9fb1ab] leading-relaxed font-medium">
              {selectedRule.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedRule(null)}
            aria-label="إغلاق شرح الحكم"
            className="p-1 rounded-lg text-[#526860] hover:text-[#11221d] dark:text-[#9fb1ab] dark:hover:text-white cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
};
