import type { AIMessage } from '../services/aiService';

export interface MidadChatHistoryItem {
  id: string;
  title: string;
  timestamp: number;
  messages: AIMessage[];
  pinned?: boolean;
}

export function buildChatTitle(messages: AIMessage[], fallback = 'محادثة جديدة'): string {
  const firstUser = messages.find(
    (m) => m.role === 'user' && typeof m.content === 'string' && m.content.trim().length > 0
  );
  if (!firstUser) return fallback;
  const cleaned = firstUser.content.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.length > 48 ? `${cleaned.slice(0, 48)}...` : cleaned;
}

export function hasUserConversation(messages: AIMessage[]): boolean {
  return messages.some(
    (m) => m.role === 'user' && typeof m.content === 'string' && m.content.trim().length > 0
  );
}

export function upsertChatInHistory(
  chats: MidadChatHistoryItem[],
  chatId: string,
  messages: AIMessage[],
  now: number = Date.now()
): MidadChatHistoryItem[] {
  if (!chatId || !hasUserConversation(messages)) {
    return chats;
  }

  const existingIndex = chats.findIndex((c) => c.id === chatId);
  const autoTitle = buildChatTitle(messages);

  if (existingIndex === -1) {
    const newItem: MidadChatHistoryItem = {
      id: chatId,
      title: autoTitle,
      timestamp: now,
      messages,
      pinned: false,
    };
    return [newItem, ...chats];
  }

  const existing = chats[existingIndex];
  const updatedItem: MidadChatHistoryItem = {
    ...existing,
    title: existing.title && existing.title !== 'محادثة جديدة' ? existing.title : autoTitle,
    timestamp: now,
    messages,
  };

  const next = [...chats];
  next[existingIndex] = updatedItem;
  return next;
}

export function filterAndSortChats(
  chats: MidadChatHistoryItem[],
  filter: 'all' | 'pinned'
): MidadChatHistoryItem[] {
  const filtered = filter === 'pinned' ? chats.filter((c) => Boolean(c.pinned)) : chats;
  return [...filtered].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) {
      return a.pinned ? -1 : 1;
    }
    return (b.timestamp || 0) - (a.timestamp || 0);
  });
}

export function replaceAssistantPlaceholderWithError(
  messages: AIMessage[],
  placeholderId: string,
  errorMessage: string,
  now: number = Date.now()
): AIMessage[] {
  const errText = `⚠️ حدث خطأ في الاتصال: ${errorMessage || 'تعذر جلب الاستجابة.'}`;
  const idx = messages.findIndex((m) => m.id === placeholderId);
  if (idx !== -1) {
    const existing = messages[idx];
    const updated = [...messages];
    if (existing.content && existing.content.trim().length > 0) {
      updated[idx] = {
        ...existing,
        content: `${existing.content}\n\n${errText}`,
      };
    } else {
      updated[idx] = {
        ...existing,
        content: errText,
      };
    }
    return updated;
  }

  return [
    ...messages,
    {
      id: placeholderId,
      role: 'assistant',
      content: errText,
      timestamp: now,
    },
  ];
}

export function stripMalformedThoughtTags(rawText: string): { content: string; thinking?: string } {
  if (!rawText) return { content: '' };
  const thoughtParts: string[] = [];

  let content = rawText.replace(/<(?:think|thought)>([\s\S]*?)<\/(?:think|thought)>/gi, (_full, inner) => {
    const trimmed = String(inner || '').trim();
    if (trimmed) thoughtParts.push(trimmed);
    return '';
  }).trim();

  const unclosedMatch = content.match(/<(?:think|thought)(?:>|\s)([\s\S]*)$/i);
  if (unclosedMatch) {
    const inner = String(unclosedMatch[1] || '').trim();
    if (inner) thoughtParts.push(inner);
    content = content.slice(0, unclosedMatch.index).trim();
  }

  content = content.replace(/<\/(?:think|thought)>/gi, '').trim();
  const thinking = thoughtParts.join('\n\n---\n\n').trim();
  if (!content && thinking) {
    return { content: thinking };
  }
  return { content, thinking: thinking || undefined };
}


export interface MidadInstructionContextInput {
  now?: Date;
  timeZone?: string;
  surah?: string;
  ayah?: number;
  ayahText?: string;
  savedSurahId?: string | null;
  globalContext?: string;
  recentMessages?: AIMessage[];
  existingInstructions?: string;
}

export interface MidadInstructionPromptResult {
  systemPrompt: string;
  userPrompt: string;
  summaryMeta: {
    dayName: string;
    hijriDate: string;
    gregorianDate: string;
    timeLabel: string;
  };
}

