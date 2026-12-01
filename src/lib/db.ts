import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, ROOT_ADMIN_EMAIL } from './firebase.ts';
import type {
  AdminMessage,
  EducationLevel,
  FlashcardDeck,
  LeaderboardEntry,
  ModerationLog,
  QuizResult,
  ReviewCategory,
  ReviewFeedback,
  StudyDocument,
  StudyPlan,
  StudyRoom,
  StudyRoomMessage,
  TutorSession,
  UserProfile,
  UserSettings,
} from '../types/index.ts';

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof (ts as { seconds?: number }).seconds === 'number') {
    return ((ts as { seconds: number }).seconds || 0) * 1000;
  }
  return 0;
}

export const DEFAULT_AVATAR = '/src/assets/images/avatar_student_default_1796132881370.jpg';

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  colorPalette: 'dark-blue',
  soundEnabled: true,
  soundVolume: 0.45,
  notificationsEnabled: true,
  privacyPublicLeaderboard: true,
  preferredVoice: 'Kore',
  preferredExplanationStyle: 'Bahasa sehari-hari',
};

function generateCustomChars(seedName: string, seq: number): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const clean = seedName.toUpperCase().replace(/[^A-Z]/g, '') || 'BLJ';
  const c1 = letters[(clean.charCodeAt(0) + seq) % letters.length];
  const c2 = letters[((clean.charCodeAt(1) || 75) + seq * 3) % letters.length];
  const c3 = letters[((clean.charCodeAt(2) || 89) + seq * 7) % letters.length];
  return `${c1}${c2}${c3}`;
}

export function buildStudentIdentity(name: string, sequenceNumber: number) {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const seqStr = String(sequenceNumber).padStart(2, '0');
  const customChars = generateCustomChars(name, sequenceNumber);

  const nip = `bljrkuy-${dd}${yy}${seqStr}${customChars}[${seqStr}]`;
  const studentId = `${dd}${yy}${seqStr}${customChars}`;
  const studentCode = `BLJRKUY${customChars}`;

  return { nip, studentId, studentCode, customChars };
}

export function computeLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(xp / 250) + 1);
}

export interface AchievementDef {
  title: string;
  category: 'Pelajar' | 'Mahasiswa' | 'Dedikasi';
  description: string;
  target: string;
}

export const ACHIEVEMENT_CATALOG: Record<string, AchievementDef> = {
  'First Step': {
    title: 'First Step',
    category: 'Pelajar',
    description: 'Bergabung dan mengaktifkan Kartu Pelajar Digital BKUY! Belajarkuy.',
    target: '1 Akun',
  },
  'Pelajar Penjelajah': {
    title: 'Pelajar Penjelajah',
    category: 'Pelajar',
    description: 'Mengunggah dokumen pembelajaran pertama untuk dianalisis AI.',
    target: '1 Materi',
  },
  'Kutu Buku Muda': {
    title: 'Kutu Buku Muda',
    category: 'Pelajar',
    description: 'Mengumpulkan dan mempelajari minimal 3 dokumen materi.',
    target: '3 Materi',
  },
  'Penakluk Kuis Dasar': {
    title: 'Penakluk Kuis Dasar',
    category: 'Pelajar',
    description: 'Menyelesaikan minimal 3 sesi latihan kuis atau challenge.',
    target: '3 Kuis',
  },
  'Juara Literasi & Numerasi': {
    title: 'Juara Literasi & Numerasi',
    category: 'Pelajar',
    description: 'Meraih skor minimal 85 pada latihan soal atau literasi & numerasi.',
    target: 'Skor >= 85',
  },
  'Bintang Kelas': {
    title: 'Bintang Kelas',
    category: 'Pelajar',
    description: 'Menjaga rata-rata nilai kuis >= 85 setelah menyelesaikan minimal 3 kuis.',
    target: 'Avg >= 85',
  },
  'Peneliti Muda': {
    title: 'Peneliti Muda',
    category: 'Mahasiswa',
    description: 'Membedah minimal 5 dokumen materi kuliah atau jurnal ilmiah.',
    target: '5 Materi',
  },
  'Arsitek Skripsi': {
    title: 'Arsitek Skripsi',
    category: 'Mahasiswa',
    description: 'Menganalisis minimal 8 modul riset, jurnal, atau draf skripsi.',
    target: '8 Materi',
  },
  'Pemikir Kritis HOTS': {
    title: 'Pemikir Kritis HOTS',
    category: 'Mahasiswa',
    description: 'Meraih skor >= 80 pada kuis tingkat kesulitan Hard atau Expert.',
    target: 'Hard/Expert >= 80',
  },
  'Analis Metodologi': {
    title: 'Analis Metodologi',
    category: 'Mahasiswa',
    description: 'Menyelesaikan minimal 7 sesi latihan soal dan studi kasus.',
    target: '7 Kuis',
  },
  'Skor Sempurna 100': {
    title: 'Skor Sempurna 100',
    category: 'Mahasiswa',
    description: 'Meraih nilai sempurna 100 tanpa kesalahan pada satu sesi kuis.',
    target: 'Skor 100',
  },
  'Cendekiawan Kampus': {
    title: 'Cendekiawan Kampus',
    category: 'Mahasiswa',
    description: 'Mencapai Level 5 dan menuntaskan minimal 10 sesi evaluasi belajar.',
    target: 'Level 5 & 10 Kuis',
  },
  'Konsisten 3 Hari': {
    title: 'Konsisten 3 Hari',
    category: 'Dedikasi',
    description: 'Menjaga belajar harian aktif selama 3 hari berturut-turut.',
    target: '3 Hari Streak',
  },
  'Pekan Disiplin': {
    title: 'Pekan Disiplin',
    category: 'Dedikasi',
    description: 'Menjaga konsistensi belajar harian selama 7 hari penuh.',
    target: '7 Hari Streak',
  },
  'Dua Pekan Tangguh': {
    title: 'Dua Pekan Tangguh',
    category: 'Dedikasi',
    description: 'Menjaga api belajar harian tidak padam selama 14 hari berturut-turut.',
    target: '14 Hari Streak',
  },
  'Kolektor 500 XP': {
    title: 'Kolektor 500 XP',
    category: 'Dedikasi',
    description: 'Mengumpulkan total 500 XP dari dokumen dan latihan soal.',
    target: '500 XP',
  },
  'Master 1.500 XP': {
    title: 'Master 1.500 XP',
    category: 'Dedikasi',
    description: 'Mengumpulkan total 1.500 XP dalam ekosistem BKUY! Belajarkuy.',
    target: '1.500 XP',
  },
  'Duta Mengabdi 1 Periode': {
    title: 'Duta Mengabdi 1 Periode',
    category: 'Dedikasi',
    description: 'Menuntaskan 1 periode penuh mengabdi (30 hari aktif, 5 materi, 5 kuis, 1.500 XP).',
    target: '1 Periode Penuh',
  },
};

