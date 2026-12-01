import type { EducationLevel, UserProfile } from '../types/index.ts';
import { ACHIEVEMENT_CATALOG, evaluateDedicationPeriod } from './db.ts';

export interface MotivationQuote {
  quote: string;
  author: string;
  focus: string;
}

const QUOTES_BY_LEVEL: Record<EducationLevel, MotivationQuote[]> = {
  SD: [
    {
      quote: 'Setiap halaman kecil yang kamu baca hari ini membuat otakmu tumbuh makin hebat esok hari!',
      author: 'Semangat Belajar BKUY!',
      focus: 'Langkah Kecil Setiap Hari',
    },
    {
      quote: 'Tidak apa-apa kalau salah saat latihan. Dari mencoba lagi, kamu jadi juara sejati!',
      author: 'Tips Pelajar Hebat',
      focus: 'Pantang Menyerah',
    },
    {
      quote: 'Bertanya adalah tanda anak cerdas. Teruslah penasaran dan jelajahi ilmu baru!',
      author: 'Louis as Ndii · BKUY!',
      focus: 'Rasa Ingin Tahu',
    },
  ],
  SMP: [
    {
      quote: 'Kebiasaan belajar 25 menit fokus hari ini akan mengalahkan belajar semalam suntuk nanti.',
      author: 'Belajarkuy Study Lab',
      focus: 'Konsistensi Harian',
    },
    {
      quote: 'Pemahaman konsep mengalahkan hafalan. Begitu paham polanya, soal sesulit apa pun terasa ringan.',
      author: 'Learn Smarter, Not Harder',
      focus: 'Pahami Konsep',
    },
    {
      quote: 'Literasi dan numerasi yang kuat hari ini adalah kunci melesat saat masuk SMA maupun olimpiade.',
      author: 'BKUY! Academic',
      focus: 'Pondasi Kuat',
    },
  ],
  'SMA/SMK': [
    {
      quote: 'Nilai tinggi bukan soal bakat instan, melainkan hasil disiplin mengulang konsep yang dulu terasa sulit.',
      author: 'Pejuang SNBT & Ujian',
      focus: 'Growth Mindset',
    },
    {
      quote: 'Satu soal HOTS yang kamu pahami pembahasannya jauh lebih berharga daripada 20 soal yang hanya ditebak.',
      author: 'Learn Smarter, Not Harder',
      focus: 'Kualitas Belajar',
    },
    {
      quote: 'Masa depan terbaik dibangun oleh pelajar yang tetap belajar di saat orang lain menunda.',
      author: 'BKUY! Community',
      focus: 'Disiplin Diri',
    },
  ],
  Mahasiswa: [
    {
      quote: 'Skripsi terbaik bukan yang sempurna di kepala, melainkan yang konsisten ditulis dan diuji datanya setiap hari.',
      author: 'Pejuang Skripsi BKUY!',
      focus: 'Skripsi & Riset',
    },
    {
      quote: 'Jangan takut dengan revisi dosen. Setiap catatan revisi adalah jalan pintas menuju sidang akhir yang kokoh.',
      author: 'BKUY! Research Mentor',
      focus: 'Mental Peneliti',
    },
    {
      quote: 'Berpikir kritis lahir dari keberanian membandingkan teori, menguji metodologi, dan membaca data secara jujur.',
      author: 'Louis as Ndii · BKUY!',
      focus: 'Integritas Akademik',
    },
  ],
  Umum: [
    {
      quote: 'Belajar seumur hidup menjaga pikiran tetap tajam, adaptif, dan siap menghadapi peluang baru.',
      author: 'BKUY! Belajarkuy',
      focus: 'Lifelong Learner',
    },
    {
      quote: 'Mulai dari satu materi, uji dengan satu kuis, dan lihat dirimu berkembang setiap minggu.',
      author: 'Learn Smarter, Not Harder',
      focus: 'Progres Berkelanjutan',
    },
  ],
};

export function getDailyMotivationQuote(level: EducationLevel, indexOffset = 0): MotivationQuote {
  const pool = QUOTES_BY_LEVEL[level] || QUOTES_BY_LEVEL['SMA/SMK'];
  const daySeed = Math.floor(Date.now() / 86_400_000);
  const idx = Math.abs(daySeed + indexOffset) % pool.length;
  return pool[idx];
}

export function getNextAchievementRecommendation(user: UserProfile) {
  const unlocked = new Set(user.achievements || []);
  const pending = Object.values(ACHIEVEMENT_CATALOG).filter((item) => !unlocked.has(item.title));
  if (pending.length === 0) return null;
  if (user.educationLevel === 'Mahasiswa') {
    const mhsPending = pending.find((a) => a.category === 'Mahasiswa' || a.category === 'Dedikasi');
    if (mhsPending) return mhsPending;
  }
  return pending[0];
}

export function getMotivationalNudge(user: UserProfile): string {
  const dedication = evaluateDedicationPeriod(user);
  if (dedication.eligible) {
    return 'Luar biasa! Kamu telah menuntaskan 1 periode penuh mengabdi. Terus pertahankan keteladananmu!';
  }
  if (user.totalQuizzes === 0) {
    return 'Coba selesaikan 1 kuis literasi atau numerasi hari ini untuk membuka achievement pertamamu!';
  }
  if (user.streak < 3) {
    return `Streak kamu ${user.streak} hari! Jaga belajar 3 hari berturut-turut untuk meraih lencana Konsisten 3 Hari.`;
  }
  if (dedication.daysRemaining > 0) {
    return `Kumpulkan ${dedication.daysRemaining} hari dedikasi lagi untuk menuntaskan 1 periode mengabdi dan membuka Sertifikat Resmi!`;
  }
  return 'Tinggal selangkah lagi menuntaskan seluruh target pengabdian belajar dan membuka Sertifikat Resmi BKUY!';
}

export function getQuizMotivationBanner(score: number): { headline: string; message: string } {
  if (score >= 90) {
    return {
      headline: 'Performa Luar Biasa!',
      message: 'Penguasaan materimu sangat matang. Pertahankan konsistensi dan coba tantangan tingkat Expert atau Literasi & Numerasi!',
    };
  }
  if (score >= 75) {
    return {
      headline: 'Kerja Bagus, Terus Melesat!',
      message: 'Kamu sudah berada di jalur yang kuat. Ulangi 1-2 konsep yang terlewat agar skor berikutnya menembus 90+!',
    };
  }
  if (score >= 55) {
    return {
      headline: 'Progres Nyata! Jangan Berhenti di Sini',
      message: 'Setiap latihan memperjelas bagian mana yang perlu diperkuat. Gunakan AI Tutor untuk membedah pembahasan yang keliru.',
    };
  }
  return {
    headline: 'Langkah Awal yang Berani!',
    message: 'Kesalahan saat latihan adalah guru terbaik sebelum ujian sesungguhnya. Coba pelajari ulang ringkasan lalu uji lagi!',
  };
}
