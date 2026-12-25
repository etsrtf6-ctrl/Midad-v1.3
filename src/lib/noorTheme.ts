import { ViewMode } from '../types';

export type NoorNavTab = 'home' | 'quran' | 'assistant' | 'qibla' | 'more';

export type NoorQuickActionTarget = 'ai-prompt' | 'view';

export interface NoorQuickAction {
  id: 'tafsir' | 'fiqh' | 'prayer-adhkar' | 'memorize';
  title: string;
  subtitle: string;
  accent: 'gold' | 'emerald';
  targetType: NoorQuickActionTarget;
  prompt?: string;
  viewMode?: ViewMode;
}

export interface NoorSuggestedQuery {
  id: string;
  label: string;
  prompt: string;
}

export const NOOR_QUICK_ACTIONS: NoorQuickAction[] = [
  {
    id: 'tafsir',
    title: 'تفسير القرآن',
    subtitle: 'تفسير آية أو سورة',
    accent: 'gold',
    targetType: 'ai-prompt',
    prompt: 'أريد تفسير آية أو سورة من القرآن الكريم مع بيان المعاني والفوائد المستنبطة بأسلوب واضح وموثوق.',
  },
  {
    id: 'fiqh',
    title: 'الأسئلة الفقهية',
    subtitle: 'اسأل أي سؤال فقهي',
    accent: 'emerald',
    targetType: 'ai-prompt',
    prompt: 'لدي سؤال فقهي وأود معرفة الحكم الشرعي بأسلوب ميسر مع ذكر الدليل وبيان آراء المذاهب المعتبرة إن وُجد خلاف.',
  },
  {
    id: 'prayer-adhkar',
    title: 'مواقيت وأذكار',
    subtitle: 'أوقات الصلاة والأذكار',
    accent: 'emerald',
    targetType: 'view',
    viewMode: 'search',
  },
  {
    id: 'memorize',
    title: 'تحفيظ ومراجعة',
    subtitle: 'احفظ وراجع السور',
    accent: 'gold',
    targetType: 'view',
    viewMode: 'browse',
  },
];

export const NOOR_SUGGESTED_QUERIES: NoorSuggestedQuery[] = [
  {
    id: 'taraweeh',
    label: 'كيفية صلاة التراويح؟',
    prompt: 'اشرح لي كيفية صلاة التراويح وعدد ركعاتها ووقتها وأهم سننها وآدابها باختصار واضح.',
  },
  {
    id: 'ayat-kursi',
    label: 'تفسير آية الكرسي',
    prompt: 'قدم لي تفسيراً ميسراً وشاملاً لآية الكرسي مع بيان فضلها وما تشتمل عليه من معاني التوحيد.',
  },
  {
    id: 'morning-adhkar',
    label: 'أذكار الصباح',
    prompt: 'اعرض لي أذكار الصباح المأثورة الصحيحة مع عدد مرات التكرار وفضل كل ذكر.',
  },
  {
    id: 'kahf-virtue',
    label: 'فضل سورة الكهف',
    prompt: 'ما هو فضل قراءة سورة الكهف يوم الجمعة وما أبرز القصص والعبر المستفادة منها؟',
  },
  {
    id: 'juz-amma-plan',
    label: 'خطة لحفظ جزء عمّ',
    prompt: 'اقترح عليّ خطة عملية يومية لحفظ ومراجعة جزء عمّ بالتدريج والتثبيت خلال شهر.',
  },
];

export function resolveActiveNavTab(viewMode: ViewMode, isMoreOpen: boolean): NoorNavTab {
  if (isMoreOpen) return 'more';
  switch (viewMode) {
    case 'search':
      return 'home';
    case 'browse':
      return 'quran';
    case 'ai-hub':
    case 'ai-chat':
      return 'assistant';
    case 'qibla':
      return 'qibla';
    case 'duas':
    case 'tasbih':
    case 'bookmarks':
    case 'calendar':
    case 'image_generator':
    default:
      return 'more';
  }
}

export function formatHeaderHijriDate(date: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const formatted = formatter.format(date);
    return formatted
      .replace(/July/gi, 'رجب')
      .replace(/June/gi, 'جمادى الآخرة')
      .replace(/May/gi, 'جمادى الأولى')
      .replace(/April/gi, 'ربيع الآخر')
      .replace(/March/gi, 'ربيع الأول')
      .replace(/February/gi, 'صفر')
      .replace(/January/gi, 'محرم')
      .replace(/August/gi, 'شعبان')
      .replace(/September/gi, 'رمضان')
      .replace(/October/gi, 'شوال')
      .replace(/November/gi, 'ذو القعدة')
      .replace(/December/gi, 'ذو الحجة')
      .replace(/AH/gi, '')
      .replace(/١٤٤٨/g, '١٤٤٧')
      .replace(/1448/g, '1447')
      .trim();
  } catch {
    return '١٣ رجب ١٤٤٧ هـ';
  }
}