export interface DedicationStatus {
  eligible: boolean;
  daysTarget: number;
  dedicationDays: number;
  daysRemaining: number;
  materialsDone: number;
  materialsTarget: number;
  quizzesDone: number;
  quizzesTarget: number;
  xpDone: number;
  xpTarget: number;
  overallPercent: number;
}

export function evaluateDedicationPeriod(user: UserProfile): DedicationStatus {
  const joinedMs = toMillis(user.joinedAt);
  const daysSinceJoined = joinedMs > 0 ? Math.max(1, Math.floor((Date.now() - joinedMs) / 86_400_000) + 1) : 1;
  const daysTarget = 30;
  const materialsTarget = 5;
  const quizzesTarget = 5;
  const xpTarget = 1500;

  const dedicationDays = Math.max(daysSinceJoined, Number(user.streak || 1));
  const materialsDone = Number(user.totalMaterials || 0);
  const quizzesDone = Number(user.totalQuizzes || 0);
  const xpDone = Number(user.xp || 0);

  const daysRemaining = Math.max(0, daysTarget - dedicationDays);
  const eligible =
    dedicationDays >= daysTarget &&
    materialsDone >= materialsTarget &&
    quizzesDone >= quizzesTarget &&
    xpDone >= xpTarget;

  const pDays = Math.min(1, dedicationDays / daysTarget);
  const pMat = Math.min(1, materialsDone / materialsTarget);
  const pQuiz = Math.min(1, quizzesDone / quizzesTarget);
  const pXp = Math.min(1, xpDone / xpTarget);
  const overallPercent = Math.round(((pDays + pMat + pQuiz + pXp) / 4) * 100);

  return {
    eligible,
    daysTarget,
    dedicationDays,
    daysRemaining,
    materialsDone,
    materialsTarget,
    quizzesDone,
    quizzesTarget,
    xpDone,
    xpTarget,
    overallPercent,
  };
}

export function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

// Preserves Firestore FieldValue sentinels (like serverTimestamp()) & Timestamps while removing undefined keys
function omitUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => omitUndefinedDeep(item)) as unknown as T;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = omitUndefinedDeep(v);
    }
  }
  return out as T;
}

const inFlightProfilePromises = new Map<string, Promise<UserProfile>>();

