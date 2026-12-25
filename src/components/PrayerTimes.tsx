import { useState, useEffect } from 'react';
import { Coordinates, CalculationMethod, PrayerTimes, SunnahTimes } from 'adhan';
import { format, formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Clock, MapPin, ChevronDown, ChevronUp, Globe, Share2, Copy } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ReadAloud } from './ReadAloud';
import { canNativeShare, safeCopyToClipboard, safeShare } from '../lib/utils';

const PRAYER_NAMES_AR: Record<string, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
  imsak: 'الإمساك',
  midnight: 'منتصف الليل',
  lastthird: 'الثلث الأخير',
};

const MAJOR_CITIES = [
  { name: 'مكة المكرمة', country: 'السعودية', lat: 21.4225, lng: 39.8262 },
  { name: 'المدينة المنورة', country: 'السعودية', lat: 24.4672, lng: 39.6068 },
  { name: 'القاهرة', country: 'مصر', lat: 30.0444, lng: 31.2357 },
  { name: 'الدار البيضاء', country: 'المغرب', lat: 33.5731, lng: -7.5898 },
  { name: 'الجزائر', country: 'الجزائر', lat: 36.7538, lng: 3.0588 },
  { name: 'تونس', country: 'تونس', lat: 36.8065, lng: 10.1815 },
  { name: 'دبي', country: 'الإمارات', lat: 25.2048, lng: 55.2708 },
  { name: 'إسطنبول', country: 'تركيا', lat: 41.0082, lng: 28.9784 },
  { name: 'عمان', country: 'الأردن', lat: 31.9454, lng: 35.9284 },
  { name: 'بيروت', country: 'لبنان', lat: 33.8938, lng: 35.5018 },
  { name: 'بغداد', country: 'العراق', lat: 33.3152, lng: 44.3661 },
  { name: 'الكويت', country: 'الكويت', lat: 29.3759, lng: 47.9774 },
  { name: 'الدوحة', country: 'قطر', lat: 25.2854, lng: 51.5310 },
  { name: 'مسقط', country: 'عمان', lat: 23.5859, lng: 58.4059 },
  { name: 'المنامة', country: 'البحرين', lat: 26.2285, lng: 50.5860 },
  { name: 'القدس', country: 'فلسطين', lat: 31.7683, lng: 35.2137 },
];

import {
  DEFAULT_CITY_LOCATION,
  loadSavedCity,
  saveCity,
} from '../lib/locationPreference';

const loadSavedPrayerCoords = loadSavedCity;
const savePrayerCoords = (next: { lat: number; lng: number; name?: string }) =>
  saveCity({ lat: next.lat, lng: next.lng, name: next.name || 'موقعي الحالي' });

