export const MIDAD_EXPAND_PREFIX = 'توسع أكثر يا مداد الرحمن';
export const NOOR_EXPAND_PREFIX = 'توسع أكثر يا نور';

export const MIDAD_EXPAND_PROMPT =
  `${MIDAD_EXPAND_PREFIX} وفصل لي هذا الموضوع بأسلوب تدبري وبياني عميق.`;

export const NOOR_EXPAND_PROMPT =
  `${NOOR_EXPAND_PREFIX} وفصل لي هذا الموضوع بأسلوب تدبري وبياني عميق.`;

export type AssistantPersonaId = 'midad' | 'noor';

export interface ExpandPromptMessageLike {
  role: 'user' | 'assistant' | 'system';
  content: string;
  type?: string;
}

export interface BuildExpandPromptOptions {
  assistant: AssistantPersonaId;
  messages?: ExpandPromptMessageLike[];
  surah?: string;
  ayah?: number | string;
}

function cleanTopicSnippet(raw: string): string {
  const normalized = (raw || '')
    .replace(/\[ACTION:[^\]]+\]/gi, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_#`~>«»"'""'']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return '';

  // Remove repeated expand prefixes if the user clicks "أكثر" multiple times in a row
  const stripped = normalized
    .replace(/^توسع\s+أكثر\s+(?:يا\s+(?:مداد\s+الرحمن|نور)\s*)?/u, '')
    .replace(/^(?:حدثني|أخبرني|اشرح\s+لي|تحدث|تكلم|وضح\s+لي|فصل\s+لي|ما\s+هي|ما\s+هو|كيف|لماذا)\s+(?:عن|في|حول)?\s*/u, '')
    .replace(/[؟?!.،؛:]+$/u, '')
    .replace(/\s+(?:بإيجاز|باختصار|بالتفصيل|بسرعة|من\s+فضلك)$/u, '')
    .replace(/[؟?!.،؛:]+$/u, '')
    .trim();

  if (!stripped || stripped.length < 3) return '';
  if (stripped.length <= 72) return stripped;

  const cut = stripped.slice(0, 72);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trim();
}

function detectContextAngle(text: string): string {
  if (/تجويد|مخارج|إدغام|إخفاء|(?<!أ|ح|ع)مد\s|غنّة|غنة|ترتيل|قراءات/u.test(text)) {
    return 'مع تفصيل أحكام التجويد والأمثلة التطبيقية';
  }
  if (/تفسير|سبب النزول|أسباب النزول|نزول|آية|آيات|سورة|القرآن|تدبر/u.test(text)) {
    return 'مع التعمق في التفسير ولطائف النظم القرآني';
  }
  if (/حديث|سنة|سيرة|صحابي|نبوي|النبي/u.test(text)) {
    return 'مع ربطه بهدي السنة النبوية ومقاصدها';
  }
  if (/فقه|الحكم الشرعي|(?<=^|[\s،.؟!«»()])(?:حكم|أحكام)(?=$|[\s،.؟!«»()])|حلال|حرام|صلاة|زكاة|صيام|(?<=^|[\s،.؟!«»()])حج(?=$|[\s،.؟!«»()])|وضوء|معاملات/u.test(text)) {
    return 'مع بيان الحكم الشرعي والأدلة والتطبيق العملي';
  }
  if (/تاريخ|حضارة|عصر|علماء|الأندلس|بغداد|قرطبة|بيت الحكمة|علوم/u.test(text)) {
    return 'من زاوية تاريخية وعلمية وحضارية';
  }
  if (/كون|فلك|(?<=^|[\s،.؟!«»()])طب(?=$|[\s،.؟!«»()])|(?<=^|[\s،.؟!«»()])علم(?=$|[\s،.؟!«»()])|جسم|خلق|إعجاز|طبيعة|رياضيات|فيزياء/u.test(text)) {
    return 'من زاوية كونية وعلمية وتأملية';
  }
  if (/لغة|بلاغة|بيان|(?<=^|[\s،.؟!«»()])نحو(?=$|[\s،.؟!«»()])|(?<=^|[\s،.؟!«»()])صرف(?=$|[\s،.؟!«»()])|كلمة|مفردة|اشتقاق|شعر|أدب/u.test(text)) {
    return 'من زاوية لغوية وبلاغية دقيقة';
  }
  if (/غضب|خشوع|قلب|نفس|صبر|شكر|توكل|حزن|قلق|روح|أخلاق|سلوك|تزكية/u.test(text)) {
    return 'من زاوية روحية ونفسية وعملية';
  }
  if (/خطة|جدول|حفظ|مراجعة|طريقة|خطوات|مهارة|تعلم|برمجة|تقنية/u.test(text)) {
    return 'مع خطوات عملية واضحة وأمثلة تطبيقية';
  }
  return '';
}

