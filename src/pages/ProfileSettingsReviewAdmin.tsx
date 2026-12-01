import React, { useEffect, useState } from 'react';
import { deleteUser, updatePassword } from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CreditCard,
  Crown,
  ImagePlus,
  Loader2,
  LogOut,
  Megaphone,
  MessageSquareHeart,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  AdminMessage,
  AppRoute,
  EducationLevel,
  LeaderboardEntry,
  ModerationLog,
  ReviewCategory,
  ReviewFeedback,
  UserProfile,
} from '../types/index.ts';
import { auth } from '../lib/firebase.ts';
import { moderateContentApi } from '../lib/api.ts';
import {
  ACHIEVEMENT_CATALOG,
  adminUpdateModerationLogStatus,
  adminUpdateReview,
  adminUpdateUserRoleOrStatus,
  createModerationLog,
  DEFAULT_AVATAR,
  deleteAdminMessage,
  deleteUserAccountData,
  sendAdminMessage,
  subscribeAllAdminMessagesAdmin,
  subscribeAllReviewsAdmin,
  subscribeAllUsersAdmin,
  subscribeModerationLogsAdmin,
  submitReviewFeedback,
  updateUserProfileFields,
} from '../lib/db.ts';
import { CertificateCanvas, StudentCardCanvas } from '../components/StudentCardCanvas.tsx';
import { soundFX } from '../lib/sound.ts';

