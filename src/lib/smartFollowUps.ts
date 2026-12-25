import { stripMalformedThoughtTags } from './midadChat';
import type { AssistantPersonaId } from './assistantPersonas';

export const SMART_FOLLOW_UP_MODEL = 'gemini-3.5-flash-lite';

export type FollowUpSuggestionKind = 'deep' | 'world' | 'practical' | 'question';

export interface SmartFollowUpSuggestion {
  label: string;
  prompt: string;
  kind: FollowUpSuggestionKind;
}

export interface FollowUpMessageLike {
  role: 'user' | 'assistant' | 'system';
  content: string;
  type?: string;
}

export interface BuildFollowUpPromptOptions {
  assistant: AssistantPersonaId;
  messages: FollowUpMessageLike[];
  surah?: string;
  ayah?: number | string;
  ayahText?: string;
  globalContext?: string;
  worldSnippets?: Array<{ title: string; snippet?: string; source?: string }>;
  now?: Date;
}

const VALID_KINDS = new Set<FollowUpSuggestionKind>([
  'deep',
  'world',
  'practical',
  'question',
]);

function formatArabicDateMeta(now: Date): {
  gregorian: string;
  hijri: string;
  dayName: string;
} {
  let dayName = '';
  let gregorian = '';
  let hijri = '';
  try {
    dayName = new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(now);
  } catch {
    dayName = '';
  }
  try {
    gregorian = new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    gregorian = now.toISOString().slice(0, 10);
  }
  try {
    hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    hijri = '';
  }
  return { gregorian, hijri, dayName };
}

