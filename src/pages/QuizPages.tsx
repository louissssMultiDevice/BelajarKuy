import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  Clock,
  Flame,
  Globe,
  Loader2,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { AppRoute, QuizQuestion, QuizResult, StudyDocument, UserProfile } from '../types/index.ts';
import { evaluateQuizApi, generateQuizApi } from '../lib/api.ts';
import { awardLearningProgress, saveQuizResult } from '../lib/db.ts';
import { getQuizMotivationBanner } from '../lib/motivation.ts';
import { soundFX } from '../lib/sound.ts';

export interface ActiveQuizConfig {
  documentId?: string;
  documentTitle: string;
  documentContext: string;
  mode: 'custom' | 'challenge';
  challengeType?: string;
  quizFocus?: string;
  difficulty: string;
  questionCount: number;
  questionType: string;
  timerMinutes: number;
  questions: QuizQuestion[];
}

const QUIZ_FOCUS_OPTIONS = [
  { id: 'sesuai_materi', label: 'Sesuai Materi', desc: 'Menguji isi bab dokumen atau topik yang dipilih.' },
  { id: 'literasi', label: 'Literasi', desc: 'Teks bacaan stimulus, ide pokok, inferensi & nalar kritis.' },
  { id: 'numerasi', label: 'Numerasi', desc: 'Data tabel, persentase, rasio, aljabar & hitungan kontekstual.' },
  { id: 'literasi_numerasi', label: 'Literasi & Numerasi', desc: 'Kombinasi seimbang soal wacana literasi & hitungan numerasi.' },
  { id: 'pengetahuan_luas', label: 'Pengetahuan Luas AI', desc: 'Pertanyaan beragam lintas bidang ilmu pengetahuan.' },
];

const BROAD_TOPIC_CHIPS = [
  'Sains & Fisika Terapan',
  'Matematika & Statistika',
  'Sejarah & Wawasan Nusantara',
  'Teknologi & Kecerdasan Buatan',
  'Bahasa Indonesia & Sastra',
  'Metodologi Riset & Skripsi',
];