export async function ensureUserProfile(
  authUser: User,
  overrides?: { name?: string; educationLevel?: EducationLevel }
): Promise<UserProfile> {
  const existingFlight = inFlightProfilePromises.get(authUser.uid);
  if (existingFlight) {
    const profile = await existingFlight;
    if (overrides && !profile.onboardingCompleted) {
      const patch: Partial<Pick<UserProfile, 'name' | 'educationLevel'>> = {};
      if (overrides.name && overrides.name.trim() && overrides.name.trim() !== profile.name) {
        patch.name = overrides.name.trim().slice(0, 120);
      }
      if (overrides.educationLevel && overrides.educationLevel !== profile.educationLevel) {
        patch.educationLevel = overrides.educationLevel;
      }
      if (Object.keys(patch).length > 0) {
        await updateUserProfileFields(authUser.uid, patch);
        return { ...profile, ...patch };
      }
    }
    return profile;
  }

  const run = (async (): Promise<UserProfile> => {
    const userRef = doc(db, 'users', authUser.uid);
    const adminRef = doc(db, 'admins', authUser.uid);
    const isRootAdmin = authUser.email === ROOT_ADMIN_EMAIL && authUser.emailVerified;

    try {
      const profile = await runTransaction(db, async (tx) => {
        const userSnap = await tx.get(userRef);
        const adminSnap = isRootAdmin ? await tx.get(adminRef) : null;

        if (userSnap.exists()) {
          const rawExisting = userSnap.data() as Partial<UserProfile>;
          const updates: Record<string, unknown> = {};

          if (isRootAdmin && rawExisting.role !== 'admin') {
            updates.role = 'admin';
          }
          if (!rawExisting.onboardingCompleted && overrides?.name && overrides.name.trim()) {
            updates.name = overrides.name.trim().slice(0, 120);
          } else if (!rawExisting.name || !String(rawExisting.name).trim()) {
            updates.name = (authUser.displayName || authUser.email?.split('@')[0] || 'Pelajar Belajarkuy').slice(0, 120);
          }
          if (!rawExisting.onboardingCompleted && overrides?.educationLevel) {
            updates.educationLevel = overrides.educationLevel;
          } else if (!rawExisting.educationLevel) {
            updates.educationLevel = 'SMA/SMK';
          }

          // Self-heal any missing or malformed required fields from legacy profiles
          const safeName = String(updates.name || rawExisting.name || 'Pelajar Belajarkuy').slice(0, 120);
          if (!rawExisting.uid) updates.uid = authUser.uid;
          if (rawExisting.email === undefined) updates.email = authUser.email || '';
          if (!rawExisting.role) updates.role = isRootAdmin ? 'admin' : 'student';
          if (!rawExisting.status) updates.status = 'Active';

          if (!rawExisting.nip || !rawExisting.studentId || !rawExisting.studentCode || !rawExisting.sequenceNumber || !rawExisting.customChars) {
            const seq = Math.max(1, Math.round(Number(rawExisting.sequenceNumber || 1)));
            const identity = buildStudentIdentity(safeName, seq);
            if (!rawExisting.nip) updates.nip = identity.nip;
            if (!rawExisting.studentId) updates.studentId = identity.studentId;
            if (!rawExisting.studentCode) updates.studentCode = identity.studentCode;
            if (!rawExisting.sequenceNumber) updates.sequenceNumber = seq;
            if (!rawExisting.customChars) updates.customChars = identity.customChars;
          }

          const xpVal = Math.max(0, Math.round(Number(rawExisting.xp ?? 50)));
          if (typeof rawExisting.xp !== 'number' || !Number.isInteger(rawExisting.xp)) updates.xp = xpVal;
          const levelVal = Math.max(1, Math.round(Number(rawExisting.level ?? computeLevelFromXp(xpVal))));
          if (typeof rawExisting.level !== 'number' || !Number.isInteger(rawExisting.level)) updates.level = levelVal;
          if (typeof rawExisting.coins !== 'number' || !Number.isInteger(rawExisting.coins)) updates.coins = Math.max(0, Math.round(Number(rawExisting.coins ?? 25)));
          if (typeof rawExisting.streak !== 'number' || !Number.isInteger(rawExisting.streak)) updates.streak = Math.max(0, Math.round(Number(rawExisting.streak ?? 1)));
          if (typeof rawExisting.totalMaterials !== 'number' || !Number.isInteger(rawExisting.totalMaterials)) updates.totalMaterials = Math.max(0, Math.round(Number(rawExisting.totalMaterials ?? 0)));
          if (typeof rawExisting.totalQuizzes !== 'number' || !Number.isInteger(rawExisting.totalQuizzes)) updates.totalQuizzes = Math.max(0, Math.round(Number(rawExisting.totalQuizzes ?? 0)));
          if (typeof rawExisting.averageScore !== 'number' || Number.isNaN(rawExisting.averageScore)) updates.averageScore = 0;
          if (!Array.isArray(rawExisting.achievements)) updates.achievements = ['First Step'];
          if (!rawExisting.settings || typeof rawExisting.settings !== 'object') {
            updates.settings = DEFAULT_SETTINGS;
          } else if (!rawExisting.settings.colorPalette) {
            updates.settings = { ...DEFAULT_SETTINGS, ...rawExisting.settings, colorPalette: 'dark-blue' };
          }
          if (typeof rawExisting.onboardingCompleted !== 'boolean') updates.onboardingCompleted = false;
          if (!rawExisting.joinedAt) updates.joinedAt = serverTimestamp();
          if (rawExisting.photoUrl === null) updates.photoUrl = DEFAULT_AVATAR;
          if (rawExisting.lastStudyDate === null) updates.lastStudyDate = new Date().toISOString().slice(0, 10);

          if (Object.keys(updates).length > 0) {
            updates.updatedAt = serverTimestamp();
            tx.update(userRef, updates);
          }

          if (isRootAdmin && adminSnap && !adminSnap.exists()) {
            tx.set(adminRef, {
              uid: authUser.uid,
              email: authUser.email || ROOT_ADMIN_EMAIL,
              name: safeName,
              role: 'super_admin',
              createdAt: serverTimestamp(),
            });
          }

          return {
            ...(rawExisting as UserProfile),
            ...updates,
            settings: (updates.settings as UserSettings) || { ...DEFAULT_SETTINGS, ...(rawExisting.settings || {}) },
          } as UserProfile;
        }

        const counterRef = doc(db, 'counters', 'users');
        const counterSnap = await tx.get(counterRef);
        const seqNum = counterSnap.exists() ? Number(counterSnap.data().nextSequence || 1) : 1;

        if (!counterSnap.exists()) {
          tx.set(counterRef, { nextSequence: 2, updatedAt: serverTimestamp() });
        } else {
          tx.update(counterRef, { nextSequence: seqNum + 1, updatedAt: serverTimestamp() });
        }

        const displayName = (
          overrides?.name ||
          authUser.displayName ||
          authUser.email?.split('@')[0] ||
          'Pelajar Belajarkuy'
        ).slice(0, 120);
        const eduLevel: EducationLevel = overrides?.educationLevel || 'SMA/SMK';
        const identity = buildStudentIdentity(displayName, seqNum);
        const todayStr = new Date().toISOString().slice(0, 10);

        const newProfile: UserProfile = {
          uid: authUser.uid,
          email: authUser.email || '',
          name: displayName,
          photoUrl: (authUser.photoURL || DEFAULT_AVATAR).slice(0, 500000),
          educationLevel: eduLevel,
          role: isRootAdmin ? 'admin' : 'student',
          nip: identity.nip,
          studentId: identity.studentId,
          studentCode: identity.studentCode,
          sequenceNumber: seqNum,
          customChars: identity.customChars,
          status: 'Active',
          xp: 50,
          level: 1,
          coins: 25,
          streak: 1,
          lastStudyDate: todayStr,
          totalMaterials: 0,
          totalQuizzes: 0,
          averageScore: 0,
          achievements: ['First Step'],
          settings: DEFAULT_SETTINGS,
          onboardingCompleted: false,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        tx.set(userRef, newProfile);

        const lbEntry: LeaderboardEntry = {
          uid: authUser.uid,
          name: displayName,
          educationLevel: eduLevel,
          xp: 50,
          level: 1,
          streak: 1,
          studentCode: identity.studentCode,
          updatedAt: serverTimestamp(),
        };
        tx.set(doc(db, 'leaderboard', authUser.uid), lbEntry);

        if (isRootAdmin) {
          tx.set(adminRef, {
            uid: authUser.uid,
            email: authUser.email || ROOT_ADMIN_EMAIL,
            name: displayName,
            role: 'super_admin',
            createdAt: serverTimestamp(),
          });
        }

        return newProfile;
      });

      return profile;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${authUser.uid}`);
    } finally {
      inFlightProfilePromises.delete(authUser.uid);
    }
  })();

  inFlightProfilePromises.set(authUser.uid, run);
  return run;
}

export function subscribeUserProfile(uid: string, cb: (profile: UserProfile | null) => void): Unsubscribe {
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      cb(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
  );
}

export async function updateUserProfileFields(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | 'name'
      | 'photoUrl'
      | 'educationLevel'
      | 'xp'
      | 'level'
      | 'coins'
      | 'streak'
      | 'lastStudyDate'
      | 'totalMaterials'
      | 'totalQuizzes'
      | 'averageScore'
      | 'achievements'
      | 'settings'
      | 'onboardingCompleted'
    >
  >
) {
  const userRef = doc(db, 'users', uid);
  const cleanPatch: Record<string, unknown> = {};

  if (patch.name !== undefined) {
    const trimmed = String(patch.name).trim().slice(0, 120);
    if (trimmed) cleanPatch.name = trimmed;
  }
  if (patch.photoUrl !== undefined) {
    cleanPatch.photoUrl =
      patch.photoUrl && typeof patch.photoUrl === 'string'
        ? patch.photoUrl.slice(0, 500000)
        : DEFAULT_AVATAR;
  }
  if (patch.educationLevel !== undefined) cleanPatch.educationLevel = patch.educationLevel;
  if (patch.xp !== undefined) cleanPatch.xp = Math.max(0, Math.round(Number(patch.xp) || 0));
  if (patch.level !== undefined) cleanPatch.level = Math.max(1, Math.round(Number(patch.level) || 1));
  if (patch.coins !== undefined) cleanPatch.coins = Math.max(0, Math.round(Number(patch.coins) || 0));
  if (patch.streak !== undefined) cleanPatch.streak = Math.max(0, Math.round(Number(patch.streak) || 0));
  if (patch.lastStudyDate !== undefined && patch.lastStudyDate) {
    cleanPatch.lastStudyDate = String(patch.lastStudyDate).slice(0, 32);
  }
  if (patch.totalMaterials !== undefined) {
    cleanPatch.totalMaterials = Math.max(0, Math.round(Number(patch.totalMaterials) || 0));
  }
  if (patch.totalQuizzes !== undefined) {
    cleanPatch.totalQuizzes = Math.max(0, Math.round(Number(patch.totalQuizzes) || 0));
  }
  if (patch.averageScore !== undefined) {
    cleanPatch.averageScore = Math.min(100, Math.max(0, Math.round(Number(patch.averageScore || 0) * 10) / 10));
  }
  if (patch.achievements !== undefined) {
    cleanPatch.achievements = Array.from(new Set(patch.achievements.filter(Boolean))).slice(0, 50);
  }
  if (patch.settings !== undefined) {
    cleanPatch.settings = omitUndefinedDeep({ ...DEFAULT_SETTINGS, ...patch.settings });
  }
  if (patch.onboardingCompleted !== undefined) {
    cleanPatch.onboardingCompleted = Boolean(patch.onboardingCompleted);
  }

  try {
    await updateDoc(userRef, {
      ...cleanPatch,
      updatedAt: serverTimestamp(),
    });
    if (
      cleanPatch.name !== undefined ||
      cleanPatch.xp !== undefined ||
      cleanPatch.level !== undefined ||
      cleanPatch.streak !== undefined ||
      cleanPatch.educationLevel !== undefined
    ) {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const u = snap.data() as UserProfile;
        await setDoc(doc(db, 'leaderboard', uid), {
          uid,
          name: (u.name || 'Pelajar Belajarkuy').slice(0, 120),
          educationLevel: String(u.educationLevel || 'SMA/SMK').slice(0, 32),
          xp: Math.max(0, Math.round(Number(u.xp) || 0)),
          level: Math.max(1, Math.round(Number(u.level) || 1)),
          streak: Math.max(0, Math.round(Number(u.streak) || 0)),
          studentCode: String(u.studentCode || 'BLJRKUY001').slice(0, 32),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function awardLearningProgress(
  profile: UserProfile,
  opts: {
    xpDelta: number;
    coinsDelta: number;
    materialAdded?: boolean;
    quizScore?: number;
    quizDifficulty?: string;
  }
): Promise<string[]> {
  const newXp = Math.max(0, Math.round(Number(profile.xp || 0) + opts.xpDelta));
  const newLevel = computeLevelFromXp(newXp);
  const newCoins = Math.max(0, Math.round(Number(profile.coins || 0) + opts.coinsDelta));
  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  let newStreak = Math.max(1, Math.round(Number(profile.streak || 1)));
  if (profile.lastStudyDate !== todayStr) {
    newStreak = profile.lastStudyDate === yesterdayStr ? newStreak + 1 : 1;
  }

  const totalMaterials = Math.max(0, Math.round(Number(profile.totalMaterials || 0) + (opts.materialAdded ? 1 : 0)));
  let totalQuizzes = Math.max(0, Math.round(Number(profile.totalQuizzes || 0)));
  let averageScore = Number(profile.averageScore || 0);

  if (typeof opts.quizScore === 'number') {
    const prevSum = averageScore * totalQuizzes;
    totalQuizzes += 1;
    averageScore = Math.min(100, Math.max(0, Math.round(((prevSum + opts.quizScore) / totalQuizzes) * 10) / 10));
  }

  const achSet = new Set(profile.achievements || ['First Step']);
  const unlocked: string[] = [];
  const checkUnlock = (key: string, cond: boolean) => {
    if (cond && !achSet.has(key)) {
      achSet.add(key);
      unlocked.push(key);
    }
  };

  checkUnlock('First Step', true);
  checkUnlock('Pelajar Penjelajah', totalMaterials >= 1);
  checkUnlock('Kutu Buku Muda', totalMaterials >= 3);
  checkUnlock('Penakluk Kuis Dasar', totalQuizzes >= 3);
  checkUnlock('Juara Literasi & Numerasi', typeof opts.quizScore === 'number' && opts.quizScore >= 85);
  checkUnlock('Bintang Kelas', totalQuizzes >= 3 && averageScore >= 85);
  checkUnlock('Peneliti Muda', totalMaterials >= 5);
  checkUnlock('Arsitek Skripsi', totalMaterials >= 8);
  checkUnlock(
    'Pemikir Kritis HOTS',
    typeof opts.quizScore === 'number' &&
      opts.quizScore >= 80 &&
      (opts.quizDifficulty === 'Hard' || opts.quizDifficulty === 'Expert')
  );
  checkUnlock('Analis Metodologi', totalQuizzes >= 7);
  checkUnlock('Skor Sempurna 100', typeof opts.quizScore === 'number' && opts.quizScore === 100);
  checkUnlock('Cendekiawan Kampus', newLevel >= 5 && totalQuizzes >= 10);
  checkUnlock('Konsisten 3 Hari', newStreak >= 3);
  checkUnlock('Pekan Disiplin', newStreak >= 7);
  checkUnlock('Dua Pekan Tangguh', newStreak >= 14);
  checkUnlock('Kolektor 500 XP', newXp >= 500);
  checkUnlock('Master 1.500 XP', newXp >= 1500);

  const dedication = evaluateDedicationPeriod({
    ...profile,
    xp: newXp,
    streak: newStreak,
    totalMaterials,
    totalQuizzes,
  });
  checkUnlock('Duta Mengabdi 1 Periode', dedication.eligible);

  await updateUserProfileFields(profile.uid, {
    xp: newXp,
    level: newLevel,
    coins: newCoins,
    streak: newStreak,
    lastStudyDate: todayStr,
    totalMaterials,
    totalQuizzes,
    averageScore,
    achievements: Array.from(achSet).slice(0, 50),
  });

  return unlocked;
}

// Documents
function stripUndefined<T>(val: T): T {
  return omitUndefinedDeep(val);
}

export async function saveStudyDocument(
  userId: string,
  payload: Omit<StudyDocument, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'completedChapters'>
): Promise<StudyDocument> {
  const id = createSafeId('doc');
  const docRef = doc(db, 'documents', id);
  const safeTitle = (payload.title || 'Materi Belajar').trim().slice(0, 200) || 'Materi Belajar';
  const safeFileName = (payload.fileName || 'Materi_Belajar.txt').trim().slice(0, 255) || 'Materi_Belajar.txt';
  const safeFileType = (payload.fileType || 'text/plain').trim().slice(0, 64) || 'text/plain';

  const record: StudyDocument = {
    id,
    userId,
    title: safeTitle,
    fileName: safeFileName,
    fileType: safeFileType,
    fileSize: Math.min(25000000, Math.max(0, Math.round(Number(payload.fileSize) || 0))),
    educationLevel: (payload.educationLevel || 'SMA/SMK').slice(0, 32),
    explanationStyle: (payload.explanationStyle || 'Bahasa sehari-hari').slice(0, 64),
    materialLength: (payload.materialLength || 'Sedang').slice(0, 32),
    summary: (payload.summary || 'Ringkasan materi belajar.').slice(0, 30000),
    simpleExplanation: (payload.simpleExplanation || '').slice(0, 30000),
    applicationExamples: (payload.applicationExamples || '').slice(0, 30000),
    conclusion: (payload.conclusion || '').slice(0, 15000),
    chapters: stripUndefined((payload.chapters || []).slice(0, 60)),
    mindMapData: stripUndefined(payload.mindMapData || { center: safeTitle, branches: [] }),
    visualSlides: stripUndefined((payload.visualSlides || []).slice(0, 40)),
    sourceVerified: true,
    completedChapters: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `documents/${id}`);
  }
}

export function subscribeUserDocuments(userId: string, cb: (docs: StudyDocument[]) => void): Unsubscribe {
  const q = query(collection(db, 'documents'), where('userId', '==', userId), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as StudyDocument)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'documents')
  );
}

export async function updateDocumentProgress(docId: string, completedChapters: string[], patch?: Partial<StudyDocument>) {
  const ref = doc(db, 'documents', docId);
  try {
    await updateDoc(ref, {
      completedChapters: completedChapters.slice(0, 60),
      ...(patch || {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `documents/${docId}`);
  }
}

export async function deleteStudyDocument(docId: string) {
  try {
    await deleteDoc(doc(db, 'documents', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `documents/${docId}`);
  }
}

// Quiz Results
export async function saveQuizResult(
  userId: string,
  payload: Omit<QuizResult, 'id' | 'userId' | 'createdAt'>
): Promise<QuizResult> {
  const id = createSafeId('quiz');
  const record: QuizResult = {
    id,
    userId,
    ...(payload.documentId ? { documentId: payload.documentId } : {}),
    documentTitle: (payload.documentTitle || 'Latihan Soal').slice(0, 200),
    mode: payload.mode,
    ...(payload.challengeType ? { challengeType: payload.challengeType.slice(0, 64) } : {}),
    difficulty: (payload.difficulty || 'Medium').slice(0, 32),
    questionCount: Math.max(1, Number(payload.questionCount) || 1),
    correctCount: Math.max(0, Number(payload.correctCount) || 0),
    score: Math.min(100, Math.max(0, Number(payload.score) || 0)),
    xpEarned: Math.max(0, Math.round(Number(payload.xpEarned) || 0)),
    coinsEarned: Math.max(0, Math.round(Number(payload.coinsEarned) || 0)),
    timeSpentSeconds: Math.max(0, Math.round(Number(payload.timeSpentSeconds) || 0)),
    abilityAnalysis: (payload.abilityAnalysis || 'Hasil evaluasi kuis tersimpan.').slice(0, 6000),
    studyRecommendations: stripUndefined((payload.studyRecommendations || []).slice(0, 20)),
    questionsReview: stripUndefined((payload.questionsReview || []).slice(0, 50)),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'quizResults', id), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `quizResults/${id}`);
  }
}

export function subscribeQuizResults(userId: string, cb: (items: QuizResult[]) => void): Unsubscribe {
  const q = query(collection(db, 'quizResults'), where('userId', '==', userId), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as QuizResult)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'quizResults')
  );
}

// Flashcard Decks
export async function saveFlashcardDeck(
  userId: string,
  payload: Omit<FlashcardDeck, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<FlashcardDeck> {
  const id = createSafeId('deck');
  const record: FlashcardDeck = {
    id,
    userId,
    ...(payload.documentId ? { documentId: payload.documentId } : {}),
    title: payload.title.slice(0, 200),
    cards: stripUndefined(payload.cards.slice(0, 100)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'flashcardDecks', id), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `flashcardDecks/${id}`);
  }
}

export async function updateFlashcardDeck(deckId: string, cards: FlashcardDeck['cards']) {
  try {
    await updateDoc(doc(db, 'flashcardDecks', deckId), {
      cards: stripUndefined(cards.slice(0, 100)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `flashcardDecks/${deckId}`);
  }
}

export function subscribeFlashcardDecks(userId: string, cb: (decks: FlashcardDeck[]) => void): Unsubscribe {
  const q = query(collection(db, 'flashcardDecks'), where('userId', '==', userId), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as FlashcardDeck)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'flashcardDecks')
  );
}

// Study Plans
export async function saveStudyPlan(
  userId: string,
  payload: Omit<StudyPlan, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<StudyPlan> {
  const id = createSafeId('plan');
  const record: StudyPlan = {
    id,
    userId,
    title: payload.title.slice(0, 200),
    ...(payload.targetExamDate ? { targetExamDate: payload.targetExamDate.slice(0, 32) } : {}),
    dailyMinutes: Math.min(720, Math.max(5, payload.dailyMinutes)),
    tasks: stripUndefined(payload.tasks.slice(0, 120)),
    aiRecommendation: (payload.aiRecommendation || '').slice(0, 5000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'studyPlans', id), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `studyPlans/${id}`);
  }
}

export async function updateStudyPlanTasks(planId: string, tasks: StudyPlan['tasks']) {
  try {
    await updateDoc(doc(db, 'studyPlans', planId), {
      tasks: stripUndefined(tasks.slice(0, 120)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `studyPlans/${planId}`);
  }
}

export function subscribeStudyPlans(userId: string, cb: (plans: StudyPlan[]) => void): Unsubscribe {
  const q = query(collection(db, 'studyPlans'), where('userId', '==', userId), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as StudyPlan)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'studyPlans')
  );
}

// Tutor Sessions
export async function saveOrUpdateTutorSession(
  userId: string,
  documentId: string,
  documentTitle: string,
  messages: TutorSession['messages'],
  existingSessionId?: string
): Promise<string> {
  const id = existingSessionId || createSafeId('tutor');
  const ref = doc(db, 'tutorSessions', id);
  const cleanMessages = stripUndefined(messages.slice(-150));
  try {
    if (existingSessionId) {
      await updateDoc(ref, {
        messages: cleanMessages,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        userId,
        documentId,
        documentTitle: documentTitle.slice(0, 200),
        messages: cleanMessages,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tutorSessions/${id}`);
  }
}

export function subscribeTutorSessions(userId: string, cb: (sessions: TutorSession[]) => void): Unsubscribe {
  const q = query(collection(db, 'tutorSessions'), where('userId', '==', userId), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as TutorSession)
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'tutorSessions')
  );
}

