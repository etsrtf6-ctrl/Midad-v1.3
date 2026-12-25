import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { RefreshCw, Settings2, Moon, Sun, Sparkles, Share2, Copy, Check } from 'lucide-react';
import { ReadAloud } from './ReadAloud';
import { safeShare, canNativeShare, safeCopyToClipboard, safeLocalStorageGet, safeLocalStorageSet } from '../lib/utils';

const NAMES_OF_ALLAH = [
  "الرحمن", "الرحيم", "الملك", "القدوس", "السلام", "المؤمن", "المهيمن", "العزيز", "الجبار", "المتكبر",
  "الخالق", "البارئ", "المصور", "الغفار", "القهار", "الوهاب", "الرزاق", "الفتاح", "العليم", "القابض",
  "الباسط", "الخافض", "الرافع", "المعز", "المذل", "السميع", "البصير", "الحكم", "العدل", "اللطيف",
  "الخبير", "الحليم", "العظيم", "الغفور", "الشكور", "العلي", "الكبير", "الحفيظ", "المقيت", "الحسيب",
  "الجليل", "الكريم", "الرقيب", "المجيب", "الواسع", "الحكيم", "الودود", "المجيد", "الباعث", "الشهيد",
  "الحق", "الوكيل", "القوي", "المتين", "الولي", "الحميد", "المحصي", "المبدئ", "المعيد", "المحيي",
  "المميت", "الحي", "القيوم", "الواجد", "الماجد", "الواحد", "الأحد", "الصمد", "القادر", "المقتدر",
  "المقدم", "المؤخر", "الأول", "الآخر", "الظاهر", "الباطن", "الوالي", "المتعالي", "البر", "التواب",
  "المنتقم", "العفو", "الرؤوف", "مالك الملك", "ذو الجلال والإكرام", "المقسط", "الجامع", "الغني", "المغني", "المانع",
  "الضار", "النافع", "النور", "الهادي", "البديع", "الباقي", "الوارث", "الرشيد", "الصبور"
];

