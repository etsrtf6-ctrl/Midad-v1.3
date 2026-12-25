import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Loader2, Download, Image as ImageIcon, Copy, Share2, Trash2, Maximize, Minimize, Info, Check, RefreshCw, AlertCircle, X } from 'lucide-react';
import { getDynamicImageModelsList, fetchAllProvidersModels, AI_PROVIDERS, AIProviderKey, generateImage } from '../services/aiService';
import { isShareCanceledError, canNativeShare } from '../lib/utils';
import { useModalBehavior } from '../hooks/useModalBehavior';

const IMAGE_PROVIDER_OPTIONS: AIProviderKey[] = ['gemini', 'pollinations'];

export const ImageGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '3:4' | '4:3' | '9:16' | '16:9'>('1:1');
  const [selectedProvider, setSelectedProvider] = useState<AIProviderKey>('gemini');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-2.5-flash-image');
  const [imageModels, setImageModels] = useState<string[]>(() => getDynamicImageModelsList('gemini'));
  const [isRefreshingModels, setIsRefreshingModels] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  
  const [history, setHistory] = useState<{ 
    url: string; 
    prompt: string; 
    enhancedPrompt?: string; 
    arabicSummary?: string; 
    timestamp: number; 
    modelUsed?: string; 
  }[]>(() => {
    try {
      const saved = localStorage.getItem('image_gen_history_v2');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [previewImage, setPreviewImage] = useState<{ 
    url: string; 
    prompt: string; 
    enhancedPrompt?: string; 
    arabicSummary?: string; 
    modelUsed?: string; 
  } | null>(null);

  const [isExpandedPreview, setIsExpandedPreview] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string>('');
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useModalBehavior(isExpandedPreview && Boolean(previewImage), () => setIsExpandedPreview(false));

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('image_gen_history_v2', JSON.stringify(history.slice(0, 15)));
  }, [history]);

  useEffect(() => {
    if (history.length > 0 && !previewImage) {
      setPreviewImage(history[0]);
    }
  }, [history, previewImage]);

  useEffect(() => {
    const syncModels = () => setImageModels(getDynamicImageModelsList(selectedProvider));
    syncModels();
    window.addEventListener('models_updated', syncModels);
    return () => window.removeEventListener('models_updated', syncModels);
  }, [selectedProvider]);

  const handleRefreshImageModels = async () => {
    if (isRefreshingModels) return;
    setIsRefreshingModels(true);
    try {
      await fetchAllProvidersModels(true);
      setImageModels(getDynamicImageModelsList(selectedProvider));
    } catch (e) {
      console.warn('Failed to refresh image models:', e);
    } finally {
      setIsRefreshingModels(false);
    }
  };

  // Loading steps animation
  useEffect(() => {
    if (!isLoading) {
      setLoadingStep('');
      return;
    }
    const steps = [
      'جاري صياغة وترجمة الوصف الفني بواسطة Gemini...',
      'جاري تصميم وتوليد اللوحة الروحانية...',
      'جاري تعزيز دقة التفاصيل والألوان...',
      'جاري استكمال اللمسات الفنية الأخيرة...'
    ];
    let idx = 0;
    setLoadingStep(steps[0]);
    const interval = setInterval(() => {
      idx = (idx + 1) % steps.length;
      setLoadingStep(steps[idx]);
    }, 4500);

    return () => clearInterval(interval);
  }, [isLoading]);

  useEffect(() => {
    const handleTrigger = (e: any) => {
      if (e.detail?.prompt) {
        setPrompt(e.detail.prompt);
        setTimeout(() => {
          const btn = document.getElementById('generate-image-btn');
          if (btn) btn.click();
        }, 300);
      }
    };
    window.addEventListener('trigger_image_gen', handleTrigger);
    return () => window.removeEventListener('trigger_image_gen', handleTrigger);
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim() || isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      if (selectedProvider === 'gemini') {
        const storedGeminiKey = (() => {
          try { return localStorage.getItem('gemini_api_key')?.trim() || ''; } catch { return ''; }
        })();
        const storedPollinationsKey = (() => {
          try { return localStorage.getItem('pollinations_api_key')?.trim() || ''; } catch { return ''; }
        })();
        const response = await fetch('/api/gemini/image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${storedGeminiKey || 'public'}`,
          },
          body: JSON.stringify({
            apiKey: storedGeminiKey || 'public',
            pollinationsApiKey: storedPollinationsKey || undefined,
            prompt: prompt.trim(),
            config: { aspectRatio, model: selectedModel }
          })
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(err.error || response.statusText || "فشل توليد الصورة الفنية.");
        }

        const data = await response.json();
        if (!data.data) {
          throw new Error("لم يتم استلام بيانات اللوحة من الخادم.");
        }

        const timestamp = Date.now();
        const newEntry = {
          url: data.data,
          prompt: prompt.trim(),
          enhancedPrompt: data.enhancedPrompt || prompt,
          arabicSummary: data.arabicSummary || prompt,
          modelUsed: data.modelUsed || selectedModel || "Gemini Image Model",
          timestamp
        };

        setHistory(prev => [newEntry, ...prev].slice(0, 15));
        setPreviewImage(newEntry);
      } else {
        const dims = aspectRatio === '16:9' ? { width: 1280, height: 720 } : aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: 1024, height: 1024 };
        const imgUrl = await generateImage(prompt.trim(), selectedProvider, { ...dims, aspectRatio, model: selectedModel });
        const newEntry = {
          url: imgUrl,
          prompt: prompt.trim(),
          enhancedPrompt: prompt.trim(),
          arabicSummary: prompt.trim(),
          modelUsed: selectedModel,
          timestamp: Date.now()
        };
        setHistory(prev => [newEntry, ...prev].slice(0, 15));
        setPreviewImage(newEntry);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "حدث خطأ أثناء توليد اللوحة الفنية.");
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPrompt(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const downloadImage = async (url: string, p: string) => {
    try {
      let blobUrl;
      if (url.startsWith('data:')) {
        const parts = url.split(',');
        const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bstr = atob(parts[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        blobUrl = URL.createObjectURL(blob);
      } else {
        const proxyUrl = `/api/proxy/image?url=${encodeURIComponent(url)}`;
        const response = await fetch(proxyUrl);
        if (!response.ok) throw new Error('Proxy fetch failed');
        const blob = await response.blob();
        blobUrl = URL.createObjectURL(blob);
      }
      
      const link = document.createElement('a');
      const safeName = p.substring(0, 30).replace(/[^a-zA-Z0-9\u0600-\u06FF\s-]/g, '_').trim() || 'masterpiece';
      link.download = `${safeName}.png`;
      link.href = blobUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      console.error('Download failed:', err);
      setError('تعذر تنزيل اللوحة حالياً، يرجى المحاولة مرة أخرى.');
    }
  };

  const shareImage = async (url: string, p: string) => {
    if (navigator.share) {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        const safeName = p.substring(0, 30).replace(/[^a-zA-Z0-9\u0600-\u06FF\s-]/g, '').trim() || 'masterpiece';
        const file = new File([blob], `${safeName}.png`, { type: 'image/png' });
        await navigator.share({
          files: [file],
          title: p,
        });
      } catch (e: any) {
        if (!isShareCanceledError(e)) {
          console.warn("Image share fallback/unavailable:", e);
        }
      }
    }
  };

  const deleteFromHistory = (timestamp: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setHistory(prev => {
      const filtered = prev.filter(item => item.timestamp !== timestamp);
      if (previewImage && !filtered.some(f => f.url === previewImage.url)) {
        setPreviewImage(filtered.length > 0 ? filtered[0] : null);
      }
      return filtered;
    });
  };

  return (
    <div className="flex flex-col h-full w-full max-w-7xl mx-auto p-3 sm:p-5" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5 pb-4 border-b border-emerald-900/10 dark:border-white/[0.08]">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="p-2 bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 rounded-xl text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 dark:border-[#2bd496]/25">
              <ImageIcon size={22} />
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-[#11221d] dark:text-[#e6c687]">مبتكر اللوحات الروحانية من Google</h2>
          </div>
          <p className="text-xs text-[#526860] dark:text-[#9fb1ab] mr-11 font-medium">
            توليد لوحات إسلامية فنية فريدة عبر معالجة الوصف بالذكاء الاصطناعي الفلاشي ثم النماذج التوليدية لـ Google بالتناوب لضمان أعلى درجات الموثوقية والأمان الفني.
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="p-1 rounded-lg hover:bg-rose-200/40 dark:hover:bg-rose-900/40 transition-colors cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Input & Settings */}
        <div className="lg:col-span-5 space-y-5">
          {/* Main Input */}
          <div className="bg-[#fbfaf6] dark:bg-[#0d1715]/95 border border-emerald-900/12 dark:border-white/[0.08] p-4 sm:p-5 rounded-3xl shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-bold text-[#11221d] dark:text-[#f3efe6] flex items-center gap-2">
                <Sparkles size={16} className="text-[#0c7f57] dark:text-[#34f5a8]" />
                اكتب الوصف الفني أو الآية الكريمة
              </label>
              <span className="text-[10px] bg-[#c9a45c]/16 dark:bg-[#e6c687]/15 text-[#8a6523] dark:text-[#e6c687] px-2.5 py-0.5 rounded-full font-bold border border-[#b68a38]/25">
                تحسين تلقائي ذكي
              </span>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="مثال: منارة مسجد قديم تتلألأ تحت أضواء النجوم الذهبية، بأسلوب خطوط هندسية روحانية رقيقة مدمجة بظلال دافئة..."
              className="w-full h-32 p-4 bg-white dark:bg-[#101a18] text-sm text-[#11221d] dark:text-[#f3efe6] rounded-2xl border border-emerald-900/15 dark:border-white/10 outline-none focus:ring-2 focus:ring-[#0d8a60]/25 dark:focus:ring-[#2bd496]/25 focus:border-[#0d8a60] dark:focus:border-[#2bd496] transition-all resize-none placeholder:text-[#526860]/55 dark:placeholder:text-[#8ea09b] font-medium"
            />

            <button
              id="generate-image-btn"
              onClick={handleGenerate}
              disabled={isLoading || !prompt.trim()}
              className={`w-full mt-4 py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 transition-all shadow-md ${
                isLoading || !prompt.trim()
                  ? 'bg-emerald-900/10 dark:bg-white/5 text-[#526860]/45 dark:text-white/20 cursor-not-allowed'
                  : 'bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 cursor-pointer'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  <span>جاري التوليد...</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>توليد اللوحة الفنية</span>
                </>
              )}
            </button>
          </div>

          {/* Aspect Ratio & Model Selector */}
          <div className="bg-[#fbfaf6] dark:bg-[#0d1715]/95 border border-emerald-900/12 dark:border-white/[0.08] p-5 rounded-3xl shadow-xl space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-xs font-bold text-[#11221d] dark:text-[#f3efe6]">المزود ونموذج التوليد ({imageModels.length} نموذج)</h3>
                <button
                  type="button"
                  onClick={handleRefreshImageModels}
                  disabled={isRefreshingModels}
                  className="text-[11px] text-[#0c7f57] dark:text-[#34f5a8] flex items-center gap-1 hover:underline disabled:opacity-50 cursor-pointer"
                  title="تحديث جميع نماذج الصور"
                >
                  <RefreshCw size={12} className={isRefreshingModels ? 'animate-spin' : ''} />
                  تحديث
                </button>
              </div>
              <select
                value={selectedProvider}
                onChange={(e) => {
                  const prov = e.target.value as AIProviderKey;
                  setSelectedProvider(prov);
                  const nextList = getDynamicImageModelsList(prov);
                  setImageModels(nextList);
                  if (nextList.length > 0) setSelectedModel(nextList[0]);
                }}
                className="w-full p-2.5 rounded-xl bg-white dark:bg-[#101a18] border border-emerald-900/15 dark:border-white/10 text-xs font-semibold text-[#11221d] dark:text-[#f3efe6] outline-none focus:ring-2 focus:ring-[#0d8a60]/25 dark:focus:ring-[#2bd496]/25"
              >
                {IMAGE_PROVIDER_OPTIONS.map((prov) => (
                  <option key={prov} value={prov} className="bg-white dark:bg-[#0d1715]">
                    {AI_PROVIDERS[prov].name} ({getDynamicImageModelsList(prov).length})
                  </option>
                ))}
              </select>
              <select
                value={imageModels.includes(selectedModel) ? selectedModel : (imageModels[0] || '')}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-white dark:bg-[#101a18] border border-emerald-900/15 dark:border-white/10 text-xs font-mono text-[#11221d] dark:text-[#f3efe6] outline-none focus:ring-2 focus:ring-[#0d8a60]/25 dark:focus:ring-[#2bd496]/25"
                dir="ltr"
              >
                {imageModels.map((m) => (
                  <option key={m} value={m} className="bg-white dark:bg-[#0d1715]">
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#11221d] dark:text-[#f3efe6] mb-3">أبعاد اللوحة (Aspect Ratio)</h3>
              <div className="grid grid-cols-5 gap-2">
                {(['1:1', '3:4', '4:3', '9:16', '16:9'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    onClick={() => setAspectRatio(ratio)}
                    className={`py-2 rounded-xl text-xs font-black transition-all border cursor-pointer ${
                      aspectRatio === ratio
                        ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] border-transparent shadow-md'
                        : 'bg-white dark:bg-[#101a18] text-[#11221d] dark:text-[#f3efe6] border-emerald-900/10 dark:border-white/10 hover:bg-emerald-50 dark:hover:bg-white/10'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Technology Info */}
          <div className="bg-[#f8f6f0] dark:bg-[#101a18] border border-[#b68a38]/25 dark:border-[#e6c687]/20 p-4 rounded-2xl text-[11px] text-[#526860] dark:text-[#9fb1ab] space-y-2">
            <div className="flex items-center gap-1.5 font-bold mb-1 text-[#8a6523] dark:text-[#e6c687]">
              <Info size={14} />
              <span>تقنية Google الفنية الآمنة</span>
            </div>
            <p className="leading-relaxed">
              يقوم النظام أولاً باستخدام نموذج <strong>Gemini السريع</strong> لترجمة مدخلاتك وتحويلها إلى وصف فني معزز ومحمي باللغة الإنجليزية، لضمان استبعاد الوجوه البشرية والكائنات الحية والعبارات النصية العشوائية من اللوحة.
            </p>
            <p className="leading-relaxed">
              ثم يتم إرسال الوصف المعزز بالتناوب إلى نماذج توليد الصور النشطة مثل <strong>Gemini 2.5 / 3.1 Flash Image</strong>، مما يوفر استقراراً فنياً عالياً في توليد اللوحات الروحانية والمساجد والنقوش الإسلامية.
            </p>
          </div>
        </div>

        {/* Main Display / Preview Panel */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#fbfaf6] dark:bg-[#0d1715]/95 border border-emerald-900/12 dark:border-white/[0.08] rounded-3xl overflow-hidden shadow-xl min-h-[300px] sm:min-h-[400px] flex flex-col relative">
            <AnimatePresence mode="wait">
              {isLoading ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-[#f8f6f0]/90 dark:bg-[#08100f]/80 p-8 text-center"
                >
                  <div className="relative mb-6">
                    <div className="w-20 h-20 border-4 border-[#0d8a60]/20 border-t-[#0d8a60] dark:border-[#2bd496]/20 dark:border-t-[#2bd496] rounded-full animate-spin"></div>
                    <Sparkles className="absolute inset-0 m-auto text-[#8a6523] dark:text-[#e6c687] animate-pulse" size={28} />
                  </div>
                  <h4 className="text-lg font-bold text-[#11221d] dark:text-[#f3efe6]">جاري الإبداع الروحاني</h4>
                  <p className="text-sm text-[#526860] dark:text-[#9fb1ab] mt-2 max-w-sm font-medium animate-pulse">
                    {loadingStep}
                  </p>
                </motion.div>
              ) : previewImage ? (
                <motion.div
                  key={previewImage.url}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col flex-1"
                >
                  {/* Image Viewport */}
                  <div className="relative aspect-square md:aspect-video lg:aspect-auto lg:h-[450px] bg-black/5 dark:bg-black/35 overflow-hidden flex items-center justify-center group">
                    <img
                      src={previewImage.url}
                      alt={previewImage.prompt}
                      className="max-w-full max-h-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                      referrerPolicy="no-referrer"
                    />

                    {/* Expand Button */}
                    <button
                      onClick={() => setIsExpandedPreview(true)}
                      aria-label="ملء الشاشة"
                      className="absolute top-3 left-3 p-2 bg-black/65 hover:bg-black/85 text-white rounded-xl backdrop-blur-sm shadow-md transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 cursor-pointer"
                      title="ملء الشاشة"
                    >
                      <Maximize size={18} />
                    </button>
                  </div>

                  {/* Metadata Dashboard */}
                  <div className="p-5 border-t border-emerald-900/10 dark:border-white/[0.08] space-y-4">
                    {previewImage.arabicSummary && (
                      <div>
                        <span className="text-[9px] font-bold text-[#8a6523] dark:text-[#e6c687] tracking-wider uppercase">العنوان الفني المقترح</span>
                        <h3 className="text-lg font-black text-[#11221d] dark:text-[#f3efe6] mt-0.5">
                          {previewImage.arabicSummary}
                        </h3>
                      </div>
                    )}

                    {previewImage.enhancedPrompt && (
                      <div className="bg-[#f8f6f0] dark:bg-[#101a18] p-3.5 rounded-xl border border-emerald-900/10 dark:border-white/[0.08]">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[9px] font-bold text-[#8a6523] dark:text-[#e6c687] tracking-wider uppercase">الوصف البصري المعزز (Google Visual Prompt)</span>
                          <button
                            onClick={() => copyToClipboard(previewImage.enhancedPrompt || '')}
                            className="text-[10px] text-[#0c7f57] dark:text-[#34f5a8] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedPrompt ? <Check size={12} /> : <Copy size={12} />}
                            {copiedPrompt ? 'تم النسخ' : 'نسخ الأمر'}
                          </button>
                        </div>
                        <p className="text-xs text-[#526860] dark:text-[#9fb1ab] font-mono leading-relaxed select-all" dir="ltr">
                          {previewImage.enhancedPrompt}
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-[#526860] dark:text-[#8ea09b]">
                      <span>النموذج المستخدم: <strong>{previewImage.modelUsed}</strong></span>
                      <span>توليد إلكتروني موثوق</span>
                    </div>

                    {/* Action Row */}
                    <div className="flex gap-2.5 pt-2">
                      <button
                        onClick={() => downloadImage(previewImage.url, previewImage.prompt)}
                        className="flex-1 py-3 bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-[0.98] cursor-pointer"
                      >
                        <Download size={14} />
                        تحميل اللوحة (PNG)
                      </button>
                      {canNativeShare() && (
                        <button
                          onClick={() => shareImage(previewImage.url, previewImage.prompt)}
                          className="px-4 py-3 bg-[#c9a45c]/16 dark:bg-[#e6c687]/15 text-[#8a6523] dark:text-[#e6c687] rounded-xl hover:bg-[#c9a45c]/28 transition-all text-xs font-bold flex items-center gap-1.5 border border-[#b68a38]/25 cursor-pointer"
                        >
                          <Share2 size={14} />
                          مشاركة
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center my-auto">
                  <div className="w-24 h-24 bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 rounded-full flex items-center justify-center text-[#0c7f57] dark:text-[#34f5a8] mb-4">
                    <ImageIcon size={44} />
                  </div>
                  <h3 className="text-xl font-black text-[#11221d] dark:text-[#e6c687]">بانتظار إبداعك</h3>
                  <p className="text-xs text-[#526860] dark:text-[#9fb1ab] max-w-xs mx-auto mt-2 leading-relaxed">
                    اكتب وصفاً أو فكرة فنية في المربع الجانبي، واضغط على "توليد اللوحة الفنية" لتبدأ رحلة الإبداع الروحاني.
                  </p>
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* History Ribbon */}
          {history.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#11221d] dark:text-[#e6c687] mr-1">معرض اللوحات المبتكرة</h4>
              <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar scroll-smooth">
                {history.map((item) => (
                  <div
                    key={item.timestamp}
                    role="button"
                    tabIndex={0}
                    onClick={() => setPreviewImage(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewImage(item);
                      }
                    }}
                    className={`flex-shrink-0 w-24 h-24 rounded-2xl overflow-hidden border-2 transition-all relative group cursor-pointer ${
                      previewImage?.url === item.url
                        ? 'border-[#0d8a60] dark:border-[#2bd496] scale-95 shadow-md'
                        : 'border-transparent hover:border-[#b68a38]/60'
                    }`}
                  >
                    <img
                      src={item.url}
                      alt=""
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-black/35 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex items-start justify-end p-1.5 md:items-center md:justify-center md:p-0">
                      <button
                        type="button"
                        onClick={(e) => deleteFromHistory(item.timestamp, e)}
                        aria-label="حذف من المعرض"
                        className="p-1.5 bg-rose-600/85 hover:bg-rose-600 text-white rounded-lg transition-transform hover:scale-110 shadow cursor-pointer"
                        title="حذف من المعرض"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Preview Modal */}
      <AnimatePresence>
        {isExpandedPreview && previewImage && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="معاينة اللوحة"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsExpandedPreview(false);
            }}
            className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-4 md:p-8"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setIsExpandedPreview(false)}
              aria-label="إغلاق"
              className="absolute top-6 right-6 p-3 text-white/60 hover:text-white transition-colors bg-white/5 hover:bg-white/10 rounded-full cursor-pointer"
            >
              <Minimize size={24} />
            </button>

            <div className="max-w-4xl w-full flex flex-col items-center justify-center gap-6">
              <img
                src={previewImage.url}
                alt={previewImage.prompt}
                className="max-h-[70vh] max-w-full object-contain rounded-2xl shadow-2xl"
                referrerPolicy="no-referrer"
              />

              <div className="bg-white/5 backdrop-blur-md p-6 rounded-2xl border border-white/10 w-full text-center space-y-3">
                {previewImage.arabicSummary && (
                  <h3 className="text-xl font-black text-white">{previewImage.arabicSummary}</h3>
                )}
                {previewImage.enhancedPrompt && (
                  <p className="text-white/60 text-sm leading-relaxed" dir="ltr">
                    {previewImage.enhancedPrompt}
                  </p>
                )}
                <div className="flex justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => downloadImage(previewImage.url, previewImage.prompt)}
                    className="flex items-center gap-2 px-6 py-3 bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:text-[#052016] text-white rounded-xl font-bold text-xs transition-all shadow-md cursor-pointer"
                  >
                    <Download size={16} />
                    تحميل اللوحة
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(previewImage.enhancedPrompt || '')}
                    className="flex items-center gap-2 px-6 py-3 bg-white/10 text-white rounded-xl font-bold text-xs hover:bg-white/20 transition-all border border-white/10 cursor-pointer"
                  >
                    <Copy size={16} />
                    نسخ الوصف
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