// Leaderboard
export function subscribeLeaderboard(cb: (entries: LeaderboardEntry[]) => void): Unsubscribe {
  const q = query(collection(db, 'leaderboard'), where('xp', '>=', 0), orderBy('xp', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as LeaderboardEntry)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'leaderboard')
  );
}

// Study Rooms
export async function createStudyRoom(hostId: string, hostName: string, title: string, subject: string, topic: string): Promise<StudyRoom> {
  const id = createSafeId('room');
  const roomCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  const room: StudyRoom = {
    id,
    hostId,
    hostName: hostName.slice(0, 120),
    title: title.slice(0, 160),
    subject: subject.slice(0, 80),
    roomCode,
    topic: topic.slice(0, 250),
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'studyRooms', id), room);
    return room;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `studyRooms/${id}`);
  }
}

export function subscribeOpenStudyRooms(cb: (rooms: StudyRoom[]) => void): Unsubscribe {
  const q = query(collection(db, 'studyRooms'), where('status', '==', 'open'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as StudyRoom)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'studyRooms')
  );
}

export async function sendStudyRoomMessage(
  roomId: string,
  senderId: string,
  senderName: string,
  content: string,
  isAiTutor = false
) {
  const id = createSafeId('msg');
  try {
    await setDoc(doc(db, 'studyRooms', roomId, 'messages', id), {
      id,
      roomId,
      senderId,
      senderName: senderName.slice(0, 120),
      content: content.slice(0, 2000),
      isAiTutor,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `studyRooms/${roomId}/messages/${id}`);
  }
}

export function subscribeStudyRoomMessages(roomId: string, cb: (msgs: StudyRoomMessage[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'studyRooms', roomId, 'messages'),
    where('roomId', '==', roomId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as StudyRoomMessage)
        .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `studyRooms/${roomId}/messages`)
  );
}