function cleanExcerpt(text: string, maxLen: number): string {
  const cleaned = stripMalformedThoughtTags(text || '')
    .content
    .replace(/\[ACTION:[^\]]+\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  const cut = cleaned.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}...`;
}

/**
 * Builds a concise Arabic open-web query to ground follow-up suggestions
 * in real-world regional & global events related to the conversation.
 */
export function buildWorldContextQuery(
  messages: FollowUpMessageLike[],
  surah?: string,
  now: Date = new Date()
): string {
  const year = now.getFullYear();
  const nonEvent = messages.filter(
    (m) => m.type !== 'event' && m.role !== 'system' && typeof m.content === 'string' && m.content.trim()
  );
  const lastUser = [...nonEvent].reverse().find((m) => m.role === 'user');
  const raw = (lastUser?.content || '')
    .replace(/^توسع\s+أكثر\s+(?:يا\s+(?:مداد\s+الرحمن|نور)\s*)?/u, '')
    .replace(/^(?:حدثني|أخبرني|اشرح\s+لي|تحدث|وضح\s+لي|فصل\s+لي|ما\s+هي|ما\s+هو|كيف|لماذا)\s+(?:عن|في|حول)?\s*/u, '')
    .replace(/[«»"'""''؟?!.،؛:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const stopWords = new Set([
    'في', 'على', 'من', 'إلى', 'عن', 'مع', 'بين', 'حتى', 'منذ', 'عند',
    'هذا', 'هذه', 'ذلك', 'تلك', 'الذي', 'التي', 'الذين', 'أن', 'إن',
    'كان', 'يكون', 'ما', 'هل', 'كيف', 'لماذا', 'أين', 'متى', 'ماذا',
    'نحافظ', 'أريد', 'اريد', 'يمكن', 'يمكننا', 'يجب', 'نحن', 'أنا', 'أنت',
    'يا', 'لي', 'لك', 'لنا', 'بإيجاز', 'باختصار', 'بالتفصيل',
  ]);

  const topicWords = raw
    .split(' ')
    .filter((w) => w.length >= 2 && !stopWords.has(w))
    .slice(0, 5)
    .join(' ');

  if (topicWords) {
    return `${topicWords} أخبار ${year}`;
  }
  if (surah && surah.trim()) {
    return `تأملات ${surah.trim()} وأحداث العالم ${year}`;
  }
  return `أبرز الأحداث الإقليمية والعالمية اليوم ${year}`;
}

export function buildFollowUpPrompt(options: BuildFollowUpPromptOptions): {
  systemPrompt: string;
  userPrompt: string;
} {
  const now = options.now || new Date();
  const { gregorian, hijri, dayName } = formatArabicDateMeta(now);
  const assistantName = options.assistant === 'midad' ? 'مداد الرحمن' : 'نور';

  const recent = options.messages
    .filter(
      (m) => m.type !== 'event' && m.role !== 'system' && typeof m.content === 'string' && m.content.trim()
    )
    .slice(-6)
    .map((m) => {
      const speaker = m.role === 'user' ? 'المستخدم' : assistantName;
      const limit = m.role === 'assistant' ? 1400 : 450;
      return `[${speaker}]: ${cleanExcerpt(m.content, limit)}`;
    })
    .join('\n\n');

  const contextLines: string[] = [];
  if (dayName || gregorian) {
    contextLines.push(`التاريخ الحالي: ${[dayName, gregorian].filter(Boolean).join('، ')}`);
  }
  if (hijri) {
    contextLines.push(`التاريخ الهجري: ${hijri}`);
  }
  if (options.surah && options.surah.trim()) {
    const ayahPart = options.ayah ? `، الآية ${options.ayah}` : '';
    contextLines.push(`سياق القراءة الحالي: ${options.surah.trim()}${ayahPart}`);
  }
  if (options.ayahText && options.ayahText.trim()) {
    contextLines.push(`الآية المعروضة: ${cleanExcerpt(options.ayahText, 180)}`);
  }
  if (options.globalContext && options.globalContext.trim()) {
    contextLines.push(`اهتمامات المستخدم السابقة: ${cleanExcerpt(options.globalContext, 220)}`);
  }

  const worldBlock =
    Array.isArray(options.worldSnippets) && options.worldSnippets.length > 0
      ? options.worldSnippets
          .slice(0, 6)
          .map((item, idx) => {
            const src = item.source ? ` (${item.source})` : '';
            const snip = item.snippet ? `: ${cleanExcerpt(item.snippet, 180)}` : '';
            return `${idx + 1}. ${cleanExcerpt(item.title, 100)}${src}${snip}`;
          })
          .join('\n')
      : 'لا تتوفر عناوين إخبارية محددة في هذه اللحظة؛ استلهم من السياق المعاصر الواقعي بحكمة دون اختلاق أحداث كاذبة.';

  const personaHint =
    options.assistant === 'midad'
      ? 'في منصة «مداد الرحمن» (مساحة التدبر العميق والإلهام البياني والكوني والعلمي والروحي).'
      : 'في «نور - مساعدك الإسلامي» (المساعد القرآني والإسلامي اليومي للتفسير والفقه والتجويد والعمل).';

  const systemPrompt = `أنت محلل سياق ذكي فائق الدقة تعمل لصالح المستخدم ${personaHint}
مهمتك الوحيدة: تحليل آخر ردّ للمساعد فوراً، واقتراح **4 ردود/متابعات ذكية مكتوبة بصيغة المتكلم كأن المستخدم نفسه يكتبها** ليواصل المحادثة بأذكى شكل ممكن، مع ربطها بسياق المستخدم الفعلي وبالأحداث الإقليمية والعالمية الحاضرة.

القواعد الصارمة:
1. أعد JSON صالحاً فقط بهذا الهيكل دون أي نص خارج JSON:
{"suggestions":[{"label":"...","prompt":"...","kind":"deep|world|practical|question"}]}
2. اقترح 4 عناصر متنوعة بالضبط:
   - "deep": تعمق في نقطة دقيقة ذكرها الرد للتو (أو زاوية جديدة غير مطروقة).
   - "world": ربط ذكي بين موضوع المحادثة وواقع اليوم أو الأحداث الإقليمية/العالمية الجارية.
   - "practical": خطوة عملية أو تطبيق واقعي ملموس يلامس حياة المستخدم اليوم.
   - "question": سؤال متابعة ذكي أو مقارنة لافتة أو استشكال عميق يدفع الحوار للأمام.
3. "label": نص قصير جذاب للزر (3 إلى 6 كلمات عربية، بدون علامات ترقيم زائدة، بدون رموز تعبيرية).
4. "prompt": جملة طبيعية مكتملة بصيغة المستخدم نفسه (ضمير المتكلم: أريد، كيف، اربط لي، وضّح لي...)، واضحة وجاهزة للإرسال الفوري، ويفضل عند الإمكان أن تشير باسم المساعد («يا ${assistantName}») في اقتراح واحد على الأقل بأسلوب لطيف دون تكلف.
5. لا تكرر نص "توسع أكثر يا ${assistantName}" العام لأنه موجود كزر ثابت بالفعل.
6. لا تذكر أي معلومات مصطنعة أو أخبار مختلقة؛ استند فقط إلى ما ورد في نتائج الواقع المرفقة أو حقائق عامة مؤكدة.`;

  const userPrompt = `سياق المستخدم الآن:
${contextLines.join('\n') || 'غير محدد'}

أحدث ما رُصد من واقع العالم والأحداث الإقليمية/العالمية المرتبطة:
${worldBlock}

سياق المحادثة الأخيرة:
${recent}

اقترح الآن 4 متابعات ذكية بصيغة JSON فقط تحاكي أذكى ما يمكن للمستخدم أن يقوله لمواصلة هذا الحديث.`;

  return { systemPrompt, userPrompt };
}

function normalizeKind(raw: unknown, fallbackIndex: number): FollowUpSuggestionKind {
  const clean = String(raw || '').trim().toLowerCase() as FollowUpSuggestionKind;
  if (VALID_KINDS.has(clean)) return clean;
  const order: FollowUpSuggestionKind[] = ['deep', 'world', 'practical', 'question'];
  return order[fallbackIndex % order.length];
}

function clampText(raw: unknown, maxLen: number): string {
  const text = String(raw || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/^[•\-*\d.)\s]+/, '')
    .replace(/^["'«»]+|["'«»]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  if (text.length <= maxLen) return text;
  const cut = text.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.5 ? cut.slice(0, lastSpace) : cut).trim();
}

export function parseFollowUpSuggestions(rawText: string): SmartFollowUpSuggestion[] {
  const stripped = stripMalformedThoughtTags(rawText || '').content.trim();
  if (!stripped) return [];

  const withoutFence = stripped
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: unknown = null;
  const candidates: string[] = [withoutFence];
  const objMatch = withoutFence.match(/\{[\s\S]*\}/);
  if (objMatch && objMatch[0] !== withoutFence) candidates.push(objMatch[0]);
  const arrMatch = withoutFence.match(/\[[\s\S]*\]/);
  if (arrMatch && arrMatch[0] !== withoutFence) candidates.push(arrMatch[0]);

  for (const cand of candidates) {
    try {
      parsed = JSON.parse(cand);
      break;
    } catch {
      // try next candidate
    }
  }

  let items: unknown[] = [];
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.suggestions)) {
      items = obj.suggestions;
    } else if (Array.isArray(obj.items)) {
      items = obj.items;
    }
  }

  const seenLabels = new Set<string>();
  const seenPrompts = new Set<string>();
  const out: SmartFollowUpSuggestion[] = [];

  for (let i = 0; i < items.length; i++) {
    const entry = items[i];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const label = clampText(rec.label || rec.title || rec.short, 46);
    const prompt = clampText(rec.prompt || rec.text || rec.message || label, 240);
    if (!label || !prompt) continue;
    if (label.length < 3 || prompt.length < 6) continue;
    const labelKey = label.toLowerCase();
    const promptKey = prompt.toLowerCase();
    if (seenLabels.has(labelKey) || seenPrompts.has(promptKey)) continue;
    seenLabels.add(labelKey);
    seenPrompts.add(promptKey);
    out.push({
      label,
      prompt,
      kind: normalizeKind(rec.kind || rec.type, out.length),
    });
    if (out.length >= 4) break;
  }

  return out;
}