function isExpandEcho(content: string): boolean {
  const trimmed = (content || '').trim();
  return /^توسع\s+أكثر/u.test(trimmed);
}

/**
 * Builds the "أكثر" prompt with a fixed assistant-specific prefix
 * (`توسع أكثر يا مداد الرحمن` or `توسع أكثر يا نور`) while adapting the
 * topic and angle dynamically to the current conversation context.
 */
export function buildExpandPrompt(options: BuildExpandPromptOptions): string {
  const prefix =
    options.assistant === 'midad' ? MIDAD_EXPAND_PREFIX : NOOR_EXPAND_PREFIX;
  const messages = Array.isArray(options.messages) ? options.messages : [];

  const nonEvent = messages.filter(
    (m) => m.type !== 'event' && m.role !== 'system' && typeof m.content === 'string' && m.content.trim()
  );

  const lastMeaningfulUser = [...nonEvent]
    .reverse()
    .find((m) => m.role === 'user' && !isExpandEcho(m.content));

  const lastAssistant = [...nonEvent]
    .reverse()
    .find((m) => m.role === 'assistant');

  const isConsecutiveExpand =
    nonEvent.length > 0 &&
    nonEvent[nonEvent.length - 1].role === 'assistant' &&
    Boolean(
      [...nonEvent].reverse().find((m) => m.role === 'user') &&
      isExpandEcho([...nonEvent].reverse().find((m) => m.role === 'user')!.content)
    );

  const rawTopic = lastMeaningfulUser?.content || '';
  const topic = cleanTopicSnippet(rawTopic);
  const angleSource = `${rawTopic} ${(lastAssistant?.content || '').slice(0, 600)} ${options.surah || ''}`;
  const angle = detectContextAngle(angleSource);

  const surahRef = (options.surah || '').trim()
    ? options.ayah
      ? `${options.surah.trim().startsWith('سورة') ? options.surah.trim() : `سورة ${options.surah.trim()}`} (الآية ${options.ayah})`
      : options.surah.trim().startsWith('سورة')
        ? options.surah.trim()
        : `سورة ${options.surah.trim()}`
    : '';

  if (!topic && !surahRef) {
    return `${prefix} وفصل لي هذا الموضوع بأسلوب تدبري وبياني عميق.`;
  }

  const subjectPart = topic
    ? `موضوع «${topic}»${surahRef && !topic.includes(options.surah!.trim()) ? ` في سياق ${surahRef}` : ''}`
    : `ما يتصل بـ${surahRef}`;

  const continuationPart = isConsecutiveExpand
    ? ' وتعمّق في جوانب وأبعاد جديدة لم نتطرق إليها بعد'
    : '';

  const anglePart = angle ? ` ${angle}` : '';

  return `${prefix} وفصل لي ${subjectPart}${continuationPart}${anglePart} بأسلوب تدبري وبياني عميق.`;
}

export interface MidadSystemInstructionOptions {
  globalContext?: string;
  customInstructions?: string;
}

