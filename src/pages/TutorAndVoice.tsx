import React, { useEffect, useRef, useState } from 'react';
import { Bot, Globe, GraduationCap, Loader2, Mic, Pause, Play, Send, Square, Volume2 } from 'lucide-react';
import type { StudyDocument, TutorMessage, UserProfile } from '../types/index.ts';
import { generateTtsApi, transcribeAudioApi, tutorChatApi } from '../lib/api.ts';
import { saveOrUpdateTutorSession } from '../lib/db.ts';
import { speakWithBrowserSynthesis, stopBrowserSynthesis } from '../lib/speech.ts';
import { soundFX } from '../lib/sound.ts';

function buildDocumentContext(docItem: StudyDocument | null): string {
  if (!docItem) return '';
  const chText = (docItem.chapters || [])
    .map(
      (c) =>
        `[Bab: ${c.title} | Sumber: ${c.sourceRef}]\nRingkasan: ${c.summary}\nPenjelasan: ${c.simpleExplanation}\nContoh: ${c.example}`
    )
    .join('\n\n');
  return `Ringkasan Umum: ${docItem.summary}\n\n${chText}`.slice(0, 32000);
}

const PROVIDER_LABELS: Record<string, string> = {
  'edge-tts': 'Edge Neural Voice (MP3)',
  'google-tts': 'Google Audio Voice (MP3)',
  'gemini-tts': 'Gemini Voice Audio',
  'browser-speech': 'Browser Speech Synthesis',
};

