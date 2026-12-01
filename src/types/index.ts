export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'onboarding'
  | 'dashboard'
  | 'my-learning'
  | 'upload'
  | 'processing'
  | 'learning-detail'
  | 'ai-tutor'
  | 'ai-voice'
  | 'quiz-setup'
  | 'quiz-session'
  | 'quiz-result'
  | 'study-plan'
  | 'progress'
  | 'flashcards'
  | 'mind-map'
  | 'study-room'
  | 'student-card'
  | 'profile'
  | 'settings'
  | 'review-center'
  | 'social-media'
  | 'admin';

export type EducationLevel = 'SD' | 'SMP' | 'SMA/SMK' | 'Mahasiswa' | 'Umum';

export type ColorPaletteId =
  | 'dark-blue'
  | 'dark-red'
  | 'blue-white'
  | 'white-red'
  | 'white-gray'
  | 'navy-white-gray';

export interface UserSettings {
  theme: 'dark' | 'light';
  colorPalette?: ColorPaletteId;
  soundEnabled: boolean;
  soundVolume: number;
  notificationsEnabled: boolean;
  privacyPublicLeaderboard: boolean;
  preferredVoice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  preferredExplanationStyle: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  photoUrl?: string;
  educationLevel: EducationLevel;
  role: 'student' | 'admin';
  nip: string;
  studentId: string;
  studentCode: string;
  sequenceNumber: number;
  customChars: string;
  status: 'Active' | 'Suspended';
  xp: number;
  level: number;
  coins: number;
  streak: number;
  lastStudyDate?: string;
  totalMaterials: number;
  totalQuizzes: number;
  averageScore: number;
  achievements: string[];
  settings: UserSettings;
  onboardingCompleted: boolean;
  joinedAt: unknown;
  updatedAt: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  name: string;
  educationLevel: string;
  xp: number;
  level: number;
  streak: number;
  studentCode: string;
  updatedAt: unknown;
}

export interface ChapterItem {
  id: string;
  title: string;
  sourceRef: string;
  subchapters: string[];
  keyConcepts: string[];
  difficultTerms: { term: string; definition: string }[];
  formulas: { formula: string; explanation: string; validatedNote?: string }[];
  summary: string;
  simpleExplanation: string;
  example: string;
}

export interface MindMapBranch {
  id: string;
  label: string;
  children: { label: string; detail: string }[];
}

export interface VisualSlide {
  slideNumber: number;
  title: string;
  bulletPoints: string[];
  keyTakeaway: string;
}

export interface StudyDocument {
  id: string;
  userId: string;
  title: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  educationLevel: string;
  explanationStyle: string;
  materialLength: string;
  summary: string;
  simpleExplanation?: string;
  applicationExamples?: string;
  conclusion?: string;
  chapters: ChapterItem[];
  mindMapData?: {
    center: string;
    branches: MindMapBranch[];
  };
  visualSlides?: VisualSlide[];
  sourceVerified: boolean;
  completedChapters?: string[];
  createdAt: unknown;
  updatedAt: unknown;
}

export interface QuizQuestion {
  id: string;
  type: 'multiple_choice' | 'true_false' | 'fill_blank' | 'essay' | 'case_study' | 'calculation';
  question: string;
  options: string[];
  correctAnswer: string;
  rubric: string;
  explanation: string;
  sourceRef: string;
}

export interface QuizReviewItem {
  id: string;
  type: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  scorePercent: number;
  rubricBreakdown: string;
  explanation: string;
  sourceRef: string;
}

export interface QuizResult {
  id: string;
  userId: string;
  documentId?: string;
  documentTitle: string;
  mode: 'custom' | 'challenge';
  challengeType?: string;
  difficulty: string;
  questionCount: number;
  correctCount: number;
  score: number;
  xpEarned: number;
  coinsEarned: number;
  timeSpentSeconds: number;
  abilityAnalysis: string;
  studyRecommendations?: string[];
  questionsReview: QuizReviewItem[];
  createdAt: unknown;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint: string;
  sourceRef?: string;
  box: number;
  mastered: boolean;
}

export interface FlashcardDeck {
  id: string;
  userId: string;
  documentId?: string;
  title: string;
  cards: FlashcardItem[];
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StudyPlanTask {
  id: string;
  dayLabel: string;
  title: string;
  chapterRef: string;
  durationMinutes: number;
  type: 'study' | 'review' | 'quiz' | 'spaced_repetition';
  completed: boolean;
}

export interface StudyPlan {
  id: string;
  userId: string;
  title: string;
  targetExamDate?: string;
  dailyMinutes: number;
  tasks: StudyPlanTask[];
  aiRecommendation?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isExternalInfo?: boolean;
  sourceRef?: string;
  followUpSuggestions?: string[];
  timestamp: string;
}

export interface TutorSession {
  id: string;
  userId: string;
  documentId: string;
  documentTitle: string;
  messages: TutorMessage[];
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StudyRoom {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  subject: string;
  roomCode: string;
  topic?: string;
  status: 'open' | 'closed';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StudyRoomMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  content: string;
  isAiTutor: boolean;
  createdAt: unknown;
}

export type ReviewCategory =
  | 'Bug Report'
  | 'AI Accuracy'
  | 'UI/UX Feedback'
  | 'Feature Request'
  | 'Learning Experience'
  | 'Other';

export interface ReviewFeedback {
  id: string;
  userId: string;
  userName: string;
  category: ReviewCategory;
  rating: number;
  message: string;
  screenshotUrl?: string;
  status: 'pending' | 'reviewed' | 'resolved';
  adminReply?: string;
  moderationStatus: 'clean' | 'flagged';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ModerationLog {
  id: string;
  userId: string;
  userName: string;
  source: 'review' | 'study_room' | 'ai_accuracy_report';
  content: string;
  reason: string;
  severity: 'low' | 'medium' | 'high';
  status: 'flagged' | 'reviewed' | 'dismissed';
  createdAt: unknown;
}

export interface AdminMessage {
  id: string;
  targetUid: string;
  targetName: string;
  senderUid: string;
  senderName: string;
  title: string;
  body: string;
  messageType: 'info' | 'certificate' | 'urgent';
  certificateTitle?: string;
  isRead: boolean;
  createdAt: unknown;
}
