import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Bot, CheckCircle2, Send, Sparkles, Square, Volume2 } from 'lucide-react';
import type { AppRoute, UserProfile } from '../types/index.ts';
import { generateTtsApi, tutorChatApi } from '../lib/api.ts';
import { updateUserProfileFields } from '../lib/db.ts';
import { speakWithBrowserSynthesis, stopBrowserSynthesis } from '../lib/speech.ts';
import { soundFX } from '../lib/sound.ts';

const ONBOARDING_STEPS = [
  {
    title: '1. Welcome to BKUY! Belajarkuy',
    description:
      'Selamat datang di Belajarkuy! Ekosistem belajar berbasis AI Google Gemini dari jenjang SD hingga Mahasiswa Skripsian, lengkap dengan 6 pilihan warna halaman.',
    actionLabel: 'Lihat Kartu Pelajar',
    targetRoute: 'student-card' as AppRoute,
  },
  {
    title: '2. Perkenalan Aplikasi',
    description:
      'Belajarkuy menggabungkan pembaca dokumen pintar, AI Tutor berpengetahuan luas, AI Voice MP3, mind map, kuis Literasi & Numerasi, serta Kartu Pelajar Digital.',
    actionLabel: 'Buka Beranda',
    targetRoute: 'dashboard' as AppRoute,
  },
  {
    title: '3. Cara Upload Dokumen & Skripsi',
    description:
      'Masuk ke menu Upload Dokumen, seret file PDF, DOCX, PPTX, XLSX, TXT, atau foto catatan. Mahasiswa juga bisa mengaktifkan Mode Skripsi & Penelitian!',
    actionLabel: 'Coba Upload Sekarang',
    targetRoute: 'upload' as AppRoute,
  },
  {
    title: '4. Cara Mendapatkan Penjelasan',
    description:
      'Setelah dianalisis, materi dipecah per bab lengkap dengan referensi halaman/slide, istilah sulit, rumus tervalidasi, ringkasan, dan mode Audio & Visual.',
    actionLabel: 'Lihat Materi Saya',
    targetRoute: 'my-learning' as AppRoute,
  },
  {
    title: '5. Cara Menggunakan AI Tutor & Voice',
    description:
      'Di halaman AI Tutor atau AI Voice, tanyakan bagian yang masih membingungkan maupun topik pengetahuan luas lintas bidang ilmu dengan teks maupun suara.',
    actionLabel: 'Coba AI Tutor',
    targetRoute: 'ai-tutor' as AppRoute,
  },
  {
    title: '6. Latihan Literasi, Numerasi & Pengetahuan Luas',
    description:
      'Di Smart Quiz, pilih fokus Literasi, Numerasi, atau Pengetahuan Luas AI. Pelajar baru otomatis mengumpulkan 18+ Achievement seru!',
    actionLabel: 'Buka Smart Quiz',
    targetRoute: 'quiz-setup' as AppRoute,
  },
  {
    title: '7. Achievement Baru & Sertifikat 1 Periode Mengabdi',
    description:
      'Pelajar baru terlebih dahulu mengumpulkan 18 Achievement. Sertifikat Pengabdian Resmi terbuka setelah menyelesaikan 1 periode penuh mengabdi (30 hari aktif, 5 materi, 5 kuis, 1.500 XP) atau Juara #1.',
    actionLabel: 'Lihat Progress',
    targetRoute: 'progress' as AppRoute,
  },
];

interface OnboardingProps {
  user: UserProfile;
  onNavigate: (r: AppRoute) => void;
}

