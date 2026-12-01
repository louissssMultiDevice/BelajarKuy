import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BellRing,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  FileText,
  FileUp,
  Flame,
  GraduationCap,
  Headphones,
  Layers,
  Loader2,
  Megaphone,
  Network,
  Pause,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
} from 'lucide-react';
import type {
  AdminMessage,
  AppRoute,
  LeaderboardEntry,
  QuizResult,
  StudyDocument,
  StudyPlan,
  UserProfile,
} from '../types/index.ts';
import { analyzeDocumentApi, generateFlashcardsApi, generateTtsApi, scanHomeworkApi, tutorChatApi } from '../lib/api.ts';
import {
  awardLearningProgress,
  createModerationLog,
  deleteStudyDocument,
  saveFlashcardDeck,
  saveStudyDocument,
  updateDocumentProgress,
} from '../lib/db.ts';
import { speakWithBrowserSynthesis, stopBrowserSynthesis } from '../lib/speech.ts';
import { soundFX } from '../lib/sound.ts';

export const HomeDashboard: React.FC<{
  user: UserProfile;
  documents: StudyDocument[];
  quizResults: QuizResult[];
  studyPlans: StudyPlan[];
  adminMessages?: AdminMessage[];
  readBroadcastIds?: string[];
  onMarkAdminMessageRead?: (msg: AdminMessage) => void;
  topRankEntry?: LeaderboardEntry;
  onNavigate: (r: AppRoute) => void;
  onSelectDocument: (doc: StudyDocument) => void;
}> = ({
  user,
  documents,
  quizResults,
  studyPlans,
  adminMessages = [],
  readBroadcastIds = [],
  onMarkAdminMessageRead,
  topRankEntry,
  onNavigate,
  onSelectDocument,
}) => {
  const nextLevelXp = user.level * 250;
  const currentLevelProgress = Math.min(100, Math.round(((user.xp % 250) / 250) * 100));

  const dailyTasksCompleted = studyPlans[0]?.tasks?.filter((t) => t.completed).length || 0;
  const dailyTasksTotal = studyPlans[0]?.tasks?.length || 0;
  const isTopWinner = topRankEntry?.uid === user.uid;

  return (
    <div className="space-y-8">
      {/* Hero Summary Row */}
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#1E40AF] dark:text-[#93C5FD]">
            <span>{user.educationLevel} · NIP {user.nip}</span>
            {isTopWinner && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#EFF6FF]">
                <Crown className="h-3 w-3" />
                Juara #1 Papan Peringkat
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Selamat belajar kembali, {user.name}
          </h2>
          <p className="text-sm text-[#1E3A8A] dark:text-[#BFDBFE]">
            {user.educationLevel === 'SD'
              ? 'Yuk unggah catatan atau foto bukumu supaya belajar jadi seru dengan kuis dan cerita sederhana!'
              : user.educationLevel === 'Mahasiswa'
              ? 'Unggah materi kuliah, jurnal, atau draf skripsi Bab I–V untuk analisis mendalam dan latihan sidang.'
              : 'Unggah materi baru atau lanjutkan bab yang tertunda untuk menjaga konsistensi belajarmu hari ini.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => {
              soundFX.click();
              onNavigate('upload');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-3 text-sm font-semibold text-[#EFF6FF] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Upload Dokumen
          </button>
          <button
            onClick={() => {
              soundFX.click();
              onNavigate('quiz-setup');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-5 py-3 text-sm font-medium text-[#07142C] dark:text-[#E0EEFF] hover:bg-[#BFDBFE] dark:hover:bg-[#173363] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trophy className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
            Mulai Kuis
          </button>
        </div>
      </div>

      {/* Admin Broadcast & Direct Messages Inbox */}
      {adminMessages.length > 0 && (
        <div className="rounded-2xl border border-[#3B82F6]/35 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#1D4ED8] text-[#EFF6FF] flex items-center justify-center">
                <Megaphone className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-base">Pesan & Pengumuman dari Admin BKUY!</h3>
                <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                  Pengumuman resmi, informasi sertifikat juara, dan pesan langsung dari Louis as Ndii.
                </div>
              </div>
            </div>
            <button
              onClick={() => onNavigate('social-media')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Dukung Medsos Admin
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            {adminMessages.slice(0, 4).map((msg) => {
              const isRead =
                msg.targetUid === 'ALL' ? readBroadcastIds.includes(msg.id) : Boolean(msg.isRead);
              const isCert = msg.messageType === 'certificate';
              return (
                <div
                  key={msg.id}
                  className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                    isRead
                      ? 'border-[#2563EB]/20 bg-[#CFE2FF]/70 dark:bg-[#0F244D]/60'
                      : 'border-[#3B82F6] bg-[#BFDBFE]/60 dark:bg-[#102A5C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                      {isCert ? <Award className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />}
                      {msg.targetUid === 'ALL' ? 'Pengumuman Semua User' : 'Pesan Khusus Untukmu'}
                    </span>
                    {!isRead && (
                      <span className="rounded-md bg-[#2563EB] px-2 py-0.5 font-mono text-[10px] font-bold text-[#EFF6FF]">
                        BARU
                      </span>
                    )}
                  </div>
                  <div className="font-display font-bold text-sm">{msg.title}</div>
                  <p className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE] whitespace-pre-wrap leading-relaxed">
                    {msg.body}
                  </p>
                  {msg.certificateTitle && (
                    <div className="rounded-lg border border-[#3B82F6]/40 bg-[#1D4ED8]/15 px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD]">
                      Sertifikat Terlampir: {msg.certificateTitle}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className="text-[#1E40AF] dark:text-[#93C5FD]">Dari: {msg.senderName}</span>
                    <div className="flex items-center gap-2">
                      {isCert && (
                        <button
                          onClick={() => onNavigate('profile')}
                          className="rounded-lg bg-[#2563EB] px-2.5 py-1 font-semibold text-[#EFF6FF] cursor-pointer"
                        >
                          Buka Sertifikat
                        </button>
                      )}
                      {!isRead && onMarkAdminMessageRead && (
                        <button
                          onClick={() => {
                            soundFX.click();
                            onMarkAdminMessageRead(msg);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 px-2.5 py-1 font-medium text-[#1D4ED8] dark:text-[#93C5FD] cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          Tandai Dibaca
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4 Key Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#1E40AF] dark:text-[#93C5FD]">
            <span>Daily Streak</span>
            <Flame className="h-4 w-4 text-[#3B82F6] dark:text-[#60A5FA]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums">{user.streak} Hari</div>
          <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">Konsistensi harian aktif</div>
        </div>

        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#1E40AF] dark:text-[#93C5FD]">
            <span>Level & XP</span>
            <Sparkles className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums">
            Lv {user.level} · {user.xp}
          </div>
          <div className="h-1.5 rounded-full bg-[#BFDBFE] dark:bg-[#0F244D] overflow-hidden">
            <div className="h-full bg-[#2563EB]" style={{ width: `${currentLevelProgress}%` }} />
          </div>
          <div className="text-[11px] text-[#1E40AF] dark:text-[#93C5FD] tabular-nums">
            Target berikutnya {nextLevelXp} XP
          </div>
        </div>

        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#1E40AF] dark:text-[#93C5FD]">
            <span>Materi Dipelajari</span>
            <BookOpen className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums">{documents.length}</div>
          <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">Dokumen terstruktur AI</div>
        </div>

        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#1E40AF] dark:text-[#93C5FD]">
            <span>Rata-Rata Nilai</span>
            <Trophy className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums">{user.averageScore}</div>
          <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">{quizResults.length} latihan selesai</div>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Recent Documents */}
        <div className="lg:col-span-8 rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-lg">Materi Terbaru</h3>
            <button
              onClick={() => onNavigate('my-learning')}
              className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>

          {documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2563EB]/35 p-8 text-center space-y-3">
              <FileUp className="h-8 w-8 mx-auto text-[#3B82F6]" />
              <div className="font-medium text-sm">Belum ada dokumen yang diunggah</div>
              <p className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE] max-w-sm mx-auto">
                Unggah PDF, DOCX, PPTX, Excel, atau foto catatan agar Belajarkuy menyusun ringkasan dan latihan soalnya.
              </p>
              <button
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
              >
                Upload Dokumen Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#2563EB]/15">
              {documents.slice(0, 5).map((docItem) => {
                const doneCount = docItem.completedChapters?.length || 0;
                const totalCh = docItem.chapters?.length || 1;
                return (
                  <div
                    key={docItem.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <button
                        onClick={() => {
                          soundFX.click();
                          onSelectDocument(docItem);
                          onNavigate('learning-detail');
                        }}
                        className="font-medium text-sm hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] text-left truncate block cursor-pointer"
                      >
                        {docItem.title}
                      </button>
                      <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD] mt-0.5">
                        {docItem.fileName} · {docItem.educationLevel} · {docItem.explanationStyle} · {doneCount}/{totalCh} bab selesai
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        soundFX.click();
                        onSelectDocument(docItem);
                        onNavigate('learning-detail');
                      }}
                      className="shrink-0 rounded-lg border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-3 py-1.5 text-xs font-medium hover:bg-[#BFDBFE] dark:hover:bg-[#173363] cursor-pointer"
                    >
                      Pelajari
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Daily Missions & Quick Links */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
            <h3 className="font-display font-semibold text-lg">Misi Belajar Harian</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#1E3A8A] dark:text-[#BFDBFE]">Unggah 1 materi belajar</span>
                <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                  {documents.length > 0 ? 'Selesai' : '0/1'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#1E3A8A] dark:text-[#BFDBFE]">Selesaikan 1 sesi kuis</span>
                <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                  {quizResults.length > 0 ? 'Selesai' : '0/1'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#1E3A8A] dark:text-[#BFDBFE]">Tugas Study Plan</span>
                <span className="font-mono text-xs tabular-nums">
                  {dailyTasksCompleted}/{dailyTasksTotal}
                </span>
              </div>
            </div>
            <button
              onClick={() => onNavigate('study-plan')}
              className="w-full rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] py-2 text-xs font-medium hover:bg-[#BFDBFE] dark:hover:bg-[#173363] cursor-pointer"
            >
              Atur Jadwal Belajar
            </button>
          </div>

          <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-3">
            <h3 className="font-display font-semibold text-base">Akses Cepat</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => onNavigate('ai-tutor')}
                className="rounded-xl border border-[#2563EB]/25 bg-[#CFE2FF] dark:bg-[#0F244D] p-3 text-left text-xs font-medium hover:border-[#3B82F6] cursor-pointer"
              >
                AI Tutor Chat
              </button>
              <button
                onClick={() => onNavigate('ai-voice')}
                className="rounded-xl border border-[#2563EB]/25 bg-[#CFE2FF] dark:bg-[#0F244D] p-3 text-left text-xs font-medium hover:border-[#3B82F6] cursor-pointer"
              >
                AI Voice Tutor
              </button>
              <button
                onClick={() => onNavigate('flashcards')}
                className="rounded-xl border border-[#2563EB]/25 bg-[#CFE2FF] dark:bg-[#0F244D] p-3 text-left text-xs font-medium hover:border-[#3B82F6] cursor-pointer"
              >
                Flashcards
              </button>
              <button
                onClick={() => onNavigate('social-media')}
                className="rounded-xl border border-[#2563EB]/25 bg-[#CFE2FF] dark:bg-[#0F244D] p-3 text-left text-xs font-medium hover:border-[#3B82F6] cursor-pointer"
              >
                Medsos Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const MyLearningPage: React.FC<{
  documents: StudyDocument[];
  onSelectDocument: (d: StudyDocument) => void;
  onNavigate: (r: AppRoute) => void;
}> = ({ documents, onSelectDocument, onNavigate }) => {
  const [search, setSearch] = useState('');
  const filtered = documents.filter(
    (d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.fileName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-[#3B82F6] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul materi atau nama file..."
            className="w-full rounded-xl border border-[#2563EB]/30 bg-[#DCEBFF] dark:bg-[#08152E] pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
          />
        </div>
        <button
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2.5 text-sm font-semibold text-[#EFF6FF] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Tambah Materi
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2563EB]/35 bg-[#DCEBFF] dark:bg-[#08152E] p-10 text-center space-y-3">
          <BookOpen className="h-8 w-8 mx-auto text-[#3B82F6]" />
          <div className="font-medium">Belum ada materi ditemukan</div>
          <p className="text-sm text-[#1E40AF] dark:text-[#93C5FD]">Unggah dokumen belajar pertamamu untuk memulai.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((docItem) => {
            const done = docItem.completedChapters?.length || 0;
            const total = docItem.chapters?.length || 1;
            const pct = Math.round((done / total) * 100);
            return (
              <div
                key={docItem.id}
                className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                    {docItem.educationLevel} · {docItem.explanationStyle}
                  </div>
                  <h3 className="font-display font-semibold text-lg line-clamp-2">{docItem.title}</h3>
                  <p className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE] line-clamp-2">
                    {docItem.summary}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span>Progres Bab</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#BFDBFE] dark:bg-[#0F244D] overflow-hidden">
                      <div className="h-full bg-[#2563EB]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() => {
                        soundFX.click();
                        onSelectDocument(docItem);
                        onNavigate('learning-detail');
                      }}
                      className="flex-1 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
                    >
                      Buka Materi
                    </button>
                    <button
                      onClick={async () => {
                        soundFX.click();
                        await deleteStudyDocument(docItem.id);
                      }}
                      aria-label="Hapus materi"
                      className="p-2 rounded-xl border border-[#2563EB]/30 text-[#1D4ED8] dark:text-[#93C5FD] hover:bg-[#2563EB]/15 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const DocumentUploadPage: React.FC<{
  user: UserProfile;
  onStartProcessing?: () => void;
  onDocumentCreated: (doc: StudyDocument) => void;
  onNavigate: (r: AppRoute) => void;
}> = ({ user, onDocumentCreated, onNavigate }) => {
  const [tab, setTab] = useState<'document' | 'scanner'>('document');
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState('');
  const [title, setTitle] = useState('');
  const [educationLevel, setEducationLevel] = useState<UserProfile['educationLevel']>(
    user.educationLevel || 'SMA/SMK'
  );
  const [studyFocus, setStudyFocus] = useState<'reguler' | 'skripsi'>('reguler');
  const [explanationStyle, setExplanationStyle] = useState(
    user.settings.preferredExplanationStyle || 'Bahasa sehari-hari'
  );
  const [materialLength, setMaterialLength] = useState('Sedang');
  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeStatus, setAnalyzeStatus] = useState('Mengunggah dan membaca isi dokumen dengan Gemini AI...');
  const [error, setError] = useState<string | null>(null);

  // Homework Scanner states
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{
    detectedProblem: string;
    coreConcept: string;
    steps: string[];
    finalConclusion: string;
    practiceTip: string;
  } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  useEffect(() => {
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleFilePick = (picked: File | undefined) => {
    if (!picked) return;
    if (picked.size > 15 * 1024 * 1024) {
      setError('Ukuran file maksimal 15 MB.');
      return;
    }
    setError(null);
    setFile(picked);
    if (!title) {
      setTitle(picked.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && rawText.trim().length < 20) {
      setError('Unggah dokumen atau tempelkan teks catatan minimal 20 karakter.');
      return;
    }

    soundFX.click();
    setError(null);
    setAnalyzing(true);
    setAnalyzeStatus(
      educationLevel === 'Mahasiswa' && studyFocus === 'skripsi'
        ? 'Menganalisis struktur riset, metodologi & gap penelitian skripsi dengan Gemini AI...'
        : 'Mengunggah dan menganalisis materi dengan Gemini AI...'
    );

    try {
      const formData = new FormData();
      if (file) formData.append('file', file);
      formData.append('title', title.trim());
      formData.append('rawText', rawText);
      formData.append('educationLevel', educationLevel);
      formData.append('studyFocus', educationLevel === 'Mahasiswa' ? studyFocus : 'reguler');
      formData.append('explanationStyle', explanationStyle);
      formData.append('materialLength', materialLength);

      const analyzed = await analyzeDocumentApi(formData);
      setAnalyzeStatus('Menyimpan materi terstruktur ke ruang belajarmu...');

      const savedDoc = await saveStudyDocument(user.uid, {
        title: analyzed.title || title.trim() || 'Materi Baru',
        fileName: analyzed.fileName || file?.name || 'Catatan_Belajar.txt',
        fileType: analyzed.fileType || file?.type || 'text/plain',
        fileSize: Number(analyzed.fileSize ?? file?.size ?? rawText.length) || 0,
        educationLevel,
        explanationStyle,
        materialLength,
        summary: analyzed.summary || 'Ringkasan materi telah disusun.',
        simpleExplanation: analyzed.simpleExplanation || '',
        applicationExamples: analyzed.applicationExamples || '',
        conclusion: analyzed.conclusion || '',
        chapters: Array.isArray(analyzed.chapters) ? analyzed.chapters : [],
        mindMapData: analyzed.mindMapData || { center: analyzed.title || 'Materi', branches: [] },
        visualSlides: Array.isArray(analyzed.visualSlides) ? analyzed.visualSlides : [],
        sourceVerified: true,
      });

      setAnalyzeStatus('Memperbarui XP & progres belajarmu...');
      try {
        await awardLearningProgress(user, { xpDelta: 40, coinsDelta: 15, materialAdded: true });
      } catch (xpErr) {
        console.warn('XP update warning:', xpErr);
      }

      soundFX.success();
      onDocumentCreated(savedDoc);
      onNavigate('learning-detail');
    } catch (err) {
      soundFX.wrong();
      setError(err instanceof Error ? err.message : 'Gagal menganalisis dokumen. Silakan coba lagi.');
      setAnalyzing(false);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
      }
    } catch {
      setError('Kamera tidak tersedia atau izin ditolak. Kamu tetap bisa unggah foto soal.');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1280;
    canvas.height = videoRef.current.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setScanPreview(dataUrl);
    setScanFile(null);
    const stream = videoRef.current.srcObject as MediaStream;
    stream?.getTracks().forEach((t) => t.stop());
    setCameraActive(false);
  };

  const handleHomeworkScan = async () => {
    if (!scanFile && !scanPreview) {
      setError('Ambil foto atau unggah gambar soal terlebih dahulu.');
      return;
    }
    soundFX.click();
    setScanning(true);
    setError(null);
    try {
      const fd = new FormData();
      if (scanFile) fd.append('image', scanFile);
      if (scanPreview && !scanFile) fd.append('imageBase64', scanPreview);
      fd.append('educationLevel', educationLevel);
      const res = await scanHomeworkApi(fd);
      setScanResult(res);
      soundFX.success();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memindai soal.');
    } finally {
      setScanning(false);
    }
  };

  if (analyzing) {
    return <AiProcessingPage statusText={analyzeStatus} />;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Segmented Switch */}
      <div className="inline-flex rounded-xl bg-[#CFE2FF] dark:bg-[#08152E] p-1 border border-[#2563EB]/25">
        <button
          onClick={() => setTab('document')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            tab === 'document' ? 'bg-[#1D4ED8] text-[#EFF6FF]' : 'text-[#1E3A8A] dark:text-[#93C5FD]'
          }`}
        >
          Upload Dokumen Pembelajaran
        </button>
        <button
          onClick={() => setTab('scanner')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            tab === 'scanner' ? 'bg-[#1D4ED8] text-[#EFF6FF]' : 'text-[#1E3A8A] dark:text-[#93C5FD]'
          }`}
        >
          Smart Homework Scanner (Kamera)
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#3B82F6]/45 bg-[#1D4ED8]/15 p-4 text-sm text-[#1E3A8A] dark:text-[#93C5FD] flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'document' ? (
        <form
          onSubmit={handleAnalyze}
          className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-8 space-y-6"
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
              dragging
                ? 'border-[#3B82F6] bg-[#2563EB]/15'
                : 'border-[#2563EB]/35 hover:border-[#3B82F6]'
            }`}
          >
            <FileUp className="h-9 w-9 mx-auto text-[#2563EB] dark:text-[#60A5FA] mb-3" />
            <div className="font-display font-semibold text-base">
              {file ? file.name : 'Seret & lepas dokumen di sini, atau klik untuk memilih'}
            </div>
            <p className="text-xs text-[#1E40AF] dark:text-[#93C5FD] mt-1">
              Mendukung PDF, DOC, DOCX, PPT, PPTX, TXT, XLSX, JPG, PNG, dan dokumen hasil scan (Maks 15MB)
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <label className="inline-block rounded-xl bg-[#CFE2FF] dark:bg-[#0F244D] border border-[#2563EB]/25 px-4 py-2 text-xs font-semibold cursor-pointer hover:bg-[#BFDBFE] dark:hover:bg-[#173363]">
                {file ? 'Ganti File' : 'Pilih File'}
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.csv,.xlsx,.xls,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => handleFilePick(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
              {file && (
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="rounded-xl border border-[#2563EB]/30 px-3 py-2 text-xs text-[#1D4ED8] dark:text-[#93C5FD] hover:bg-[#2563EB]/15 cursor-pointer"
                >
                  Hapus File
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[#1E3A8A] dark:text-[#BFDBFE]">
              Judul Materi (opsional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                educationLevel === 'Mahasiswa' && studyFocus === 'skripsi'
                  ? 'Misal: BAB III Metodologi Penelitian Skripsi — Regresi Data Panel'
                  : 'Misal: Termodinamika Bab 1 - Hukum Kekekalan Energi'
              }
              className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[#1E3A8A] dark:text-[#BFDBFE]">
              Atau Tempel Teks Catatan / Draf Skripsi Langsung
            </label>
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                educationLevel === 'Mahasiswa' && studyFocus === 'skripsi'
                  ? 'Tempelkan draf rumusan masalah, tinjauan pustaka, hipotesis, metode analisis, atau ringkasan jurnal referensi di sini...'
                  : 'Tempelkan catatan pelajaran, ringkasan buku, atau teks materi di sini jika tidak mengunggah file...'
              }
              className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#1E3A8A] dark:text-[#BFDBFE]">Jenjang</label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value as UserProfile['educationLevel'])}
                className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2.5 text-sm"
              >
                <option value="SD">SD (Sekolah Dasar)</option>
                <option value="SMP">SMP</option>
                <option value="SMA/SMK">SMA / SMK</option>
                <option value="Mahasiswa">Mahasiswa & Skripsi</option>
                <option value="Umum">Umum</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#1E3A8A] dark:text-[#BFDBFE]">Gaya Penjelasan</label>
              <select
                value={explanationStyle}
                onChange={(e) => setExplanationStyle(e.target.value)}
                className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2.5 text-sm"
              >
                <option value="Super sederhana">Super sederhana</option>
                <option value="Bahasa sehari-hari">Bahasa sehari-hari</option>
                <option value="Akademik">Akademik</option>
                <option value="Detail">Detail</option>
                <option value="Kilat">Kilat</option>
                <option value="Analogi">Analogi</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#1E3A8A] dark:text-[#BFDBFE]">Panjang Materi</label>
              <select
                value={materialLength}
                onChange={(e) => setMaterialLength(e.target.value)}
                className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2.5 text-sm"
              >
                <option value="Singkat">Singkat</option>
                <option value="Sedang">Sedang</option>
                <option value="Lengkap">Lengkap</option>
              </select>
            </div>
          </div>

          {educationLevel === 'Mahasiswa' && (
            <div className="rounded-xl border border-[#3B82F6]/35 bg-[#CFE2FF] dark:bg-[#0F244D] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                <GraduationCap className="h-4 w-4" />
                <span>Mode Kompleksitas Akademik Mahasiswa</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStudyFocus('reguler')}
                  className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                    studyFocus === 'reguler'
                      ? 'border-[#2563EB] bg-[#1D4ED8] text-[#EFF6FF]'
                      : 'border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E]'
                  }`}
                >
                  <div className="font-semibold">Mata Kuliah Reguler</div>
                  <div className={studyFocus === 'reguler' ? 'text-[#BFDBFE] mt-0.5' : 'text-[#1E40AF] dark:text-[#93C5FD] mt-0.5'}>
                    Analisis konsep mendalam, teori kuliah, studi kasus & rumus.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setStudyFocus('skripsi')}
                  className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                    studyFocus === 'skripsi'
                      ? 'border-[#2563EB] bg-[#1D4ED8] text-[#EFF6FF]'
                      : 'border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E]'
                  }`}
                >
                  <div className="font-semibold">Mode Skripsi / Riset Tugas Akhir</div>
                  <div className={studyFocus === 'skripsi' ? 'text-[#BFDBFE] mt-0.5' : 'text-[#1E40AF] dark:text-[#93C5FD] mt-0.5'}>
                    Bedah Bab I–V, Research Gap, Kerangka Teori, Metodologi, Uji Statistik & Sidang.
                  </div>
                </button>
              </div>
            </div>
          )}

          {educationLevel === 'SD' && (
            <div className="rounded-xl border border-[#3B82F6]/35 bg-[#CFE2FF] dark:bg-[#0F244D] p-3.5 text-xs text-[#1E3A8A] dark:text-[#BFDBFE]">
              Mode <strong>SD (Sekolah Dasar)</strong> aktif: Penjelasan disusun dengan bahasa ceria, langkah runtut yang mudah dicerna, dan contoh kehidupan sehari-hari.
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] py-3 text-sm font-semibold text-[#EFF6FF] transition-colors cursor-pointer"
          >
            Analisis Dokumen dengan Gemini AI
          </button>
        </form>
      ) : (
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h3 className="font-display text-xl font-semibold">Smart Homework Scanner</h3>
            <p className="text-sm text-[#1E3A8A] dark:text-[#BFDBFE]">
              Pindai soal dari buku atau lembar kerja menggunakan kamera atau unggah foto untuk mendapatkan penjelasan langkah demi langkah.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              Buka Kamera
            </button>
            <label className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-4 py-2.5 text-xs font-medium cursor-pointer">
              <FileUp className="h-4 w-4" />
              Unggah Foto Soal
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setScanFile(f);
                    setScanPreview(URL.createObjectURL(f));
                  }
                }}
                className="hidden"
              />
            </label>
          </div>

          {cameraActive && (
            <div className="space-y-3">
              <video ref={videoRef} autoPlay playsInline className="w-full max-h-80 rounded-xl bg-[#050D1E] object-contain" />
              <button
                type="button"
                onClick={capturePhoto}
                className="rounded-xl bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-[#EFF6FF] cursor-pointer"
              >
                Ambil Foto Soal
              </button>
            </div>
          )}

          {scanPreview && (
            <div className="space-y-4">
              <img src={scanPreview} alt="Pratinjau soal" className="max-h-72 rounded-xl border border-[#2563EB]/30" />
              <button
                type="button"
                disabled={scanning}
                onClick={handleHomeworkScan}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-2.5 text-sm font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-60"
              >
                {scanning && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{scanning ? 'Menganalisis Soal...' : 'Jelaskan Langkah Penyelesaian'}</span>
              </button>
            </div>
          )}

          {scanResult && (
            <div className="rounded-2xl border border-[#3B82F6]/35 bg-[#CFE2FF] dark:bg-[#0F244D] p-5 space-y-4">
              <div>
                <div className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">Soal Terdeteksi</div>
                <p className="text-sm font-medium mt-1">{scanResult.detectedProblem}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD]">Konsep Inti</div>
                <p className="text-sm mt-1">{scanResult.coreConcept}</p>
              </div>
              <div>
                <div className="text-xs font-semibold">Langkah Penyelesaian</div>
                <ol className="list-decimal list-inside space-y-1.5 text-sm mt-1">
                  {scanResult.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              </div>
              <div className="pt-2 border-t border-[#2563EB]/20 text-sm">
                <span className="font-semibold">Kesimpulan:</span> {scanResult.finalConclusion}
              </div>
              <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                Tips Latihan: {scanResult.practiceTip}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const AiProcessingPage: React.FC<{ statusText?: string }> = ({ statusText }) => {
  const [stage, setStage] = useState(0);
  const stages = [
    'Membaca isi dan struktur dokumen asli...',
    'Mengidentifikasi bab, subbab, istilah sulit & rumus...',
    'Menyusun ringkasan, peta konsep & slide visual...',
    'Memverifikasi akurasi referensi halaman & menyimpan materi...',
  ];

  useEffect(() => {
    const id = setInterval(() => {
      setStage((s) => (s + 1) % stages.length);
    }, 2200);
    return () => clearInterval(id);
  }, [stages.length]);

  return (
    <div className="max-w-2xl mx-auto py-16 text-center space-y-6">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-[#2563EB]/20 flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA]">
        <Loader2 className="h-7 w-7 animate-spin" />
      </div>
      <div className="space-y-2">
        <h2 className="font-display text-2xl font-bold">Gemini Sedang Menganalisis Dokumenmu</h2>
        <p className="text-sm text-[#1D4ED8] dark:text-[#60A5FA] font-medium">{statusText || stages[stage]}</p>
        <p className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">{stages[stage]}</p>
      </div>
      <div className="space-y-3 text-left rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6">
        <div className="h-4 w-2/3 rounded bg-[#BFDBFE] dark:bg-[#0F244D] animate-pulse" />
        <div className="h-3 w-full rounded bg-[#BFDBFE] dark:bg-[#0F244D] animate-pulse" />
        <div className="h-3 w-5/6 rounded bg-[#BFDBFE] dark:bg-[#0F244D] animate-pulse" />
      </div>
    </div>
  );
};

export const LearningDetailPage: React.FC<{
  user: UserProfile;
  docItem: StudyDocument | null;
  onNavigate: (r: AppRoute) => void;
  onStartQuizForDoc: (docItem: StudyDocument, chapterId?: string) => void;
}> = ({ user, docItem, onNavigate, onStartQuizForDoc }) => {
  const [activeTab, setActiveTab] = useState<'materi' | 'audio' | 'visual'>('materi');
  const [selectedChapterIdx, setSelectedChapterIdx] = useState(0);
  const [styleChoice, setStyleChoice] = useState(docItem?.explanationStyle || 'Bahasa sehari-hari');
  const [regenerating, setRegenerating] = useState(false);
  const [customStyleText, setCustomStyleText] = useState<string | null>(null);
  const [showSourceVerify, setShowSourceVerify] = useState(false);
  const [reportedAiError, setReportedAiError] = useState(false);
  const [creatingCards, setCreatingCards] = useState(false);

  // Audio learning state
  const [voiceName, setVoiceName] = useState(user.settings.preferredVoice || 'Kore');
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [usingSpeechFallback, setUsingSpeechFallback] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Slide viewer state
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    return () => {
      stopBrowserSynthesis();
    };
  }, []);

  if (!docItem) {
    return (
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-8 text-center space-y-3">
        <p className="text-sm text-[#1E3A8A] dark:text-[#BFDBFE]">
          Pilih materi dari Materi Saya atau unggah dokumen baru.
        </p>
        <button
          onClick={() => onNavigate('my-learning')}
          className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
        >
          Ke Materi Saya
        </button>
      </div>
    );
  }

  const chapters = docItem.chapters || [];
  const currentChapter = chapters[selectedChapterIdx] || chapters[0];
  const completedSet = new Set(docItem.completedChapters || []);
  const allDone = chapters.length > 0 && chapters.every((c) => completedSet.has(c.id));

  const toggleChapterComplete = async (chapterId: string) => {
    soundFX.correct();
    const next = new Set(completedSet);
    if (next.has(chapterId)) {
      next.delete(chapterId);
    } else {
      next.add(chapterId);
    }
    await updateDocumentProgress(docItem.id, Array.from(next));
  };

  const regenerateChapterStyle = async (newStyle: string) => {
    if (!currentChapter) return;
    soundFX.click();
    setStyleChoice(newStyle);
    setRegenerating(true);
    setCustomStyleText(null);
    try {
      const res = await tutorChatApi({
        message: `Jelaskan ulang bab "${currentChapter.title}" dengan gaya penjelasan "${newStyle}" untuk jenjang ${docItem.educationLevel}.`,
        documentTitle: docItem.title,
        documentContext: `${currentChapter.summary}\n${currentChapter.simpleExplanation}\nKonsep: ${currentChapter.keyConcepts.join(', ')}`,
        educationLevel: docItem.educationLevel,
        studyFocus: docItem.educationLevel === 'Mahasiswa' ? 'skripsi' : 'reguler',
        actionType: 'simplify',
        history: [],
      });
      setCustomStyleText(res.reply);
    } catch (err) {
      setCustomStyleText(err instanceof Error ? err.message : 'Gagal mengubah gaya penjelasan.');
    } finally {
      setRegenerating(false);
    }
  };

  const handlePlayChapterAudio = async () => {
    if (!currentChapter) return;
    soundFX.click();
    stopBrowserSynthesis();
    setAudioError(null);
    setAudioUrl(null);
    setUsingSpeechFallback(false);
    setAudioLoading(true);

    const script = `Bab ${currentChapter.title}. Ringkasan: ${currentChapter.summary}. Penjelasan: ${currentChapter.simpleExplanation}. Contoh penerapan: ${currentChapter.example}`;
    try {
      const res = await generateTtsApi({ text: script, voiceName });
      if (res.audioBase64 && !res.fallbackSpeech) {
        const url = `data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`;
        setAudioUrl(url);
        setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.playbackRate = playbackSpeed;
            audioRef.current
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => setIsPlaying(false));
          }
        }, 120);
      } else {
        setUsingSpeechFallback(true);
        const ok = speakWithBrowserSynthesis(script, playbackSpeed, () => setIsPlaying(false));
        setIsPlaying(ok);
        if (!ok) {
          setAudioError('Browser tidak mendukung pemutar suara otomatis. Coba gunakan browser modern.');
        }
      }
    } catch (err) {
      const ok = speakWithBrowserSynthesis(script, playbackSpeed, () => setIsPlaying(false));
      if (ok) {
        setUsingSpeechFallback(true);
        setIsPlaying(true);
      } else {
        setAudioError(err instanceof Error ? err.message : 'Gagal memuat audio pembelajaran.');
      }
    } finally {
      setAudioLoading(false);
    }
  };

  const togglePauseAudio = () => {
    if (usingSpeechFallback && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setIsPlaying(true);
      } else if (window.speechSynthesis.speaking) {
        window.speechSynthesis.pause();
        setIsPlaying(false);
      }
      return;
    }
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      void audioRef.current.play();
      setIsPlaying(true);
    } else {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleGenerateFlashcards = async () => {
    soundFX.click();
    setCreatingCards(true);
    try {
      const context = chapters
        .map((c) => `${c.title}: ${c.summary} | Konsep: ${c.keyConcepts.join(', ')}`)
        .join('\n');
      const res = await generateFlashcardsApi({ title: docItem.title, context, count: 8 });
      await saveFlashcardDeck(user.uid, {
        documentId: docItem.id,
        title: `Flashcard: ${docItem.title}`,
        cards: res.cards.map((c, idx) => ({
          id: c.id || `fc_${idx + 1}`,
          front: c.front,
          back: c.back,
          hint: c.hint || '',
          sourceRef: c.sourceRef || 'Dokumen',
          box: 1,
          mastered: false,
        })),
      });
      soundFX.success();
      onNavigate('flashcards');
    } catch (err) {
      console.error(err);
    } finally {
      setCreatingCards(false);
    }
  };

  const handleReportAiError = async () => {
    soundFX.click();
    await createModerationLog(
      user.uid,
      user.name,
      'ai_accuracy_report',
      `Dokumen: ${docItem.title} | Bab: ${currentChapter?.title || '-'}`,
      'Pelajar melaporkan potensi ketidakakuratan penjelasan AI untuk ditinjau.',
      'medium'
    );
    setReportedAiError(true);
  };

  const slides = docItem.visualSlides || [];
  const activeSlide = slides[slideIdx];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
              {docItem.fileName} · {docItem.educationLevel} · {chapters.length} Bab
            </div>
            <h2 className="font-display text-2xl font-bold">{docItem.title}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowSourceVerify((s) => !s)}
              className="rounded-xl border border-[#3B82F6]/40 bg-[#2563EB]/15 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] cursor-pointer"
            >
              Source Verification
            </button>
            <button
              onClick={handleGenerateFlashcards}
              disabled={creatingCards}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2563EB]/25 bg-[#CFE2FF] dark:bg-[#0F244D] px-3 py-1.5 text-xs font-medium hover:bg-[#BFDBFE] dark:hover:bg-[#173363] cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              {creatingCards ? 'Membuat...' : 'Buat Flashcards'}
            </button>
            <button
              onClick={() => onNavigate('ai-tutor')}
              className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-1.5 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
            >
              Tanya AI Tutor
            </button>
          </div>
        </div>

        {showSourceVerify && (
          <div className="rounded-xl border border-[#2563EB]/25 bg-[#CFE2FF] dark:bg-[#0F244D] p-4 text-xs space-y-1.5">
            <div className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">Verifikasi Asal Penjelasan</div>
            <p className="text-[#1E3A8A] dark:text-[#BFDBFE]">
              Dokumen sumber: <span className="font-mono">{docItem.fileName}</span>. Referensi bab saat ini:{' '}
              <span className="font-semibold">{currentChapter?.sourceRef || 'Struktur dokumen asli'}</span>.
            </p>
            <button
              onClick={handleReportAiError}
              disabled={reportedAiError}
              className="text-[#2563EB] dark:text-[#60A5FA] hover:underline font-medium cursor-pointer"
            >
              {reportedAiError ? 'Laporan ketidakakuratan AI telah dikirim ke Admin.' : 'Laporkan kesalahan penjelasan AI'}
            </button>
          </div>
        )}

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {[
            { id: 'materi' as const, label: 'Ringkasan & Bab', icon: FileText },
            { id: 'audio' as const, label: 'Audio Learning', icon: Headphones },
            { id: 'visual' as const, label: 'Visual & Mind Map', icon: Network },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  soundFX.click();
                  setActiveTab(t.id);
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#1D4ED8] text-[#EFF6FF]'
                    : 'bg-[#CFE2FF] dark:bg-[#0F244D] text-[#1E3A8A] dark:text-[#BFDBFE]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Completion Prompt Banner */}
      {(allDone || completedSet.size > 0) && (
        <div className="rounded-2xl border border-[#3B82F6]/45 bg-[#2563EB]/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <div>
              <div className="font-semibold text-sm">
                Materi sudah selesai dipelajari! Yuk, uji pemahamanmu melalui latihan soal.
              </div>
              <div className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE]">
                {completedSet.size}/{chapters.length} bab ditandai selesai.
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              soundFX.click();
              onStartQuizForDoc(docItem);
            }}
            className="shrink-0 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2.5 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
          >
            Ikuti Latihan Soal
          </button>
        </div>
      )}

      {/* TAB 1: MATERI PER BAB */}
      {activeTab === 'materi' && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Chapter List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-4 space-y-2">
              <div className="text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD] px-2">Daftar Bab Materi</div>
              {chapters.map((ch, idx) => {
                const isDone = completedSet.has(ch.id);
                return (
                  <button
                    key={ch.id || idx}
                    onClick={() => {
                      soundFX.click();
                      setSelectedChapterIdx(idx);
                      setCustomStyleText(null);
                    }}
                    className={`w-full text-left rounded-xl p-3 text-sm transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                      selectedChapterIdx === idx
                        ? 'bg-[#1D4ED8] text-[#EFF6FF]'
                        : 'hover:bg-[#CFE2FF] dark:hover:bg-[#0F244D]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{ch.title}</div>
                      <div className={`text-[11px] ${selectedChapterIdx === idx ? 'text-[#BFDBFE]' : 'text-[#1E40AF] dark:text-[#93C5FD]'}`}>
                        {ch.sourceRef || `Bab ${idx + 1}`}
                      </div>
                    </div>
                    {isDone && (
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          selectedChapterIdx === idx ? 'text-[#DBEAFE]' : 'text-[#2563EB] dark:text-[#60A5FA]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-2">
              <div className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">Ringkasan Utama Dokumen</div>
              <p className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE] leading-relaxed">{docItem.summary}</p>
              {docItem.conclusion && (
                <div className="pt-2 border-t border-[#2563EB]/20">
                  <div className="text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD]">Kesimpulan Inti</div>
                  <p className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE] mt-1">{docItem.conclusion}</p>
                </div>
              )}
            </div>
          </div>

          {/* Selected Chapter Content */}
          {currentChapter && (
            <div className="lg:col-span-8 rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-7 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#2563EB]/20 pb-4">
                <div>
                  <div className="text-xs text-[#1D4ED8] dark:text-[#60A5FA] font-medium">
                    Referensi Asli: {currentChapter.sourceRef || 'Dokumen Unggahan'}
                  </div>
                  <h3 className="font-display text-2xl font-bold mt-1">{currentChapter.title}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleChapterComplete(currentChapter.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                      completedSet.has(currentChapter.id)
                        ? 'bg-[#2563EB] text-[#EFF6FF]'
                        : 'border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D]'
                    }`}
                  >
                    {completedSet.has(currentChapter.id) ? 'Bab Selesai' : 'Tandai Selesai'}
                  </button>
                  <button
                    onClick={() => onStartQuizForDoc(docItem, currentChapter.id)}
                    className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
                  >
                    Kuis Bab Ini
                  </button>
                </div>
              </div>

              {/* Style Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#1E40AF] dark:text-[#93C5FD] mr-1">Gaya Penjelasan:</span>
                {['Super sederhana', 'Bahasa sehari-hari', 'Akademik', 'Detail', 'Kilat', 'Analogi'].map((st) => (
                  <button
                    key={st}
                    onClick={() => regenerateChapterStyle(st)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      styleChoice === st
                        ? 'bg-[#1D4ED8] text-[#EFF6FF]'
                        : 'bg-[#CFE2FF] dark:bg-[#0F244D] text-[#1E3A8A] dark:text-[#BFDBFE]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {regenerating && (
                <div className="flex items-center gap-2 text-xs text-[#1D4ED8] dark:text-[#60A5FA]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyesuaikan gaya penjelasan...</span>
                </div>
              )}

              {customStyleText && (
                <div className="rounded-xl border border-[#3B82F6]/35 bg-[#2563EB]/15 p-4 text-sm leading-relaxed whitespace-pre-wrap">
                  <div className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] mb-1">
                    Penjelasan Gaya {styleChoice}
                  </div>
                  {customStyleText}
                </div>
              )}

              <div className="space-y-2">
                <h4 className="font-semibold text-sm text-[#1D4ED8] dark:text-[#60A5FA]">
                  Ringkasan & Penjelasan
                </h4>
                <p className="text-sm leading-relaxed">{currentChapter.summary}</p>
                <p className="text-sm text-[#1E3A8A] dark:text-[#BFDBFE] leading-relaxed">
                  {currentChapter.simpleExplanation}
                </p>
              </div>

              {currentChapter.subchapters?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm">Subbab</h4>
                  <ul className="list-disc list-inside text-sm text-[#1E3A8A] dark:text-[#BFDBFE] space-y-1">
                    {currentChapter.subchapters.map((sub, i) => (
                      <li key={i}>{sub}</li>
                    ))}
                  </ul>
                </div>
              )}

              {currentChapter.keyConcepts?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm">Konsep Penting</h4>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {currentChapter.keyConcepts.map((kc, i) => (
                      <div key={i} className="rounded-xl bg-[#EFF6FF] dark:bg-[#050D1E] border border-[#2563EB]/25 p-3 text-xs">
                        {kc}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {currentChapter.difficultTerms?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm">Istilah Sulit & Definisi</h4>
                  <div className="space-y-2">
                    {currentChapter.difficultTerms.map((dt, i) => (
                      <div key={i} className="rounded-xl bg-[#EFF6FF] dark:bg-[#050D1E] border border-[#2563EB]/25 p-3 text-xs">
                        <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">{dt.term}:</span> {dt.definition}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {currentChapter.formulas?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm">Rumus & Definisi</h4>
                  <div className="space-y-2">
                    {currentChapter.formulas.map((fm, i) => (
                      <div key={i} className="rounded-xl bg-[#EFF6FF] dark:bg-[#050D1E] border border-[#2563EB]/25 p-3.5 space-y-1">
                        <div className="font-mono text-sm font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">{fm.formula}</div>
                        <div className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE]">{fm.explanation}</div>
                        {fm.validatedNote && (
                          <div className="text-[11px] font-mono text-[#2563EB] dark:text-[#93C5FD]">{fm.validatedNote}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {currentChapter.example && (
                <div className="rounded-xl bg-[#CFE2FF] dark:bg-[#0F244D] border border-[#3B82F6]/35 p-4 text-xs sm:text-sm space-y-1">
                  <div className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">Contoh Penerapan</div>
                  <p>{currentChapter.example}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUDIO LEARNING */}
      {activeTab === 'audio' && (
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h3 className="font-display text-xl font-bold">Audio Learning per Bab</h3>
            <p className="text-sm text-[#1E3A8A] dark:text-[#BFDBFE]">
              Dengarkan materi "{currentChapter?.title}" dengan suara AI Text-to-Speech.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Pilih Bab</label>
              <select
                value={selectedChapterIdx}
                onChange={(e) => {
                  stopBrowserSynthesis();
                  setIsPlaying(false);
                  setSelectedChapterIdx(Number(e.target.value));
                }}
                className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
              >
                {chapters.map((c, idx) => (
                  <option key={c.id || idx} value={idx}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Pilihan Suara</label>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value as UserProfile['settings']['preferredVoice'])}
                className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
              >
                <option value="Kore">Kore (Jernih & Ramah)</option>
                <option value="Puck">Puck (Energik)</option>
                <option value="Charon">Charon (Tenang & Dalam)</option>
                <option value="Fenrir">Fenrir (Tegas)</option>
                <option value="Zephyr">Zephyr (Halus)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Kecepatan Putar</label>
              <select
                value={playbackSpeed}
                onChange={(e) => {
                  const sp = Number(e.target.value);
                  setPlaybackSpeed(sp);
                  if (audioRef.current) audioRef.current.playbackRate = sp;
                }}
                className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
              >
                <option value={0.75}>0.75x (Santai)</option>
                <option value={1}>1.0x (Normal)</option>
                <option value={1.25}>1.25x (Cepat)</option>
                <option value={1.5}>1.5x (Kilat)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handlePlayChapterAudio}
              disabled={audioLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2.5 text-sm font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-60"
            >
              {audioLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
              <span>{audioLoading ? 'Membuat Audio...' : 'Putar Audio Bab Ini'}</span>
            </button>

            {(audioUrl || usingSpeechFallback) && (
              <button
                onClick={togglePauseAudio}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-4 py-2.5 text-sm font-medium cursor-pointer"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? 'Pause' : 'Resume'}</span>
              </button>
            )}
          </div>

          {audioError && (
            <div className="rounded-xl border border-[#3B82F6]/35 bg-[#1D4ED8]/15 p-3 text-xs text-[#1E3A8A] dark:text-[#93C5FD]">
              {audioError}
            </div>
          )}

          {usingSpeechFallback && (
            <div className="rounded-xl border border-[#3B82F6]/35 bg-[#CFE2FF] dark:bg-[#0F244D] p-3 text-xs text-[#1E3A8A] dark:text-[#BFDBFE]">
              Mode Suara Sintesis Aktif — Materi bab sedang dibacakan secara langsung ({playbackSpeed}x).
            </div>
          )}

          {audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              controls
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              className="w-full"
            />
          )}
        </div>
      )}

      {/* TAB 3: VISUAL LEARNING */}
      {activeTab === 'visual' && (
        <div className="space-y-6">
          {/* Mind Map Tree */}
          <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">Peta Konsep (Mind Map)</h3>
              <button
                onClick={() => onNavigate('mind-map')}
                className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Buka Mode Penuh
              </button>
            </div>
            <div className="text-center">
              <div className="inline-block rounded-2xl bg-[#1D4ED8] text-[#EFF6FF] px-6 py-3 font-display font-semibold shadow-md">
                {docItem.mindMapData?.center || docItem.title}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(docItem.mindMapData?.branches || []).map((branch, idx) => (
                <div key={branch.id || idx} className="rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] p-4 space-y-2.5">
                  <div className="font-semibold text-sm text-[#1D4ED8] dark:text-[#60A5FA]">{branch.label}</div>
                  <div className="space-y-2">
                    {branch.children.map((ch, ci) => (
                      <div key={ci} className="text-xs border-t border-[#2563EB]/15 pt-2">
                        <div className="font-medium">{ch.label}</div>
                        <div className="text-[#1E40AF] dark:text-[#93C5FD]">{ch.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Auto Presentation Slides */}
          {slides.length > 0 && activeSlide && (
            <div className="rounded-2xl border border-[#2563EB]/35 bg-[#08152E] text-[#EFF6FF] p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-mono text-[#60A5FA]">
                  Slide Presentasi Otomatis · {slideIdx + 1}/{slides.length}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={slideIdx === 0}
                    onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
                    className="p-2 rounded-lg border border-[#3B82F6]/30 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    disabled={slideIdx >= slides.length - 1}
                    onClick={() => setSlideIdx((s) => Math.min(slides.length - 1, s + 1))}
                    className="p-2 rounded-lg border border-[#3B82F6]/30 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <h3 className="font-display text-2xl font-bold">{activeSlide.title}</h3>
              <ul className="space-y-2.5 text-sm text-[#BFDBFE] list-disc list-inside">
                {activeSlide.bulletPoints.map((bp, i) => (
                  <li key={i}>{bp}</li>
                ))}
              </ul>
              <div className="rounded-xl bg-[#0F244D] border border-[#3B82F6]/30 p-3.5 text-xs text-[#93C5FD]">
                Inti Slide: {activeSlide.keyTakeaway}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