export const AiTutorPage: React.FC<{
  user: UserProfile;
  documents: StudyDocument[];
  selectedDoc: StudyDocument | null;
  onSelectDoc: (d: StudyDocument) => void;
}> = ({ user, documents, selectedDoc, onSelectDoc }) => {
  const [broadMode, setBroadMode] = useState(documents.length === 0);
  const activeDoc = broadMode ? null : selectedDoc || documents[0] || null;
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [skripsiMode, setSkripsiMode] = useState(user.educationLevel === 'Mahasiswa');

  const quickActions =
    user.educationLevel === 'Mahasiswa'
      ? [
          {
            label: 'Review Metodologi Skripsi',
            prompt:
              'Tinjau kekuatan dan kelemahan metodologi penelitian, populasi/sampel, serta teknik analisis data pada materi ini layaknya dosen pembimbing skripsi.',
            type: 'skripsi_review',
          },
          {
            label: 'Simulasi Sidang Skripsi',
            prompt:
              'Berikan 3 pertanyaan kritis yang paling sering ditanyakan dosen penguji sidang skripsi terkait materi ini beserta strategi menjawabnya.',
            type: 'sidang_sim',
          },
          {
            label: 'Analisis Gap & Rumusan Masalah',
            prompt:
              'Identifikasi celah penelitian (research gap), ketajaman rumusan masalah, dan kesesuaian kerangka teori dalam materi ini.',
            type: 'skripsi_review',
          },
          {
            label: 'Hubungkan Pengetahuan Luas',
            prompt:
              'Kaitkan topik ini dengan perkembangan riset terbaru dan contoh aplikasi lintas disiplin menggunakan pengetahuan luas AI.',
            type: 'qa',
          },
          {
            label: 'Latih Soal Numerasi Data',
            prompt:
              'Berikan 1 soal latihan penalaran numerasi atau interpretasi statistik yang menantang dan jelaskan langkah menghitungnya.',
            type: 'formula',
          },
        ]
      : user.educationLevel === 'SD'
      ? [
          { label: 'Jelaskan Seperti Cerita', prompt: 'Jelaskan materi ini dengan bahasa yang sangat sederhana dan cerita seru untuk anak SD.', type: 'simplify' },
          { label: 'Contoh Sehari-hari', prompt: 'Berikan contoh nyata yang sering ditemui sehari-hari oleh anak SD.', type: 'analogy' },
          { label: 'Latihan Literasi & Numerasi', prompt: 'Berikan 1 soal cerita literasi atau hitung numerasi seru untuk anak SD.', type: 'quiz_me' },
        ]
      : [
          { label: 'Sederhanakan Konsep', prompt: 'Sederhanakan konsep utama dari materi ini agar sangat mudah dipahami.', type: 'simplify' },
          { label: 'Berikan Analogi', prompt: 'Berikan analogi kehidupan sehari-hari untuk materi ini.', type: 'analogy' },
          { label: 'Latihan Literasi & Numerasi', prompt: 'Buat 1 latihan soal literasi atau numerasi yang memancing penalaran kritis lengkap dengan pembahasannya.', type: 'quiz_me' },
          { label: 'Pengetahuan Luas Lintas Ilmu', prompt: 'Jelaskan keterkaitan topik ini dengan sains, teknologi, atau peristiwa dunia nyata menggunakan pengetahuan luas AI.', type: 'qa' },
          { label: 'Bantu Pahami Rumus', prompt: 'Jelaskan arti tiap variabel rumus yang ada atau berikan contoh perhitungannya.', type: 'formula' },
        ];

  const sendMessage = async (text: string, actionType = 'qa') => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    soundFX.click();

    const userMsg: TutorMessage = {
      id: `m_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await tutorChatApi({
        message: trimmed,
        documentTitle: activeDoc?.title || 'Pengetahuan Luas Akademik & Umum',
        documentContext: buildDocumentContext(activeDoc),
        educationLevel: user.educationLevel,
        actionType,
        studyFocus: user.educationLevel === 'Mahasiswa' && skripsiMode ? 'skripsi' : 'reguler',
        history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
      });

      const botMsg: TutorMessage = {
        id: `m_${Date.now() + 1}`,
        role: 'assistant',
        content: res.reply,
        isExternalInfo: res.isExternalInfo,
        sourceRef: res.sourceRef,
        followUpSuggestions: res.followUpSuggestions || [],
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };

      const finalMsgs = [...nextHistory, botMsg];
      setMessages(finalMsgs);
      soundFX.success();

      if (activeDoc) {
        const sid = await saveOrUpdateTutorSession(
          user.uid,
          activeDoc.id,
          activeDoc.title,
          finalMsgs,
          sessionId
        );
        setSessionId(sid);
      }
    } catch (err) {
      setMessages([
        ...nextHistory,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Gagal menghubungi AI Tutor.',
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Document Grounding & Broad Knowledge Bar */}
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Bot className="h-5 w-5 text-[var(--bk-accent-text)]" />
          <span className="font-medium">Sumber AI Tutor:</span>
          <button
            type="button"
            onClick={() => setBroadMode((b) => !b)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
              broadMode
                ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                : 'border border-[var(--bk-border)] text-[var(--bk-muted)]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Pengetahuan Luas Bebas
          </button>
          {user.educationLevel === 'Mahasiswa' && (
            <button
              type="button"
              onClick={() => setSkripsiMode((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                skripsiMode
                  ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                  : 'border border-[var(--bk-border)] text-[var(--bk-muted)]'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Mode Skripsi {skripsiMode ? 'Aktif' : 'Nonaktif'}
            </button>
          )}
        </div>
        <select
          value={broadMode ? '' : activeDoc?.id || ''}
          onChange={(e) => {
            if (!e.target.value) {
              setBroadMode(true);
              setMessages([]);
              setSessionId(undefined);
              return;
            }
            const found = documents.find((d) => d.id === e.target.value);
            if (found) {
              setBroadMode(false);
              onSelectDoc(found);
              setMessages([]);
              setSessionId(undefined);
            }
          }}
          className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3 py-2 text-sm max-w-sm"
        >
          <option value="">Pengetahuan Luas AI (Lintas Bidang)</option>
          {documents.map((d) => (
            <option key={d.id} value={d.id}>
              Dokumen: {d.title}
            </option>
          ))}
        </select>
      </div>

      {/* Quick Pedagogical Actions */}
      <div className="flex flex-wrap gap-2">
        {quickActions.map((q) => (
          <button
            key={q.label}
            onClick={() => sendMessage(q.prompt, q.type)}
            className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface)] px-3.5 py-1.5 text-xs font-medium hover:bg-[var(--bk-surface-alt)] transition-colors cursor-pointer"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Chat Transcript */}
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-5 min-h-[380px] max-h-[540px] overflow-y-auto space-y-4">
        {messages.length === 0 ? (
          <div className="h-72 flex flex-col items-center justify-center text-center space-y-2 text-[var(--bk-muted)]">
            <Bot className="h-9 w-9 text-[var(--bk-accent-text)]" />
            <div className="font-medium text-sm text-[var(--bk-text)]">
              {user.educationLevel === 'Mahasiswa'
                ? 'Diskusikan Materi Kuliah, Skripsi, atau Topik Lintas Bidang Ilmu'
                : user.educationLevel === 'SD'
                ? 'Tanyakan Pelajaranmu atau Pengetahuan Seru Apa Saja!'
                : 'Tanyakan Materi Dokumen, Literasi, Numerasi, maupun Pengetahuan Luas'}
            </div>
            <p className="text-xs max-w-md">
              AI Tutor mengutamakan isi dokumen yang dipilih dan juga siap menjawab pertanyaan pengetahuan luas lintas bidang secara jujur.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl p-4 text-sm space-y-2 ${
                  m.role === 'user'
                    ? 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
                    : 'bg-[var(--bk-input)] border border-[var(--bk-border)] text-[var(--bk-text)]'
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                {m.role === 'assistant' && m.sourceRef && (
                  <div className="text-[11px] font-medium pt-1 border-t border-[var(--bk-border)] text-[var(--bk-accent-text)]">
                    {m.isExternalInfo ? `Pengetahuan Luas AI: ${m.sourceRef}` : `Sumber Dokumen: ${m.sourceRef}`}
                  </div>
                )}
                {m.role === 'assistant' && m.followUpSuggestions && m.followUpSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {m.followUpSuggestions.map((sug, idx) => (
                      <button
                        key={idx}
                        onClick={() => sendMessage(sug)}
                        className="text-[11px] rounded-lg border border-[var(--bk-border)] px-2.5 py-1 hover:bg-[var(--bk-tint)] text-left cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-[var(--bk-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--bk-accent-text)]" />
            <span>AI Tutor sedang menyusun penjelasan...</span>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tulis pertanyaan materi atau pengetahuan luas apa saja di sini..."
          className="flex-1 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-surface)] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--bk-accent)]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] px-5 py-3 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span>Kirim</span>
        </button>
      </form>
    </div>
  );
};

export const AiVoicePage: React.FC<{
  user: UserProfile;
  documents: StudyDocument[];
  selectedDoc: StudyDocument | null;
  onSelectDoc?: (d: StudyDocument) => void;
}> = ({ user, documents, selectedDoc, onSelectDoc }) => {
  const [pickedDocId, setPickedDocId] = useState<string>(selectedDoc?.id || documents[0]?.id || '');
  const activeDoc = documents.find((d) => d.id === pickedDocId) || null;

  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [ttsProvider, setTtsProvider] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceSpeed, setVoiceSpeed] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      stopBrowserSynthesis();
    };
  }, []);

  const playReplyVoice = async (replyText: string) => {
    stopBrowserSynthesis();
    setAudioUrl(null);
    setTtsProvider('');
    const ttsText = replyText.slice(0, 1400);
    try {
      const ttsRes = await generateTtsApi({
        text: ttsText,
        voiceName: user.settings.preferredVoice || 'Kore',
      });
      setTtsProvider(ttsRes.provider || (ttsRes.fallbackSpeech ? 'browser-speech' : 'edge-tts'));
      if (ttsRes.audioBase64 && !ttsRes.fallbackSpeech) {
        const url = `data:${ttsRes.mimeType || 'audio/mpeg'};base64,${ttsRes.audioBase64}`;
        setAudioUrl(url);
        setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.playbackRate = voiceSpeed;
            audioRef.current.play().then(
              () => setIsSpeaking(true),
              () => {
                setIsSpeaking(false);
              }
            );
          }
        }, 80);
      } else {
        setIsSpeaking(true);
        const ok = speakWithBrowserSynthesis(ttsText, voiceSpeed, () => setIsSpeaking(false));
        if (!ok) setIsSpeaking(false);
      }
    } catch {
      setTtsProvider('browser-speech');
      setIsSpeaking(true);
      const ok = speakWithBrowserSynthesis(ttsText, voiceSpeed, () => setIsSpeaking(false));
      if (!ok) setIsSpeaking(false);
    }
  };

  const processVoiceQuery = async (spokenText: string) => {
    setTranscript(spokenText);
    const chatRes = await tutorChatApi({
      message: spokenText,
      documentTitle: activeDoc?.title || 'Pengetahuan Luas Akademik',
      documentContext: buildDocumentContext(activeDoc),
      educationLevel: user.educationLevel,
      actionType: 'qa',
      studyFocus: user.educationLevel === 'Mahasiswa' ? 'skripsi' : 'reguler',
      history: [],
    });
    setAiReply(chatRes.reply);
    await playReplyVoice(chatRes.reply);
  };

  const toggleRecording = async () => {
    setError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = (recorder.mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type: mime });
        setProcessing(true);
        try {
          const stt = await transcribeAudioApi(blob);
          if (!stt.text) throw new Error('Suara tidak terdengar jelas. Silakan coba lagi atau ketik pertanyaanmu.');
          await processVoiceQuery(stt.text);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Gagal memproses suara.');
        } finally {
          setProcessing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      soundFX.click();
    } catch {
      setError('Izin mikrofon ditolak atau tidak tersedia. Ketik pertanyaanmu di bawah lalu klik Jawab Suara.');
    }
  };

  const toggleReplayOrPause = () => {
    if (audioUrl && audioRef.current) {
      if (audioRef.current.paused) {
        audioRef.current.playbackRate = voiceSpeed;
        void audioRef.current.play();
        setIsSpeaking(true);
      } else {
        audioRef.current.pause();
        setIsSpeaking(false);
      }
      return;
    }

    if (isSpeaking) {
      stopBrowserSynthesis();
      setIsSpeaking(false);
    } else if (aiReply) {
      setIsSpeaking(true);
      speakWithBrowserSynthesis(aiReply.slice(0, 1400), voiceSpeed, () => setIsSpeaking(false));
    }
  };

  const quickVoicePrompts = [
    'Jelaskan inti materi ini dengan cara paling mudah dipahami',
    'Berikan contoh soal numerasi singkat dan cara menghitungnya',
    'Ceritakan keterkaitan topik ini dengan sains dan kehidupan sehari-hari',
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-surface)] p-6 sm:p-8 text-center space-y-6">
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold">AI Voice Tutor</h2>
          <p className="text-sm text-[var(--bk-muted)]">
            Bicara langsung atau ketik pertanyaan untuk didengarkan penjelasannya melalui audio neural MP3 eksternal.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-left">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--bk-muted)]">Sumber Materi</label>
            <select
              value={pickedDocId}
              onChange={(e) => {
                setPickedDocId(e.target.value);
                const found = documents.find((d) => d.id === e.target.value);
                if (found && onSelectDoc) onSelectDoc(found);
              }}
              className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3 py-2 text-xs"
            >
              <option value="">Pengetahuan Luas AI (Lintas Bidang)</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--bk-muted)]">Kecepatan Suara</label>
            <select
              value={voiceSpeed}
              onChange={(e) => {
                const sp = Number(e.target.value);
                setVoiceSpeed(sp);
                if (audioRef.current) audioRef.current.playbackRate = sp;
              }}
              className="w-full rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-3 py-2 text-xs"
            >
              <option value={0.85}>0.85x (Tenang)</option>
              <option value={1}>1.0x (Normal)</option>
              <option value={1.2}>1.2x (Cepat)</option>
              <option value={1.4}>1.4x (Kilat)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-center">
          <button
            onClick={toggleRecording}
            disabled={processing}
            className={`h-24 w-24 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer shadow-xl border-2 border-[var(--bk-border)] ${
              recording
                ? 'bg-[var(--bk-accent-hover)] text-[var(--bk-accent-fg)] animate-pulse'
                : 'bg-[var(--bk-accent)] text-[var(--bk-accent-fg)]'
            }`}
          >
            {processing ? (
              <Loader2 className="h-9 w-9 animate-spin" />
            ) : recording ? (
              <Square className="h-8 w-8" />
            ) : (
              <Mic className="h-9 w-9" />
            )}
          </button>
        </div>

        <div className="text-xs font-medium text-[var(--bk-muted)]">
          {recording
            ? 'Mendengarkan suaramu... Klik lagi untuk berhenti dan mengirim.'
            : processing
            ? 'Mentranskripsi & menyiapkan jawaban suara MP3...'
            : 'Klik tombol mikrofon untuk mulai berbicara atau ketik pertanyaan di bawah'}
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {quickVoicePrompts.map((qp) => (
            <button
              key={qp}
              type="button"
              disabled={processing}
              onClick={async () => {
                setProcessing(true);
                setError(null);
                try {
                  await processVoiceQuery(qp);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Gagal memproses suara.');
                } finally {
                  setProcessing(false);
                }
              }}
              className="rounded-lg border border-[var(--bk-border)] bg-[var(--bk-surface-alt)] px-3 py-1.5 text-[11px] font-medium hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {qp}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-[var(--bk-border)] bg-[var(--bk-tint)] p-3 text-xs text-[var(--bk-text)]">
            {error}
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!transcript.trim()) return;
            setProcessing(true);
            setError(null);
            try {
              await processVoiceQuery(transcript);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Gagal memproses suara.');
            } finally {
              setProcessing(false);
            }
          }}
          className="flex gap-2 text-left"
        >
          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Ketik pertanyaan lalu dengarkan jawaban suara AI..."
            className="flex-1 rounded-xl border border-[var(--bk-border)] bg-[var(--bk-input)] px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={processing || !transcript.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--bk-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--bk-accent-fg)] hover:bg-[var(--bk-accent-hover)] cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Volume2 className="h-4 w-4" />
            <span>Jawab Suara</span>
          </button>
        </form>

        {aiReply && (
          <div className="text-left rounded-2xl border border-[var(--bk-border)] bg-[var(--bk-input)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--bk-accent-text)]">Jawaban AI Voice Tutor</span>
                {ttsProvider && (
                  <span className="rounded-md border border-[var(--bk-border)] bg-[var(--bk-tint)] px-2 py-0.5 text-[10px] font-mono text-[var(--bk-muted)]">
                    {PROVIDER_LABELS[ttsProvider] || ttsProvider}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={toggleReplayOrPause}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--bk-border)] px-3 py-1 text-xs font-medium hover:bg-[var(--bk-tint)] cursor-pointer"
              >
                {isSpeaking ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isSpeaking ? 'Hentikan Suara' : 'Putar Jawaban Suara'}</span>
              </button>
            </div>
            {audioUrl && (
              <audio
                ref={audioRef}
                src={audioUrl}
                controls
                onPlay={() => setIsSpeaking(true)}
                onPause={() => setIsSpeaking(false)}
                onEnded={() => setIsSpeaking(false)}
                className="w-full"
              />
            )}
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{aiReply}</p>
          </div>
        )}
      </div>
    </div>
  );
};
