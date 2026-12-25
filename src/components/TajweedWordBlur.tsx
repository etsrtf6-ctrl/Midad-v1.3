import React, { useMemo } from 'react';
import { applyTajweed, getTajweedTextForAyah } from '../services/tajweedService';
import { getWordKey, splitTajweedHtmlIntoWords } from '../lib/hifzVoiceMatcher';

interface TajweedWordBlurProps {
  text: string;
  surahId: number;
  ayahId: number;
  isTajweed: boolean;
  isAyahRevealed: boolean;
  revealedWordKeys: Set<string>;
  onRevealWord: (ayahId: number, wordIndex: number) => void;
}

export const TajweedWordBlur: React.FC<TajweedWordBlurProps> = ({
  text,
  surahId,
  ayahId,
  isTajweed,
  isAyahRevealed,
  revealedWordKeys,
  onRevealWord,
}) => {
  const wordFragments = useMemo(() => {
    if (!isTajweed) {
      return text.trim().split(/\s+/).filter(Boolean).map((w) => ({ html: null as string | null, raw: w }));
    }
    const canonicalTagged = getTajweedTextForAyah(surahId, ayahId);
    const processedHtml = applyTajweed(canonicalTagged || text);
    return splitTajweedHtmlIntoWords(processedHtml).map((html) => ({
      html,
      raw: '',
    }));
  }, [text, surahId, ayahId, isTajweed]);

  return (
    <span className="font-quran inline">
      {wordFragments.map((item, idx) => {
        const key = getWordKey(ayahId, idx);
        const isRevealed = isAyahRevealed || revealedWordKeys.has(key);

        return (
          <React.Fragment key={key}>
            <span
              role={isRevealed ? undefined : 'button'}
              tabIndex={isRevealed ? undefined : 0}
              onClick={(e) => {
                if (!isRevealed) {
                  e.stopPropagation();
                  onRevealWord(ayahId, idx);
                }
              }}
              onKeyDown={(e) => {
                if (!isRevealed && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  e.stopPropagation();
                  onRevealWord(ayahId, idx);
                }
              }}
              className={`inline-block rounded-md transition-all duration-300 ${
                isRevealed
                  ? 'blur-0 opacity-100'
                  : 'blur-[6px] opacity-80 hover:blur-[2px] select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2bd496]/50'
              }`}
              title={isRevealed ? undefined : 'اقرأ الكلمة بصوتك أو انقر لإظهارها'}
            >
              {item.html !== null ? (
                <span dangerouslySetInnerHTML={{ __html: item.html }} />
              ) : (
                item.raw
              )}
            </span>
            {idx < wordFragments.length - 1 ? ' ' : ''}
          </React.Fragment>
        );
      })}
    </span>
  );
};