const TASBIH_PHRASES = [
  "سبحان الله", "سبحان الله وبحمده", "سبحان الله العظيم", "سبحان الله وبحمده عدد خلقه",
  "سبحان الله وبحمده رضا نفسه", "سبحان الله وبحمده زنة عرشه", "سبحان الله وبحمده مداد كلماته",
  "سبحان الله الملك القدوس", "سبحان الله ذي الملكوت", "سبحان الله ذي العزة والجبروت",
  "سبحان الله ذي الكبرياء والعظمة", "سبحان الله والحمد لله", "سبحان الله بكرة وأصيلاً",
  "سبحان الله العلي العظيم", "سبحان الله رب العالمين", "سبحان الله رب العرش العظيم",
  "سبحان الله عدد ما خلق", "سبحان الله ملء ما خلق", "سبحان الله عدد ما في الأرض والسماء",
  "سبحان الله ملء ما في الأرض والسماء", "سبحان الله عدد ما أحصى كتابه", "سبحان الله ملء ما أحصى كتابه",
  "سبحان الله عدد كل شيء", "سبحان الله ملء كل شيء", "سبحان الملك القدوس", "سبحان ذي الجبروت والملكوت",
  "سبحان ذي العزة والقدرة", "سبحان الله وبحمده في كل وقت", "سبحان الله وبحمده في كل حين",
  "سبحان الله وبحمده أبد الأبدين", "سبحان الله وبحمده دائم الأيام", "سبحان الله وبحمده عدد الرمل والحصى",
  "سبحان الله وبحمده عدد قطر المطر", "سبحان الله وبحمده عدد ورق الشجر", "سبحان الله وبحمده عدد ما أظلم عليه الليل",
  "سبحان الله وبحمده عدد ما أشرق عليه النهار", "سبحان الله وبحمده عدد أنفاس الخلائق", "سبحان الله وبحمده عدد ما سبح به المسبحون",
  "سبحان الله وبحمده عدد ما غفل عن ذكره الغافلون", "سبحان الله وبحمده عدد كلمات ربي", "سبحان الله وبحمده ملء ميزان ربي",
  "سبحان الله وبحمده منتهى علم ربي", "سبحان الله وبحمده مبلغ ثناء ربي", "سبحان الله وبحمده عدد خلقه ورضا نفسه",
  "سبحان الله وبحمده زنة عرشه ومداد كلماته", "سبحان الله وبحمده في السموات والأرض", "سبحان الله وبحمده في البر والبحر",
  "سبحان الله وبحمده في الدنيا والآخرة", "سبحان الله وبحمده في كل لمحة ونفس", "سبحان الله وبحمده عدد ما وسعه علم الله",
  "سبحان الله وبحمده ملء ما وسعه علم الله", "سبحان الله وبحمده عدد ما جرى به القلم", "سبحان الله وبحمده ملء ما جرى به القلم",
  "سبحان الله وبحمده عدد ما كان وما يكون", "سبحان الله وبحمده عدد الحركات والسكون", "سبحان الله وبحمده عدد الذرات والمجرات",
  "سبحان الله وبحمده عدد النجوم والكواكب", "سبحان الله وبحمده عدد البحار والأنهار", "سبحان الله وبحمده عدد الجبال والتلال",
  "سبحان الله وبحمده عدد الطيور والحيوانات", "سبحان الله وبحمده عدد النباتات والأزهار", "سبحان الله وبحمده عدد البشر والملائكة",
  "سبحان الله وبحمده عدد الجن والشياطين", "سبحان الله وبحمده عدد ما في الجنة والنار", "سبحان الله وبحمده عدد ما في اللوح المحفوظ",
  "سبحان الله وبحمده عدد ما في العرش والكرسي", "سبحان الله وبحمده عدد ما في السموات السبع", "سبحان الله وبحمده عدد ما في الأرضين السبع",
  "سبحان الله وبحمده عدد ما في المشرق والمغرب", "سبحان الله وبحمده عدد ما في الشمال والجنوب", "سبحان الله وبحمده عدد ما في الماضي والحاضر",
  "سبحان الله وبحمده عدد ما في المستقبل والأزل", "سبحان الله وبحمده عدد ما في الأبد والخلود", "سبحان الله وبحمده عدد ما في الغيب والشهادة",
  "سبحان الله وبحمده عدد ما في السر والعلن", "سبحان الله وبحمده عدد ما في القلوب والصدور", "سبحان الله وبحمده عدد ما في العقول والأفكار",
  "سبحان الله وبحمده عدد ما في الأرواح والنفوس", "سبحان الله وبحمده عدد ما في الوجود والعدم", "سبحان الله وبحمده عدد ما في الحق والباطل",
  "سبحان الله وبحمده عدد ما في النور والظلمة", "سبحان الله وبحمده عدد ما في الخير والشر", "سبحان الله وبحمده عدد ما في الرحمة والعذاب",
  "سبحان الله وبحمده عدد ما في النعيم والجحيم", "سبحان الله وبحمده عدد ما في الدنيا الفانية", "سبحان الله وبحمده عدد ما في الآخرة الباقية",
  "سبحان الله وبحمده عدد ما في ملك الله الواسع", "سبحان الله وبحمده عدد ما في قدرة الله العظيمة", "سبحان الله وبحمده عدد ما في مشيئة الله النافذة",
  "سبحان الله وبحمده عدد ما في حكمة الله البالغة", "سبحان الله وبحمده عدد ما في عدل الله المطلق", "سبحان الله وبحمده عدد ما في فضل الله العميم",
  "سبحان الله وبحمده عدد ما في جود الله الوافر", "سبحان الله وبحمده عدد ما في كرم الله الواسع", "سبحان الله وبحمده عدد ما في حلم الله العظيم",
  "سبحان الله وبحمده عدد ما في عفو الله الشامل", "سبحان الله وبحمده عدد ما في ستر الله الجميل", "سبحان الله وبحمده عدد ما في لطف الله الخفي"
];

