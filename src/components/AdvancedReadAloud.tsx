import React, { useState, useRef, useEffect } from 'react';
import { Volume2, VolumeX, Loader2 } from 'lucide-react';
import { synthesizeMessageSpeech, getVoiceDescription } from '../services/aiService';
import { analyzeSpeechContext } from '../lib/ttsQueue';

interface AdvancedReadAloudProps {
  text: string;
  className?: string;
  buttonClassName?: string;
  iconSize?: number;
  voiceName?: string;
  onCustomToggle?: () => void;
  externalIsSpeaking?: boolean;
  externalIsLoading?: boolean;
}

export const AdvancedReadAloud: React.FC<AdvancedReadAloudProps> = ({ 
  text, 
  className = '', 
  buttonClassName = '', 
  iconSize = 15,
  voiceName,
  onCustomToggle,
  externalIsSpeaking,
  externalIsLoading,
}) => {
  const actualVoiceName = voiceName || localStorage.getItem('ai_recitation_voice') || 'Zephyr';
  const [isSpeakingState, setIsSpeakingState] = useState(false);
  const [isLoadingState, setIsLoadingState] = useState(false);
  const isSpeaking = externalIsSpeaking !== undefined ? externalIsSpeaking : isSpeakingState;
  const isLoading = externalIsLoading !== undefined ? externalIsLoading : isLoadingState;

  const stopRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const isSelfDispatchRef = useRef(false);

  const stopLocalAudio = () => {
    stopRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setIsSpeakingState(false);
    setIsLoadingState(false);
  };

  useEffect(() => {
    const handleGlobalStop = () => {
      if (isSelfDispatchRef.current) return;
      stopLocalAudio();
    };
    window.addEventListener('stop_all_audio', handleGlobalStop);
    return () => {
      window.removeEventListener('stop_all_audio', handleGlobalStop);
      stopLocalAudio();
    };
  }, []);

  const stopAllOtherAudio = () => {
    stopLocalAudio();
    const audioElements = document.querySelectorAll('audio');
    audioElements.forEach(audio => {
      audio.pause();
      audio.currentTime = 0;
    });
    isSelfDispatchRef.current = true;
    window.dispatchEvent(new CustomEvent('stop_all_audio'));
    isSelfDispatchRef.current = false;
  };

  const handleReadAloud = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (onCustomToggle) {
      onCustomToggle();
      return;
    }
    
    if (isSpeakingState) {
      stopAllOtherAudio();
      return;
    }

    stopAllOtherAudio();
    stopRef.current = false;
    setIsLoadingState(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const profile = analyzeSpeechContext({
        text,
        persona: 'midad',
        voiceDesc: getVoiceDescription(actualVoiceName),
      });
      if (!profile.cleanedText) {
        setIsLoadingState(false);
        return;
      }

      const result = await synthesizeMessageSpeech({
        text: profile.cleanedText,
        voiceName: actualVoiceName,
        speechStyle: profile.speechStyle,
        language: profile.language,
        signal: controller.signal,
      });

      if (stopRef.current || controller.signal.aborted) return;

      const url = URL.createObjectURL(result.blob);
      objectUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;

      const cleanup = () => {
        if (objectUrlRef.current === url) {
          URL.revokeObjectURL(url);
          objectUrlRef.current = null;
        }
        if (audioRef.current === audio) {
          audioRef.current = null;
        }
        setIsSpeakingState(false);
      };

      audio.onended = cleanup;
      audio.onerror = cleanup;

      setIsSpeakingState(true);
      setIsLoadingState(false);
      await audio.play();
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        console.warn("Advanced Gemini TTS error:", error instanceof Error ? error.message : String(error));
      }
      setIsSpeakingState(false);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsLoadingState(false);
    }
  };

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleReadAloud}
        className={buttonClassName || `p-1.5 rounded-lg transition-all hover:scale-105 cursor-pointer ${
          isSpeaking
            ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] animate-pulse'
            : 'bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] hover:bg-[#0d8a60]/22 dark:hover:bg-[#2bd496]/25'
        }`}
        aria-label={isSpeaking ? "إيقاف القراءة" : "قراءة بصوت عالٍ"}
        title={isSpeaking ? "إيقاف القراءة" : "قراءة بصوت عالٍ"}
      >
        {isLoading ? <Loader2 size={iconSize} className="animate-spin" /> : isSpeaking ? <VolumeX size={iconSize} /> : <Volume2 size={iconSize} />}
      </button>
    </span>
  );
};
