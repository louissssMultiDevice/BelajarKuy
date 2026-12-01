import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Bot,
  Calendar,
  CheckCircle2,
  Circle,
  Crown,
  Loader2,
  Network,
  Plus,
  RotateCw,
  Send,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  AdminMessage,
  AppRoute,
  FlashcardDeck,
  LeaderboardEntry,
  QuizResult,
  StudyDocument,
  StudyPlan,
  StudyRoom,
  StudyRoomMessage,
  UserProfile,
} from '../types/index.ts';
import { generateFlashcardsApi, generateStudyPlanApi, moderateContentApi, tutorChatApi } from '../lib/api.ts';
import {
  ACHIEVEMENT_CATALOG,
  createModerationLog,
  createStudyRoom,
  saveFlashcardDeck,
  saveStudyPlan,
  sendStudyRoomMessage,
  subscribeStudyRoomMessages,
  updateFlashcardDeck,
  updateStudyPlanTasks,
} from '../lib/db.ts';
import { CertificateCanvas } from '../components/StudentCardCanvas.tsx';
import { soundFX } from '../lib/sound.ts';

export const StudyPlanPage: React.FC<{
  user: UserProfile;
  documents: StudyDocument[];
  studyPlans: StudyPlan[];
  quizResults: QuizResult[];
}> = ({ user, documents, studyPlans, quizResults }) => {
  const [title, setTitle] = useState('Persiapan Ujian Tengah Semester');
  const [targetExamDate, setTargetExamDate] = useState('');
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [topics, setTopics] = useState(documents.map((d) => d.title).join(', ') || 'Matematika & Sains');
  const [generating, setGenerating] = useState(false);

  const weakTopics = quizResults
    .filter((q) => q.score < 75)
    .map((q) => q.documentTitle)
    .slice(0, 3)
    .join(', ');

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.click();
    setGenerating(true);
    try {
      const res = await generateStudyPlanApi({
        title,
        targetExamDate,
        dailyMinutes,
        topics,
        weakTopics,
      });
      await saveStudyPlan(user.uid, {
        title,
        targetExamDate,
        dailyMinutes,
        aiRecommendation: res.aiRecommendation,
        tasks: res.tasks.map((t, i) => ({
          id: t.id || `task_${i + 1}`,
          dayLabel: t.dayLabel,
          title: t.title,
          chapterRef: t.chapterRef,
          durationMinutes: t.durationMinutes,
          type: t.type,
          completed: false,
        })),
      });
      soundFX.success();
    } catch (err) {
      console.error(err);
    } finally {
      setGenerating(false);
    }
  };

  const toggleTask = async (plan: StudyPlan, taskId: string) => {
    soundFX.correct();
    const updated = plan.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t));
    await updateStudyPlanTasks(plan.id, updated);
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreatePlan}
          className="lg:col-span-5 rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 font-display font-bold text-lg">
            <Calendar className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>Buat Jadwal & Exam Prep AI</span>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Nama Target Belajar / Ujian</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Tanggal Ujian</label>
              <input
                type="date"
                value={targetExamDate}
                onChange={(e) => setTargetExamDate(e.target.value)}
                className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Target Menit/Hari</label>
              <input
                type="number"
                min={15}
                max={360}
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Materi / Mata Pelajaran</label>
            <textarea
              rows={3}
              value={topics}
              onChange={(e) => setTopics(e.target.value)}
              className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3.5 py-2 text-sm"
            />
          </div>
          {weakTopics && (
            <div className="rounded-xl bg-[#CFE2FF] dark:bg-[#0F244D] border border-[#3B82F6]/35 p-3 text-xs">
              AI mendeteksi materi yang perlu diulang: <span className="font-semibold">{weakTopics}</span>
            </div>
          )}
          <button
            type="submit"
            disabled={generating}
            className="w-full rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] py-2.5 text-sm font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {generating && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{generating ? 'Menyusun Jadwal...' : 'Susun Jadwal Spaced Repetition'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {studyPlans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#2563EB]/35 bg-[#DCEBFF] dark:bg-[#08152E] p-10 text-center text-sm text-[#1E40AF] dark:text-[#93C5FD]">
              Belum ada jadwal belajar. Buat jadwal persiapan ujian atau target mingguan di samping.
            </div>
          ) : (
            studyPlans.map((plan) => (
              <div
                key={plan.id}
                className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-lg">{plan.title}</h3>
                    <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                      {plan.dailyMinutes} menit/hari {plan.targetExamDate ? `· Target Ujian ${plan.targetExamDate}` : ''}
                    </div>
                  </div>
                  <div className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                    {plan.tasks.filter((t) => t.completed).length}/{plan.tasks.length} selesai
                  </div>
                </div>

                {plan.aiRecommendation && (
                  <p className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE] bg-[#EFF6FF] dark:bg-[#050D1E] rounded-xl p-3 border border-[#2563EB]/20">
                    {plan.aiRecommendation}
                  </p>
                )}

                <div className="divide-y divide-[#2563EB]/15">
                  {plan.tasks.map((task) => (
                    <button
                      key={task.id}
                      onClick={() => toggleTask(plan, task.id)}
                      className="w-full py-3 flex items-start gap-3 text-left cursor-pointer hover:bg-[#CFE2FF]/60 dark:hover:bg-[#0F244D]/60 px-2 rounded-lg"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-4 w-4 text-[#3B82F6]/60 shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className={`text-sm font-medium ${task.completed ? 'line-through opacity-60' : ''}`}>
                          {task.title}
                        </div>
                        <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                          {task.dayLabel} · {task.chapterRef} · {task.durationMinutes} menit · {task.type.replace('_', ' ')}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const ProgressDashboardPage: React.FC<{
  user: UserProfile;
  quizResults: QuizResult[];
  documents: StudyDocument[];
  leaderboard: LeaderboardEntry[];
  adminMessages?: AdminMessage[];
}> = ({ user, quizResults, documents, leaderboard, adminMessages = [] }) => {
  const chartData = [...quizResults]
    .reverse()
    .slice(-10)
    .map((q, idx) => ({
      name: `Kuis ${idx + 1}`,
      nilai: q.score,
      xp: q.xpEarned,
    }));

  const subjectData = documents.slice(0, 6).map((d) => ({
    name: d.title.slice(0, 14),
    babSelesai: d.completedChapters?.length || 0,
    totalBab: d.chapters?.length || 1,
  }));

  const topWinner = leaderboard[0];
  const isTopWinner = topWinner?.uid === user.uid;
  const adminCertMessage = adminMessages.find((m) => m.messageType === 'certificate');
  const xpGapToTop = topWinner ? Math.max(0, topWinner.xp - user.xp) : 0;

  return (
    <div className="space-y-6">
      {/* Top #1 Champion Certificate Showcase */}
      <div className="rounded-2xl border border-[#3B82F6]/35 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#1D4ED8] text-[#EFF6FF] flex items-center justify-center">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg">
                Penghargaan Juara #1 Papan Peringkat Belajarkuy
              </h3>
              <p className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                {isTopWinner
                  ? 'Selamat! Kamu berada di peringkat #1 dan berhak mengunduh Sertifikat Juara #1 BKUY!'
                  : adminCertMessage
                  ? `Kamu menerima Sertifikat Penghargaan dari Admin: ${adminCertMessage.certificateTitle || adminCertMessage.title}`
                  : topWinner
                  ? `Pemegang #1 saat ini: ${topWinner.name} (${topWinner.xp} XP). Kamu hanya terpaut ${xpGapToTop} XP!`
                  : 'Kumpulkan XP dari mengunggah materi dan menyelesaikan kuis untuk memuncaki papan peringkat.'}
              </p>
            </div>
          </div>
          {topWinner && (
            <div className="rounded-xl border border-[#3B82F6]/35 bg-[#CFE2FF] dark:bg-[#0F244D] px-3.5 py-2 text-xs font-mono font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
              Top #1: {topWinner.name} ({topWinner.xp} XP)
            </div>
          )}
        </div>

        {(isTopWinner || adminCertMessage) && (
          <CertificateCanvas
            user={user}
            achievementTitle={
              adminCertMessage?.certificateTitle ||
              (isTopWinner ? 'Juara #1 Papan Peringkat Belajarkuy' : 'Penghargaan Prestasi BKUY!')
            }
            criteria={
              isTopWinner
                ? `Memuncaki Peringkat #1 Papan Peringkat dengan ${user.xp} XP`
                : adminCertMessage?.title || 'Apresiasi Resmi Administrator BKUY!'
            }
            isTopWinner
          />
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
          <h3 className="font-display font-semibold text-lg">Tren Nilai Latihan</h3>
          <div className="h-64">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                Selesaikan kuis pertamamu untuk melihat grafik perkembangan nilai.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,0.22)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#60A5FA' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#60A5FA' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#08152E',
                      borderColor: '#2563EB',
                      color: '#EFF6FF',
                      borderRadius: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="nilai" stroke="#2563EB" fill="#3B82F6" fillOpacity={0.28} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
          <h3 className="font-display font-semibold text-lg">Ketuntasan Bab per Materi</h3>
          <div className="h-64">
            {subjectData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                Unggah dokumen untuk melacak ketuntasan bab.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(37,99,235,0.22)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#60A5FA' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#60A5FA' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#08152E',
                      borderColor: '#2563EB',
                      color: '#EFF6FF',
                      borderRadius: '12px',
                    }}
                  />
                  <Bar dataKey="babSelesai" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Achievements & Leaderboard */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
          <h3 className="font-display font-semibold text-lg flex items-center gap-2">
            <Award className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            Koleksi Achievement
          </h3>
          <div className="space-y-3">
            {Object.values(ACHIEVEMENT_CATALOG).map((ach) => {
              const unlocked = user.achievements.includes(ach.title);
              return (
                <div
                  key={ach.title}
                  className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                    unlocked
                      ? 'border-[#3B82F6]/50 bg-[#CFE2FF] dark:bg-[#0F244D]'
                      : 'border-[#2563EB]/20 opacity-65'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-sm">{ach.title}</div>
                    <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">{ach.description}</div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] shrink-0">
                    {unlocked ? 'Terbuka' : ach.target}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
          <h3 className="font-display font-semibold text-lg flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            Papan Peringkat Belajarkuy
          </h3>
          <div className="divide-y divide-[#2563EB]/15">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.uid}
                className={`py-3 px-2 rounded-xl flex items-center justify-between gap-3 text-sm ${
                  idx === 0 ? 'bg-[#CFE2FF] dark:bg-[#0F244D] border border-[#3B82F6]/35 mb-1' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-bold w-8 flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA]">
                    {idx === 0 && <Crown className="h-3.5 w-3.5 shrink-0" />}#{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      {entry.name} {entry.uid === user.uid ? '(Kamu)' : ''}
                    </div>
                    <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                      {entry.educationLevel} · {entry.studentCode}
                    </div>
                  </div>
                </div>
                <div className="font-mono text-xs font-semibold tabular-nums shrink-0">
                  Lv {entry.level} · {entry.xp} XP
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const FlashcardsPage: React.FC<{
  user: UserProfile;
  documents: StudyDocument[];
  decks: FlashcardDeck[];
}> = ({ user, documents, decks }) => {
  const [activeDeckId, setActiveDeckId] = useState<string>(decks[0]?.id || '');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [sourceDocId, setSourceDocId] = useState(documents[0]?.id || '');

  const activeDeck = decks.find((d) => d.id === activeDeckId) || decks[0] || null;
  const activeCard = activeDeck?.cards?.[cardIdx];

  const handleCreateDeck = async () => {
    const docItem = documents.find((d) => d.id === sourceDocId) || documents[0];
    if (!docItem) return;
    soundFX.click();
    setCreating(true);
    setCreateError(null);
    try {
      const ctx = docItem.chapters.map((c) => `${c.title}: ${c.summary}`).join('\n');
      const res = await generateFlashcardsApi({ title: docItem.title, context: ctx, count: 8 });
      const created = await saveFlashcardDeck(user.uid, {
        documentId: docItem.id,
        title: `Flashcard: ${docItem.title}`,
        cards: res.cards.map((c, i) => ({
          id: c.id || `c_${i}`,
          front: c.front,
          back: c.back,
          hint: c.hint || '',
          sourceRef: c.sourceRef || 'Dokumen',
          box: 1,
          mastered: false,
        })),
      });
      setActiveDeckId(created.id);
      setCardIdx(0);
      setFlipped(false);
      soundFX.success();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Gagal membuat dek flashcard.');
    } finally {
      setCreating(false);
    }
  };

  const markCard = async (mastered: boolean) => {
    if (!activeDeck || !activeCard) return;
    soundFX.flip();
    const updated = activeDeck.cards.map((c, idx) =>
      idx === cardIdx ? { ...c, mastered, box: mastered ? Math.min(5, c.box + 1) : 1 } : c
    );
    await updateFlashcardDeck(activeDeck.id, updated);
    setFlipped(false);
    setCardIdx((i) => (i + 1) % activeDeck.cards.length);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 flex flex-wrap items-center justify-between gap-3">
        <select
          value={sourceDocId || documents[0]?.id || ''}
          onChange={(e) => setSourceDocId(e.target.value)}
          className="rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm max-w-xs"
        >
          {documents.length === 0 ? (
            <option value="">Unggah dokumen dulu</option>
          ) : (
            documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))
          )}
        </select>

        <button
          disabled={creating || documents.length === 0}
          onClick={handleCreateDeck}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-50"
        >
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          <span>Buat Dek Flashcard Baru</span>
        </button>
      </div>

      {createError && (
        <div className="rounded-xl border border-[#3B82F6]/35 bg-[#1D4ED8]/15 p-3 text-xs text-[#1E3A8A] dark:text-[#93C5FD]">
          {createError}
        </div>
      )}

      {decks.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {decks.map((d) => (
            <button
              key={d.id}
              onClick={() => {
                setActiveDeckId(d.id);
                setCardIdx(0);
                setFlipped(false);
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                activeDeck?.id === d.id
                  ? 'bg-[#1D4ED8] text-[#EFF6FF]'
                  : 'bg-[#DCEBFF] dark:bg-[#08152E] border border-[#2563EB]/25'
              }`}
            >
              {d.title} ({d.cards.filter((c) => c.mastered).length}/{d.cards.length})
            </button>
          ))}
        </div>
      )}

      {activeCard ? (
        <div className="space-y-4">
          <button
            onClick={() => {
              soundFX.flip();
              setFlipped((f) => !f);
            }}
            className="w-full min-h-[260px] rounded-2xl border border-[#2563EB]/30 bg-[#DCEBFF] dark:bg-[#08152E] p-8 flex flex-col items-center justify-center text-center space-y-4 cursor-pointer hover:border-[#3B82F6] transition-colors"
          >
            <div className="text-xs font-mono text-[#1D4ED8] dark:text-[#60A5FA]">
              Kartu {cardIdx + 1}/{activeDeck?.cards.length} · {flipped ? 'JAWABAN' : 'PERTANYAAN'} · Box {activeCard.box}
            </div>
            <div className="font-display text-xl sm:text-2xl font-semibold max-w-xl">
              {flipped ? activeCard.back : activeCard.front}
            </div>
            {!flipped && activeCard.hint && (
              <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">Petunjuk: {activeCard.hint}</div>
            )}
            <div className="inline-flex items-center gap-1.5 text-xs text-[#1E40AF] dark:text-[#93C5FD] pt-2">
              <RotateCw className="h-3.5 w-3.5" />
              <span>Klik kartu untuk membalik</span>
            </div>
          </button>

          <div className="flex justify-center gap-3">
            <button
              onClick={() => markCard(false)}
              className="rounded-xl border border-[#3B82F6]/35 bg-[#CFE2FF] dark:bg-[#0F244D] px-5 py-2.5 text-xs font-semibold text-[#1E3A8A] dark:text-[#BFDBFE] cursor-pointer"
            >
              Perlu Diulang
            </button>
            <button
              onClick={() => markCard(true)}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
            >
              Sudah Paham
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#2563EB]/35 bg-[#DCEBFF] dark:bg-[#08152E] p-10 text-center text-sm text-[#1E40AF] dark:text-[#93C5FD]">
          Belum ada dek flashcard. Pilih materi di atas dan klik Buat Dek Flashcard Baru.
        </div>
      )}
    </div>
  );
};

export const MindMapPage: React.FC<{
  documents: StudyDocument[];
  onNavigate: (r: AppRoute) => void;
}> = ({ documents, onNavigate }) => {
  const [selectedId, setSelectedId] = useState(documents[0]?.id || '');
  const docItem = documents.find((d) => d.id === selectedId) || documents[0];

  if (!docItem) {
    return (
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-10 text-center space-y-3">
        <Network className="h-8 w-8 mx-auto text-[#2563EB] dark:text-[#60A5FA]" />
        <div className="text-sm">Unggah dokumen terlebih dahulu untuk menghasilkan AI Mind Map otomatis.</div>
        <button
          onClick={() => onNavigate('upload')}
          className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
        >
          Upload Dokumen
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Peta Konsep Interaktif</h2>
        <select
          value={docItem.id}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] px-3.5 py-2 text-sm"
        >
          {documents.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-8 space-y-8">
        <div className="text-center">
          <div className="inline-block rounded-2xl bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6] p-[1px]">
            <div className="rounded-2xl bg-[#050D1E] px-7 py-4 text-[#EFF6FF] font-display font-bold text-lg">
              {docItem.mindMapData?.center || docItem.title}
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(docItem.mindMapData?.branches || []).map((branch, idx) => (
            <div
              key={branch.id || idx}
              className="rounded-2xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] p-5 space-y-3"
            >
              <div className="font-display font-semibold text-base text-[#1D4ED8] dark:text-[#60A5FA]">
                {branch.label}
              </div>
              <div className="space-y-2.5">
                {branch.children.map((child, ci) => (
                  <div key={ci} className="rounded-xl bg-[#DCEBFF] dark:bg-[#0A1936] border border-[#2563EB]/20 p-3">
                    <div className="font-medium text-xs text-[#2563EB] dark:text-[#93C5FD]">{child.label}</div>
                    <div className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE] mt-1">{child.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const StudyRoomPage: React.FC<{
  user: UserProfile;
  rooms: StudyRoom[];
}> = ({ user, rooms }) => {
  const [selectedRoom, setSelectedRoom] = useState<StudyRoom | null>(null);
  const [messages, setMessages] = useState<StudyRoomMessage[]>([]);
  const [roomTitle, setRoomTitle] = useState('');
  const [roomSubject, setRoomSubject] = useState('');
  const [roomTopic, setRoomTopic] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [msgText, setMsgText] = useState('');
  const [modWarning, setModWarning] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!selectedRoom) return;
    const unsub = subscribeStudyRoomMessages(selectedRoom.id, setMessages);
    return () => unsub();
  }, [selectedRoom]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomTitle.trim() || !roomSubject.trim()) return;
    soundFX.click();
    const created = await createStudyRoom(user.uid, user.name, roomTitle.trim(), roomSubject.trim(), roomTopic.trim());
    setRoomTitle('');
    setRoomSubject('');
    setRoomTopic('');
    setSelectedRoom(created);
    soundFX.success();
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const found = rooms.find((r) => r.roomCode.toUpperCase() === joinCode.trim().toUpperCase());
    if (found) {
      soundFX.success();
      setSelectedRoom(found);
      setJoinCode('');
    }
  };

  const handleSendMessage = async (askAi = false) => {
    if (!selectedRoom || !msgText.trim() || sending) return;
    setSending(true);
    setModWarning(null);
    try {
      const mod = await moderateContentApi(msgText);
      if (!mod.allowed) {
        setModWarning(`${mod.reason} ${mod.politeSuggestion}`);
        await createModerationLog(user.uid, user.name, 'study_room', msgText, mod.reason, mod.severity);
        setSending(false);
        return;
      }

      const contentToSend = msgText.trim();
      setMsgText('');
      await sendStudyRoomMessage(selectedRoom.id, user.uid, user.name, contentToSend, false);

      if (askAi) {
        const aiRes = await tutorChatApi({
          message: contentToSend,
          documentTitle: `${selectedRoom.subject} - ${selectedRoom.title}`,
          documentContext: `Topik diskusi Study Room: ${selectedRoom.topic || selectedRoom.title}`,
          educationLevel: user.educationLevel,
          studyFocus: user.educationLevel === 'Mahasiswa' ? 'skripsi' : 'reguler',
          actionType: 'qa',
          history: [],
        });
        await sendStudyRoomMessage(selectedRoom.id, user.uid, 'Belajarkuy AI Tutor', aiRes.reply, true);
      }
      soundFX.click();
    } catch (err) {
      setModWarning(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 space-y-5">
        <form
          onSubmit={handleCreateRoom}
          className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-3"
        >
          <h3 className="font-display font-semibold text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
            Buat Study Room Baru
          </h3>
          <input
            type="text"
            required
            value={roomTitle}
            onChange={(e) => setRoomTitle(e.target.value)}
            placeholder="Nama Ruang (misal: Belajar Kalkulus / Skripsi Bareng)"
            className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            value={roomSubject}
            onChange={(e) => setRoomSubject(e.target.value)}
            placeholder="Mata Pelajaran / Kuliah"
            className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={roomTopic}
            onChange={(e) => setRoomTopic(e.target.value)}
            placeholder="Fokus topik hari ini"
            className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
          >
            Buat Ruang Belajar
          </button>
        </form>

        <form
          onSubmit={handleJoinByCode}
          className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 flex gap-2"
        >
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="Kode Ruang (misal ABC123)"
            className="flex-1 rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-xs font-mono uppercase"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
          >
            Gabung
          </button>
        </form>

        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-2.5">
          <div className="text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD]">Ruang Belajar Aktif</div>
          {rooms.map((r) => (
            <button
              key={r.id}
              onClick={() => setSelectedRoom(r)}
              className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                selectedRoom?.id === r.id
                  ? 'border-[#3B82F6] bg-[#CFE2FF] dark:bg-[#0F244D]'
                  : 'border-[#2563EB]/20'
              }`}
            >
              <div className="font-semibold text-sm">{r.title}</div>
              <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                {r.subject} · Kode <span className="font-mono text-[#1D4ED8] dark:text-[#60A5FA]">{r.roomCode}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-8 rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 flex flex-col min-h-[460px]">
        {!selectedRoom ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center text-sm text-[#1E40AF] dark:text-[#93C5FD] space-y-2">
            <Users className="h-8 w-8 text-[#2563EB] dark:text-[#60A5FA]" />
            <div>Pilih ruang belajar atau buat ruang baru untuk berdiskusi bersama teman & AI Tutor.</div>
          </div>
        ) : (
          <>
            <div className="border-b border-[#2563EB]/20 pb-3 mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg">{selectedRoom.title}</h3>
                <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                  Host: {selectedRoom.hostName} · Kode Ruang:{' '}
                  <span className="font-mono text-[#1D4ED8] dark:text-[#60A5FA]">{selectedRoom.roomCode}</span>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 mb-4 max-h-[360px]">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3 text-sm ${
                    m.isAiTutor
                      ? 'bg-[#2563EB]/15 border border-[#3B82F6]/35'
                      : m.senderId === user.uid
                      ? 'bg-[#CFE2FF] dark:bg-[#0F244D] ml-8'
                      : 'bg-[#EFF6FF] dark:bg-[#050D1E] mr-8'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] mb-1">
                    {m.isAiTutor && <Bot className="inline h-3.5 w-3.5 mr-1" />}
                    {m.senderName}
                  </div>
                  <div className="whitespace-pre-wrap">{m.content}</div>
                </div>
              ))}
            </div>

            {modWarning && (
              <div className="mb-3 rounded-xl border border-[#3B82F6]/40 bg-[#1D4ED8]/15 p-3 text-xs text-[#1E3A8A] dark:text-[#93C5FD]">
                {modWarning}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Tulis pesan diskusi (dimoderasi BadwordsBlocker)..."
                className="flex-1 min-w-[200px] rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-4 py-2.5 text-sm"
              />
              <button
                disabled={sending || !msgText.trim()}
                onClick={() => handleSendMessage(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2.5 text-xs font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Kirim
              </button>
              <button
                disabled={sending || !msgText.trim()}
                onClick={() => handleSendMessage(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-50"
              >
                <Bot className="h-3.5 w-3.5" />
                Tanya AI Tutor
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