const ISTIGHFAR_PHRASES = [
  "أستغفر الله", "أستغفر الله العظيم", "أستغفر الله وأتوب إليه", "أستغفر الله الذي لا إله إلا هو الحي القيوم وأتوب إليه",
  "اللهم اغفر لي", "اللهم إني ظلمت نفسي فاغفر لي", "رب اغفر لي وتب علي", "اللهم اغفر لي ولوالدي",
  "اللهم اغفر للمؤمنين والمؤمنات", "اللهم اغفر للمسلمين والمسلمات", "اللهم اغفر لي خطيئتي وجهلي", "اللهم اغفر لي ما قدمت وما أخرت",
  "اللهم اغفر لي ما أسررت وما أعلنت", "اللهم اغفر لي ما أنت أعلم به مني", "اللهم اغفر لي ذنبي كله", "اللهم اغفر لي دقه وجله",
  "اللهم اغفر لي أوله وآخره", "اللهم اغفر لي علانيته وسره", "اللهم اغفر لي ذنبي واشرح لي صدري", "اللهم اغفر لي ذنبي ويسر لي أمري",
  "اللهم اغفر لي ذنبي وطهر قلبي", "اللهم اغفر لي ذنبي وحصن فرجي", "اللهم اغفر لي ذنبي ونور قبري", "اللهم اغفر لي ذنبي وثقل ميزاني",
  "اللهم اغفر لي ذنبي وبيض وجهي", "اللهم اغفر لي ذنبي وارفع درجتي", "اللهم اغفر لي ذنبي وتقبل توبتي", "اللهم اغفر لي ذنبي وأجب دعوتي",
  "اللهم اغفر لي ذنبي واقض حاجتي", "اللهم اغفر لي ذنبي وفرج همي", "اللهم اغفر لي ذنبي واكشف غمي", "اللهم اغفر لي ذنبي ونفس كربي",
  "اللهم اغفر لي ذنبي وأصلح بالي", "اللهم اغفر لي ذنبي واهد قلبي", "اللهم اغفر لي ذنبي وسدد لساني", "اللهم اغفر لي ذنبي وبارك لي في رزقي",
  "اللهم اغفر لي ذنبي وبارك لي في عمري", "اللهم اغفر لي ذنبي وبارك لي في أهلي", "اللهم اغفر لي ذنبي وبارك لي في ولدي", "اللهم اغفر لي ذنبي وبارك لي في عملي",
  "اللهم اغفر لي ذنبي وبارك لي في علمي", "اللهم اغفر لي ذنبي وبارك لي في ديني", "اللهم اغفر لي ذنبي وبارك لي في دنياي", "اللهم اغفر لي ذنبي وبارك لي في آخرتي",
  "اللهم اغفر لي ذنبي وبارك لي في كل شأني", "أستغفر الله عدد خلقه", "أستغفر الله رضا نفسه", "أستغفر الله زنة عرشه",
  "أستغفر الله مداد كلماته", "أستغفر الله عدد ما خلق", "أستغفر الله ملء ما خلق", "أستغفر الله عدد ما في الأرض والسماء",
  "أستغفر الله ملء ما في الأرض والسماء", "أستغفر الله عدد ما أحصى كتابه", "أستغفر الله ملء ما أحصى كتابه", "أستغفر الله عدد كل شيء",
  "أستغفر الله ملء كل شيء", "أستغفر الله من كل ذنب", "أستغفر الله من كل خطيئة", "أستغفر الله من كل معصية",
  "أستغفر الله من كل زلة", "أستغفر الله من كل غفلة", "أستغفر الله من كل سيئة", "أستغفر الله من كل ما يغضب الله",
  "أستغفر الله من كل ما لا يرضي الله", "أستغفر الله من كل ما يبعد عن الله", "أستغفر الله من كل ما يحجب عن الله", "أستغفر الله من كل ما يظلم القلب",
  "أستغفر الله من كل ما يقسي القلب", "أستغفر الله من كل ما يمرض القلب", "أستغفر الله من كل ما يميت القلب", "أستغفر الله من كل ما يفسد العمل",
  "أستغفر الله من كل ما ينقص الأجر", "أستغفر الله من كل ما يذهب البركة", "أستغفر الله من كل ما يجلب النقمة", "أستغفر الله من كل ما يمنع الرحمة",
  "أستغفر الله من كل ما يقطع الصلة بالله", "أستغفر الله من كل ما يوجب سخط الله", "أستغفر الله من كل ما يستحق عقاب الله", "أستغفر الله من كل ما يخالف أمر الله",
  "أستغفر الله من كل ما يضاد شرع الله", "أستغفر الله من كل ما ينافي توحيد الله", "أستغفر الله من كل ما يخدش إيماني", "أستغفر الله من كل ما يضعف يقيني",
  "أستغفر الله من كل ما يشوش فكري", "أستغفر الله من كل ما يشتت شملي", "أستغفر الله من كل ما يفرق جمعنا", "أستغفر الله من كل ما يوهن عزمي",
  "أستغفر الله من كل ما يثبط همتي", "أستغفر الله من كل ما يقلل خشيتي", "أستغفر الله من كل ما يذهب حيائي", "أستغفر الله من كل ما يفسد خلقي",
  "أستغفر الله من كل ما يضر عباد الله", "أستغفر الله من كل ما يسيء لخلق الله", "أستغفر الله من كل ما يظلم أنفسنا", "أستغفر الله من كل ما يظلم غيرنا",
  "أستغفر الله من كل ما ندمنا عليه", "أستغفر الله من كل ما سنندم عليه", "أستغفر الله دائماً وأبداً", "أستغفر الله في كل حين"
];

