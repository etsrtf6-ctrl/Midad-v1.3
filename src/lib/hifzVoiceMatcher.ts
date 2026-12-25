export interface HifzWordToken {
  ayahId: number;
  wordIndex: number;
  globalIndex: number;
  rawText: string;
  normalized: string;
  skeleton: string;
}

export interface HifzMatchState {
  cursor: number;
  revealedKeys: Set<string>;
}

export interface HifzMatchResult {
  cursor: number;
  newlyRevealedKeys: string[];
  matchedWordsCount: number;
}

export const getWordKey = (ayahId: number, wordIndex: number): string =>
  `${ayahId}:${wordIndex}`;

/**
 * Normalizes Quranic Uthmani or standard Arabic text for voice comparison:
 * - Removes diacritics, tatweel, small annotation marks, and punctuation
 * - Maps Alef variants / Hamzas / Ya / Ta Marbuta to canonical forms
 */
export function normalizeArabicForHifz(input: string): string {
  if (!input) return '';

  return input
    // Replace Uthmani wavy alef / superscript alef inside words?
    // Wait: remove small superscript alef (U+0670) & alef wasla -> Alef (U+0627)
    .replace(/\u0671/g, 'ا')
    // Replace high/wavy alef U+0672 / U+0673 -> Alef
    .replace(/[\u0672\u0673]/g, 'ا')
    // Strip Arabic diacritics, Quranic annotation marks, small high signs, tatweel
    .replace(/[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    // Normalize Alef / Hamza forms
    .replace(/[أإآ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[ئى]/g, 'ي')
    .replace(/ة/g, 'ه')
    // Remove punctuation, verse markers, digits
    .replace(/[۝ۖۗۚۘۙۜ۞،؛؟.,!?"'()[\]{}\d\u0660-\u0669\u06DD]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Creates a consonant/vowel skeleton removing medial Alefs (so Uthmani script forms like
 * ملك / الرحمن / الصراط match ASR spellings مالك / الرحمان / الصراط).
 */
export function toArabicPhoneticSkeleton(normalizedWord: string): string {
  if (!normalizedWord) return '';
  if (normalizedWord.length <= 2) return normalizedWord;
  return normalizedWord[0] + normalizedWord.slice(1).replace(/ا/g, '');
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let currDiag = i - 1;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = prev[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, currDiag + cost);
      currDiag = temp;
    }
  }
  return prev[b.length];
}

/**
 * Returns true if a spoken Arabic word matches a target Quranic word token.
 */
export function doesSpokenWordMatchToken(
  spokenRaw: string,
  token: Pick<HifzWordToken, 'normalized' | 'skeleton'>
): boolean {
  const spokenNorm = normalizeArabicForHifz(spokenRaw);
  if (!spokenNorm || !token.normalized) return false;

  if (spokenNorm === token.normalized) return true;

  const spokenSkel = toArabicPhoneticSkeleton(spokenNorm);
  if (spokenSkel && token.skeleton && spokenSkel === token.skeleton) {
    return true;
  }

  // Allow tiny 1-char ASR discrepancy for words of length >= 4
  const minLen = Math.min(spokenNorm.length, token.normalized.length);
  const maxLen = Math.max(spokenNorm.length, token.normalized.length);
  if (minLen >= 4 && Math.abs(spokenNorm.length - token.normalized.length) <= 1) {
    if (editDistance(spokenNorm, token.normalized) <= 1) return true;
  }
  if (
    spokenSkel.length >= 4 &&
    token.skeleton.length >= 4 &&
    maxLen >= 4 &&
    editDistance(spokenSkel, token.skeleton) <= 1
  ) {
    return true;
  }

  return false;
}

/**
 * Builds an ordered list of HifzWordTokens across an array of Surah verses.
 */
export function buildSurahWordTokens(
  verses: Array<{ id: number; text: string }>
): HifzWordToken[] {
  const tokens: HifzWordToken[] = [];
  let globalIndex = 0;

  for (const verse of verses) {
    const rawWords = verse.text.trim().split(/\s+/).filter(Boolean);
    rawWords.forEach((rawText, wordIndex) => {
      const normalized = normalizeArabicForHifz(rawText);
      tokens.push({
        ayahId: verse.id,
        wordIndex,
        globalIndex,
        rawText,
        normalized,
        skeleton: toArabicPhoneticSkeleton(normalized),
      });
      globalIndex++;
    });
  }

  return tokens;
}

/**
 * Matches a stream/chunk of spoken Arabic transcript words against ordered Surah tokens
 * around the current cursor position, returning newly unblurred word keys and updated cursor.
 */
export function matchTranscriptAgainstSurah(
  transcript: string,
  tokens: HifzWordToken[],
  state: HifzMatchState
): HifzMatchResult {
  const spokenWords = transcript
    .trim()
    .split(/\s+/)
    .map((w) => normalizeArabicForHifz(w))
    .filter(Boolean);

  if (spokenWords.length === 0 || tokens.length === 0) {
    return {
      cursor: state.cursor,
      newlyRevealedKeys: [],
      matchedWordsCount: 0,
    };
  }

  let cursor = state.cursor;
  const newlyRevealedKeys: string[] = [];
  const seen = new Set(state.revealedKeys);
  let matchedWordsCount = 0;

  for (const spokenWord of spokenWords) {
    if (cursor >= tokens.length) {
      // Still allow filling any missed word in the last 5 tokens at end of Surah
      const tailStart = Math.max(0, tokens.length - 6);
      for (let idx = tailStart; idx < tokens.length; idx++) {
        const key = getWordKey(tokens[idx].ayahId, tokens[idx].wordIndex);
        if (!seen.has(key) && doesSpokenWordMatchToken(spokenWord, tokens[idx])) {
          seen.add(key);
          newlyRevealedKeys.push(key);
          matchedWordsCount++;
          break;
        }
      }
      continue;
    }

    // Check current cursor first, then slight backward catch-up (missed interim word), then lookahead up to 4 words
    const searchOrder: number[] = [cursor];
    for (let ahead = 1; ahead <= 4; ahead++) {
      if (cursor + ahead < tokens.length) searchOrder.push(cursor + ahead);
    }
    for (let back = 1; back <= 3; back++) {
      if (cursor - back >= 0) searchOrder.push(cursor - back);
    }

    for (const candidateIdx of searchOrder) {
      const token = tokens[candidateIdx];
      const key = getWordKey(token.ayahId, token.wordIndex);

      if (doesSpokenWordMatchToken(spokenWord, token)) {
        if (!seen.has(key)) {
          seen.add(key);
          newlyRevealedKeys.push(key);
          matchedWordsCount++;
        }
        if (candidateIdx >= cursor) {
          cursor = candidateIdx + 1;
        }
        break;
      }
    }
  }

  return {
    cursor,
    newlyRevealedKeys,
    matchedWordsCount,
  };
}

/**
 * Splits a Tajweed HTML string cleanly into per-word HTML fragments while
 * preserving open/close `<span ...>` tags across word boundaries.
 */
export function splitTajweedHtmlIntoWords(html: string): string[] {
  if (!html) return [];

  const words: string[] = [];
  const openTagStack: string[] = [];
  let currentWord = '';
  let hasContentInCurrentWord = false;
  let i = 0;

  while (i < html.length) {
    if (html[i] === '<') {
      const closeBracket = html.indexOf('>', i);
      if (closeBracket === -1) {
        currentWord += html.slice(i);
        break;
      }
      const tag = html.slice(i, closeBracket + 1);
      if (/^<\/span/i.test(tag)) {
        if (openTagStack.length > 0) openTagStack.pop();
        currentWord += tag;
      } else if (/^<span\b/i.test(tag) && !/\/>$/.test(tag)) {
        openTagStack.push(tag);
        currentWord += tag;
      } else {
        currentWord += tag;
      }
      i = closeBracket + 1;
      continue;
    }

    const ch = html[i];
    if (/\s/.test(ch)) {
      if (hasContentInCurrentWord) {
        const closing = '</span>'.repeat(openTagStack.length);
        words.push(currentWord + closing);
        currentWord = openTagStack.join('');
        hasContentInCurrentWord = false;
      }
      i++;
      continue;
    }

    currentWord += ch;
    hasContentInCurrentWord = true;
    i++;
  }

  if (hasContentInCurrentWord) {
    const closing = '</span>'.repeat(openTagStack.length);
    words.push(currentWord + closing);
  }

  return words;
}