export const PrayerTimesCard = () => {
  const [coords, setCoords] = useState<{ lat: number; lng: number; name?: string } | null>(() => loadSavedPrayerCoords() || DEFAULT_CITY_LOCATION);
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [sunnahTimes, setSunnahTimes] = useState<SunnahTimes | null>(null);
  const [nextPrayer, setNextPrayer] = useState<{ name: string; time: Date } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showCityMenu, setShowCityMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectCity = (next: { lat: number; lng: number; name?: string }) => {
    setCoords(next);
    setError(null);
    savePrayerCoords(next);
    setShowCityMenu(false);
  };

  const detectLocation = (silent = false) => {
    setError(null);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            name: 'موقعي الحالي',
          };
          setCoords(next);
          savePrayerCoords(next);
          setShowCityMenu(false);
        },
        () => {
          if (!silent) {
            setError('تعذر تحديد الموقع تلقائياً. اختر مدينتك يدوياً من القائمة.');
          }
        },
        { timeout: 8000, maximumAge: 5 * 60 * 1000 }
      );
    } else if (!silent) {
      setError('المتصفح لا يدعم تحديد الموقع. يمكنك اختيار مدينتك من القائمة.');
    }
  };

  useEffect(() => {
    if (loadSavedPrayerCoords()) return;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (status.state === 'granted') {
            detectLocation(true);
          }
        })
        .catch(() => {
          // Permissions API unavailable; wait for explicit user click
        });
    }
  }, []);

  useEffect(() => {
    if (!coords) return;

    const coordinates = new Coordinates(coords.lat, coords.lng);
    const params = CalculationMethod.MuslimWorldLeague();

    const updatePrayerState = () => {
      const now = new Date();
      const ptCurrent = new PrayerTimes(coordinates, now, params);
      const stCurrent = new SunnahTimes(ptCurrent);
      setPrayerTimes(ptCurrent);
      setSunnahTimes(stCurrent);

      const next = ptCurrent.nextPrayer();
      if (next !== 'none') {
        setNextPrayer({
          name: next,
          time: ptCurrent.timeForPrayer(next)!,
        });
      } else {
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const ptTomorrow = new PrayerTimes(coordinates, tomorrow, params);
        setNextPrayer({
          name: 'fajr',
          time: ptTomorrow.fajr,
        });
      }
    };

    updatePrayerState();
    const interval = setInterval(updatePrayerState, 60000);

    return () => clearInterval(interval);
  }, [coords]);

  if (!prayerTimes || !nextPrayer) return null;

  const prayers = [
    { id: 'fajr', time: prayerTimes.fajr },
    { id: 'sunrise', time: prayerTimes.sunrise },
    { id: 'dhuhr', time: prayerTimes.dhuhr },
    { id: 'asr', time: prayerTimes.asr },
    { id: 'maghrib', time: prayerTimes.maghrib },
    { id: 'isha', time: prayerTimes.isha },
  ];

  return (
    <div className="w-full max-w-2xl mx-auto mb-2.5 relative">
      <motion.div
        layout
        className="bg-white/90 dark:bg-[#101a18]/92 backdrop-blur-xl rounded-2xl shadow-sm border border-emerald-900/15 dark:border-[#2bd496]/30 overflow-hidden"
      >
        <div className="flex items-stretch">
          <button
            type="button"
            className="flex-1 min-w-0 p-3 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-emerald-50/70 dark:hover:bg-white/[0.03] transition-colors"
            onClick={() => {
              const newExpanded = !isExpanded;
              setIsExpanded(newExpanded);
              if (newExpanded) {
                window.dispatchEvent(new CustomEvent('log_spiritual_event', {
                  detail: {
                    content: `اطلعت على مواقيت الصلاة لمدينة ${coords?.name || 'موقعي الحالي'}`,
                    icon: '🕌',
                    type: 'prayer'
                  }
                }));
              }
            }}
            aria-expanded={isExpanded}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="bg-emerald-500/12 dark:bg-[#2bd496]/14 p-2 rounded-xl text-emerald-700 dark:text-[#34f5a8] border border-emerald-500/20 dark:border-[#2bd496]/25 shrink-0">
                <Clock size={16} />
              </div>
              <div className="text-right min-w-0">
                <p className="text-[11.5px] sm:text-xs text-emerald-800 dark:text-[#34f5a8] font-bold truncate">
                  الصلاة القادمة: {PRAYER_NAMES_AR[nextPrayer.name]}
                  <span className="mr-1 font-medium text-emerald-900/65 dark:text-[#8ea09b]">· {coords?.name}</span>
                </p>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[#111c19] dark:text-[#f3efe6]">
                  <span className="text-sm sm:text-base font-bold font-mono tabular-nums whitespace-nowrap" dir="ltr">
                    {format(nextPrayer.time, 'hh:mm')} {format(nextPrayer.time, 'a') === 'AM' ? 'ص' : 'م'}
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-medium text-[#8a6523] dark:text-[#e6c687] whitespace-nowrap">
                    (بعد {formatDistanceToNow(nextPrayer.time, { locale: ar })})
                  </span>
                </div>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 px-2 shrink-0">
            <ReadAloud
              text={`الصلاة القادمة هي صلاة ${PRAYER_NAMES_AR[nextPrayer.name]} في تمام الساعة ${format(nextPrayer.time, 'hh:mm a')}`}
              iconSize={15}
              buttonClassName="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
            />
            <button
              type="button"
              onClick={() => {
                void safeCopyToClipboard(`الصلاة القادمة هي صلاة ${PRAYER_NAMES_AR[nextPrayer.name]} في تمام الساعة ${format(nextPrayer.time, 'hh:mm a')} بتوقيت ${coords?.name || 'موقعي الحالي'}`);
              }}
              className="min-w-[34px] min-h-[34px] p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors hidden sm:inline-flex items-center justify-center cursor-pointer"
              title="نسخ"
              aria-label="نسخ موعد الصلاة القادمة"
            >
              <Copy size={15} />
            </button>
            {canNativeShare() && (
              <button
                type="button"
                onClick={() => {
                  safeShare({
                    title: 'مواقيت الصلاة',
                    text: `الصلاة القادمة هي صلاة ${PRAYER_NAMES_AR[nextPrayer.name]} في تمام الساعة ${format(nextPrayer.time, 'hh:mm a')} بتوقيت ${coords?.name || 'موقعي الحالي'}`,
                  });
                }}
                className="min-w-[34px] min-h-[34px] p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors hidden sm:inline-flex items-center justify-center cursor-pointer"
                title="مشاركة"
                aria-label="مشاركة موعد الصلاة القادمة"
              >
                <Share2 size={15} />
              </button>
            )}
            {error && <MapPin size={14} className="text-rose-400" />}
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-2 text-emerald-800 dark:text-[#34f5a8] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
              aria-label={isExpanded ? 'إخفاء المواقيت' : 'عرض جميع المواقيت'}
            >
              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCityMenu(!showCityMenu)}
            className="min-w-[42px] px-3 border-r border-emerald-900/10 dark:border-white/[0.08] text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-50 dark:hover:bg-white/[0.05] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            title="اختيار المدينة"
            aria-label="اختيار المدينة"
          >
            <Globe size={17} />
          </button>
        </div>

        <AnimatePresence>
          {showCityMenu && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-emerald-50/70 dark:bg-[#0b1513] border-t border-emerald-900/10 dark:border-white/[0.08] overflow-hidden"
            >
              <div className="p-4 max-h-60 overflow-y-auto grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => detectLocation(false)}
                  className="col-span-2 p-3 rounded-xl bg-[#0d8a60] hover:bg-[#0b7450] text-white dark:bg-[#2bd496] dark:text-[#052016] font-bold flex items-center justify-center gap-2 mb-1 dark:hover:bg-[#34f5a8] transition-colors cursor-pointer"
                >
                  <MapPin size={16} /> تحديد تلقائي للموقع
                </button>
                {error && (
                  <p className="col-span-2 text-xs text-rose-600 dark:text-rose-300 text-center pb-1">
                    {error}
                  </p>
                )}
                {MAJOR_CITIES.map((city) => (
                  <button
                    type="button"
                    key={city.name}
                    onClick={() => selectCity({ lat: city.lat, lng: city.lng, name: city.name })}
                    className={`p-2 rounded-xl text-sm text-right border transition-all cursor-pointer ${coords?.name === city.name ? 'border-[#2bd496] bg-emerald-100/80 dark:bg-[#2bd496]/15 font-bold' : 'border-emerald-900/15 dark:border-white/[0.08] hover:bg-emerald-100/60 dark:hover:bg-white/[0.05]'}`}
                  >
                    <div className="text-[#111c19] dark:text-[#f3efe6]">{city.name}</div>
                    <div className="text-[10px] text-emerald-900/65 dark:text-[#8ea09b]">{city.country}</div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-emerald-900/10 dark:border-white/[0.08]"
            >
              <div className="grid grid-cols-3 gap-2 p-4">
                {prayers.map((p) => (
                  <div
                    key={p.id}
                    className={`p-3 rounded-2xl text-center transition-all border ${
                      nextPrayer.name === p.id
                        ? 'bg-[#2bd496]/18 border-[#2bd496]/60 text-[#0b3d2b] dark:text-[#f3efe6] shadow-[0_0_20px_-6px_rgba(43,212,150,0.45)]'
                        : 'bg-emerald-50/60 dark:bg-[#0b1513] border-emerald-900/10 dark:border-white/[0.06] text-[#111c19] dark:text-[#e8e4da]'
                    }`}
                  >
                    <p className="text-xs opacity-75 mb-1">{PRAYER_NAMES_AR[p.id]}</p>
                    <p className="font-bold font-mono tabular-nums flex items-center justify-center gap-1" dir="ltr">
                      <span>{format(p.time, 'hh:mm')}</span>
                      <span className="text-[10px]">{format(p.time, 'a') === 'AM' ? 'ص' : 'م'}</span>
                    </p>
                  </div>
                ))}
              </div>
              {sunnahTimes && (
                <div className="px-4 pb-4 flex justify-between text-[11px] text-[#8a6523] dark:text-[#e6c687] font-bold opacity-90">
                  <span className="flex items-center gap-1">
                    {PRAYER_NAMES_AR.lastthird}: <span dir="ltr" className="font-mono tabular-nums">{format(sunnahTimes.lastThirdOfTheNight, 'hh:mm')} {format(sunnahTimes.lastThirdOfTheNight, 'a') === 'AM' ? 'ص' : 'م'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    {PRAYER_NAMES_AR.midnight}: <span dir="ltr" className="font-mono tabular-nums">{format(sunnahTimes.middleOfTheNight, 'hh:mm')} {format(sunnahTimes.middleOfTheNight, 'a') === 'AM' ? 'ص' : 'م'}</span>
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