const TAZEEM_PHRASES = [
  "الله أكبر", "لا إله إلا الله", "لا حول ولا قوة إلا بالله", "الحمد لله حمداً كثيراً",
  "الله أكبر كبيراً", "والحمد لله كثيراً", "وسبحان الله بكرة وأصيلاً", "لا إله إلا الله وحده لا شريك له",
  "له الملك وله الحمد", "وهو على كل شيء قدير", "لا إله إلا الله الملك الحق المبين", "لا إله إلا الله العظيم الحليم",
  "لا إله إلا الله رب العرش العظيم", "لا إله إلا الله رب السموات ورب الأرض", "ورب العرش الكريم", "يا حي يا قيوم",
  "يا ذا الجلال والإكرام", "يا بديع السموات والأرض", "يا نور السموات والأرض", "يا قيوم السموات والأرض",
  "يا مالك الملك", "يا من له الأسماء الحسنى", "يا من له الصفات العلى", "يا من له الكبرياء في السموات والأرض",
  "يا من هو العلي العظيم", "يا من هو الغفور الرحيم", "يا من هو التواب الكريم", "يا من هو اللطيف الخبير",
  "يا من هو السميع البصير", "يا من هو الواحد الأحد", "يا من هو الصمد الذي لم يلد ولم يولد", "ولم يكن له كفواً أحد",
  "تعالى الله عما يشركون", "تعالى الله الملك الحق", "سبحان الله عما يصفون", "الحمد لله رب العالمين",
  "الحمد لله الذي هدانا لهذا", "الحمد لله الذي بنعمته تتم الصالحات", "الحمد لله على كل حال", "الحمد لله في السراء والضراء",
  "الحمد لله عدد خلقه", "الحمد لله رضا نفسه", "الحمد لله زنة عرشه", "الحمد لله مداد كلماته",
  "الله أكبر عدد ما خلق", "الله أكبر ملء ما خلق", "الله أكبر عدد ما في الأرض والسماء", "الله أكبر ملء ما في الأرض والسماء",
  "لا إله إلا الله عدد ما أحصى كتابه", "لا إله إلا الله ملء ما أحصى كتابه", "لا حول ولا قوة إلا بالله عدد كل شيء", "لا حول ولا قوة إلا بالله ملء كل شيء",
  "عظم الله شأنه", "جل جلاله", "تقدست أسماؤه", "تبارك اسمه",
  "وتعالى جده", "ولا إله غيره", "عز وجل", "سبحانه وتعالى",
  "ما شاء الله لا قوة إلا بالله", "حسبي الله ونعم الوكيل", "نعم المولى ونعم النصير", "توكلت على الله",
  "اعتصمت بالله", "استعنت بالله", "فوضت أمري إلى الله", "إن الله بصير بالعباد",
  "يا رب لك الحمد كما ينبغي لجلال وجهك", "ولعظيم سلطانك", "رضيت بالله رباً", "وبالإسلام ديناً",
  "وبمحمد صلى الله عليه وسلم نبياً ورسولاً", "اللهم أنت ربي لا إله إلا أنت", "خلقتني وأنا عبدك", "وأنا على عهدك ووعدك ما استطعت",
  "أعوذ بك من شر ما صنعت", "أبوء لك بنعمتك علي", "وأبوء بذنبي فاغفر لي", "فإنه لا يغفر الذنوب إلا أنت",
  "اللهم صل وسلم على نبينا محمد", "اللهم بارك على نبينا محمد", "اللهم عظم قدر نبينا محمد", "اللهم ارفع ذكر نبينا محمد",
  "يا الله يا رحمن", "يا رحيم يا ملك", "يا قدوس يا سلام", "يا مؤمن يا مهيمن",
  "يا عزيز يا جبار", "يا متكبر يا خالق", "يا بارئ يا مصور", "يا غفار يا قهار",
  "يا وهاب يا رزاق", "يا فتاح يا عليم", "يا قابض يا باسط", "يا خافض يا رافع",
  "يا معز يا مذل", "يا سميع يا بصير", "يا حكم يا عدل", "يا لطيف يا خبير",
  "يا حليم يا عظيم", "يا غفور يا شكور", "يا علي يا كبير", "يا حفيظ يا مقيت"
];

