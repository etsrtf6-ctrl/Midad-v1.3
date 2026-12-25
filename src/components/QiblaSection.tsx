import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'motion/react';
import { MapPin, AlertCircle, Share2, RefreshCw, Compass, Navigation } from 'lucide-react';
import { safeShare, canNativeShare, formatCoordinates } from '../lib/utils';
import {
  DEFAULT_CITY_LOCATION,
  loadSavedCity,
  saveCity,
} from '../lib/locationPreference';
import {
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  extractAbsoluteCompassHeading,
  getArabicDirectionLabel,
  isAlignedWithQibla,
  normalizeDegrees,
  shortestAngleDelta,
} from '../lib/qiblaMath';

const QIBLA_FALLBACK_CITIES = [
  { name: 'مكة المكرمة', lat: 21.4225, lng: 39.8262 },
  { name: 'المدينة المنورة', lat: 24.4672, lng: 39.6068 },
  { name: 'الرياض', lat: 24.7136, lng: 46.6753 },
  { name: 'القاهرة', lat: 30.0444, lng: 31.2357 },
  { name: 'الدار البيضاء', lat: 33.5731, lng: -7.5898 },
  { name: 'الرباط', lat: 34.0209, lng: -6.8416 },
  { name: 'دبي', lat: 25.2048, lng: 55.2708 },
  { name: 'عمّان', lat: 31.9454, lng: 35.9284 },
  { name: 'الجزائر', lat: 36.7538, lng: 3.0588 },
  { name: 'تونس', lat: 36.8065, lng: 10.1815 },
  { name: 'بغداد', lat: 33.3152, lng: 44.3661 },
  { name: 'الكويت', lat: 29.3759, lng: 47.9774 },
  { name: 'إسطنبول', lat: 41.0082, lng: 28.9784 },
  { name: 'القدس', lat: 31.7683, lng: 35.2137 },
];

const DIAL_SIZE = 288;
const DIAL_CENTER = DIAL_SIZE / 2;
const OUTER_RADIUS = 132;

const DEGREE_TICKS = Array.from({ length: 72 }, (_, idx) => {
  const deg = idx * 5;
  const isCardinal = deg % 90 === 0;
  const isMajor = deg % 30 === 0;
  const isMedium = deg % 15 === 0;
  const inner = isCardinal ? OUTER_RADIUS - 14 : isMajor ? OUTER_RADIUS - 11 : isMedium ? OUTER_RADIUS - 7 : OUTER_RADIUS - 4;
  const rad = ((deg - 90) * Math.PI) / 180;
  return {
    deg,
    isCardinal,
    isMajor,
    x1: DIAL_CENTER + inner * Math.cos(rad),
    y1: DIAL_CENTER + inner * Math.sin(rad),
    x2: DIAL_CENTER + OUTER_RADIUS * Math.cos(rad),
    y2: DIAL_CENTER + OUTER_RADIUS * Math.sin(rad),
  };
});

const CARDINAL_LABELS = [
  { label: 'ش', full: 'الشمال', deg: 0, highlight: true },
  { label: 'ق', full: 'الشرق', deg: 90, highlight: false },
  { label: 'ج', full: 'الجنوب', deg: 180, highlight: false },
  { label: 'غ', full: 'الغرب', deg: 270, highlight: false },
];

