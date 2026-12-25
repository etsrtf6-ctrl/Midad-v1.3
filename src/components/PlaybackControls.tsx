import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, Square, SkipBack, SkipForward, Download, Share2 } from 'lucide-react';
import { downloadAudio, shareAudio } from '../services/audioCacheService';

interface PlaybackControlsProps {
  isPlaying: boolean;
  activeAyah: { surah: number; ayah: number } | null;
  quranData: any[] | null;
  audioProgress: number;
  currentAudioData: Uint8Array | null;
  currentMimeType: string;
  togglePlayPause: () => void;
  stopRecitation: () => void;
  skipForward: () => void;
  skipBackward: () => void;
}

export const PlaybackControls = ({
  isPlaying,
  activeAyah,
  quranData,
  audioProgress,
  currentAudioData,
  currentMimeType,
  togglePlayPause,
  stopRecitation,
  skipForward,
  skipBackward,
}: PlaybackControlsProps) => {
  const audioExt = currentMimeType?.includes('mpeg') || currentMimeType?.includes('mp3') ? 'mp3' : 'wav';
  const surahName = quranData?.find(s => s.id === activeAyah?.surah)?.name || '';

  return (
    <AnimatePresence>
      {(isPlaying || activeAyah) && (
        <motion.div
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          exit={{ y: 100 }}
          className="fixed bottom-[76px] md:bottom-4 left-1/2 -translate-x-1/2 w-full max-w-2xl px-3 sm:px-6 z-[45]"
        >
          <div className="bg-[#fbfaf6]/95 dark:bg-[#0d1715]/95 backdrop-blur-xl p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-[0_16px_40px_rgba(17,28,25,0.18)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.55)] border border-emerald-900/15 dark:border-[#2bd496]/25 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
            <div className="flex items-center justify-between gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2">
                <button
                  onClick={skipBackward}
                  aria-label="الآية السابقة"
                  className="w-9 h-9 flex items-center justify-center bg-[#0d8a60]/10 dark:bg-[#2bd496]/12 text-[#0c7f57] dark:text-[#34f5a8] rounded-full hover:bg-[#0d8a60]/20 dark:hover:bg-[#2bd496]/25 transition-all cursor-pointer"
                >
                  <SkipBack size={16} />
                </button>
                <button
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                  className="w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] rounded-full transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
                </button>
                <button
                  onClick={skipForward}
                  aria-label="الآية التالية"
                  className="w-9 h-9 flex items-center justify-center bg-[#0d8a60]/10 dark:bg-[#2bd496]/12 text-[#0c7f57] dark:text-[#34f5a8] rounded-full hover:bg-[#0d8a60]/20 dark:hover:bg-[#2bd496]/25 transition-all cursor-pointer"
                >
                  <SkipForward size={16} />
                </button>
                <button
                  onClick={stopRecitation}
                  aria-label="إيقاف التلاوة"
                  className="w-9 h-9 flex items-center justify-center bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-full hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-all cursor-pointer"
                >
                  <Square size={15} fill="currentColor" />
                </button>
              </div>

              {/* Mobile-only compact utility buttons */}
              <div className="flex sm:hidden items-center gap-1.5 text-[#8a6523] dark:text-[#e6c687]">
                <button
                  onClick={() => {
                    if (currentAudioData && activeAyah) {
                      downloadAudio(currentAudioData, `recitation_${activeAyah.surah}_${activeAyah.ayah}.${audioExt}`, currentMimeType);
                    }
                  }}
                  disabled={!currentAudioData}
                  aria-label="تحميل التلاوة"
                  className="p-2 bg-[#c9a45c]/15 dark:bg-[#e6c687]/12 rounded-full hover:bg-[#c9a45c]/25 transition-all disabled:opacity-40"
                  title="تحميل التلاوة"
                >
                  <Download size={15} />
                </button>
                <button
                  onClick={() => {
                    if (currentAudioData && activeAyah) {
                      shareAudio(currentAudioData, `recitation_${activeAyah.surah}_${activeAyah.ayah}.${audioExt}`, currentMimeType);
                    }
                  }}
                  disabled={!currentAudioData}
                  aria-label="مشاركة التلاوة"
                  className="p-2 bg-[#c9a45c]/15 dark:bg-[#e6c687]/12 rounded-full hover:bg-[#c9a45c]/25 transition-all disabled:opacity-40"
                  title="مشاركة التلاوة"
                >
                  <Share2 size={15} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex justify-between items-center gap-2 text-[#11221d] dark:text-[#e6c687] font-bold">
                <span className="text-xs sm:text-sm shrink-0 text-[#0c7f57] dark:text-[#34f5a8]">
                  الآية {activeAyah?.ayah === 0 ? 1 : activeAyah?.ayah}
                </span>
                <span className="text-sm sm:text-base truncate">{surahName}</span>
              </div>
              <div className="relative h-1.5 bg-emerald-900/10 dark:bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  className="absolute top-0 left-0 h-full bg-[#0d8a60] dark:bg-[#2bd496] shadow-[0_0_10px_rgba(43,212,150,0.45)]"
                  style={{ width: `${audioProgress}%` }}
                />
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 text-[#8a6523] dark:text-[#e6c687] shrink-0">
              <button
                onClick={() => {
                  if (currentAudioData && activeAyah) {
                    downloadAudio(currentAudioData, `recitation_${activeAyah.surah}_${activeAyah.ayah}.${audioExt}`, currentMimeType);
                  }
                }}
                disabled={!currentAudioData}
                aria-label="تحميل التلاوة"
                className="p-2 bg-[#c9a45c]/15 dark:bg-[#e6c687]/12 rounded-full hover:bg-[#c9a45c]/25 transition-all disabled:opacity-40 cursor-pointer"
                title="تحميل التلاوة"
              >
                <Download size={16} />
              </button>
              <button
                onClick={() => {
                  if (currentAudioData && activeAyah) {
                    shareAudio(currentAudioData, `recitation_${activeAyah.surah}_${activeAyah.ayah}.${audioExt}`, currentMimeType);
                  }
                }}
                disabled={!currentAudioData}
                aria-label="مشاركة التلاوة"
                className="p-2 bg-[#c9a45c]/15 dark:bg-[#e6c687]/12 rounded-full hover:bg-[#c9a45c]/25 transition-all disabled:opacity-40 cursor-pointer"
                title="مشاركة التلاوة"
              >
                <Share2 size={16} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