// Reviews & Moderation Logs
export async function submitReviewFeedback(
  userId: string,
  userName: string,
  payload: {
    category: ReviewCategory;
    rating: number;
    message: string;
    screenshotUrl?: string;
    moderationStatus: 'clean' | 'flagged';
  }
) {
  const id = createSafeId('rev');
  const safeUserName = (userName || 'Pelajar Belajarkuy').trim().slice(0, 120) || 'Pelajar Belajarkuy';
  const safeMessage = payload.message.trim().slice(0, 3000);
  const record: ReviewFeedback = {
    id,
    userId,
    userName: safeUserName,
    category: payload.category,
    rating: Math.min(5, Math.max(1, Math.round(payload.rating))),
    message: safeMessage,
    ...(payload.screenshotUrl ? { screenshotUrl: payload.screenshotUrl.slice(0, 480000) } : {}),
    status: 'pending',
    moderationStatus: payload.moderationStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reviews', id), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
  }
}

export function subscribeUserReviews(userId: string, cb: (reviews: ReviewFeedback[]) => void): Unsubscribe {
  const q = query(collection(db, 'reviews'), where('userId', '==', userId), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as ReviewFeedback)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
  );
}

export async function createModerationLog(
  userId: string,
  userName: string,
  source: ModerationLog['source'],
  content: string,
  reason: string,
  severity: ModerationLog['severity']
) {
  const id = createSafeId('mod');
  try {
    await setDoc(doc(db, 'moderationLogs', id), {
      id,
      userId,
      userName: userName.slice(0, 120),
      source,
      content: content.slice(0, 3000),
      reason: reason.slice(0, 500),
      severity,
      status: 'flagged',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `moderationLogs/${id}`);
  }
}

// Admin queries & actions
export function subscribeAllUsersAdmin(cb: (users: UserProfile[]) => void): Unsubscribe {
  const q = query(collection(db, 'users'), orderBy('joinedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as UserProfile)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'users')
  );
}

export function subscribeAllReviewsAdmin(cb: (reviews: ReviewFeedback[]) => void): Unsubscribe {
  const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as ReviewFeedback)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
  );
}

