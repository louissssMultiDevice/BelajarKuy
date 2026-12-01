import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { auth } from './lib/firebase.ts';
import {
  ensureUserProfile,
  markAdminMessageRead,
  subscribeFlashcardDecks,
  subscribeLeaderboard,
  subscribeOpenStudyRooms,
  subscribeQuizResults,
  subscribeStudyPlans,
  subscribeUserAdminMessages,
  subscribeUserDocuments,
  subscribeUserProfile,
  subscribeUserReviews,
  updateUserProfileFields,
} from './lib/db.ts';
import { applyPaletteToDocument, getPaletteMeta } from './lib/themes.ts';
import { soundFX } from './lib/sound.ts';
import type {
  AdminMessage,
  AppRoute,
  ColorPaletteId,
  EducationLevel,
  FlashcardDeck,
  LeaderboardEntry,
  QuizResult,
  ReviewFeedback,
  StudyDocument,
  StudyPlan,
  StudyRoom,
  UserProfile,
} from './types/index.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppLayout } from './components/Layout.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AuthPage } from './pages/AuthPages.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import {
  AiProcessingPage,
  DocumentUploadPage,
  HomeDashboard,
  LearningDetailPage,
  MyLearningPage,
} from './pages/DashboardAndLearning.tsx';
import { AiTutorPage, AiVoicePage } from './pages/TutorAndVoice.tsx';
import { ActiveQuizConfig, QuizResultPage, QuizSessionPage, QuizSetupPage } from './pages/QuizPages.tsx';
import {
  FlashcardsPage,
  MindMapPage,
  ProgressDashboardPage,
  StudyPlanPage,
  StudyRoomPage,
} from './pages/PlannerProgressTools.tsx';
import {
  AdminDashboardPage,
  ProfilePage,
  ReviewCenterPage,
  SettingsPage,
  StudentCardPage,
} from './pages/ProfileSettingsReviewAdmin.tsx';
import { SocialMediaPage } from './pages/SocialMediaPage.tsx';

function getInitialPalette(): ColorPaletteId {
  try {
    const saved = localStorage.getItem('bkuy_palette');
    return getPaletteMeta(saved || undefined).id;
  } catch {
    return 'dark-blue';
  }
}