export const OnboardingPage: React.FC<OnboardingProps> = ({ user, onNavigate }) => {
  const [step, setStep] = useState(0);
  const [audioLoading, setAudioLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [guideQuestion, setGuideQuestion] = useState('');
  const [guideAnswer, setGuideAnswer] = useState('');
  const [askingGuide, setAskingGuide] = useState(false);

  const current = ONBOARDING_STEPS[step];

  const finishOnboarding = async (target: AppRoute) => {
    stopBrowserSynthesis();
    soundFX.success();
    if (!user.onboardingCompleted) {
      await updateUserProfileFields(user.uid, { onboardingCompleted: true });
    }
    onNavigate(target);
  };

  const playStepAudio = async () => {
    if (isSpeaking) {
      stopBrowserSynthesis();
      setIsSpeaking(false);
      return;
    }
    soundFX.click();
    setAudioLoading(true);
    const fullText = `${current.title}. ${current.description}`;
    try {
      const res = await generateTtsApi({
        text: fullText,
        voiceName: user.settings.preferredVoice || 'Kore',
      });
      if (res.audioBase64 && !res.fallbackSpeech) {
        const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
        setIsSpeaking(true);
        audio.onended = () => setIsSpeaking(false);
        audio.play().catch(() => {
          speakWithBrowserSynthesis(fullText, 1, () => setIsSpeaking(false));
        });
      } else {
        setIsSpeaking(true);
        speakWithBrowserSynthesis(fullText, 1, () => setIsSpeaking(false));
      }
    } catch {
      setIsSpeaking(true);
      speakWithBrowserSynthesis(fullText, 1, () => setIsSpeaking(false));
    } finally {
      setAudioLoading(false);
    }
  };

  const askGuideAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guideQuestion.trim()) return;
    soundFX.click();
    setAskingGuide(true);
    try {
      const res = await tutorChatApi({
        message: guideQuestion,
        documentTitle: 'Panduan Aplikasi Belajarkuy',
        documentContext: ONBOARDING_STEPS.map((s) => `${s.title}: ${s.description}`).join('\n'),
        educationLevel: user.educationLevel,
        actionType: 'onboarding',
        history: [],
      });
      setGuideAnswer(res.reply);
      setGuideQuestion('');
    } catch (err) {
      setGuideAnswer(err instanceof Error ? err.message : 'Gagal menghubungi AI Guide.');
    } finally {
      setAskingGuide(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-mono text-[var(--bk-accent-text)] tabular-nums">
            Langkah {step + 1} / {ONBOARDING_STEPS.length}
          </div>
          <button
            onClick={() => finishOnboarding('dashboard')}
            className="text-xs font-medium text-[var(--bk-muted)] hover:text-[var(--bk-text)] cursor-pointer"
          >
            Skip Panduan
          </button>
        </div>

        <div className="h-2 rounded-full bg-[var(--bk-track)] overflow-hidden">
          <div
            className="h-full bg-[var(--bk-accent)] transition-all duration-300"
            style={{ width: `${((step + 1) / ONBOARDING_STEPS.length) * 100}%` }}
          />
        </div>

        <div className="space-y-3 py-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold">{current.title}</h2>
          <p className="text-base text-[var(--bk-muted)] leading-relaxed">
            {current.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <button
              onClick={playStepAudio}
              disabled={audioLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--bk-border)] px-4 py-2 text-xs font-medium hover:bg-[var(--bk-surface-alt)] cursor-pointer disabled:opacity-60"
            >
              {isSpeaking ? <Square className="h-4 w-4 text-[var(--bk-accent-text)]" /> : <Volume2 className="h-4 w-4 text-[var(--bk-accent-text)]" />}
              <span>{audioLoading ? 'Memuat Audio...' : isSpeaking ? 'Hentikan Suara' : 'Dengarkan Panduan'}</span>
            </button>
            <button
              onClick={() => finishOnboarding(current.targetRoute)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bk-tint)] text-[var(--bk-accent-text)] border border-[var(--bk-border)] px-4 py-2 text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Try Now: {current.actionLabel}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={step === 0}
              onClick={() => {
                soundFX.click();
                setStep((s) => Math.max(0, s - 1));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--bk-border)] px-4 py-2 text-sm font-medium disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </button>
            {step < ONBOARDING_STEPS.length - 1 ? (
              <button
                onClick={() => {
                  soundFX.click();
                  setStep((s) => s + 1);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bk-accent)] px-5 py-2 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] cursor-pointer"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={() => finishOnboarding('dashboard')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bk-accent)] px-5 py-2 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mulai Belajar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive AI Guide */}
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Bot className="h-5 w-5 text-[var(--bk-accent-text)]" />
          <h3 className="font-display font-semibold text-lg">AI Onboarding Guide</h3>
        </div>
        <p className="text-sm text-[var(--bk-muted)]">
          Ada yang ingin ditanyakan tentang cara memakai BKUY! Belajarkuy? Tanyakan langsung di sini.
        </p>

        <form onSubmit={askGuideAi} className="flex gap-2">
          <input
            type="text"
            value={guideQuestion}
            onChange={(e) => setGuideQuestion(e.target.value)}
            placeholder="Misal: Bagaimana cara memakai Mode Skripsi atau unduh Sertifikat?"
            className="flex-1 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--bk-accent)]"
          />
          <button
            type="submit"
            disabled={askingGuide}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] px-4 py-2.5 text-sm font-medium text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] cursor-pointer disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{askingGuide ? '...' : 'Tanya'}</span>
          </button>
        </form>

        {guideAnswer && (
          <div className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] p-4 text-sm leading-relaxed whitespace-pre-wrap">
            {guideAnswer}
          </div>
        )}
      </div>
    </div>
  );
};