export const StudentCardPage: React.FC<{ user: UserProfile }> = ({ user }) => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
            <CreditCard className="h-4 w-4" />
            <span>Identitas Keanggotaan Internal Belajarkuy</span>
          </div>
          <h2 className="font-display text-2xl font-bold">Kartu Pelajar Digital</h2>
          <p className="text-sm text-[#1E3A8A] dark:text-[#BFDBFE]">
            Dibuat otomatis dengan nomor urut atomik di database. Dapat diunduh dalam format PNG maupun PDF.
          </p>
        </div>

        <StudentCardCanvas user={user} />

        <div className="grid sm:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="rounded-xl bg-[#EFF6FF] dark:bg-[#050D1E] border border-[#2563EB]/25 p-4">
            <div className="text-[#1E40AF] dark:text-[#93C5FD]">NIP Unik</div>
            <div className="font-mono font-semibold text-sm mt-1 text-[#1D4ED8] dark:text-[#60A5FA]">{user.nip}</div>
          </div>
          <div className="rounded-xl bg-[#EFF6FF] dark:bg-[#050D1E] border border-[#2563EB]/25 p-4">
            <div className="text-[#1E40AF] dark:text-[#93C5FD]">Student ID</div>
            <div className="font-mono font-semibold text-sm mt-1">{user.studentId}</div>
          </div>
          <div className="rounded-xl bg-[#EFF6FF] dark:bg-[#050D1E] border border-[#2563EB]/25 p-4">
            <div className="text-[#1E40AF] dark:text-[#93C5FD]">Student Code</div>
            <div className="font-mono font-semibold text-sm mt-1 text-[#2563EB] dark:text-[#60A5FA]">
              {user.studentCode}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProfilePage: React.FC<{
  user: UserProfile;
  leaderboard?: LeaderboardEntry[];
  adminMessages?: AdminMessage[];
  onNavigate: (r: AppRoute) => void;
}> = ({ user, leaderboard = [], adminMessages = [], onNavigate }) => {
  const joinedStr =
    user.joinedAt && typeof (user.joinedAt as { toDate?: () => Date }).toDate === 'function'
      ? (user.joinedAt as { toDate: () => Date }).toDate().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : new Date().toLocaleDateString('id-ID');

  const certificateUnlocked = user.totalMaterials >= 1 && user.totalQuizzes >= 1;
  const isTopWinner = leaderboard[0]?.uid === user.uid;
  const adminCertMessage = adminMessages.find((m) => m.messageType === 'certificate');

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <img
            src={user.photoUrl || DEFAULT_AVATAR}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="h-20 w-20 rounded-2xl object-cover border border-[#2563EB]/30"
          />
          <div className="space-y-1">
            <div className="text-xs text-[#1D4ED8] dark:text-[#60A5FA] font-medium">
              {user.role === 'admin' ? 'Administrator Belajarkuy' : `Pelajar ${user.educationLevel}`} · Bergabung {joinedStr}
            </div>
            <h2 className="font-display text-2xl font-bold flex flex-wrap items-center gap-2">
              <span>{user.name}</span>
              {isTopWinner && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-0.5 text-xs font-semibold text-[#EFF6FF]">
                  <Crown className="h-3.5 w-3.5" />
                  Juara #1
                </span>
              )}
            </h2>
            <div className="text-xs font-mono text-[#1E40AF] dark:text-[#93C5FD]">
              ID: {user.studentId} · Kode: {user.studentCode}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('student-card')}
            className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
          >
            Kartu Pelajar
          </button>
          <button
            onClick={() => onNavigate('settings')}
            className="rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-4 py-2 text-xs font-medium cursor-pointer"
          >
            Edit Profil
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Level', val: `${user.level}` },
          { label: 'Total XP', val: `${user.xp}` },
          { label: 'Streak', val: `${user.streak} Hari` },
          { label: 'Materi', val: `${user.totalMaterials}` },
          { label: 'Latihan', val: `${user.totalQuizzes}` },
          { label: 'Rata-rata Nilai', val: `${user.averageScore}` },
        ].map((st) => (
          <div key={st.label} className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-4">
            <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">{st.label}</div>
            <div className="font-mono text-xl font-bold tabular-nums mt-1">{st.val}</div>
          </div>
        ))}
      </div>

      {/* Achievements */}
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
        <h3 className="font-display font-semibold text-lg flex items-center gap-2">
          <Award className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
          Lencana Pencapaian
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.values(ACHIEVEMENT_CATALOG).map((ach) => {
            const has = user.achievements.includes(ach.title);
            return (
              <div
                key={ach.title}
                className={`rounded-xl border p-4 ${
                  has ? 'border-[#3B82F6]/50 bg-[#CFE2FF] dark:bg-[#0F244D]' : 'border-[#2563EB]/20 opacity-60'
                }`}
              >
                <div className="font-semibold text-sm">{ach.title}</div>
                <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD] mt-1">{ach.description}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Special Top #1 Leaderboard / Admin Certificate */}
      {(isTopWinner || adminCertMessage) && (
        <div className="rounded-2xl border border-[#3B82F6]/45 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            <h3 className="font-display font-semibold text-lg">
              Sertifikat Juara #1 & Penghargaan Resmi Admin BKUY!
            </h3>
          </div>
          <CertificateCanvas
            user={user}
            achievementTitle={
              adminCertMessage?.certificateTitle ||
              (isTopWinner ? 'Juara #1 Papan Peringkat Belajarkuy' : 'Penghargaan Prestasi BKUY!')
            }
            criteria={
              isTopWinner
                ? `Peringkat #1 Papan Peringkat Nasional Belajarkuy (${user.xp} XP)`
                : adminCertMessage?.title || 'Diberikan langsung oleh Administrator Belajarkuy'
            }
            isTopWinner
          />
        </div>
      )}

      {/* Certificate of Achievement */}
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="font-display font-semibold text-lg">Certificate of Achievement</h3>
          <p className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">
            Kriteria: Mengunggah minimal 1 dokumen pembelajaran dan menyelesaikan minimal 1 sesi kuis evaluasi.
          </p>
        </div>
        {certificateUnlocked ? (
          <CertificateCanvas
            user={user}
            achievementTitle="Pembelajar Aktif Belajarkuy"
            criteria={`${user.totalMaterials} Materi Dipelajari & ${user.totalQuizzes} Latihan Diselesaikan`}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-[#2563EB]/35 p-6 text-center text-sm text-[#1E40AF] dark:text-[#93C5FD]">
            Selesaikan minimal 1 materi dan 1 latihan kuis untuk membuka sertifikat pencapaianmu.
          </div>
        )}
      </div>
    </div>
  );
};

export const SettingsPage: React.FC<{
  user: UserProfile;
  onNavigate: (r: AppRoute) => void;
  onLogout: () => void;
}> = ({ user, onNavigate, onLogout }) => {
  const [name, setName] = useState(user.name);
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(user.educationLevel);
  const [photoUrl, setPhotoUrl] = useState(user.photoUrl || DEFAULT_AVATAR);
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handlePhotoUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 256, 256);
        setPhotoUrl(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.click();
    setSaving(true);
    setNotice(null);
    try {
      await updateUserProfileFields(user.uid, {
        name: name.trim() || user.name,
        educationLevel,
        photoUrl,
      });
      if (newPassword.trim()) {
        if (auth.currentUser) {
          await updatePassword(auth.currentUser, newPassword.trim());
          setNewPassword('');
        }
      }
      soundFX.success();
      setNotice('Pengaturan profil berhasil disimpan.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setSaving(true);
    try {
      await deleteUserAccountData(user.uid);
      if (auth.currentUser) {
        await deleteUser(auth.currentUser);
      }
    } catch (err) {
      setNotice(
        err instanceof Error
          ? `Untuk menghapus akun secara permanen, silakan login ulang lalu coba lagi (${err.message}).`
          : 'Gagal menghapus akun.'
      );
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {notice && (
        <div className="rounded-xl border border-[#3B82F6]/40 bg-[#CFE2FF] dark:bg-[#0F244D] p-4 text-sm text-[#1E3A8A] dark:text-[#BFDBFE]">
          {notice}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 sm:p-8 space-y-5"
      >
        <h2 className="font-display text-xl font-bold">Pengaturan Akun & Profil</h2>

        <div className="flex items-center gap-4">
          <img
            src={photoUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="h-16 w-16 rounded-2xl object-cover border border-[#2563EB]/30"
          />
          <label className="rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-4 py-2 text-xs font-medium cursor-pointer hover:bg-[#BFDBFE] dark:hover:bg-[#173363]">
            Ganti Foto Profil
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Nama Lengkap</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Jenjang Pendidikan</label>
            <select
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value as EducationLevel)}
              className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3.5 py-2.5 text-sm"
            >
              <option value="SD">SD (Sekolah Dasar)</option>
              <option value="SMP">SMP</option>
              <option value="SMA/SMK">SMA / SMK</option>
              <option value="Mahasiswa">Mahasiswa & Skripsi</option>
              <option value="Umum">Umum</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">Ganti Password Baru (khusus akun Email/Password)</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Kosongkan jika tidak ingin mengganti"
            className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3.5 py-2.5 text-sm"
          />
        </div>

        {/* Preferences */}
        <div className="space-y-3 pt-2 border-t border-[#2563EB]/20 text-sm">
          <label className="flex items-center justify-between cursor-pointer">
            <span>Notifikasi Pengingat Belajar</span>
            <input
              type="checkbox"
              checked={user.settings.notificationsEnabled}
              onChange={(e) =>
                updateUserProfileFields(user.uid, {
                  settings: { ...user.settings, notificationsEnabled: e.target.checked },
                })
              }
              className="accent-[#2563EB] h-4 w-4"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Tampilkan Nama di Papan Peringkat</span>
            <input
              type="checkbox"
              checked={user.settings.privacyPublicLeaderboard}
              onChange={(e) =>
                updateUserProfileFields(user.uid, {
                  settings: { ...user.settings, privacyPublicLeaderboard: e.target.checked },
                })
              }
              className="accent-[#2563EB] h-4 w-4"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2.5 text-sm font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('student-card')}
            className="rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-4 py-2.5 text-sm font-medium cursor-pointer"
          >
            Download Kartu Pelajar
          </button>
        </div>
      </form>

      {/* Account Management & Logout */}
      <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 flex flex-wrap items-center justify-between gap-4">
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-4 py-2 text-sm font-medium cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Keluar Akun
        </button>

        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/35 bg-[#1D4ED8]/15 px-4 py-2 text-sm font-medium text-[#1D4ED8] dark:text-[#93C5FD] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            Hapus Akun
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#1D4ED8] dark:text-[#93C5FD] font-medium">Yakin hapus seluruh data?</span>
            <button
              onClick={handleDeleteAccount}
              className="rounded-xl bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
            >
              Ya, Hapus Permanen
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="rounded-xl border border-[#2563EB]/30 px-3 py-2 text-xs cursor-pointer"
            >
              Batal
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const ReviewCenterPage: React.FC<{
  user: UserProfile;
  reviews: ReviewFeedback[];
}> = ({ user, reviews }) => {
  const [category, setCategory] = useState<ReviewCategory>('Learning Experience');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [blockerAlert, setBlockerAlert] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleScreenshot = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setBlockerAlert('Ukuran gambar lampiran maksimal 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 640 / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setScreenshotUrl(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3) {
      setBlockerAlert('Tuliskan ulasan atau masukan minimal 3 karakter.');
      return;
    }
    soundFX.click();
    setSubmitting(true);
    setBlockerAlert(null);
    setSuccessMsg(null);

    try {
      const mod = await moderateContentApi(message);
      if (!mod.allowed) {
        setBlockerAlert(`${mod.reason} ${mod.politeSuggestion}`);
        await createModerationLog(user.uid, user.name, 'review', message, mod.reason, mod.severity);
        soundFX.wrong();
        setSubmitting(false);
        return;
      }

      await submitReviewFeedback(user.uid, user.name, {
        category,
        rating,
        message: message.trim(),
        screenshotUrl,
        moderationStatus: 'clean',
      });

      setMessage('');
      setScreenshotUrl(undefined);
      soundFX.success();
      setSuccessMsg('Terima kasih! Kritik dan saranmu telah terkirim dan tersimpan untuk dibaca Admin.');
    } catch (err) {
      soundFX.wrong();
      setBlockerAlert(err instanceof Error ? err.message : 'Gagal mengirim ulasan. Coba beberapa saat lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-6 rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-5 h-fit"
      >
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <MessageSquareHeart className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
            Review & Suggestion Center
          </h2>
          <p className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE]">
            Kritik konstruktif selalu diterima. Sistem BadwordsBlocker menjaga diskusi tetap sopan tanpa menghalangi masukan jujur.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">Kategori</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ReviewCategory)}
            className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3.5 py-2.5 text-sm"
          >
            {['Bug Report', 'AI Accuracy', 'UI/UX Feedback', 'Feature Request', 'Learning Experience', 'Other'].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">Rating (1–5)</label>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 cursor-pointer"
              >
                <Star
                  className={`h-6 w-6 ${
                    star <= rating
                      ? 'fill-[#2563EB] text-[#2563EB] dark:fill-[#60A5FA] dark:text-[#60A5FA]'
                      : 'text-[#93C5FD]/50'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium">Kritik & Saran</label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ceritakan pengalaman, bug, atau saran perbaikanmu..."
            className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] p-3.5 text-sm"
          />
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-3.5 py-2 text-xs font-medium cursor-pointer">
            <ImagePlus className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{screenshotUrl ? 'Screenshot Terlampir' : 'Lampirkan Screenshot'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleScreenshot(e.target.files?.[0])}
              className="hidden"
            />
          </label>
          {screenshotUrl && (
            <button
              type="button"
              onClick={() => setScreenshotUrl(undefined)}
              className="text-xs text-[#1D4ED8] dark:text-[#93C5FD] underline cursor-pointer"
            >
              Hapus
            </button>
          )}
        </div>

        {blockerAlert && (
          <div className="rounded-xl border border-[#3B82F6]/45 bg-[#1D4ED8]/15 p-3.5 text-xs text-[#1E3A8A] dark:text-[#BFDBFE] space-y-1">
            <div className="font-semibold flex items-center gap-1.5 text-[#1D4ED8] dark:text-[#60A5FA]">
              <AlertTriangle className="h-4 w-4" />
              Peringatan Sistem
            </div>
            <p>{blockerAlert}</p>
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl border border-[#3B82F6]/45 bg-[#CFE2FF] dark:bg-[#0F244D] p-3.5 text-xs text-[#1D4ED8] dark:text-[#93C5FD]">
            {successMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] py-2.5 text-sm font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{submitting ? 'Memeriksa & Mengirim...' : 'Kirim Kritik & Saran'}</span>
        </button>
      </form>

      {/* Review History */}
      <div className="lg:col-span-6 space-y-4">
        <h3 className="font-display font-semibold text-lg">Riwayat Laporan & Balasan Admin</h3>
        {reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2563EB]/35 bg-[#DCEBFF] dark:bg-[#08152E] p-8 text-center text-sm text-[#1E40AF] dark:text-[#93C5FD]">
            Belum ada ulasan atau laporan yang kamu kirim.
          </div>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                  {rev.category} · {rev.rating}/5
                </span>
                <span className="font-mono text-[#2563EB] dark:text-[#93C5FD] uppercase">{rev.status}</span>
              </div>
              <p className="text-sm">{rev.message}</p>
              {rev.adminReply && (
                <div className="rounded-xl bg-[#CFE2FF] dark:bg-[#0F244D] border border-[#3B82F6]/30 p-3 text-xs space-y-1">
                  <div className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">Balasan Admin Belajarkuy</div>
                  <p>{rev.adminReply}</p>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const AdminDashboardPage: React.FC<{
  user: UserProfile;
  leaderboard?: LeaderboardEntry[];
}> = ({ user, leaderboard = [] }) => {
  const [tab, setTab] = useState<'users' | 'reviews' | 'moderation' | 'messages'>('users');
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allReviews, setAllReviews] = useState<ReviewFeedback[]>([]);
  const [modLogs, setModLogs] = useState<ModerationLog[]>([]);
  const [adminMessages, setAdminMessages] = useState<AdminMessage[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Admin messaging form states
  const [targetUid, setTargetUid] = useState<string>('ALL');
  const [messageType, setMessageType] = useState<AdminMessage['messageType']>('info');
  const [msgTitle, setMsgTitle] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [certificateTitle, setCertificateTitle] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgNotice, setMsgNotice] = useState<string | null>(null);

  useEffect(() => {
    if (user.role !== 'admin') return;
    const u1 = subscribeAllUsersAdmin(setAllUsers);
    const u2 = subscribeAllReviewsAdmin(setAllReviews);
    const u3 = subscribeModerationLogsAdmin(setModLogs);
    const u4 = subscribeAllAdminMessagesAdmin(setAdminMessages);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [user.role]);

  if (user.role !== 'admin') {
    return (
      <div className="rounded-2xl border border-[#3B82F6]/40 bg-[#1D4ED8]/15 p-8 text-center text-sm text-[#1E3A8A] dark:text-[#93C5FD]">
        Akses ditolak. Halaman ini khusus untuk Administrator Belajarkuy.
      </div>
    );
  }

  const topWinner = leaderboard[0];

  const handlePrefillTopWinner = () => {
    if (!topWinner) return;
    soundFX.click();
    setTargetUid(topWinner.uid);
    setMessageType('certificate');
    setMsgTitle(`Selamat Juara #1 Papan Peringkat Belajarkuy, ${topWinner.name}!`);
    setCertificateTitle('Juara #1 Papan Peringkat Nasional BKUY!');
    setMsgBody(
      `Selamat ${topWinner.name}! Kamu berhasil menempati posisi #1 di Papan Peringkat BKUY! Belajarkuy dengan ${topWinner.xp} XP. Sertifikat Juara #1 resmi telah dibuka di halaman Profil dan Progres akunmu.`
    );
  };

  const handleSendAdminMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgTitle.trim() || !msgBody.trim()) return;
    soundFX.click();
    setSendingMsg(true);
    setMsgNotice(null);
    try {
      const targetUser = allUsers.find((u) => u.uid === targetUid);
      const targetName =
        targetUid === 'ALL' ? 'Semua User BKUY!' : targetUser?.name || topWinner?.name || 'Pelajar Terpilih';
      await sendAdminMessage(user.uid, user.name, {
        targetUid,
        targetName,
        title: msgTitle.trim(),
        body: msgBody.trim(),
        messageType,
        certificateTitle: messageType === 'certificate' ? certificateTitle.trim() : undefined,
      });
      setMsgTitle('');
      setMsgBody('');
      setCertificateTitle('');
      soundFX.success();
      setMsgNotice(`Pesan berhasil dikirim ke ${targetName}!`);
    } catch (err) {
      soundFX.wrong();
      setMsgNotice(err instanceof Error ? err.message : 'Gagal mengirim pesan admin.');
    } finally {
      setSendingMsg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5">
          <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">Total Pelajar & Admin</div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1">{allUsers.length}</div>
        </div>
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5">
          <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">Kritik & Saran Masuk</div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1">{allReviews.length}</div>
        </div>
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5">
          <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">Log Moderasi & Akurasi AI</div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1 text-[#1D4ED8] dark:text-[#60A5FA]">
            {modLogs.length}
          </div>
        </div>
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5">
          <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">Pesan & Sertifikat Terkirim</div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1 text-[#2563EB] dark:text-[#60A5FA]">
            {adminMessages.length}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap rounded-xl bg-[#CFE2FF] dark:bg-[#08152E] p-1 border border-[#2563EB]/25 gap-1">
        {[
          { id: 'users' as const, label: 'Manajemen Pengguna & Admin' },
          { id: 'messages' as const, label: 'Kirim Pesan & Sertifikat' },
          { id: 'reviews' as const, label: 'Balas Review & Laporan' },
          { id: 'moderation' as const, label: 'Moderasi & Laporan AI' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === t.id ? 'bg-[#1D4ED8] text-[#EFF6FF]' : 'text-[#1E3A8A] dark:text-[#BFDBFE]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#2563EB]/20 text-[#1E40AF] dark:text-[#93C5FD]">
              <tr>
                <th className="p-4">Nama & Email</th>
                <th className="p-4">NIP / ID</th>
                <th className="p-4">Peran</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2563EB]/15">
              {allUsers.map((u) => (
                <tr key={u.uid}>
                  <td className="p-4">
                    <div className="font-semibold text-sm">{u.name}</div>
                    <div className="text-[#1E40AF] dark:text-[#93C5FD]">{u.email}</div>
                  </td>
                  <td className="p-4 font-mono">
                    <div>{u.nip}</div>
                    <div className="text-[#1E40AF] dark:text-[#93C5FD]">{u.studentCode}</div>
                  </td>
                  <td className="p-4">
                    <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">{u.role}</span>
                  </td>
                  <td className="p-4">{u.status}</td>
                  <td className="p-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => {
                        setTargetUid(u.uid);
                        setTab('messages');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 bg-[#CFE2FF] dark:bg-[#0F244D] px-2.5 py-1 hover:bg-[#BFDBFE] dark:hover:bg-[#173363] cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Kirim Pesan
                    </button>
                    <button
                      onClick={() =>
                        adminUpdateUserRoleOrStatus(u, { role: u.role === 'admin' ? 'student' : 'admin' })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 px-2.5 py-1 hover:bg-[#2563EB]/15 cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      {u.role === 'admin' ? 'Jadikan Student' : 'Jadikan Admin'}
                    </button>
                    <button
                      onClick={() =>
                        adminUpdateUserRoleOrStatus(u, {
                          status: u.status === 'Active' ? 'Suspended' : 'Active',
                        })
                      }
                      className="rounded-lg border border-[#2563EB]/35 px-2.5 py-1 text-[#1D4ED8] dark:text-[#93C5FD] hover:bg-[#2563EB]/15 cursor-pointer"
                    >
                      {u.status === 'Active' ? 'Tangguhkan' : 'Aktifkan'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'messages' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-4">
            {topWinner && (
              <div className="rounded-2xl border border-[#3B82F6]/45 bg-[#CFE2FF] dark:bg-[#0F244D] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                    <Crown className="h-4 w-4" />
                    <span>Peringkat #1 Papan Peringkat Saat Ini</span>
                  </div>
                  <span className="font-mono text-xs font-semibold">{topWinner.xp} XP</span>
                </div>
                <div className="text-sm font-semibold">
                  {topWinner.name} ({topWinner.educationLevel} · {topWinner.studentCode})
                </div>
                <button
                  type="button"
                  onClick={handlePrefillTopWinner}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
                >
                  <Award className="h-4 w-4" />
                  Siapkan Ucapan & Sertifikat Juara #1
                </button>
              </div>
            )}

            <form
              onSubmit={handleSendAdminMessage}
              className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-6 space-y-4"
            >
              <div className="flex items-center gap-2 font-display font-bold text-lg">
                <Megaphone className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>Kirim Pesan / Pengumuman / Sertifikat</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Penerima</label>
                  <select
                    value={targetUid}
                    onChange={(e) => setTargetUid(e.target.value)}
                    className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
                  >
                    <option value="ALL">Semua User (Broadcast)</option>
                    {allUsers.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.name} ({u.studentCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Jenis Pesan</label>
                  <select
                    value={messageType}
                    onChange={(e) => setMessageType(e.target.value as AdminMessage['messageType'])}
                    className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-sm"
                  >
                    <option value="info">Pengumuman / Informasi</option>
                    <option value="certificate">Penghargaan & Sertifikat</option>
                    <option value="urgent">Penting / Mendesak</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Judul Pesan</label>
                <input
                  type="text"
                  required
                  value={msgTitle}
                  onChange={(e) => setMsgTitle(e.target.value)}
                  placeholder="Misal: Selamat Juara #1 Papan Peringkat Bulan Ini!"
                  className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3.5 py-2 text-sm"
                />
              </div>

              {messageType === 'certificate' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Judul Sertifikat yang Dibuka</label>
                  <input
                    type="text"
                    value={certificateTitle}
                    onChange={(e) => setCertificateTitle(e.target.value)}
                    placeholder="Juara #1 Papan Peringkat Nasional BKUY!"
                    className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3.5 py-2 text-sm"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Isi Pesan</label>
                <textarea
                  rows={4}
                  required
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="Tulis pengumuman atau ucapan selamat untuk pelajar..."
                  className="w-full rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] p-3.5 text-sm"
                />
              </div>

              {msgNotice && (
                <div className="rounded-xl border border-[#3B82F6]/40 bg-[#CFE2FF] dark:bg-[#0F244D] p-3 text-xs text-[#1D4ED8] dark:text-[#93C5FD]">
                  {msgNotice}
                </div>
              )}

              <button
                type="submit"
                disabled={sendingMsg}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] py-2.5 text-sm font-semibold text-[#EFF6FF] cursor-pointer disabled:opacity-60"
              >
                {sendingMsg ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span>{sendingMsg ? 'Mengirim Pesan...' : 'Kirim Pesan Sekarang'}</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <h3 className="font-display font-semibold text-lg">Riwayat Pesan Admin Terkirim</h3>
            {adminMessages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#2563EB]/35 bg-[#DCEBFF] dark:bg-[#08152E] p-8 text-center text-sm text-[#1E40AF] dark:text-[#93C5FD]">
                Belum ada pengumuman atau pesan langsung yang dikirim.
              </div>
            ) : (
              adminMessages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                      Kepada: {m.targetUid === 'ALL' ? 'Semua User (Broadcast)' : m.targetName} · {m.messageType}
                    </span>
                    <button
                      onClick={() => deleteAdminMessage(m.id)}
                      aria-label="Hapus pesan"
                      className="p-1.5 rounded-lg border border-[#2563EB]/25 hover:bg-[#2563EB]/15 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="font-display font-bold text-sm">{m.title}</div>
                  <p className="text-xs text-[#1E3A8A] dark:text-[#BFDBFE] whitespace-pre-wrap">{m.body}</p>
                  {m.certificateTitle && (
                    <div className="text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                      Sertifikat: {m.certificateTitle}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-4">
          {allReviews.map((rev) => (
            <div
              key={rev.id}
              className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-sm">{rev.userName}</span> · {rev.category} · {rev.rating}/5
                </div>
                <span className="font-mono text-[#1D4ED8] dark:text-[#60A5FA] uppercase">{rev.status}</span>
              </div>
              <p className="text-sm">{rev.message}</p>
              {rev.screenshotUrl && (
                <img
                  src={rev.screenshotUrl}
                  alt="Lampiran laporan"
                  className="max-h-48 rounded-xl border border-[#2563EB]/25"
                />
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                <input
                  type="text"
                  value={replyDrafts[rev.id] ?? rev.adminReply ?? ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                  placeholder="Tulis balasan admin..."
                  className="flex-1 min-w-[220px] rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] dark:bg-[#050D1E] px-3 py-2 text-xs"
                />
                <button
                  onClick={() =>
                    adminUpdateReview(rev.id, 'reviewed', replyDrafts[rev.id] ?? rev.adminReply ?? '')
                  }
                  className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
                >
                  Simpan & Tandai Reviewed
                </button>
                <button
                  onClick={() =>
                    adminUpdateReview(rev.id, 'resolved', replyDrafts[rev.id] ?? rev.adminReply ?? '')
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Selesaikan
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'moderation' && (
        <div className="space-y-3">
          {modLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-2xl border border-[#2563EB]/25 bg-[#DCEBFF] dark:bg-[#08152E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                  <ShieldCheck className="inline h-3.5 w-3.5 mr-1" />
                  {log.source} · {log.severity.toUpperCase()} · {log.userName}
                </div>
                <div className="text-sm">{log.content}</div>
                <div className="text-xs text-[#1E40AF] dark:text-[#93C5FD]">Alasan: {log.reason}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => adminUpdateModerationLogStatus(log.id, 'reviewed')}
                  className="rounded-xl bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-[#EFF6FF] cursor-pointer"
                >
                  Tandai Ditinjau
                </button>
                <button
                  onClick={() => adminUpdateModerationLogStatus(log.id, 'dismissed')}
                  className="rounded-xl border border-[#2563EB]/30 px-3 py-1.5 text-xs cursor-pointer"
                >
                  Abaikan
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
