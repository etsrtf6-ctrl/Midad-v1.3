import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ExternalLink, Play, Check } from 'lucide-react';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface TypecastModalProps {
  isOpen: boolean;
  onClose: () => void;
  text: string;
}

export const TypecastModal: React.FC<TypecastModalProps> = ({ isOpen, onClose, text }) => {
  const [showText, setShowText] = useState(true);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useModalBehavior(isOpen, onClose);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyAndPlay = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => {
          setCopied(true);
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
          copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
        })
        .catch(console.error);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          key="typecast-modal" 
          className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4" 
          dir="rtl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="مساحة عمل Typecast"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-5xl h-[90vh] bg-[#fbfaf6] dark:bg-[#0d1715] rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-emerald-900/15 dark:border-[#e6c687]/25"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3 sm:p-4 border-b border-emerald-900/10 dark:border-white/[0.08] bg-[#f2efe6] dark:bg-[#101a18] z-10">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 hover:bg-emerald-900/10 dark:hover:bg-white/10 rounded-full transition-colors text-[#11221d] dark:text-[#e6c687] cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X size={20} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowText(!showText)}
                  className="px-3 py-1.5 bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 text-[#0c7f57] dark:text-[#34f5a8] rounded-lg text-xs sm:text-sm font-bold hover:bg-[#0d8a60]/20 dark:hover:bg-[#2bd496]/25 transition-colors cursor-pointer"
                >
                  {showText ? 'إخفاء النص' : 'إظهار النص'}
                </button>
              </div>
              
              <a
                href="https://typecast.ai/text-to-speech/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-[#11221d] dark:text-[#e6c687] font-bold hover:text-[#0d8a60] dark:hover:text-[#34f5a8] transition-colors sm:text-lg text-sm"
              >
                <span>مساحة عمل Typecast.ai</span>
                <ExternalLink size={16} className="text-[#0d8a60] dark:text-[#34f5a8]" />
              </a>
            </div>

            {/* Text Display */}
            <AnimatePresence>
              {showText && (
                <motion.div
                  key="typecast-text"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-b border-emerald-900/10 dark:border-white/[0.08] bg-[#fbfaf6] dark:bg-[#0d1715] z-10 overflow-hidden"
                >
                  <div className="p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
                    <button 
                      type="button"
                      onClick={handleCopyAndPlay}
                      className={`flex-shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors shadow-sm cursor-pointer ${
                        copied
                          ? 'bg-[#0a6d4c] text-white'
                          : 'bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016]'
                      }`}
                    >
                      {copied ? <Check size={16} /> : <Play size={16} className="fill-current" />}
                      <span>{copied ? 'تم النسخ' : 'نسخ النص'}</span>
                    </button>
                    <div className="flex-1 p-2.5 bg-[#f8f6f0] dark:bg-[#101a18] rounded-xl text-sm text-[#11221d] dark:text-[#f3efe6] max-h-24 overflow-y-auto border border-emerald-900/10 dark:border-white/10 font-vazir leading-relaxed">
                      {text}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Iframe */}
            <div className="flex-1 w-full bg-[#f7f4ec] dark:bg-[#08100f] relative">
              <iframe
                src="https://typecast.ai/text-to-speech/"
                className="absolute inset-0 w-full h-full border-0"
                title="Typecast Workspace"
                sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
