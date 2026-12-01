import type { QuizQuestion } from '../types/index.ts';

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status})`);
  }
  return data as T;
}

export async function analyzeDocumentApi(formData: FormData) {
  const res = await fetch('/api/ai/analyze-document', {
    method: 'POST',
    body: formData,
  });
  return parseJsonResponse<{
    title: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    summary: string;
    simpleExplanation: string;
    applicationExamples: string;
    conclusion: string;
    chapters: Array<{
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
    }>;
    mindMapData: {
      center: string;
      branches: Array<{
        id: string;
        label: string;
        children: { label: string; detail: string }[];
      }>;
    };
    visualSlides: Array<{
      slideNumber: number;
      title: string;
      bulletPoints: string[];
      keyTakeaway: string;
    }>;
    sourceVerified: boolean;
  }>(res);
}

export async function tutorChatApi(payload: {
  message: string;
  documentTitle: string;
  documentContext: string;
  educationLevel: string;
  actionType?: string;
  studyFocus?: string;
  history: Array<{ role: string; content: string }>;
}) {
  const res = await fetch('/api/ai/tutor-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{
    reply: string;
    isExternalInfo: boolean;
    sourceRef: string;
    followUpSuggestions: string[];
  }>(res);
}

export async function generateQuizApi(payload: {
  documentTitle: string;
  documentContext: string;
  questionCount: number;
  difficulty: string;
  questionType: string;
  mode: 'custom' | 'challenge';
  challengeType?: string;
  educationLevel: string;
  quizFocus?: string;
  broadTopic?: string;
}) {
  const res = await fetch('/api/ai/generate-quiz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ questions: QuizQuestion[] }>(res);
}

export async function evaluateQuizApi(payload: {
  questions: QuizQuestion[];
  answers: Record<string, string>;
  documentTitle: string;
}) {
  const res = await fetch('/api/ai/evaluate-quiz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{
    score: number;
    correctCount: number;
    questionCount: number;
    questionsReview: Array<{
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
    }>;
    abilityAnalysis: string;
    studyRecommendations: string[];
  }>(res);
}

export async function generateTtsApi(payload: {
  text: string;
  voiceName?: string;
  style?: string;
}) {
  const res = await fetch('/api/ai/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{
    audioBase64?: string;
    mimeType: string;
    fallbackSpeech?: boolean;
    text?: string;
    voiceName?: string;
    provider?: string;
  }>(res);
}

export async function transcribeAudioApi(audioBlob: Blob) {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'voice.webm');
  const res = await fetch('/api/ai/transcribe', {
    method: 'POST',
    body: formData,
  });
  return parseJsonResponse<{ text: string }>(res);
}

export async function generateFlashcardsApi(payload: {
  title: string;
  context: string;
  count?: number;
}) {
  const res = await fetch('/api/ai/flashcards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{
    cards: Array<{
      id: string;
      front: string;
      back: string;
      hint: string;
      sourceRef?: string;
    }>;
  }>(res);
}

export async function generateStudyPlanApi(payload: {
  title: string;
  targetExamDate?: string;
  dailyMinutes: number;
  topics: string;
  weakTopics?: string;
}) {
  const res = await fetch('/api/ai/study-plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{
    aiRecommendation: string;
    tasks: Array<{
      id: string;
      dayLabel: string;
      title: string;
      chapterRef: string;
      durationMinutes: number;
      type: 'study' | 'review' | 'quiz' | 'spaced_repetition';
    }>;
  }>(res);
}

export async function scanHomeworkApi(formData: FormData) {
  const res = await fetch('/api/ai/scan-homework', {
    method: 'POST',
    body: formData,
  });
  return parseJsonResponse<{
    detectedProblem: string;
    coreConcept: string;
    steps: string[];
    finalConclusion: string;
    practiceTip: string;
  }>(res);
}

export async function moderateContentApi(content: string) {
  const res = await fetch('/api/ai/moderate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  return parseJsonResponse<{
    allowed: boolean;
    status: 'clean' | 'flagged';
    severity: 'low' | 'medium' | 'high';
    reason: string;
    politeSuggestion: string;
  }>(res);
}