type TasbihMode = 'names' | 'tasbih' | 'istighfar' | 'tazeem';

const TASBIH_MODE_KEY = 'midad_tasbih_mode';
const TASBIH_COUNT_KEY = 'midad_tasbih_count';

const getPhrasesByMode = (targetMode: TasbihMode): string[] => {
  switch (targetMode) {
    case 'names': return NAMES_OF_ALLAH;
    case 'tasbih': return TASBIH_PHRASES;
    case 'istighfar': return ISTIGHFAR_PHRASES;
    case 'tazeem': return TAZEEM_PHRASES;
  }
};

export const TasbihSection: React.FC = () => {
  const [mode, setMode] = useState<TasbihMode>(() => {
    const saved = safeLocalStorageGet(TASBIH_MODE_KEY);
    if (saved === 'names' || saved === 'tasbih' || saved === 'istighfar' || saved === 'tazeem') {
      return saved;
    }
    return 'names';
  });
  const [count, setCount] = useState<number>(() => {
    const raw = safeLocalStorageGet(TASBIH_COUNT_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 && parsed < 99 ? parsed : 0;
  });
  const [shuffledList, setShuffledList] = useState<string[]>([]);
  const [currentItem, setCurrentItem] = useState('');
  const [isAnimating, setIsAnimating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [copied, setCopied] = useState(false);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const shuffle = (array: string[]) => {
    const newArr = [...array];
    for (let i = newArr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    return newArr;
  };

  const initList = useCallback((targetMode: TasbihMode, preserveCount = false) => {
    const shuffled = shuffle(getPhrasesByMode(targetMode));
    setShuffledList(shuffled);
    if (preserveCount) {
      setCurrentItem(shuffled[count % Math.max(shuffled.length, 1)] || '');
    } else {
      setCurrentItem(shuffled[0] || '');
      setCount(0);
      safeLocalStorageSet(TASBIH_COUNT_KEY, '0');
    }
  }, [count]);

  useEffect(() => {
    safeLocalStorageSet(TASBIH_MODE_KEY, mode);
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      initList(mode, true);
    } else {
      initList(mode, false);
    }
  }, [mode]);

  const handlePress = () => {
    if (isAnimating) return;
    setIsAnimating(true);

    const nextCount = count + 1;
    if (nextCount >= 99) {
      setCount(0);
      safeLocalStorageSet(TASBIH_COUNT_KEY, '0');
      initList(mode, false);
      window.dispatchEvent(new CustomEvent('log_spiritual_event', {
        detail: {
          content: `أتممت دورة تسبيح كاملة (99 مرة) في وضع ${mode === 'names' ? 'الأسماء الحسنى' : mode === 'tasbih' ? 'التسبيح' : mode === 'istighfar' ? 'الاستغفار' : 'التعظيم'}`,
          icon: '📿',
          type: 'tasbih'
        }
      }));
    } else {
      setCount(nextCount);
      safeLocalStorageSet(TASBIH_COUNT_KEY, String(nextCount));
      if (shuffledList.length > 0) {
        setCurrentItem(shuffledList[nextCount % shuffledList.length]);
      }
    }

    if (animTimerRef.current) clearTimeout(animTimerRef.current);
    animTimerRef.current = setTimeout(() => setIsAnimating(false), 70);
  };

  const reset = () => {
    initList(mode, false);
  };

  const rotation = (count / 99) * 360;
  const isDay = count < 50;

  return (
    <div className="flex flex-col items-center justify-center py-6 sm:py-10 px-3 sm:px-6 relative overflow-hidden">
      {/* Header Controls */}
      <div className="w-full max-w-2xl flex justify-between items-center gap-2 mb-6 sm:mb-10 z-10">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            aria-label="اختيار وضع الذكر"
            className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-[#fbfaf6] dark:bg-[#0d1715] border border-emerald-900/12 dark:border-white/10 text-[#11221d] dark:text-[#e6c687] hover:scale-105 transition-all shadow-sm cursor-pointer"
            title="اختيار الذكر"
          >
            <Settings2 size={20} />
          </button>
          {canNativeShare() && (
            <button
              type="button"
              onClick={() => {
                safeShare({
                  title: 'السبحة الإلكترونية',
                  text: currentItem,
                });
              }}
              aria-label="مشاركة الذكر"
              className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-[#fbfaf6] dark:bg-[#0d1715] border border-emerald-900/12 dark:border-white/10 text-[#11221d] dark:text-[#e6c687] hover:scale-105 transition-all shadow-sm cursor-pointer"
              title="مشاركة"
            >
              <Share2 size={20} />
            </button>
          )}
        </div>
        <div className="flex flex-col items-center text-center">
          <h2 className="text-2xl sm:text-3xl font-black text-[#11221d] dark:text-[#e6c687] tracking-tight">السبحة الإلكترونية</h2>
          <div className="h-1 w-14 mt-1 bg-gradient-to-r from-transparent via-[#0d8a60] dark:via-[#2bd496] to-transparent rounded-full" />
        </div>
        <button
          type="button"
          onClick={reset}
          aria-label="إعادة ضبط العداد"
          className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-[#fbfaf6] dark:bg-[#0d1715] border border-emerald-900/12 dark:border-white/10 text-[#11221d] dark:text-[#e6c687] hover:scale-105 transition-all shadow-sm cursor-pointer"
          title="إعادة ضبط"
        >
          <RefreshCw size={20} className={isAnimating ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Mode Settings Panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0, y: -12 }}
            animate={{ height: 'auto', opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -12 }}
            className="w-full max-w-xl mb-6 overflow-hidden z-20"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 bg-[#fbfaf6] dark:bg-[#0d1715] rounded-2xl border border-emerald-900/12 dark:border-white/10 shadow-lg">
              {[
                { id: 'names', label: 'الأسماء الحسنى' },
                { id: 'tasbih', label: 'تسبيح' },
                { id: 'istighfar', label: 'استغفار' },
                { id: 'tazeem', label: 'تعظيم' }
              ].map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => { setMode(m.id as TasbihMode); setShowSettings(false); }}
                  className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                    mode === m.id
                      ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] shadow-md'
                      : 'bg-white dark:bg-[#101a18] text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-50 dark:hover:bg-white/10 border border-emerald-900/10 dark:border-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Responsive Tasbih Display (Single lightweight 33-bead ring) */}
      <div className="relative w-[300px] h-[300px] sm:w-[356px] sm:h-[356px] [--tasbih-r:132px] sm:[--tasbih-r:156px] flex items-center justify-center mb-10">
        <div className="absolute inset-2 rounded-full border-4 border-dashed border-[#0d8a60]/15 dark:border-[#e6c687]/15" />

        {Array.from({ length: 33 }).map((_, i) => {
          const angleRad = (((i / 33) * 360 + rotation) * Math.PI) / 180;
          const isActive = i === Math.floor(count % 33);
          const isGoldBead = i % 11 === 0;
          return (
            <motion.div
              key={i}
              className={`absolute w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full shadow-sm ${
                isActive
                  ? 'bg-gradient-to-br from-[#2bd496] to-[#0a6d4c] z-20 shadow-[0_0_12px_rgba(43,212,150,0.65)] border border-white/75'
                  : isGoldBead
                  ? 'bg-[#b68a38]/55 dark:bg-[#e6c687]/55'
                  : 'bg-[#0d8a60]/28 dark:bg-[#2bd496]/25'
              }`}
              style={{
                left: `calc(50% + ${Math.cos(angleRad).toFixed(4)} * var(--tasbih-r) - 7px)`,
                top: `calc(50% + ${Math.sin(angleRad).toFixed(4)} * var(--tasbih-r) - 7px)`,
              }}
              animate={{ scale: isActive ? 1.4 : 1, opacity: isActive ? 1 : 0.72 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            />
          );
        })}

        {/* Central Cycle */}
        <motion.div
          role="button"
          tabIndex={0}
          aria-label={`تسبيح: ${currentItem}، العداد ${count + 1} من 99`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handlePress();
            }
          }}
          className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-full bg-[#fbfaf6] dark:bg-[#0d1715] shadow-xl flex flex-col items-center justify-center p-6 sm:p-8 text-center cursor-pointer border-4 border-[#0d8a60]/20 dark:border-[#e6c687]/25 group overflow-hidden transition-all select-none focus:outline-none focus:ring-2 focus:ring-[#0d8a60]"
          onClick={handlePress}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
        >
          <motion.div
            className="absolute top-4 right-4 text-[#b68a38]/10 dark:text-[#e6c687]/8 pointer-events-none"
            animate={{ rotate: rotation }}
            transition={{ type: "spring", stiffness: 50 }}
          >
            {isDay ? <Sun size={110} /> : <Moon size={110} />}
          </motion.div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentItem}
              initial={{ y: 18, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -18, opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="z-10 flex flex-col items-center w-full"
            >
              <h3 className="text-2xl sm:text-3xl font-black text-[#11221d] dark:text-[#f3efe6] mb-2.5 font-amiri leading-snug drop-shadow-sm line-clamp-3">
                {currentItem}
              </h3>
              <div className="flex items-center justify-center gap-1.5 px-3 py-1 bg-[#c9a45c]/15 dark:bg-[#e6c687]/12 rounded-full text-[#8a6523] dark:text-[#e6c687] mb-3 border border-[#b68a38]/25 dark:border-[#e6c687]/25">
                <Sparkles size={12} />
                <span className="text-[11px] font-bold">
                  {mode === 'names' ? 'اسم الله' : mode === 'tasbih' ? 'تسبيح' : mode === 'istighfar' ? 'استغفار' : 'تعظيم'}
                </span>
              </div>
              <div className="flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300">
                <ReadAloud
                  text={currentItem}
                  buttonClassName="p-2 rounded-xl bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform shadow-xs"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void safeCopyToClipboard(currentItem);
                    setCopied(true);
                    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                    copyTimerRef.current = setTimeout(() => setCopied(false), 1500);
                  }}
                  aria-label="نسخ الذكر"
                  className="p-2 rounded-xl bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs cursor-pointer"
                  title="نسخ"
                >
                  {copied ? <Check size={16} className="text-[#0d8a60] dark:text-[#34f5a8]" /> : <Copy size={16} />}
                </button>
                {canNativeShare() && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      safeShare({
                        title: 'الذكر الحكيم',
                        text: currentItem,
                      });
                    }}
                    aria-label="مشاركة الذكر"
                    className="p-2 rounded-xl bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs cursor-pointer"
                    title="مشاركة"
                  >
                    <Share2 size={16} />
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          <motion.div
            className="absolute inset-0 bg-gradient-to-br from-[#0d8a60]/12 dark:from-[#2bd496]/12 to-transparent pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: isAnimating ? 1 : 0 }}
          />
        </motion.div>

        {/* Counter Badge */}
        <motion.div
          className="absolute -bottom-4 bg-gradient-to-br from-[#0d8a60] to-[#0a6d4c] dark:from-[#2bd496] dark:to-[#18a873] text-white dark:text-[#052016] px-6 py-2 rounded-2xl font-black text-2xl shadow-xl border border-white/25 z-30 flex items-baseline gap-1.5 tabular-nums"
          key={count}
          initial={{ scale: 0.92 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 18 }}
        >
          <span>{count + 1}</span>
          <span className="text-xs opacity-75 font-bold">/ 99</span>
        </motion.div>
      </div>

      {/* Instructions */}
      <div className="text-center max-w-md relative z-10">
        <p className="text-[#526860] dark:text-[#9fb1ab] text-sm sm:text-base font-medium leading-relaxed">
          انقر على الدائرة للتسبيح؛ تتجدد الأذكار تلقائياً دون تكرار حتى اكتمال الدورة.
        </p>
      </div>
    </div>
  );
};
