import { motion, AnimatePresence } from 'motion/react';
import { X, BookOpen, Book, Mic, Settings2, Compass, Heart, Sparkles, Navigation, Monitor } from 'lucide-react';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface UserGuideProps {
  show: boolean;
  onClose: () => void;
}

export const UserGuide = ({ show, onClose }: UserGuideProps) => {
  useModalBehavior(show, onClose);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-emerald-950/45 dark:bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="دليل المستخدم الشامل"
            initial={{ scale: 0.94, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, y: 20, opacity: 0 }}
            className="bg-[#fbfaf6] dark:bg-[#0d1715] rounded-[2rem] w-full max-w-2xl max-h-[85vh] overflow-hidden shadow-2xl border border-[#b68a38]/25 dark:border-[#e6c687]/20"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 sm:p-6 border-b border-emerald-900/10 dark:border-white/[0.08] flex justify-between items-center bg-[#f2efe6] dark:bg-[#101a18]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 text-[#0c7f57] dark:text-[#34f5a8] rounded-xl border border-[#0d8a60]/20 dark:border-[#2bd496]/25">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#11221d] dark:text-[#f3efe6]">دليل المستخدم الشامل</h2>
                  <p className="text-xs text-[#526860] dark:text-[#8ea09b]">كيفية الاستخدام والتحكم في منصة مداد الرحمن</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={onClose}
                aria-label="إغلاق الدليل"
                className="p-2 hover:bg-emerald-900/10 dark:hover:bg-white/10 rounded-xl transition-all text-[#11221d] dark:text-[#e6c687] active:scale-90 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content */}
            <div className="p-4 sm:p-6 overflow-y-auto max-h-[calc(85vh-84px)] custom-scrollbar text-right space-y-8" dir="rtl">
              
              {/* Introduction */}
              <section className="mb-8">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-1.5 h-8 bg-[#0d8a60] dark:bg-[#2bd496] rounded-full shadow-[0_0_10px_rgba(43,212,150,0.45)]"></div>
                  <h3 className="text-2xl font-bold text-[#11221d] dark:text-[#f3efe6]">مرحباً بك في "مداد الرحمن"</h3>
                </div>
                <p className="text-base sm:text-lg leading-relaxed text-[#2c443c] dark:text-[#d5dedb] font-vazir">
                  هذا التطبيق ليس مجرد مصحف رقمي، بل هو رفيق ذكي لرحلتك مع كتاب الله. تم تصميمه ليكون "محراباً" إلكترونياً يجمع بين قدسية النص وذكاء التقنية، ليوفر لك تجربة تدبر فريدة وعميقة.
                </p>
                <div className="mt-4 p-4 bg-[#0d8a60]/10 dark:bg-[#2bd496]/10 rounded-2xl border border-[#0d8a60]/25 dark:border-[#2bd496]/25">
                  <p className="text-sm font-bold text-[#0c7f57] dark:text-[#34f5a8] flex items-center gap-2">
                    <Sparkles size={16} /> تجربة النور المتكاملة:
                  </p>
                  <p className="text-sm text-[#1e352e] dark:text-[#c7d6d1] mt-1">
                    تنقل بسلاسة عبر شريط التبويب الموحد (الرئيسية، القرآن، المساعد «نور»، القبلة، والمزيد) مع تناسق لوني مريح للعين في الوضعين النهاري والليلي.
                  </p>
                </div>
              </section>

              {/* Core Features Grid */}
              <section className="mb-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-1.5 h-8 bg-[#b68a38] dark:bg-[#e6c687] rounded-full"></div>
                  <h3 className="text-2xl font-bold text-[#11221d] dark:text-[#f3efe6]">الميزات الذكية وكيفية استخدامها</h3>
                </div>
                
                <div className="grid gap-4 sm:gap-5">
                  {/* Noor AI Assistant */}
                  <div className="group noor-card-emerald p-5 sm:p-6 rounded-2xl transition-all relative overflow-hidden">
                    <div className="flex items-start gap-4 relative z-10">
                      <div className="p-3 bg-gradient-to-br from-[#0d8a60] to-[#0a6d4c] dark:from-[#2bd496] dark:to-[#18a873] rounded-xl shadow-md text-white dark:text-[#052016] shrink-0">
                        <Sparkles size={22} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-lg sm:text-xl text-[#11221d] dark:text-[#f3efe6] mb-2">نور - مساعدك الإسلامي</h4>
                        <p className="text-[#2c443c] dark:text-[#d5dedb] leading-relaxed text-sm sm:text-base mb-3">
                          بوابتك للتدبر العميق. اسأل عن معاني الآيات، أسباب النزول، الأحكام الفقهية، أو اطلب خطة لحفظ ومراجعة السور.
                        </p>
                        <div className="bg-white/80 dark:bg-black/25 p-3 rounded-xl border border-emerald-900/10 dark:border-white/10">
                          <p className="text-xs font-bold text-[#0c7f57] dark:text-[#34f5a8] flex items-center gap-1.5">
                            <Compass size={14} /> الوصول السريع:
                          </p>
                          <p className="text-xs sm:text-sm text-[#2c443c] dark:text-[#c7d6d1] mt-1">
                            اضغط على تبويب <strong>«المساعد»</strong> في شريط التنقل للوصول إلى بطاقات التفسير والفقه، أو افتح نافذة المحادثة الكاملة والأدوات المتقدمة من قائمة <strong>«المزيد»</strong>.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Ayah Context Menu */}
                  <div className="group noor-card-gold p-5 sm:p-6 rounded-2xl">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-[#c9a45c]/16 dark:bg-[#e6c687]/12 rounded-xl text-[#8a6523] dark:text-[#e6c687] border border-[#b68a38]/25 shrink-0">
                        <Navigation size={22} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-lg sm:text-xl text-[#11221d] dark:text-[#f3efe6] mb-2">قائمة الخيارات السريعة للآية</h4>
                        <p className="text-[#2c443c] dark:text-[#d5dedb] leading-relaxed text-sm sm:text-base">
                          <strong>اضغط مطولاً</strong> على أي آية (أو انقر بزر الفأرة الأيمن) لتظهر لك قائمة الخيارات:
                        </p>
                        <ul className="mt-2.5 space-y-1.5 text-sm text-[#2c443c] dark:text-[#c7d6d1] list-disc list-inside pr-2">
                          <li>تحليل القراءات العشر المتواترة للآية.</li>
                          <li>الوصول الفوري لتفاسير كبار العلماء (ابن كثير، الطبري، الميسر).</li>
                          <li>طلب تفسير فوري مدعوم بالذكاء الاصطناعي.</li>
                        </ul>
                        <div className="mt-3 bg-[#0d8a60]/10 dark:bg-[#2bd496]/10 p-3 rounded-xl border border-[#0d8a60]/20">
                          <p className="text-xs font-bold text-[#0c7f57] dark:text-[#34f5a8] flex items-center gap-1.5">
                            <Book size={14} /> ميزة عملية:
                          </p>
                          <p className="text-xs sm:text-sm text-[#1e352e] dark:text-[#c7d6d1] mt-1">
                            التفاسير تفتح مباشرة في <strong>نافذة نور - مساعدك الإسلامي</strong> لمتابعة القراءة والرجوع للتفسير دون مغادرة موضعك في السورة.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Noor UI */}
                  <div className="group noor-card-emerald p-5 sm:p-6 rounded-2xl">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-[#0d8a60]/12 dark:bg-[#2bd496]/12 rounded-xl text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 shrink-0">
                        <Monitor size={22} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-lg sm:text-xl text-[#11221d] dark:text-[#f3efe6] mb-2">واجهة النور (Noor UI)</h4>
                        <p className="text-[#2c443c] dark:text-[#d5dedb] leading-relaxed text-sm sm:text-base">
                          تم تصميم واجهة القراءة "النور" لتكون بؤرة للتركيز والصفاء الذهني، بإضاءة هادئة وتصميم يقلل المشتتات للتدبر في آيات الله بوضوح.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Octagram */}
                  <div className="group noor-card-gold p-5 sm:p-6 rounded-2xl">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-[#c9a45c]/16 dark:bg-[#e6c687]/12 rounded-xl text-[#8a6523] dark:text-[#e6c687] border border-[#b68a38]/25 shrink-0">
                        <Settings2 size={22} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-lg sm:text-xl text-[#11221d] dark:text-[#f3efe6] mb-2">النجمة الثمانية التفاعلية</h4>
                        <p className="text-[#2c443c] dark:text-[#d5dedb] leading-relaxed text-sm sm:text-base">
                          في أعلى الصفحة الرئيسية، ستجد نجمة ثمانية مزخرفة. انقر عليها لتشغيل التدرج التفاعلي وإعادة التوليد الروحاني الهادئ.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Search & Voice */}
                  <div className="group noor-card-emerald p-5 sm:p-6 rounded-2xl">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-[#0d8a60]/12 dark:bg-[#2bd496]/12 rounded-xl text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 shrink-0">
                        <Mic size={22} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-lg sm:text-xl text-[#11221d] dark:text-[#f3efe6] mb-2">البحث الصوتي والنصي</h4>
                        <p className="text-[#2c443c] dark:text-[#d5dedb] leading-relaxed text-sm sm:text-base">
                          ابحث عن السور أو الآيات بكتابة أسمائها أو أرقامها، أو استخدم <strong>البحث الصوتي</strong> عبر أيقونة الميكروفون للتحدث مباشرة.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Quick Tips */}
              <section className="mb-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-1.5 h-8 bg-[#0d8a60] dark:bg-[#2bd496] rounded-full"></div>
                  <h3 className="text-2xl font-bold text-[#11221d] dark:text-[#f3efe6]">نصائح سريعة</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 bg-[#f8f6f0] dark:bg-[#101a18] rounded-2xl border border-emerald-900/10 dark:border-white/[0.08]">
                    <p className="text-[#11221d] dark:text-[#f3efe6] font-bold mb-1">تغيير الخط والحجم</p>
                    <p className="text-sm text-[#526860] dark:text-[#9fb1ab]">من قائمة الإعدادات، يمكنك اختيار نوع الخط العربي الذي يريح عينك وتعديل حجمه.</p>
                  </div>
                  <div className="p-5 bg-[#f8f6f0] dark:bg-[#101a18] rounded-2xl border border-emerald-900/10 dark:border-white/[0.08]">
                    <p className="text-[#11221d] dark:text-[#f3efe6] font-bold mb-1">الوضع الليلي والنهاري</p>
                    <p className="text-sm text-[#526860] dark:text-[#9fb1ab]">استخدم زر تبديل المظهر في الشريط العلوي أو قائمة المزيد لراحة أكبر أثناء القراءة.</p>
                  </div>
                  <div className="p-5 bg-[#f8f6f0] dark:bg-[#101a18] rounded-2xl border border-emerald-900/10 dark:border-white/[0.08]">
                    <p className="text-[#11221d] dark:text-[#f3efe6] font-bold mb-1">المحفوظات (Bookmarks)</p>
                    <p className="text-sm text-[#526860] dark:text-[#9fb1ab]">اضغط على أيقونة النجمة بجانب أي آية لحفظها والرجوع إليها لاحقاً من قسم المحفوظات في قائمة المزيد.</p>
                  </div>
                  <div className="p-5 bg-[#f8f6f0] dark:bg-[#101a18] rounded-2xl border border-emerald-900/10 dark:border-white/[0.08]">
                    <p className="text-[#11221d] dark:text-[#f3efe6] font-bold mb-1">مشاركة الآيات</p>
                    <p className="text-sm text-[#526860] dark:text-[#9fb1ab]">يمكنك نسخ نص الآية أو مشاركتها مباشرة مع أصدقائك أو تلاوتها بأصوات القراء.</p>
                  </div>
                </div>
              </section>

              {/* Footer Quote */}
              <div className="mt-8 bg-gradient-to-br from-[#0d8a60]/10 to-[#c9a45c]/12 dark:from-[#2bd496]/10 dark:to-[#e6c687]/10 p-8 sm:p-10 rounded-[2rem] text-center border border-dashed border-[#b68a38]/40 dark:border-[#e6c687]/35 relative overflow-hidden">
                <div className="absolute -top-8 -left-8 text-[#0d8a60]/10 dark:text-[#2bd496]/10 rotate-12 pointer-events-none">
                  <Heart size={140} fill="currentColor" />
                </div>
                <p className="text-2xl sm:text-3xl font-bold text-[#11221d] dark:text-[#e6c687] mb-3 relative z-10 font-quran">
                  "خيركم من تعلم القرآن وعلمه"
                </p>
                <p className="text-[#526860] dark:text-[#9fb1ab] text-base sm:text-lg relative z-10">
                  نسأل الله أن يجعل هذا العمل خالصاً لوجهه الكريم، وأن يكون حجة لنا لا علينا.
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