export const QiblaSection = () => {
  const initialCity = loadSavedCity() || DEFAULT_CITY_LOCATION;
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: initialCity.lat,
    lng: initialCity.lng,
  });
  const [locationLabel, setLocationLabel] = useState<string>(initialCity.name);
  const [qiblaAngle, setQiblaAngle] = useState<number>(() =>
    calculateQiblaBearing(initialCity.lat, initialCity.lng)
  );
  const [distanceKm, setDistanceKm] = useState<number>(() =>
    calculateDistanceToKaabaKm(initialCity.lat, initialCity.lng)
  );
  const [error, setError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  // Live sensor state: only trusts absolute magnetic headings (never relative deviceorientation alpha!)
  const [sensorHeading, setSensorHeading] = useState<number | null>(null);
  const [useLiveSensor, setUseLiveSensor] = useState(true);
  const [needsCompassPermission, setNeedsCompassPermission] = useState(false);
  const [sensorStatus, setSensorStatus] = useState<'idle' | 'active' | 'unsupported'>('idle');
  const hasAbsoluteHeadingRef = useRef(false);
  const lastRotationRef = useRef(0);

  const updateLocationValues = useCallback((lat: number, lng: number) => {
    setQiblaAngle(calculateQiblaBearing(lat, lng));
    setDistanceKm(calculateDistanceToKaabaKm(lat, lng));
  }, []);

  const selectFallbackCity = useCallback(
    (city: { name: string; lat: number; lng: number }) => {
      setError(null);
      setCoords({ lat: city.lat, lng: city.lng });
      setLocationLabel(city.name);
      saveCity(city);
      updateLocationValues(city.lat, city.lng);
    },
    [updateLocationValues]
  );

  const requestLocation = useCallback(() => {
    setError(null);
    if (!('geolocation' in navigator)) {
      setError('المتصفح لا يدعم تحديد الموقع تلقائياً — اختر مدينتك أدناه.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const { latitude, longitude } = position.coords;
        const next = { lat: latitude, lng: longitude, name: 'موقعي الحالي' };
        setCoords({ lat: latitude, lng: longitude });
        setLocationLabel('موقعي الحالي');
        saveCity(next);
        updateLocationValues(latitude, longitude);
        window.dispatchEvent(
          new CustomEvent('log_spiritual_event', {
            detail: {
              content: 'حددت اتجاه القبلة من موقعك الحالي',
              icon: '🧭',
              type: 'qibla',
            },
          })
        );
      },
      () => {
        setIsLocating(false);
        setError('تعذر الوصول للموقع الجغرافي تلقائياً — يمكنك اختيار مدينتك أو المحاولة مجدداً.');
        const fallback = loadSavedCity() || DEFAULT_CITY_LOCATION;
        setCoords({ lat: fallback.lat, lng: fallback.lng });
        setLocationLabel(fallback.name);
        updateLocationValues(fallback.lat, fallback.lng);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [updateLocationValues]);

  useEffect(() => {
    const saved = loadSavedCity();
    if (!saved && typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (status.state === 'granted') requestLocation();
        })
        .catch(() => {});
    }

    if (typeof (DeviceOrientationEvent as any)?.requestPermission === 'function') {
      setNeedsCompassPermission(true);
    }

    const handleAbsoluteOrientation = (event: DeviceOrientationEvent) => {
      const nextHeading = extractAbsoluteCompassHeading(event, true);
      if (nextHeading === null) return;
      hasAbsoluteHeadingRef.current = true;
      setSensorStatus('active');
      setSensorHeading((prev) => {
        if (prev === null) return nextHeading;
        const delta = shortestAngleDelta(prev, nextHeading);
        return normalizeDegrees(prev + delta * 0.25);
      });
    };

    const handleStandardOrientation = (event: DeviceOrientationEvent) => {
      // Ignore relative events once an absolute event source is active, or events without absolute/webkitCompassHeading
      if (hasAbsoluteHeadingRef.current) return;
      const nextHeading = extractAbsoluteCompassHeading(event, false);
      if (nextHeading === null) return;
      setSensorStatus('active');
      setSensorHeading((prev) => {
        if (prev === null) return nextHeading;
        const delta = shortestAngleDelta(prev, nextHeading);
        return normalizeDegrees(prev + delta * 0.25);
      });
    };

    const hasOrientationSupport = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
    if (!hasOrientationSupport) {
      setSensorStatus('unsupported');
      return;
    }

    window.addEventListener('deviceorientationabsolute' as any, handleAbsoluteOrientation, true);
    window.addEventListener('deviceorientation', handleStandardOrientation, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute' as any, handleAbsoluteOrientation, true);
      window.removeEventListener('deviceorientation', handleStandardOrientation, true);
    };
  }, [requestLocation]);

  const enableIOSCompass = async () => {
    try {
      const req = (DeviceOrientationEvent as any).requestPermission;
      if (typeof req === 'function') {
        const result = await req();
        if (result === 'granted') {
          setNeedsCompassPermission(false);
          setUseLiveSensor(true);
        }
      }
    } catch {
      setSensorStatus('unsupported');
    }
  };

  const activeHeading = useLiveSensor && sensorHeading !== null ? sensorHeading : 0;
  const isLiveActive = useLiveSensor && sensorHeading !== null;
  const aligned = isLiveActive && isAlignedWithQibla(sensorHeading, qiblaAngle, 5);
  const directionLabel = getArabicDirectionLabel(qiblaAngle);
  const relativeTurn = isLiveActive ? shortestAngleDelta(sensorHeading, qiblaAngle) : 0;

  // Compute continuous dial rotation so crossing 0°/360° never spins backwards 350°
  const targetDialRotation = -activeHeading;
  const dialDelta = shortestAngleDelta(lastRotationRef.current, targetDialRotation);
  const smoothDialRotation = lastRotationRef.current + dialDelta;
  lastRotationRef.current = smoothDialRotation;

  const turnHint = !isLiveActive
    ? `القبلة بزاوية ${qiblaAngle.toFixed(1)}° (${directionLabel}) من الشمال الجغرافي`
    : aligned
      ? 'أنت الآن متجه نحو القبلة المشرفة بإذن الله'
      : relativeTurn > 0
        ? `استدر يميناً بمقدار ${Math.abs(relativeTurn).toFixed(0)}°`
        : `استدر يساراً بمقدار ${Math.abs(relativeTurn).toFixed(0)}°`;

  return (
    <div className="space-y-5 max-w-2xl mx-auto px-1 sm:px-0 pb-24 md:pb-8 overflow-x-hidden">
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="text-right min-w-0">
          <h2 className="text-2xl sm:text-4xl font-black text-[#111c19] dark:text-[#e6c687] leading-tight">
            اتجاه القبلة
          </h2>
          <p className="text-xs sm:text-sm text-emerald-900/75 dark:text-[#8ea09b] mt-1">
            بوصلة دقيقة نحو الكعبة المشرفة حسب مدينتك أو موقعك
          </p>
        </div>
        {canNativeShare() && (
          <button
            type="button"
            onClick={() => {
              safeShare({
                title: 'اتجاه القبلة',
                text: `${locationLabel}: ${formatCoordinates(coords.lat, coords.lng)}\nزاوية القبلة: ${qiblaAngle.toFixed(1)}° (${directionLabel})\nالمسافة إلى الكعبة: ${Math.round(distanceKm).toLocaleString('ar-EG')} كم`,
              });
            }}
            aria-label="مشاركة اتجاه القبلة"
            className="p-2.5 rounded-xl bg-[#0d8a60]/12 dark:bg-[#101a18] border border-emerald-900/10 dark:border-[#e6c687]/30 text-[#0c7f57] dark:text-[#e6c687] hover:bg-[#0d8a60]/20 dark:hover:bg-white/[0.08] transition-colors shrink-0 cursor-pointer"
            title="مشاركة اتجاه القبلة"
          >
            <Share2 size={20} />
          </button>
        )}
      </div>

      <div className="bg-white/95 dark:bg-[#101a18]/95 p-4 sm:p-8 rounded-3xl shadow-xl border border-emerald-900/15 dark:border-[#2bd496]/25 flex flex-col items-center space-y-5 relative overflow-hidden">
        {error && (
          <div
            dir="rtl"
            className="w-full flex flex-wrap items-center justify-between gap-2 text-amber-800 dark:text-[#e6c687] px-3.5 py-2.5 bg-amber-50/90 dark:bg-[#1b1710] rounded-2xl border border-amber-300/60 dark:border-[#e6c687]/30 text-xs font-bold"
          >
            <span className="flex items-center gap-2 min-w-0">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </span>
            <button
              type="button"
              onClick={requestLocation}
              disabled={isLocating}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#2bd496] hover:bg-[#34f5a8] text-[#052016] rounded-lg font-bold text-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={13} className={isLocating ? 'animate-spin' : ''} />
              إعادة المحاولة
            </button>
          </div>
        )}

        <div dir="rtl" className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <label
              htmlFor="qibla-city-select"
              className="text-xs font-bold text-emerald-900/80 dark:text-[#9fb1ab] whitespace-nowrap"
            >
              المدينة:
            </label>
            <select
              id="qibla-city-select"
              aria-label="اختيار مدينة لحساب القبلة"
              value={QIBLA_FALLBACK_CITIES.find((c) => locationLabel.startsWith(c.name))?.name || ''}
              onChange={(e) => {
                const found = QIBLA_FALLBACK_CITIES.find((c) => c.name === e.target.value);
                if (found) selectFallbackCity(found);
              }}
              className="flex-1 min-w-[140px] max-w-[210px] bg-[#f8f6f0] dark:bg-[#0b1513] border border-emerald-900/15 dark:border-[#2bd496]/25 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-[#111c19] dark:text-[#f3efe6] outline-none cursor-pointer"
            >
              <option value="">حسب الموقع الجغرافي</option>
              {QIBLA_FALLBACK_CITIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={requestLocation}
            disabled={isLocating}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-900/[0.05] hover:bg-emerald-900/[0.1] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-emerald-900/12 dark:border-white/[0.1] text-[#0c7f57] dark:text-[#34f5a8] text-xs font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-60"
          >
            <Navigation size={13} className={isLocating ? 'animate-pulse' : ''} />
            <span>{isLocating ? 'جاري التحديد...' : 'موقعي الحالي'}</span>
          </button>
        </div>

        {/* Sensor permission / mode controls */}
        <div className="flex flex-wrap items-center justify-center gap-2 w-full">
          {needsCompassPermission && (
            <button
              type="button"
              onClick={enableIOSCompass}
              className="px-4 py-2 rounded-xl bg-[#0d8a60] hover:bg-[#0b7450] text-white dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              تفعيل مستشعر البوصلة في الجهاز
            </button>
          )}
          <div className="inline-flex rounded-xl p-0.5 bg-emerald-900/[0.06] dark:bg-white/[0.06] border border-emerald-900/10 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setUseLiveSensor(false)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                !useLiveSensor || sensorHeading === null
                  ? 'bg-white dark:bg-[#13221e] text-[#0c7f57] dark:text-[#34f5a8] shadow-xs'
                  : 'text-[#526860] dark:text-[#9fb1ab]'
              }`}
            >
              شمال ثابت (دقيق)
            </button>
            <button
              type="button"
              onClick={() => {
                if (needsCompassPermission) {
                  void enableIOSCompass();
                } else {
                  setUseLiveSensor(true);
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                useLiveSensor && sensorHeading !== null
                  ? 'bg-white dark:bg-[#13221e] text-[#0c7f57] dark:text-[#34f5a8] shadow-xs'
                  : 'text-[#526860] dark:text-[#9fb1ab]'
              }`}
            >
              <Compass size={12} />
              <span>بوصلة مباشرة</span>
            </button>
          </div>
        </div>

        {/* Turn guidance banner */}
        <div
          aria-live="polite"
          className={`w-full text-center px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold border transition-colors ${
            aligned
              ? 'bg-[#0d8a60]/12 border-[#0d8a60]/35 text-[#0a6b4a] dark:bg-[#2bd496]/15 dark:border-[#2bd496]/40 dark:text-[#34f5a8]'
              : 'bg-[#f8f6f0] border-emerald-900/10 text-[#11221d] dark:bg-[#0b1513] dark:border-white/[0.08] dark:text-[#e6c687]'
          }`}
        >
          {turnHint}
        </div>

        {/* Precision SVG Compass Dial */}
        <div
          className={`relative w-[264px] h-[264px] sm:w-[296px] sm:h-[296px] my-1 flex items-center justify-center rounded-full transition-shadow duration-300 ${
            aligned
              ? 'shadow-[0_0_45px_-4px_rgba(13,138,96,0.55)] dark:shadow-[0_0_50px_-4px_rgba(43,212,150,0.5)]'
              : 'shadow-inner'
          }`}
          role="img"
          aria-label={`بوصلة القبلة: ${qiblaAngle.toFixed(1)} درجة ${directionLabel} من الشمال`}
        >
          {/* Fixed top reference pointer (phone top edge) */}
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none">
            <div
              className={`w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-b-[11px] ${
                aligned
                  ? 'border-b-[#0d8a60] dark:border-b-[#34f5a8]'
                  : 'border-b-[#8a6523] dark:border-b-[#e6c687]'
              }`}
            />
          </div>

          {/* Outer static ring */}
          <div
            className={`absolute inset-0 rounded-full border-4 transition-colors ${
              aligned
                ? 'border-[#0d8a60] dark:border-[#2bd496]'
                : 'border-emerald-900/15 dark:border-[#2bd496]/25'
            } bg-gradient-to-b from-[#fbfaf6] to-[#f1ede2] dark:from-[#0e1917] dark:to-[#08100f]`}
          />

          {/* Rotating compass rose + Qibla needle */}
          <motion.div
            className="absolute inset-2 flex items-center justify-center"
            animate={{ rotate: smoothDialRotation }}
            transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 0.7 }}
          >
            <svg viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`} className="w-full h-full overflow-visible">
              {/* Inner decorative rings */}
              <circle
                cx={DIAL_CENTER}
                cy={DIAL_CENTER}
                r={OUTER_RADIUS - 22}
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 5"
                className="text-emerald-900/15 dark:text-[#e6c687]/20"
              />
              <circle
                cx={DIAL_CENTER}
                cy={DIAL_CENTER}
                r={OUTER_RADIUS - 54}
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                className="text-emerald-900/10 dark:text-[#2bd496]/15"
              />

              {/* Crosshair */}
              <line
                x1={DIAL_CENTER}
                y1={DIAL_CENTER - (OUTER_RADIUS - 28)}
                x2={DIAL_CENTER}
                y2={DIAL_CENTER + (OUTER_RADIUS - 28)}
                stroke="currentColor"
                strokeWidth="1"
                className="text-emerald-900/10 dark:text-white/10"
              />
              <line
                x1={DIAL_CENTER - (OUTER_RADIUS - 28)}
                y1={DIAL_CENTER}
                x2={DIAL_CENTER + (OUTER_RADIUS - 28)}
                y2={DIAL_CENTER}
                stroke="currentColor"
                strokeWidth="1"
                className="text-emerald-900/10 dark:text-white/10"
              />

              {/* Degree ticks */}
              {DEGREE_TICKS.map((tick) => (
                <line
                  key={tick.deg}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={tick.deg === 0 ? '#0d8a60' : 'currentColor'}
                  strokeWidth={tick.isCardinal ? 2.5 : tick.isMajor ? 1.8 : 1}
                  strokeLinecap="round"
                  className={
                    tick.deg === 0
                      ? 'dark:stroke-[#34f5a8]'
                      : tick.isMajor
                        ? 'text-emerald-900/55 dark:text-[#e6c687]/70'
                        : 'text-emerald-900/25 dark:text-white/25'
                  }
                />
              ))}

              {/* Arabic cardinal labels */}
              {CARDINAL_LABELS.map((c) => {
                const rad = ((c.deg - 90) * Math.PI) / 180;
                const r = OUTER_RADIUS - 32;
                const x = DIAL_CENTER + r * Math.cos(rad);
                const y = DIAL_CENTER + r * Math.sin(rad);
                return (
                  <g key={c.deg} transform={`rotate(${-smoothDialRotation}, ${x}, ${y})`}>
                    <text
                      x={x}
                      y={y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={c.highlight ? '18' : '15'}
                      fontWeight="800"
                      className={
                        c.highlight
                          ? 'fill-[#b45309] dark:fill-[#f0d69c]'
                          : 'fill-[#11221d]/80 dark:fill-[#c7d3cf]'
                      }
                    >
                      {c.label}
                    </text>
                  </g>
                );
              })}

              {/* True Qibla Needle pointing strictly along qiblaAngle from North (0° = straight up) */}
              <g transform={`rotate(${qiblaAngle}, ${DIAL_CENTER}, ${DIAL_CENTER})`}>
                {/* Glowing shaft */}
                <line
                  x1={DIAL_CENTER}
                  y1={DIAL_CENTER}
                  x2={DIAL_CENTER}
                  y2={DIAL_CENTER - OUTER_RADIUS + 20}
                  stroke={aligned ? '#0d8a60' : '#0d9968'}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  className="dark:stroke-[#2bd496]"
                />
                {/* Tail counterweight */}
                <line
                  x1={DIAL_CENTER}
                  y1={DIAL_CENTER}
                  x2={DIAL_CENTER}
                  y2={DIAL_CENTER + 36}
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="text-emerald-900/25 dark:text-[#e6c687]/35"
                />
                {/* Straight upward arrow head (0° aligned — NOT crooked 45°) */}
                <polygon
                  points={`${DIAL_CENTER},${DIAL_CENTER - OUTER_RADIUS + 4} ${DIAL_CENTER - 9},${DIAL_CENTER - OUTER_RADIUS + 24} ${DIAL_CENTER + 9},${DIAL_CENTER - OUTER_RADIUS + 24}`}
                  fill="#0d8a60"
                  className="dark:fill-[#34f5a8]"
                />
                {/* Kaaba badge on outer rim at exact Qibla bearing */}
                <g transform={`translate(${DIAL_CENTER}, ${DIAL_CENTER - OUTER_RADIUS - 2})`}>
                  <circle
                    r="16"
                    fill="#0d8a60"
                    stroke="#fbfaf6"
                    strokeWidth="3"
                    className="dark:fill-[#2bd496] dark:stroke-[#08100f]"
                  />
                  {/* Minimal geometric Kaaba icon */}
                  <rect x="-6.5" y="-6.5" width="13" height="13" rx="2" fill="#111c19" />
                  <rect x="-6.5" y="-3" width="13" height="2.4" fill="#e6c687" />
                </g>
              </g>
            </svg>
          </motion.div>

          {/* Center pivot */}
          <div className="relative z-10 flex flex-col items-center justify-center w-14 h-14 rounded-full bg-white dark:bg-[#0b1513] border-2 border-[#0d8a60]/35 dark:border-[#e6c687]/40 shadow-md">
            <span dir="ltr" className="text-[11px] font-black font-mono tabular-nums text-[#0c7f57] dark:text-[#34f5a8] leading-none">
              {qiblaAngle.toFixed(0)}°
            </span>
            <span className="text-[9px] font-bold text-[#526860] dark:text-[#9fb1ab] mt-0.5 leading-none">
              القبلة
            </span>
          </div>
        </div>

        {/* Metrics grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 w-full">
          <div className="p-3.5 bg-emerald-50/70 dark:bg-[#0b1513] rounded-2xl border border-emerald-900/10 dark:border-[#2bd496]/25 text-center">
            <div className="text-[11px] text-emerald-800 dark:text-[#34f5a8] mb-1 flex items-center justify-center gap-1 font-bold">
              <MapPin size={12} /> {locationLabel}
            </div>
            <div className="font-bold text-xs font-mono tabular-nums text-[#111c19] dark:text-[#f3efe6]" dir="ltr">
              {formatCoordinates(coords.lat, coords.lng)}
            </div>
          </div>
          <div className="p-3.5 bg-[#c9a45c]/10 dark:bg-[#0b1513] rounded-2xl border border-[#b68a38]/25 dark:border-[#e6c687]/30 text-center">
            <div className="text-[11px] text-[#8a6523] dark:text-[#e6c687] mb-1 font-bold">زاوية القبلة</div>
            <div className="font-bold text-xs sm:text-sm font-mono tabular-nums text-[#111c19] dark:text-[#f3efe6]">
              {qiblaAngle.toFixed(1)}° {directionLabel}
            </div>
          </div>
          <div className="p-3.5 bg-emerald-50/50 dark:bg-[#0b1513] rounded-2xl border border-emerald-900/10 dark:border-white/[0.08] text-center">
            <div className="text-[11px] text-[#526860] dark:text-[#9fb1ab] mb-1 font-bold">المسافة إلى الكعبة</div>
            <div className="font-bold text-xs sm:text-sm font-mono tabular-nums text-[#111c19] dark:text-[#f3efe6]">
              ~{Math.round(distanceKm).toLocaleString('ar-EG')} كم
            </div>
          </div>
        </div>

        <p className="text-center text-emerald-900/70 dark:text-[#8ea09b] text-[11px] leading-relaxed px-2">
          {sensorStatus === 'active' && useLiveSensor
            ? '* البوصلة تستخدم مستشعر الشمال المغناطيسي الحقيقي. حرّك الهاتف على شكل (8) عند الحاجة للمعايرة.'
            : '* يُعرض اتجاه القبلة حالياً نسبةً للشمال الجغرافي الثابت (الأعلى = الشمال) لضمان الدقة عند عدم توفر مستشعر مطلق.'}
        </p>
      </div>
    </div>
  );
};