export function buildMidadInstructionPrompt(
  input: MidadInstructionContextInput
): MidadInstructionPromptResult {
  const now = input.now || new Date();
  const timeZone =
    input.timeZone ||
    (typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      : 'UTC');

  const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayName = dayNames[now.getDay()];
  const hour = now.getHours();
  const timePeriod =
    hour >= 3 && hour < 6
      ? 'وقت السحر والفجر'
      : hour >= 6 && hour < 12
        ? 'الصباح'
        : hour >= 12 && hour < 17
          ? 'الظهيرة'
          : hour >= 17 && hour < 21
            ? 'المساء'
            : 'الليل';

  let hijriDate = '';
  try {
    hijriDate = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone,
    }).format(now);
  } catch {
    hijriDate = '';
  }

  let gregorianDate = '';
  try {
    gregorianDate = new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone,
    }).format(now);
  } catch {
    gregorianDate = now.toISOString().slice(0, 10);
  }

  const timeLabel = `${now.getHours().toString().padStart(2, '0')}:${now
    .getMinutes()
    .toString()
    .padStart(2, '0')} (${timePeriod})`;

  const contextLines: string[] = [
    `التاريخ الميلادي الفعلي الآن: ${gregorianDate} (${now.toISOString().slice(0, 10)})`,
    ...(hijriDate ? [`التاريخ الهجري: ${hijriDate}`] : []),
    `اليوم والوقت المحلي للمستخدم: يوم ${dayName} - الساعة ${timeLabel} - المنطقة الزمنية: ${timeZone}`,
  ];

  if (input.surah) {
    contextLines.push(
      `السورة التي يقرأها المستخدم الآن: سورة ${input.surah}${input.ayah ? ` (الآية ${input.ayah})` : ''}`
    );
  } else if (input.savedSurahId) {
    contextLines.push(`رقم آخر سورة فتحها المستخدم في المصحف: ${input.savedSurahId}`);
  }

  if (input.ayahText) {
    contextLines.push(`نص الآية محل التركيز: «${input.ayahText.trim().slice(0, 220)}»`);
  }

  const recentUserPrompts = (input.recentMessages || [])
    .filter((m) => m.role === 'user' && typeof m.content === 'string' && m.content.trim().length > 0)
    .slice(-4)
    .map((m) => m.content.replace(/\s+/g, ' ').trim().slice(0, 160));

  if (recentUserPrompts.length > 0) {
    contextLines.push(`آخر أسئلة واهتمامات المستخدم في الجلسة الحالية: ${recentUserPrompts.join(' | ')}`);
  }

  if (input.globalContext && input.globalContext.trim()) {
    contextLines.push(`سجل اهتمامات المستخدم الممتد: ${input.globalContext.trim().slice(0, 300)}`);
  }

  if (input.existingInstructions && input.existingInstructions.trim()) {
    contextLines.push(
      `مسودة أو تعليمات حالية للمستخدم يُبنى عليها ولا تُهمل: ${input.existingInstructions.trim().slice(0, 600)}`
    );
  }

  const systemPrompt = `أنت مهندس تعليمات نظامية (System Prompt Architect) فائق الدقة لمنصة «مداد الرحمن».
مهمتك: إجراء مسح حي للويب لمعرفة ما يحدث فعلياً اليوم في أرجاء العالم (الأحداث الجارية، التحولات الإنسانية والاجتماعية، المستجدات العلمية والتقنية والطبية، والمواسم الزمنية والروحية)، ثم دمج نتائج البحث الحي مع السياق الفعلي الدقيق للمستخدم في هذه اللحظة لإنتاج **تعليمات مخصصة مفصلة للغاية وغير محدودة الطول** توجه نموذج «مداد الرحمن» في جميع ردوده القادمة.

معايير الصياغة الصارمة للتعليمات المولدة:
1. **الحسم والوضوح المطلق**: اجعل التعليمات تلزم النموذج بأن يكون حاسماً، مباشراً، واضح الموقف والمنهج، يبدأ بجوهر الجواب وخلاصته المركزة دون مراوغة أو حشو أو تردد.
2. **استلهام الواقع العالمي الحي**: وجّه النموذج لربط الآيات القرآنية والمعاني الإيمانية والعلمية بما يشهده العالم فعلاً اليوم (${now.toISOString().slice(0, 10)}) استناداً إلى نتائج البحث الحي على الويب، مع ذكر الزوايا العملية التي تمس إنسان اليوم.
3. **الدقة السياقية الكاملة**: ادمج حالة المستخدم الزمنية (${dayName}، ${timePeriod}) وما يقرأه أو يسأل عنه حالياً ليبدو كل رد متصلاً بحاضره تماماً.
4. **بنية متكاملة غير مختصرة**: قسّم التعليمات إلى محاور مرقمة واضحة ومفصلة تشمل: (أولاً: الهوية والمنهج الحاسم، ثانياً: التوجيه الزمني والواقع العالمي اليوم، ثالثاً: ضوابط الاستدلال القرآني والعلمي والتوثيق، رابعاً: قواعد الأسلوب والوضوح والتطبيق العملي، خامساً: محظورات التشتيت والسطحية).
5. **المخرج النهائي**: أخرج نص التعليمات المخصصة الجاهز للاستخدام مباشرة دون مقدمات ترحيبية أو عبارات مثل "إليك التعليمات" أو علامات اقتباس شاملة.`;

  const userPrompt = `السياق الفعلي الحي للمستخدم الآن:
- ${contextLines.join('\n- ')}

المطلوب الآن:
1) امسح الويب عن أبرز ما يحدث فعلياً في العالم اليوم (${gregorianDate} / ${now.toISOString().slice(0, 10)}) علمياً وإنسانياً وفكرياً ومجتمعياً.
2) ابتكر وصُغ **تعليمات مخصصة مفصلة ودقيقة للغاية وغير محدودة** تجعل نموذج «مداد الرحمن» حاسماً، واضحاً، بليغاً، ومربوطاً بواقع العالم اليوم وسياق المستخدم الفعلي في هذه اللحظة.`;

  return {
    systemPrompt,
    userPrompt,
    summaryMeta: {
      dayName,
      hijriDate,
      gregorianDate,
      timeLabel,
    },
  };
}