function BelajarkuyApp() {
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [route, setRoute] = useState<AppRoute>('landing');
  const [palette, setPalette] = useState<ColorPaletteId>(getInitialPalette);

  // Domain states synchronized via Firestore onSnapshot
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<StudyDocument | null>(null);
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardDeck[]>([]);
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [studyRooms, setStudyRooms] = useState<StudyRoom[]>([]);
  const [reviews, setReviews] = useState<ReviewFeedback[]>([]);
  const [adminMessages, setAdminMessages] = useState<AdminMessage[]>([]);
  const [readBroadcastIds, setReadBroadcastIds] = useState<string[]>([]);

  // Active quiz session state
  const [quizChapterId, setQuizChapterId] = useState<string | undefined>(undefined);
  const [activeQuizConfig, setActiveQuizConfig] = useState<ActiveQuizConfig | null>(null);
  const [lastQuizResult, setLastQuizResult] = useState<QuizResult | null>(null);
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);

  // Apply palette & dark/light class to <html>
  useEffect(() => {
    applyPaletteToDocument(palette);
    try {
      localStorage.setItem('bkuy_palette', palette);
    } catch {
      // ignore localStorage failure
    }
  }, [palette]);

  // Listen to Firebase Auth state
  useEffect(() => {
    let profileUnsub: (() => void) | null = null;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }
      if (!fbUser) {
        setUserProfile(null);
        setAdminMessages([]);
        setAuthReady(true);
        setRoute((prev) => (prev === 'login' || prev === 'register' ? prev : 'landing'));
        return;
      }

      try {
        const profile = await ensureUserProfile(fbUser);
        setUserProfile(profile);
        if (profile.settings.colorPalette) {
          setPalette(getPaletteMeta(profile.settings.colorPalette).id);
        }
        soundFX.configure(profile.settings.soundEnabled, profile.settings.soundVolume);

        profileUnsub = subscribeUserProfile(fbUser.uid, (updated) => {
          if (updated) {
            setUserProfile(updated);
            if (updated.settings.colorPalette) {
              setPalette(getPaletteMeta(updated.settings.colorPalette).id);
            }
            soundFX.configure(updated.settings.soundEnabled, updated.settings.soundVolume);
          }
        });

        setRoute((prev) => {
          if (prev === 'landing' || prev === 'login' || prev === 'register') {
            return profile.onboardingCompleted ? 'dashboard' : 'onboarding';
          }
          return prev;
        });
      } catch (err) {
        console.error('Error initializing user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      unsub();
      if (profileUnsub) profileUnsub();
    };
  }, []);

  // Load broadcast read receipts from localStorage
  useEffect(() => {
    if (!userProfile?.uid) return;
    try {
      const raw = localStorage.getItem(`bkuy_read_all_msgs_${userProfile.uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setReadBroadcastIds(parsed);
      }
    } catch {
      // ignore storage failure
    }
  }, [userProfile?.uid]);

  // Subscribe to authenticated user collections
  useEffect(() => {
    if (!userProfile) return;
    const uid = userProfile.uid;

    const uDocs = subscribeUserDocuments(uid, (docs) => {
      setDocuments(docs);
      setSelectedDoc((prev) => {
        if (!prev) return docs[0] || null;
        return docs.find((d) => d.id === prev.id) || docs[0] || null;
      });
    });
    const uQuiz = subscribeQuizResults(uid, setQuizResults);
    const uDecks = subscribeFlashcardDecks(uid, setFlashcardDecks);
    const uPlans = subscribeStudyPlans(uid, setStudyPlans);
    const uLb = subscribeLeaderboard(setLeaderboard);
    const uRooms = subscribeOpenStudyRooms(setStudyRooms);
    const uReviews = subscribeUserReviews(uid, setReviews);
    const uAdminMsgs = subscribeUserAdminMessages(uid, setAdminMessages);

    return () => {
      uDocs();
      uQuiz();
      uDecks();
      uPlans();
      uLb();
      uRooms();
      uReviews();
      uAdminMsgs();
    };
  }, [userProfile?.uid]);

  const handleMarkAdminMessageRead = async (msg: AdminMessage) => {
    if (!userProfile) return;
    if (msg.targetUid === 'ALL') {
      const next = Array.from(new Set([...readBroadcastIds, msg.id]));
      setReadBroadcastIds(next);
      try {
        localStorage.setItem(`bkuy_read_all_msgs_${userProfile.uid}`, JSON.stringify(next));
      } catch {
        // ignore storage failure
      }
    } else if (!msg.isRead) {
      await markAdminMessageRead(msg.id);
    }
  };

  const unreadAdminCount = adminMessages.filter((msg) =>
    msg.targetUid === 'ALL' ? !readBroadcastIds.includes(msg.id) : !msg.isRead
  ).length;

  const handleAuthSuccess = async (overrides?: { name?: string; educationLevel?: EducationLevel }) => {
    if (!auth.currentUser) return;
    const profile = await ensureUserProfile(auth.currentUser, overrides);
    setUserProfile(profile);
    setRoute(profile.onboardingCompleted ? 'dashboard' : 'onboarding');
  };

  const handleSelectPalette = async (nextPalette: ColorPaletteId) => {
    const meta = getPaletteMeta(nextPalette);
    setPalette(meta.id);
    if (userProfile) {
      await updateUserProfileFields(userProfile.uid, {
        settings: {
          ...userProfile.settings,
          theme: meta.isDark ? 'dark' : 'light',
          colorPalette: meta.id,
        },
      });
    }
  };

  const handleToggleSound = async () => {
    if (!userProfile) return;
    const nextEnabled = !userProfile.settings.soundEnabled;
    soundFX.configure(nextEnabled, userProfile.settings.soundVolume);
    await updateUserProfileFields(userProfile.uid, {
      settings: { ...userProfile.settings, soundEnabled: nextEnabled },
    });
  };

  const handleVolumeChange = async (vol: number) => {
    if (!userProfile) return;
    soundFX.configure(userProfile.settings.soundEnabled, vol);
    await updateUserProfileFields(userProfile.uid, {
      settings: { ...userProfile.settings, soundVolume: vol },
    });
  };

  const handleLogout = async () => {
    await signOut(auth);
    setUserProfile(null);
    setRoute('landing');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bk-bg)] text-[var(--bk-text)] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--bk-accent-text)]" />
        <div className="text-sm text-[var(--bk-muted)]">Menyiapkan ruang belajar BKUY! Belajarkuy...</div>
      </div>
    );
  }

  if (!userProfile) {
    if (route === 'login' || route === 'register') {
      return (
        <AuthPage
          mode={route}
          onNavigate={setRoute}
          onAuthSuccess={handleAuthSuccess}
        />
      );
    }
    return (
      <LandingPage
        palette={palette}
        onSelectPalette={handleSelectPalette}
        onNavigate={setRoute}
      />
    );
  }

  const renderWorkspacePage = () => {
    switch (route) {
      case 'onboarding':
        return <OnboardingPage user={userProfile} onNavigate={setRoute} />;
      case 'dashboard':
        return (
          <HomeDashboard
            user={userProfile}
            documents={documents}
            quizResults={quizResults}
            studyPlans={studyPlans}
            adminMessages={adminMessages}
            readBroadcastIds={readBroadcastIds}
            onMarkAdminMessageRead={handleMarkAdminMessageRead}
            topRankEntry={leaderboard[0]}
            onNavigate={setRoute}
            onSelectDocument={(docItem) => setSelectedDoc(docItem)}
          />
        );
      case 'my-learning':
        return (
          <MyLearningPage
            documents={documents}
            onSelectDocument={(docItem) => setSelectedDoc(docItem)}
            onNavigate={setRoute}
          />
        );
      case 'upload':
        return (
          <DocumentUploadPage
            user={userProfile}
            onStartProcessing={() => setRoute('processing')}
            onDocumentCreated={(docItem) => setSelectedDoc(docItem)}
            onNavigate={setRoute}
          />
        );
      case 'processing':
        return <AiProcessingPage />;
      case 'learning-detail':
        return (
          <LearningDetailPage
            user={userProfile}
            docItem={selectedDoc}
            onNavigate={setRoute}
            onStartQuizForDoc={(docItem, chId) => {
              setSelectedDoc(docItem);
              setQuizChapterId(chId);
              setRoute('quiz-setup');
            }}
          />
        );
      case 'ai-tutor':
        return (
          <AiTutorPage
            user={userProfile}
            documents={documents}
            selectedDoc={selectedDoc}
            onSelectDoc={setSelectedDoc}
          />
        );
      case 'ai-voice':
        return (
          <AiVoicePage
            user={userProfile}
            documents={documents}
            selectedDoc={selectedDoc}
            onSelectDoc={setSelectedDoc}
          />
        );
      case 'quiz-setup':
        return (
          <QuizSetupPage
            user={userProfile}
            documents={documents}
            initialDoc={selectedDoc}
            initialChapterId={quizChapterId}
            onStartSession={(cfg) => {
              setActiveQuizConfig(cfg);
              setRoute('quiz-session');
            }}
          />
        );
      case 'quiz-session':
        return (
          <QuizSessionPage
            user={userProfile}
            config={activeQuizConfig}
            onFinished={(res, unlocked) => {
              setLastQuizResult(res);
              setUnlockedAchievements(unlocked);
            }}
            onNavigate={setRoute}
          />
        );
      case 'quiz-result':
        return (
          <QuizResultPage
            result={lastQuizResult || quizResults[0] || null}
            unlockedAchievements={unlockedAchievements}
            onNavigate={setRoute}
          />
        );
      case 'study-plan':
        return (
          <StudyPlanPage
            user={userProfile}
            documents={documents}
            studyPlans={studyPlans}
            quizResults={quizResults}
          />
        );
      case 'progress':
        return (
          <ProgressDashboardPage
            user={userProfile}
            palette={palette}
            quizResults={quizResults}
            documents={documents}
            leaderboard={leaderboard}
            adminMessages={adminMessages}
          />
        );
      case 'flashcards':
        return (
          <FlashcardsPage
            user={userProfile}
            documents={documents}
            decks={flashcardDecks}
          />
        );
      case 'mind-map':
        return <MindMapPage documents={documents} onNavigate={setRoute} />;
      case 'study-room':
        return <StudyRoomPage user={userProfile} rooms={studyRooms} />;
      case 'student-card':
        return <StudentCardPage user={userProfile} palette={palette} />;
      case 'profile':
        return (
          <ProfilePage
            user={userProfile}
            palette={palette}
            leaderboard={leaderboard}
            adminMessages={adminMessages}
            onNavigate={setRoute}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            user={userProfile}
            palette={palette}
            onSelectPalette={handleSelectPalette}
            onNavigate={setRoute}
            onLogout={handleLogout}
          />
        );
      case 'review-center':
        return <ReviewCenterPage user={userProfile} reviews={reviews} />;
      case 'social-media':
        return <SocialMediaPage onNavigate={setRoute} />;
      case 'admin':
        return <AdminDashboardPage user={userProfile} leaderboard={leaderboard} />;
      default:
        return (
          <HomeDashboard
            user={userProfile}
            documents={documents}
            quizResults={quizResults}
            studyPlans={studyPlans}
            adminMessages={adminMessages}
            readBroadcastIds={readBroadcastIds}
            onMarkAdminMessageRead={handleMarkAdminMessageRead}
            topRankEntry={leaderboard[0]}
            onNavigate={setRoute}
            onSelectDocument={(docItem) => setSelectedDoc(docItem)}
          />
        );
    }
  };

  return (
    <AppLayout
      user={userProfile}
      route={route}
      palette={palette}
      unreadAdminCount={unreadAdminCount}
      onNavigate={setRoute}
      onSelectPalette={handleSelectPalette}
      onToggleSound={handleToggleSound}
      onVolumeChange={handleVolumeChange}
      onLogout={handleLogout}
    >
      {renderWorkspacePage()}
    </AppLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BelajarkuyApp />
    </ErrorBoundary>
  );
}
