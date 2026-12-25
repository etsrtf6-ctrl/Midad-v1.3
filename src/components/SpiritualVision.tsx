import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Download, Sparkles, Image as ImageIcon, Loader2, Settings2, RefreshCw, Maximize2 } from 'lucide-react';
import { callAIWithFailover, AI_PROVIDERS, AIProviderKey, generateImage, fetchAllProvidersModels, getDynamicImageModelsList, getPreferredGeminiModel } from '../services/aiService';
import { useModalBehavior } from '../hooks/useModalBehavior';

const IMAGE_PROVIDERS: AIProviderKey[] = ['gemini', 'pollinations', 'kilogateway', 'routeway', 'openrouter', 'huggingface', 'opencode'];

interface SpiritualVisionProps {
  text: string | null;
  onClose: () => void;
}

interface SceneData {
  url: string;
  caption: string;
}

export const SpiritualVision: React.FC<SpiritualVisionProps> = ({ text, onClose }) => {
  const [status, setStatus] = useState<'idle' | 'analyzing' | 'generating' | 'done' | 'error'>('idle');
  const [scene, setScene] = useState<SceneData | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [selectedProvider, setSelectedProvider] = useState<AIProviderKey>('gemini');
  const [selectedModel, setSelectedModel] = useState('gemini-2.5-flash-image');
  
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [isExpandedPreview, setIsExpandedPreview] = useState(false);
  const [isUpdatingModels, setIsUpdatingModels] = useState(false);
  const [modelsUpdatedMessage, setModelsUpdatedMessage] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [, setModelsVersion] = useState(0);
  const messageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useModalBehavior(Boolean(text), () => {
    if (isExpandedPreview) {
      setIsExpandedPreview(false);
    } else {
      onClose();
    }
  });

  useEffect(() => {
    const onModelsUpdated = () => setModelsVersion(prev => prev + 1);
    window.addEventListener('models_updated', onModelsUpdated);
    return () => {
      window.removeEventListener('models_updated', onModelsUpdated);
      if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    };
  }, []);

  const handleRefreshModels = async () => {
    setIsUpdatingModels(true);
    setModelsUpdatedMessage(null);
    if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    try {
      const results = await fetchAllProvidersModels(true);
      const totalUpdated = Object.values(results).reduce((acc, models) => acc + models.length, 0);
      setModelsUpdatedMessage(`تم تحديث ${totalUpdated} نموذج بنجاح.`);
      
      const providerModels = results[selectedProvider] || [];
      if (selectedProvider !== 'gemini' && providerModels.length > 0 && !providerModels.includes(selectedModel)) {
        const defaultModel = AI_PROVIDERS[selectedProvider].defaultModel;
        setSelectedModel(providerModels.includes(defaultModel) ? defaultModel : providerModels[0]);
      }
      messageTimerRef.current = setTimeout(() => setModelsUpdatedMessage(null), 3000);
    } catch {
      setModelsUpdatedMessage(`فشل التحديث.`);
      messageTimerRef.current = setTimeout(() => setModelsUpdatedMessage(null), 3000);
    } finally {
      setIsUpdatingModels(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    if (!text) {
      setStatus('idle');
      setScene(null);
      return;
    }

    const processVision = async () => {
      setStatus('analyzing');
      try {
        const cleanContent = text.substring(0, 1000).replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();

        const systemPrompt = `أنت خبير في هندسة الأوامر (Prompt Engineering). استنبط مشهداً واحداً يعبر عن النص التالي.
الشروط:
1. وصف إنجليزي دقيق للرسم (prompt) لا يتجاوز 50 كلمة.
2. بدون ذوات أرواح (no humans, no faces) وبدون أي نصوص أو كلمات أو حروف (no text, no words, no letters).
3. وصف عربي موجز (caption).
4. الرد بصيغة JSON فقط: {"prompt": "...", "caption": "..."}`;

        const response = await callAIWithFailover('gemini', [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `النص: "${cleanContent}"` }
        ], getPreferredGeminiModel(), { responseMimeType: 'application/json', maxOutputTokens: 2048, allowProviderFallback: true });

        if (!isMounted) return;

        let parsedData;
        try {
          let rawContent = response?.content || "";
          rawContent = rawContent.replace(/```json/gi, '').replace(/```/gi, '').trim();
          const startIdx = rawContent.indexOf('{');
          const endIdx = rawContent.lastIndexOf('}');
          if (startIdx !== -1 && endIdx !== -1) {
            rawContent = rawContent.substring(startIdx, endIdx + 1);
          }
          parsedData = JSON.parse(rawContent);
        } catch (e) {
          console.error("Failed to parse visual response:", response?.content, e);
          throw new Error("فشل تحليل الاستجابة: " + (e as Error).message);
        }

        if (!parsedData || !parsedData.prompt || !parsedData.caption) {
          throw new Error("بيانات غير مكتملة من الذكاء الاصطناعي.");
        }

        setStatus('generating');

        const rawPrompt = `${parsedData.prompt}, masterpiece, spiritual, divine cinematic lighting, highly detailed, no text, no words, no letters, no humans, no faces, safe islamic representation`;
        const cleanPrompt = rawPrompt.substring(0, 500);
        
        const imageUrl = await generateImage(cleanPrompt, selectedProvider, {
          model: selectedModel,
          width: 1024,
          height: 1024,
          aspectRatio: '1:1'
        });

        if (!isMounted) return;

        setScene({ url: imageUrl, caption: parsedData.caption });
        setStatus('done');

      } catch (error: any) {
        if (!isMounted) return;
        console.error("SpiritualVision Error:", error);
        setErrorMsg(error.message || "حدث خطأ غير متوقع.");
        setStatus('error');
      }
    };

    processVision();

    return () => {
      isMounted = false;
    };
  }, [text, selectedProvider, selectedModel, refreshTrigger]);

  const handleDownload = async () => {
    if (!scene) return;
    const safeCaption = scene.caption.substring(0, 50).replace(/[^a-zA-Z0-9\u0600-\u06FF\s-]/g, '').trim().replace(/\s+/g, '-');
    const filename = `${safeCaption || 'midad-vision'}.png`;
    
    try {
      const targetUrl = scene.url.startsWith('data:') ? scene.url : `/api/proxy/image?url=${encodeURIComponent(scene.url)}`;
      const response = await fetch(targetUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error("Download failed:", err);
      setErrorMsg("تعذر تنزيل الصورة حالياً، يرجى المحاولة مرة أخرى.");
    }
  };

  return (
    <AnimatePresence>
      {text && (
      <>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="المولد الفني الذكي"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-xl"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="relative w-full max-w-4xl bg-[#0d1715] rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh] border border-[#e6c687]/20"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 sm:p-6 border-b border-white/10 bg-[#101a18]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2bd496] to-[#0d8a60] flex items-center justify-center text-[#052016] shadow-lg">
                <Sparkles size={20} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#e6c687]">المولد الفني الذكي</h2>
                <p className="text-xs text-[#9fb1ab] font-medium">تجسيد المعاني برؤية إبداعية</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowModelSelector(!showModelSelector)}
                aria-label="إعدادات المزود والنموذج"
                className={`p-2.5 rounded-xl transition-all cursor-pointer ${showModelSelector ? 'bg-[#2bd496] text-[#052016]' : 'bg-white/5 text-[#e6c687]/75 hover:bg-white/10 hover:text-[#e6c687]'}`}
                title="إعدادات المزود والنموذج"
              >
                <Settings2 size={20} />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="p-2.5 rounded-xl bg-white/5 text-white/60 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto flex flex-col">
            {/* Model Selector Dropdown */}
            <AnimatePresence>
              {showModelSelector && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden border-b border-white/10 bg-[#08100f]/70 shrink-0"
                >
                  <div className="p-4 sm:p-6 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-[#e6c687]/80 uppercase tracking-widest px-1">المزود</label>
                        <select 
                          value={selectedProvider}
                          onChange={(e) => {
                            const newProvider = e.target.value as AIProviderKey;
                            setSelectedProvider(newProvider);
                            const defaultModel = newProvider === 'gemini' ? 'gemini-2.5-flash-image' : (newProvider === 'pollinations' ? 'flux' : (newProvider === 'routeway' ? 'step-3.5-flash:free' : (AI_PROVIDERS[newProvider] as any).defaultModel));
                            setSelectedModel(defaultModel);
                          }}
                          className="w-full p-3 rounded-xl bg-[#101a18] border border-white/12 text-sm outline-none focus:ring-2 focus:ring-[#2bd496]/30 transition-all text-[#f3efe6]"
                          dir="ltr"
                        >
                          {IMAGE_PROVIDERS.map(p => (
                            <option key={p} value={p} className="bg-[#0d1715]">{AI_PROVIDERS[p].name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <label className="text-[10px] font-bold text-[#e6c687]/80 uppercase tracking-widest">النموذج</label>
                          <button
                            onClick={handleRefreshModels}
                            disabled={isUpdatingModels}
                            aria-label="تحديث النماذج"
                            className="text-[10px] text-[#34f5a8] flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                          >
                            {isUpdatingModels ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                          </button>
                        </div>
                        <select 
                          value={selectedModel}
                          onChange={(e) => setSelectedModel(e.target.value)}
                          className="w-full p-3 rounded-xl bg-[#101a18] border border-white/12 text-sm outline-none focus:ring-2 focus:ring-[#2bd496]/30 transition-all text-[#f3efe6]"
                          dir="ltr"
                        >
                          {getDynamicImageModelsList(selectedProvider).map((m: string) => (
                            <option key={m} value={m} className="bg-[#0d1715]">{m.split('/').pop()?.replace(':free', '') || m}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {modelsUpdatedMessage && (
                      <div className="text-[10px] text-[#34f5a8] px-1">{modelsUpdatedMessage}</div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Content */}
            <div className="p-4 sm:p-6 flex flex-col md:flex-row gap-6 shrink-0">
            
            {/* Source Text Section */}
            <div className="w-full md:w-1/3 flex flex-col space-y-4">
              <div className="bg-[#101a18] rounded-2xl p-4 sm:p-6 border border-white/10 flex-1 relative overflow-hidden group">
                <h3 className="text-sm font-bold text-[#34f5a8] mb-3 flex items-center gap-2">
                  <Sparkles size={16} /> النص المستلهم
                </h3>
                <p className="text-[#f3efe6]/90 leading-relaxed text-sm sm:text-base font-medium relative z-10" dir="rtl">
                  {text}
                </p>
              </div>
            </div>

            {/* Visual Section */}
            <div className="w-full md:w-2/3 flex flex-col">
              <div className="relative aspect-square w-full max-w-lg mx-auto bg-[#08100f] rounded-3xl border border-white/10 overflow-hidden shadow-inner flex items-center justify-center group">
                
                {status === 'analyzing' && (
                  <div className="flex flex-col items-center justify-center text-[#9fb1ab] space-y-4">
                    <Loader2 size={40} className="animate-spin text-[#2bd496]" />
                    <p className="font-bold tracking-wider animate-pulse text-[#e6c687]" dir="rtl">جاري استنباط المشهد...</p>
                  </div>
                )}

                {status === 'generating' && (
                  <div className="flex flex-col items-center justify-center text-[#9fb1ab] space-y-4">
                    <div className="relative w-20 h-20">
                      <div className="absolute inset-0 border-4 border-[#2bd496]/25 rounded-full"></div>
                      <div className="absolute inset-0 border-4 border-[#2bd496] rounded-full border-t-transparent animate-spin"></div>
                      <ImageIcon size={32} className="absolute inset-0 m-auto text-[#e6c687]/70" />
                    </div>
                    <p className="font-bold tracking-wider animate-pulse text-[#34f5a8]" dir="rtl">جاري رسم المشهد الفريد...</p>
                    <p className="text-xs opacity-70" dir="rtl">قد يستغرق هذا بضع ثوانٍ</p>
                  </div>
                )}

                {status === 'error' && (
                  <div className="flex flex-col items-center justify-center text-rose-400 space-y-4 p-8 text-center bg-rose-500/5 w-full h-full">
                    <X size={48} className="text-rose-500" />
                    <h3 className="text-xl font-bold" dir="rtl">تعذر توليد المشاهد</h3>
                    <p className="text-sm text-rose-300/80 max-w-xs" dir="rtl">{errorMsg}</p>
                    <button
                      onClick={() => {
                        setErrorMsg('');
                        setScene(null);
                        setStatus('idle');
                        setRefreshTrigger(prev => prev + 1);
                      }}
                      className="mt-4 px-6 py-3 bg-rose-500 hover:bg-rose-600 text-white rounded-xl font-bold transition-colors flex items-center gap-2 cursor-pointer"
                      dir="rtl"
                    >
                      <RefreshCw size={18} />
                      إعادة المحاولة
                    </button>
                  </div>
                )}

                {status === 'done' && scene && (
                  <>
                    <img 
                      src={scene.url} 
                      alt={scene.caption} 
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="hidden md:flex absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 items-end p-6 pointer-events-none">
                      <p className="text-white text-sm md:text-base font-medium leading-relaxed drop-shadow-md" dir="rtl">
                        {scene.caption}
                      </p>
                    </div>
                    <div className="absolute top-4 left-4 flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300">
                      <button
                        onClick={handleDownload}
                        aria-label="تحميل الصورة"
                        className="p-3 bg-black/60 hover:bg-[#0d8a60] backdrop-blur-md rounded-xl text-white transition-all shadow-lg cursor-pointer"
                        title="تحميل الصورة"
                      >
                        <Download size={20} />
                      </button>
                      <button
                        onClick={() => {
                          setStatus('idle');
                          setScene(null);
                          setRefreshTrigger(prev => prev + 1);
                        }}
                        aria-label="إعادة توليد المشهد"
                        className="p-3 bg-black/60 hover:bg-[#0d8a60] backdrop-blur-md rounded-xl text-white transition-all shadow-lg cursor-pointer"
                        title="إعادة توليد المشهد"
                      >
                        <RefreshCw size={20} />
                      </button>
                      <button
                        onClick={() => setIsExpandedPreview(true)}
                        aria-label="عرض بالحجم الكامل"
                        className="p-3 bg-black/60 hover:bg-[#0d8a60] backdrop-blur-md rounded-xl text-white transition-all shadow-lg cursor-pointer"
                        title="عرض بالحجم الكامل"
                      >
                        <Maximize2 size={20} />
                      </button>
                    </div>
                  </>
                )}
              </div>
              
              {status === 'done' && scene && (
                <div className="mt-6 text-center">
                   <p className="text-[#e6c687] text-sm md:text-base font-medium leading-relaxed max-w-lg mx-auto" dir="rtl">
                    {scene.caption}
                  </p>
                </div>
              )}

            </div>
            </div>
          </div>
        </motion.div>
      </motion.div>

      {isExpandedPreview && scene && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setIsExpandedPreview(false)}
          className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setIsExpandedPreview(false)}
            className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="إغلاق المعاينة"
          >
            <X size={24} />
          </button>
          <img
            src={scene.url}
            alt={scene.caption}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80vh] max-w-full rounded-2xl object-contain shadow-2xl"
            referrerPolicy="no-referrer"
          />
          <p className="mt-4 text-[#e6c687] text-sm text-center max-w-xl" dir="rtl">
            {scene.caption}
          </p>
        </motion.div>
      )}
      </>
      )}
    </AnimatePresence>
  );
};
