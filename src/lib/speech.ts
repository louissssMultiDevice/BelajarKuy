export function speakWithBrowserSynthesis(
  text: string,
  rate = 1,
  onEnd?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*_`#]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanText) return false;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices();
    const idVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
      voices.find((v) => v.lang.toLowerCase().includes('id')) ||
      voices[0];
    if (idVoice) {
      utterance.voice = idVoice;
    }
    utterance.lang = idVoice?.lang || 'id-ID';
    utterance.rate = Math.min(2, Math.max(0.5, rate));
    utterance.onend = () => {
      onEnd?.();
    };
    utterance.onerror = () => {
      onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopBrowserSynthesis() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