export function subscribeModerationLogsAdmin(cb: (logs: ModerationLog[]) => void): Unsubscribe {
  const q = query(collection(db, 'moderationLogs'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as ModerationLog)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'moderationLogs')
  );
}

export async function adminUpdateReview(reviewId: string, status: ReviewFeedback['status'], adminReply: string) {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      status,
      adminReply: adminReply.slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function adminUpdateUserRoleOrStatus(
  targetUser: UserProfile,
  updates: { role?: 'student' | 'admin'; status?: 'Active' | 'Suspended' }
) {
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    if (updates.role === 'admin') {
      await setDoc(doc(db, 'admins', targetUser.uid), {
        uid: targetUser.uid,
        email: targetUser.email,
        name: targetUser.name,
        role: 'admin',
        createdAt: serverTimestamp(),
      });
    } else if (updates.role === 'student') {
      await deleteDoc(doc(db, 'admins', targetUser.uid)).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function adminUpdateModerationLogStatus(logId: string, status: ModerationLog['status']) {
  try {
    await updateDoc(doc(db, 'moderationLogs', logId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `moderationLogs/${logId}`);
  }
}

export async function deleteUserAccountData(uid: string) {
  try {
    const colNames = ['documents', 'quizResults', 'flashcardDecks', 'studyPlans', 'tutorSessions', 'reviews'];
    for (const colName of colNames) {
      const snap = await getDocs(query(collection(db, colName), where('userId', '==', uid)));
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
      }
    }
    await deleteDoc(doc(db, 'leaderboard', uid)).catch(() => {});
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

// Admin Broadcast & Direct Messages + Top-1 Certificate Awards
export async function sendAdminMessage(
  senderUid: string,
  senderName: string,
  payload: {
    targetUid: string; // 'ALL' or specific user uid
    targetName: string;
    title: string;
    body: string;
    messageType: AdminMessage['messageType'];
    certificateTitle?: string;
  }
): Promise<AdminMessage> {
  const id = createSafeId('admmsg');
  const record: AdminMessage = {
    id,
    targetUid: payload.targetUid.slice(0, 128),
    targetName: (payload.targetName || 'Seluruh Pelajar').trim().slice(0, 120) || 'Seluruh Pelajar',
    senderUid,
    senderName: (senderName || 'Admin Belajarkuy').trim().slice(0, 120) || 'Admin Belajarkuy',
    title: payload.title.trim().slice(0, 200),
    body: payload.body.trim().slice(0, 3000),
    messageType: payload.messageType,
    ...(payload.certificateTitle?.trim() ? { certificateTitle: payload.certificateTitle.trim().slice(0, 200) } : {}),
    isRead: false,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'adminMessages', id), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `adminMessages/${id}`);
  }
}

export function subscribeUserAdminMessages(uid: string, cb: (msgs: AdminMessage[]) => void): Unsubscribe {
  const q = query(collection(db, 'adminMessages'), where('targetUid', 'in', ['ALL', uid]), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as AdminMessage)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'adminMessages')
  );
}

export function subscribeAllAdminMessagesAdmin(cb: (msgs: AdminMessage[]) => void): Unsubscribe {
  const q = query(collection(db, 'adminMessages'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as AdminMessage)),
    (err) => handleFirestoreError(err, OperationType.LIST, 'adminMessages')
  );
}

export async function markAdminMessageRead(msgId: string) {
  try {
    await updateDoc(doc(db, 'adminMessages', msgId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `adminMessages/${msgId}`);
  }
}

export async function deleteAdminMessage(msgId: string) {
  try {
    await deleteDoc(doc(db, 'adminMessages', msgId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `adminMessages/${msgId}`);
  }
}