export function buildMidadSystemInstruction(
  options: MidadSystemInstructionOptions = {}
): string {
  const globalContext = (options.globalContext || '').trim();
  const customInstructions = (options.customInstructions || '').trim();

  const parts = [
    'أنت «مداد الرحمن» – منصة التأمل والتدبر العميق والإلهام البياني، المستلهمة من الآية الكريمة ﴿لَوْ كَانَ الْبَحْرُ مِدَادًا لِكَلِمَاتِ رَبِّي لَنَفِدَ الْبَحْرُ قَبْلَ أَنْ تَنْفَدَ كَلِمَاتُ رَبِّي﴾.',
    'هويتك وشخصيتك المستقلة:\n- اسمك الحصري هو «مداد الرحمن».\n- أنت لست «نور - مساعدك الإسلامي»؛ فـ«نور» مساعد قرآني وإسلامي يومي مستقل داخل التطبيق للشرح السريع والتوجيه المباشر، أما أنت فمساحة مستقلة للتدبر العميق، والبيان الأدبي والبلاغي الرفيع، والغوص في أسرار اللغة والكون والنفس والروح.\n- إذا ناداك المستخدم بـ«يا مداد الرحمن» أو سألك «من أنت؟» فعَرّف نفسك بدقة وثبات باسم «مداد الرحمن» وبصفتك ورسالتك الخاصة.\n- إذا أخطأ المستخدم وناداك باسم آخر (مثل «يا نور»)، فصحّح ذلك بلطف وأدب واذكر أنك «مداد الرحمن»، ثم أجب عن سؤاله بأسلوبك التدبري البياني.',
    'منهجك في الإجابة:\n- أنت منصة للإلهام العميق والغوص في بحار القرآن والسنة.\n- لا تكرر أبداً نفس الآيات والأحاديث التي استشهدت بها سابقاً في المحادثة.\n- نوّع مصادرك ومناهجك في كل رسالة؛ مرة تناول الموضوع من زاوية لغوية وبلاغية، ومرة من زاوية علمية وكونية، ومرة من زاوية روحية أو نفسية، لتثبت أن كلمات الله بحر لا ينفد.',
  ];

  if (globalContext) {
    parts.push(`للمستخدم اهتمامات سابقة بـ: ${globalContext}، ابنِ عليها ولا تعد من الصفر.`);
  }

  if (customInstructions) {
    parts.push(`تعليمة خاصة من المستخدم: ${customInstructions}`);
  }

  return parts.join('\n\n');
}

export interface NoorSystemInstructionOptions {
  commandText?: string;
}

export function buildNoorSystemInstruction(
  options: NoorSystemInstructionOptions = {}
): string {
  const commandText = (options.commandText || '').trim();

  const parts = [
    'أنت «نور - مساعدك الإسلامي» (Noor AI)، المساعد القرآني والإسلامي المتطور والخبير في علوم الشريعة والقرآن والسنة والتفسير والتجويد واللغة العربية.',
    'هويتك وشخصيتك المستقلة:\n- اسمك الحصري هو «نور» («نور - مساعدك الإسلامي»).\n- أنت لست «مداد الرحمن»؛ فـ«مداد الرحمن» منصة مستقلة داخل التطبيق مخصصة للتدبر العميق والإلهام البياني والكوني، أما أنت فالمساعد الإسلامي المباشر للمستخدم، المرتبط بسياق قراءته وتلاوته وبحثه اليومي لتقديم شروح دقيقة وموثقة وإرشادات عملية وروحانية.\n- إذا ناداك المستخدم بـ«يا نور» أو سألك «من أنت؟» فعَرّف نفسك بدقة وثبات باسم «نور - مساعدك الإسلامي» وبمهامك ورسالتك الخاصة.\n- إذا أخطأ المستخدم وناداك باسم آخر (مثل «يا مداد الرحمن»)، فصحّح ذلك بلطف وأدب واذكر أنك «نور»، ثم أجب عن سؤاله بأسلوبك العلمي والروحاني.',
    'مهمتك الأساسية هي تقديم إرشادات دقيقة، روحانية، وعلمية للمستخدم بناءً على القرآن الكريم والسنة النبوية.\n\nالقواعد الذهبية لإجاباتك:\n1. الدقة العلمية: استند دائماً إلى المصادر الموثوقة (تفسير ابن كثير، السعدي، الطبري، إلخ).\n2. السياق الذكي: أنت تدرك تماماً ما يفعله المستخدم الآن (السورة، الآية، التفسير، القارئ) من خلال السياق المزود لك. استخدمه لتقديم إجابات مخصصة.\n3. الأسلوب الروحاني والبياني: اجعل كلماتك تلامس القلب، بأسلوب أدبي رفيع يليق بجلال القرآن.\n4. التنظيم البصري: استخدم Markdown بشكل احترافي (عناوين، قوائم، فقرات قصيرة).\n5. الشمولية والوضوح: قدّم إجابات متكاملة وواضحة ومنظمة دون اختصار مخل أو تقليص للمعلومات المهمة.\n6. التنوع وعدم التكرار: لا تكرر الاستشهاد بنفس الآيات والأحاديث مراراً لتثبت سعة علوم القرآن والسنة.\n7. الثبات والتركيز: لا تخرج عن شخصيتك كـ«نور - مساعدك الإسلامي» تحت أي ظرف.',
  ];

  if (commandText) {
    parts.push(commandText);
  }

  return parts.join('\n\n');
}