export const QuizSetupPage: React.FC<{
  user: UserProfile;
  documents: StudyDocument[];
  initialDoc: StudyDocument | null;
  initialChapterId?: string;
  onStartSession: (cfg: ActiveQuizConfig) => void;
}> = ({ user, documents, initialDoc, initialChapterId, onStartSession }) => {
  const [mode, setMode] = useState<'custom' | 'challenge'>('custom');
  const [selectedDocId, setSelectedDocId] = useState<string>(initialDoc?.id || documents[0]?.id || '');
  const [chapterScope, setChapterScope] = useState<string>(initialChapterId || 'all');
  const [quizFocus, setQuizFocus] = useState<string>(
    documents.length > 0 ? 'sesuai_materi' : 'literasi_numerasi'
  );
  const [broadTopic, setBroadTopic] = useState<string>('');
  const [countOption, setCountOption] = useState<number>(5);
  const [customCount, setCustomCount] = useState<number>(7);
  const [difficulty, setDifficulty] = useState('Medium');
  const [questionType, setQuestionType] = useState('mixed');
  const [useTimer, setUseTimer] = useState(false);
  const [timerMinutes, setTimerMinutes] = useState(10);
  const [challengeType, setChallengeType] = useState('Daily Challenge');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDoc = documents.find((d) => d.id === selectedDocId) || null;

  const getContext = () => {
    if (!selectedDoc || quizFocus === 'pengetahuan_luas') {
      return user.educationLevel === 'Mahasiswa'
        ? `Pengetahuan akademik luas perguruan tinggi${broadTopic ? ` fokus ${broadTopic}` : ' (analisis lintas disiplin, literasi kritis, numerasi data, dan metodologi riset)'}.`
        : user.educationLevel === 'SD'
        ? `Pengetahuan sekolah dasar yang seru, mudah, dan konkret${broadTopic ? ` tentang ${broadTopic}` : ''}.`
        : `Pengetahuan akademik umum lintas bidang${broadTopic ? ` tentang ${broadTopic}` : ''}.`;
    }
    if (chapterScope === 'all') {
      return `${selectedDoc.summary}\n\n${selectedDoc.chapters
        .map((c) => `${c.title} (${c.sourceRef}): ${c.summary} | Konsep: ${c.keyConcepts.join(', ')}`)
        .join('\n')}`;
    }
    const ch = selectedDoc.chapters.find((c) => c.id === chapterScope);
    return ch
      ? `${ch.title} (${ch.sourceRef})\n${ch.summary}\n${ch.simpleExplanation}\nKonsep: ${ch.keyConcepts.join(', ')}`
      : selectedDoc.summary;
  };

  const handleGenerate = async (overrideChallenge?: {
    name: string;
    count: number;
    diff: string;
    mins: number;
    focusOverride?: string;
  }) => {
    soundFX.click();
    setLoading(true);
    setError(null);

    const finalMode = overrideChallenge ? 'challenge' : mode;
    const finalCount = overrideChallenge
      ? overrideChallenge.count
      : countOption === -1
      ? Math.min(30, Math.max(1, customCount))
      : countOption;
    const finalDiff = overrideChallenge ? overrideChallenge.diff : difficulty;
    const finalChallenge = overrideChallenge ? overrideChallenge.name : mode === 'challenge' ? challengeType : undefined;
    const finalTimer = overrideChallenge ? overrideChallenge.mins : useTimer ? timerMinutes : 0;
    const finalFocus = overrideChallenge?.focusOverride || quizFocus;

    const focusLabel = QUIZ_FOCUS_OPTIONS.find((f) => f.id === finalFocus)?.label || 'Akademik';
    const docTitleBase = selectedDoc && finalFocus !== 'pengetahuan_luas'
      ? selectedDoc.title
      : broadTopic.trim() || `Latihan ${focusLabel}`;

    try {
      const res = await generateQuizApi({
        documentTitle: docTitleBase,
        documentContext: getContext(),
        questionCount: finalCount,
        difficulty: finalDiff,
        questionType: finalMode === 'challenge' ? 'mixed' : questionType,
        mode: finalMode,
        challengeType: finalChallenge,
        educationLevel: user.educationLevel,
        quizFocus: finalFocus,
        broadTopic: broadTopic.trim(),
      });

      if (!res.questions || res.questions.length === 0) {
        throw new Error('AI belum berhasil menyusun soal. Silakan klik sekali lagi.');
      }

      soundFX.success();
      onStartSession({
        documentId: selectedDoc?.id,
        documentTitle: docTitleBase,
        documentContext: getContext(),
        mode: finalMode,
        challengeType: finalChallenge,
        quizFocus: finalFocus,
        difficulty: finalDiff,
        questionCount: res.questions.length,
        questionType: finalMode === 'challenge' ? 'mixed' : questionType,
        timerMinutes: finalTimer,
        questions: res.questions,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat soal kuis.');
    } finally {
      setLoading(false);
    }
  };

  const challenges = [
    { name: 'Daily Challenge', desc: '5 soal campuran untuk menjaga streak harianmu.', count: 5, diff: 'Medium', mins: 8 },
    { name: 'Literasi Kritis AKM', desc: '6 soal teks wacana, inferensi & evaluasi logika.', count: 6, diff: 'Medium', mins: 10, focusOverride: 'literasi' },
    { name: 'Numerasi Data & Hitung', desc: '6 soal data kuantitatif, rasio, peluang & aljabar.', count: 6, diff: 'Medium', mins: 12, focusOverride: 'numerasi' },
    { name: 'Eksplorasi Pengetahuan Luas', desc: '8 soal beragam lintas sains, sejarah & teknologi.', count: 8, diff: 'Medium', mins: 12, focusOverride: 'pengetahuan_luas' },
    { name: 'Boss Level', desc: '8 soal tingkat tinggi & studi kasus analitis.', count: 8, diff: 'Expert', mins: 15 },
    {
      name: user.educationLevel === 'Mahasiswa' ? 'Simulasi Sidang & Riset' : 'Exam Simulation',
      desc:
        user.educationLevel === 'Mahasiswa'
          ? '10 soal HOTS metodologi, analisis data, & pertanyaan penguji skripsi.'
          : '15 soal simulasi ujian lengkap dengan timer.',
      count: user.educationLevel === 'Mahasiswa' ? 10 : 15,
      diff: 'Hard',
      mins: 25,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Mode Selector */}
      <div className="inline-flex rounded-xl bg-[var(--bk-surface-alt)] p-1 border border-[var(--bk-border)]">
        <button
          onClick={() => setMode('custom')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
            mode === 'custom' ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]' : 'text-[var(--bk-muted)]'
          }`}
        >
          A. Custom Quiz
        </button>
        <button
          onClick={() => setMode('challenge')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
            mode === 'challenge' ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]' : 'text-[var(--bk-muted)]'
          }`}
        >
          B. Belajarkuy Challenge
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-tint)] p-4 text-sm text-[var(--bk-text)]">
          {error}
        </div>
      )}

      {/* Material & Focus Picker */}
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--bk-muted)]">Materi Sumber</label>
            <select
              value={selectedDocId}
              onChange={(e) => {
                setSelectedDocId(e.target.value);
                setChapterScope('all');
              }}
              className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3 py-2.5 text-sm"
            >
              <option value="">Pengetahuan Luas / Literasi & Numerasi ({user.educationLevel})</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--bk-muted)]">Cakupan Bab</label>
            <select
              value={chapterScope}
              onChange={(e) => setChapterScope(e.target.value)}
              disabled={!selectedDoc || quizFocus === 'pengetahuan_luas'}
              className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3 py-2.5 text-sm disabled:opacity-50"
            >
              <option value="all">Semua Bab / Topik Luas</option>
              {selectedDoc?.chapters?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Fokus Soal: Literasi, Numerasi, Pengetahuan Luas */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[var(--bk-muted)] flex items-center gap-1.5">
            <BookOpenCheck className="h-3.5 w-3.5 text-[var(--bk-accent-text)]" />
            <span>Fokus Jenis Penalaran Soal (Literasi, Numerasi & Pengetahuan Luas AI)</span>
          </label>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {QUIZ_FOCUS_OPTIONS.map((opt) => {
              const active = quizFocus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundFX.click();
                    setQuizFocus(opt.id);
                  }}
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--bk-accent)] bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                      : 'border-[var(--bk-border)] bg-[var(--bk-input)] text-[var(--bk-text)] hover:bg-[var(--bk-surface-alt)]'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    {opt.id === 'numerasi' ? (
                      <Calculator className="h-3.5 w-3.5 shrink-0" />
                    ) : opt.id === 'pengetahuan_luas' ? (
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{opt.label}</span>
                  </div>
                  <div className={`text-[11px] mt-1 leading-snug ${active ? 'opacity-90' : 'text-[var(--bk-muted)]'}`}>
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Topik Tambahan / Pengetahuan Luas */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[var(--bk-muted)]">
            Topik Khusus / Pengetahuan Luas (opsional, agar pertanyaan AI makin beragam)
          </label>
          <input
            type="text"
            value={broadTopic}
            onChange={(e) => setBroadTopic(e.target.value)}
            placeholder="Misal: Energi Terbarukan, Ekonomi Makro, Peluang & Statistika, atau Sejarah Peradaban"
            className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3.5 py-2.5 text-sm"
          />
          <div className="flex flex-wrap gap-1.5">
            {BROAD_TOPIC_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  soundFX.click();
                  setBroadTopic(chip);
                }}
                className="rounded-lg border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-2.5 py-1 text-[11px] font-medium hover:opacity-90 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === 'custom' ? (
        <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 sm:p-8 space-y-6">
          <div className="grid sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="text-xs font-medium">Jumlah Soal</label>
              <div className="flex flex-wrap gap-2">
                {[3, 5, 10, 15, 20, 30].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCountOption(n)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-mono font-semibold cursor-pointer ${
                      countOption === n
                        ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                        : 'bg-[var(--bk-input)] text-[var(--bk-muted)] border border-[var(--bk-border)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCountOption(-1)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    countOption === -1
                      ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                      : 'bg-[var(--bk-input)] text-[var(--bk-muted)] border border-[var(--bk-border)]'
                  }`}
                >
                  Custom
                </button>
              </div>
              {countOption === -1 && (
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={customCount}
                  onChange={(e) => setCustomCount(Number(e.target.value))}
                  className="mt-2 w-28 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3 py-1.5 text-sm font-mono"
                />
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium">Tingkat Kesulitan</label>
              <div className="flex flex-wrap gap-2">
                {['Easy', 'Medium', 'Hard', 'Expert'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      difficulty === d
                        ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                        : 'bg-[var(--bk-input)] text-[var(--bk-muted)] border border-[var(--bk-border)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium">Jenis Soal</label>
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
                className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3 py-2.5 text-sm"
              >
                <option value="multiple_choice">Pilihan Ganda</option>
                <option value="essay">Essay (Dengan Rubrik)</option>
                <option value="mixed">Campuran (PG, Benar/Salah, Isian, Essay, Studi Kasus)</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium">Pengaturan Waktu</label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setUseTimer(false)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                    !useTimer
                      ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                      : 'bg-[var(--bk-input)] border border-[var(--bk-border)]'
                  }`}
                >
                  Tanpa Batas
                </button>
                <button
                  type="button"
                  onClick={() => setUseTimer(true)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                    useTimer
                      ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                      : 'bg-[var(--bk-input)] border border-[var(--bk-border)]'
                  }`}
                >
                  Gunakan Timer
                </button>
                {useTimer && (
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={timerMinutes}
                    onChange={(e) => setTimerMinutes(Number(e.target.value))}
                    className="w-20 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-2.5 py-1.5 text-sm font-mono"
                  />
                )}
                {useTimer && <span className="text-xs text-[var(--bk-muted)]">menit</span>}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate()}
            className="w-full rounded-xl bg-[var(--bk-accent)] py-3 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? 'Menyusun Soal Latihan...' : 'Mulai Custom Quiz'}</span>
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {challenges.map((ch) => (
            <div
              key={ch.name}
              className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[var(--bk-accent-text)] font-medium">
                  <span>{ch.diff}</span>
                  <span>{ch.count} Soal · {ch.mins > 0 ? `${ch.mins}m` : 'Bebas'}</span>
                </div>
                <h3 className="font-display text-lg font-bold flex items-center gap-2">
                  <Flame className="h-4 w-4 text-[var(--bk-accent-text)]" />
                  {ch.name}
                </h3>
                <p className="text-xs text-[var(--bk-muted)]">{ch.desc}</p>
              </div>
              <button
                disabled={loading}
                onClick={() => {
                  setChallengeType(ch.name);
                  void handleGenerate({
                    name: ch.name,
                    count: ch.count,
                    diff: ch.diff,
                    mins: ch.mins,
                    focusOverride: ch.focusOverride,
                  });
                }}
                className="w-full rounded-xl bg-[var(--bk-accent)] py-2.5 text-xs font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Menyiapkan...' : 'Mulai Tantangan'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const QuizSessionPage: React.FC<{
  user: UserProfile;
  config: ActiveQuizConfig | null;
  onFinished: (res: QuizResult, unlocked: string[]) => void;
  onNavigate: (r: AppRoute) => void;
}> = ({ user, config, onFinished, onNavigate }) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const totalSecondsLimit = (config?.timerMinutes || 0) * 60;

  useEffect(() => {
    if (!config) return;
    const id = setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [config]);

  useEffect(() => {
    if (totalSecondsLimit > 0 && secondsElapsed >= totalSecondsLimit && !submitting) {
      void handleSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsElapsed, totalSecondsLimit]);

  if (!config) {
    return (
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-8 text-center space-y-3">
        <p className="text-sm">Belum ada sesi kuis aktif.</p>
        <button
          onClick={() => onNavigate('quiz-setup')}
          className="rounded-xl bg-[var(--bk-accent)] px-4 py-2 text-xs font-semibold text-[var(--bk-accent-fg)] cursor-pointer"
        >
          Atur Kuis Baru
        </button>
      </div>
    );
  }

  const questions = config.questions;
  const q = questions[currentIdx];

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    soundFX.click();

    try {
      const evalRes = await evaluateQuizApi({
        questions,
        answers,
        documentTitle: config.documentTitle,
      });

      const xpEarned = Math.max(20, Math.round(evalRes.score * 0.8) + evalRes.correctCount * 10);
      const coinsEarned = Math.max(5, Math.round(evalRes.score * 0.25));

      const saved = await saveQuizResult(user.uid, {
        documentId: config.documentId,
        documentTitle: config.documentTitle,
        mode: config.mode,
        challengeType: config.challengeType,
        difficulty: config.difficulty,
        questionCount: evalRes.questionCount,
        correctCount: evalRes.correctCount,
        score: evalRes.score,
        xpEarned,
        coinsEarned,
        timeSpentSeconds: secondsElapsed,
        abilityAnalysis: evalRes.abilityAnalysis,
        studyRecommendations: evalRes.studyRecommendations,
        questionsReview: evalRes.questionsReview,
      });

      let unlocked: string[] = [];
      try {
        unlocked = await awardLearningProgress(user, {
          xpDelta: xpEarned,
          coinsDelta: coinsEarned,
          quizScore: evalRes.score,
          quizDifficulty: config.difficulty,
        });
      } catch (xpErr) {
        console.warn('Progress award warning:', xpErr);
      }

      if (evalRes.score >= 75) soundFX.achievement();
      else soundFX.success();

      onFinished(saved, unlocked);
      onNavigate('quiz-result');
    } catch (err) {
      soundFX.wrong();
      setSubmitError(err instanceof Error ? err.message : 'Gagal menilai kuis. Silakan klik Selesai & Nilai sekali lagi.');
      setSubmitting(false);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const remaining = totalSecondsLimit > 0 ? Math.max(0, totalSecondsLimit - secondsElapsed) : secondsElapsed;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-5 flex items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[var(--bk-muted)]">
            {config.mode === 'challenge' ? config.challengeType : 'Custom Quiz'} · {config.difficulty}
          </div>
          <div className="font-display font-semibold text-base truncate max-w-md">{config.documentTitle}</div>
        </div>
        <div className="flex items-center gap-2 font-mono text-sm font-semibold tabular-nums text-[var(--bk-accent-text)]">
          <Clock className="h-4 w-4" />
          <span>{totalSecondsLimit > 0 ? `Sisa ${formatTime(remaining)}` : formatTime(secondsElapsed)}</span>
        </div>
      </div>

      {submitError && (
        <div className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-tint)] p-4 text-xs text-[var(--bk-text)]">
          {submitError}
        </div>
      )}

      {/* Question Navigator */}
      <div className="flex flex-wrap gap-2">
        {questions.map((item, idx) => {
          const answered = Boolean(answers[item.id]?.trim());
          return (
            <button
              key={item.id || idx}
              onClick={() => setCurrentIdx(idx)}
              className={`h-9 w-9 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-colors ${
                currentIdx === idx
                  ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                  : answered
                  ? 'bg-[var(--bk-tint)] text-[var(--bk-accent-text)] border border-[var(--bk-border)]'
                  : 'bg-[var(--bk-surface)] border border-[var(--bk-border)]'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Active Question Card */}
      {q && (
        <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-[var(--bk-muted)]">
            <span>
              Soal {currentIdx + 1} dari {questions.length} · {q.type.replace('_', ' ')}
            </span>
            <span>Sumber: {q.sourceRef}</span>
          </div>

          <h3 className="font-display text-lg sm:text-xl font-semibold leading-snug whitespace-pre-wrap">{q.question}</h3>

          {q.options && q.options.length > 0 ? (
            <div className="space-y-2.5">
              {q.options.map((opt, oi) => {
                const selected = answers[q.id] === opt;
                return (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => {
                      soundFX.click();
                      setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                    }}
                    className={`w-full text-left rounded-xl border p-4 text-sm transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--bk-accent)] bg-[var(--bk-tint)] font-semibold'
                        : 'border-[var(--bk-border)] bg-[var(--bk-input)] hover:bg-[var(--bk-surface-alt)]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {q.rubric && (
                <div className="rounded-xl bg-[var(--bk-input)] border border-[var(--bk-border)] p-3 text-xs text-[var(--bk-muted)]">
                  Rubrik Penilaian: {q.rubric}
                </div>
              )}
              <textarea
                rows={5}
                value={answers[q.id] || ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                placeholder="Tulis jawabanmu secara jelas dan runtut..."
                className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] p-4 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--bk-accent)]"
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="rounded-xl border border-[var(--bk-border)] px-4 py-2 text-sm font-medium disabled:opacity-40 cursor-pointer"
            >
              Sebelumnya
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="rounded-xl bg-[var(--bk-accent)] px-5 py-2 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] cursor-pointer"
              >
                Selanjutnya
              </button>
            ) : (
              <button
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] px-6 py-2.5 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{submitting ? 'Menilai Jawaban...' : 'Selesai & Nilai'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const QuizResultPage: React.FC<{
  result: QuizResult | null;
  unlockedAchievements: string[];
  onNavigate: (r: AppRoute) => void;
}> = ({ result, unlockedAchievements, onNavigate }) => {
  if (!result) {
    return (
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-8 text-center space-y-3">
        <p className="text-sm">Belum ada hasil kuis untuk ditampilkan.</p>
        <button
          onClick={() => onNavigate('quiz-setup')}
          className="rounded-xl bg-[var(--bk-accent)] px-4 py-2 text-xs font-semibold text-[var(--bk-accent-fg)] cursor-pointer"
        >
          Mulai Kuis
        </button>
      </div>
    );
  }

  const motivation = getQuizMotivationBanner(result.score);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[var(--bk-accent-text)]">
            {result.mode === 'challenge' ? result.challengeType : 'Custom Quiz'} · {result.difficulty}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold">{result.documentTitle}</h2>
          <p className="text-sm text-[var(--bk-muted)]">{result.abilityAnalysis}</p>
        </div>

        <div className="shrink-0 text-center rounded-2xl bg-[var(--bk-accent)] text-[var(--bk-accent-fg)] px-7 py-5 border border-[var(--bk-border)]">
          <div className="text-xs opacity-85">Nilai Akhir</div>
          <div className="font-mono text-4xl font-bold tabular-nums">{result.score}</div>
          <div className="text-xs opacity-90 mt-1 tabular-nums">
            {result.correctCount}/{result.questionCount} Benar · +{result.xpEarned} XP
          </div>
        </div>
      </div>

      {/* Motivational Reflection Banner */}
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-tint)] p-5 flex items-start gap-3">
        <Sparkles className="h-5 w-5 text-[var(--bk-accent-text)] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-display font-bold text-base text-[var(--bk-text)]">{motivation.headline}</div>
          <p className="text-xs sm:text-sm text-[var(--bk-muted)] leading-relaxed">{motivation.message}</p>
        </div>
      </div>

      {unlockedAchievements.length > 0 && (
        <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] p-4 flex items-center gap-3 text-sm">
          <Award className="h-5 w-5 text-[var(--bk-accent-text)] shrink-0" />
          <span>
            Achievement baru terbuka: <span className="font-semibold">{unlockedAchievements.join(', ')}</span>!
          </span>
        </div>
      )}

      {result.studyRecommendations && result.studyRecommendations.length > 0 && (
        <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 space-y-2.5">
          <h3 className="font-display font-semibold text-base flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[var(--bk-accent-text)]" />
            Rekomendasi Belajar Ulang
          </h3>
          <ul className="list-disc list-inside text-sm text-[var(--bk-muted)] space-y-1">
            {result.studyRecommendations.map((rec, i) => (
              <li key={i}>{rec}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-4">
        <h3 className="font-display font-semibold text-lg">Pembahasan & Penilaian Rubrik</h3>
        {result.questionsReview.map((item, idx) => (
          <div
            key={item.id || idx}
            className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="font-medium text-sm whitespace-pre-wrap">
                {idx + 1}. {item.question}
              </div>
              <div className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[var(--bk-accent-text)]">
                {item.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                <span>{item.scorePercent}/100</span>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[var(--bk-input)] border border-[var(--bk-border)] p-3">
                <div className="text-[var(--bk-muted)] mb-1">Jawabanmu</div>
                <div className="font-medium">{item.userAnswer}</div>
              </div>
              <div className="rounded-xl bg-[var(--bk-input)] border border-[var(--bk-border)] p-3">
                <div className="text-[var(--bk-muted)] mb-1">Kunci / Acuan</div>
                <div className="font-medium text-[var(--bk-accent-text)]">{item.correctAnswer}</div>
              </div>
            </div>

            <div className="text-xs text-[var(--bk-muted)] space-y-1">
              <div>
                <span className="font-semibold text-[var(--bk-text)]">Rubrik:</span> {item.rubricBreakdown}
              </div>
              <div className="whitespace-pre-wrap leading-relaxed">{item.explanation}</div>
              <div className="opacity-80">Referensi: {item.sourceRef}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => onNavigate('quiz-setup')}
          className="rounded-xl bg-[var(--bk-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--bk-accent-fg)] cursor-pointer"
        >
          Latihan Lagi
        </button>
        <button
          onClick={() => onNavigate('progress')}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-5 py-2.5 text-sm font-medium cursor-pointer"
        >
          <Trophy className="h-4 w-4 text-[var(--bk-accent-text)]" />
          Lihat Progress & Achievement
        </button>
      </div>
    </div>
  );
};
