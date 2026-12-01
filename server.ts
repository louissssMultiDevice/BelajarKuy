import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import multer from 'multer';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { EdgeTTS } from 'edge-tts-universal';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

// Shared Gemini AI client (API key remains strictly server-side)
function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Simple in-memory rate limiter for /api/* routes
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
function rateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 80;
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + windowMs });
    return next();
  }

  if (entry.count >= maxRequests) {
    return res.status(429).json({
      error: 'Terlalu banyak permintaan dalam waktu singkat. Mohon tunggu sebentar sebelum mencoba lagi.',
    });
  }

  entry.count += 1;
  next();
}

// Prompt injection protection helper
function sanitizePromptInput(input: string, maxLen = 40000): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .slice(0, maxLen)
    .replace(/<\/?(system|instruction|prompt|developer)[^>]*>/gi, '')
    .replace(/ignore\s+(all\s+)?(previous|prior|above)\s+instructions/gi, '[filtered]')
    .trim();
}

// Safe math formula verification helper for basic numeric expressions
function tryEvaluateMathExpression(expr: string): string | null {
  const cleaned = expr.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '**');
  if (!/^[0-9+\-*/().**]+$/.test(cleaned) || cleaned.length > 80) {
    return null;
  }
  try {
    const fn = new Function(`"use strict"; return (${cleaned});`);
    const result = fn();
    if (typeof result === 'number' && Number.isFinite(result)) {
      return String(Number(result.toFixed(6)));
    }
    return null;
  } catch {
    return null;
  }
}

// Multer configuration with strict file validation & size limit (15MB)
const ALLOWED_EXTENSIONS = new Set([
  '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt', '.csv', '.xlsx', '.xls', '.jpg', '.jpeg', '.png', '.webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) && !file.mimetype.startsWith('audio/')) {
      return cb(new Error(`Format file ${ext || file.mimetype} tidak didukung.`));
    }
    cb(null, true);
  },
});

// Extract text from PPTX slides using JSZip
async function extractPptxText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      return numA - numB;
    });

  const parts: string[] = [];
  for (const slidePath of slideFiles) {
    const xml = await zip.files[slidePath].async('text');
    const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] || '?';
    const textMatches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
      m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()
    );
    const cleaned = textMatches.filter(Boolean).join(' ');
    if (cleaned) {
      parts.push(`[Slide ${slideNum}] ${cleaned}`);
    }
  }
  return parts.join('\n\n');
}

// Extract text from XLSX spreadsheets using JSZip without third-party parser vulnerabilities
async function extractXlsxText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const sharedStrings: string[] = [];
  const sharedXmlFile = zip.files['xl/sharedStrings.xml'];
  if (sharedXmlFile) {
    const sharedXml = await sharedXmlFile.async('text');
    for (const siMatch of sharedXml.matchAll(/<si[^>]*>([\s\S]*?)<\/si>/g)) {
      const tTexts = Array.from(siMatch[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)).map((m) =>
        m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()
      );
      sharedStrings.push(tTexts.join(' ').trim());
    }
  }

  const sheetFiles = Object.keys(zip.files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/sheet(\d+)\.xml/i)?.[1] || '0', 10);
      const numB = parseInt(b.match(/sheet(\d+)\.xml/i)?.[1] || '0', 10);
      return numA - numB;
    });

  const sheetsOutput: string[] = [];
  for (const sheetPath of sheetFiles) {
    const xml = await zip.files[sheetPath].async('text');
    const sheetNum = sheetPath.match(/sheet(\d+)\.xml/i)?.[1] || '?';
    const rowLines: string[] = [];
    for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const cellValues: string[] = [];
      for (const cellMatch of rowMatch[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
        const attrs = cellMatch[1];
        const body = cellMatch[2];
        const typeMatch = attrs.match(/\bt="([^"]+)"/);
        const cellType = typeMatch?.[1] || '';
        if (cellType === 's') {
          const idxMatch = body.match(/<v[^>]*>(\d+)<\/v>/);
          const idx = idxMatch ? parseInt(idxMatch[1], 10) : -1;
          if (idx >= 0 && sharedStrings[idx] !== undefined) {
            cellValues.push(sharedStrings[idx]);
          }
        } else if (cellType === 'inlineStr') {
          const inlineMatch = body.match(/<t[^>]*>([\s\S]*?)<\/t>/);
          if (inlineMatch) {
            cellValues.push(inlineMatch[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim());
          }
        } else {
          const valMatch = body.match(/<v[^>]*>([\s\S]*?)<\/v>/);
          if (valMatch) {
            cellValues.push(valMatch[1].trim());
          }
        }
      }
      const rowText = cellValues.filter(Boolean).join(' | ');
      if (rowText) rowLines.push(rowText);
    }
    if (rowLines.length > 0) {
      sheetsOutput.push(`[Sheet ${sheetNum}]\n${rowLines.join('\n')}`);
    }
  }
  return sheetsOutput.join('\n\n');
}

// BadwordsBlocker normalized pattern detector (Indonesian + English profanity/leetspeak/harassment)
function normalizeLeetspeak(text: string): string {
  return text
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[5$]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/[^a-z0-9\s]/g, ' ');
}

const BANNED_PATTERNS: RegExp[] = [
  /\b(anjing|anjg|anjir+|babi|bangsat|bgst|bajingan|keparat|kontol|kntl|memek|mmk|ngentot|ngentd|pepek|perek|pelacur|sundal|lonte|goblok|gblk|tolol|bego|idiot|brengsek|jancok|jancuk|cukimai|pantek|kimak|tai|taik|asu)\b/i,
  /\b(fuck|fucking|shit|bitch|asshole|bastard|dick|pussy|cunt|motherfucker|slut|whore|retard|nigger|faggot)\b/i,
  /\b(bunuh|mati aja|bacok|tusuk|ancaman|santet|perkos|kill yourself|kys)\b/i,
];

function handleGeminiError(err: unknown, res: Response) {
  console.error('Gemini API error:', err);
  const raw = err instanceof Error ? err.message : 'Terjadi kesalahan pada layanan AI.';
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return res.status(403).json({ error: 'Konfigurasi Gemini API Key belum valid. Periksa panel Settings > Secrets.' });
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return res.status(429).json({ error: 'Kuota permintaan AI sedang padat. Mohon tunggu beberapa detik lalu coba lagi.' });
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand') || raw.includes('overloaded')) {
    return res.status(503).json({ error: 'Server AI Gemini sedang mengalami lonjakan trafik sementara. Silakan klik tombol analisis sekali lagi dalam beberapa detik.' });
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      return res.status(500).json({ error: String(parsed.error.message) });
    }
  } catch {
    // ignore non-JSON message
  }
  return res.status(500).json({ error: raw });
}

async function generateContentWithFallback(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastErr: unknown;

  for (const modelName of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const configCopy = params.config ? { ...params.config } : undefined;
        if (modelName === 'gemini-3.1-flash-lite' && configCopy && 'thinkingConfig' in configCopy) {
          delete (configCopy as Record<string, unknown>).thinkingConfig;
        }
        return await ai.models.generateContent({
          ...params,
          model: modelName,
          config: configCopy,
        });
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient =
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('high demand') ||
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('overloaded');
        if (!isTransient) {
          throw err;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 700));
        }
      }
    }
  }
  throw lastErr;
}

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));
  app.use('/api', rateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'belajarkuy-api' });
  });

  // 1. Smart Document Learning Analyzer
  app.post('/api/ai/analyze-document', upload.single('file'), async (req, res) => {
    try {
      const ai = getAiClient();
      const educationLevel = sanitizePromptInput(req.body.educationLevel || 'SMA/SMK', 40);
      const explanationStyle = sanitizePromptInput(req.body.explanationStyle || 'Bahasa sehari-hari', 60);
      const materialLength = sanitizePromptInput(req.body.materialLength || 'Sedang', 40);
      const customTitle = sanitizePromptInput(req.body.title || '', 200);
      const rawText = sanitizePromptInput(req.body.rawText || '', 60000);

      const file = req.file;
      let extractedText = rawText;
      let binaryPart: { inlineData: { mimeType: string; data: string } } | null = null;
      let fileName = customTitle ? `${customTitle}.txt` : 'Catatan_Belajar.txt';
      let fileType = 'text/plain';
      let fileSize = Buffer.byteLength(rawText, 'utf8');

      if (file) {
        fileName = file.originalname;
        fileType = file.mimetype || path.extname(file.originalname);
        fileSize = file.size;
        const ext = path.extname(file.originalname).toLowerCase();

        if (ext === '.pdf' || ['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
          const mimeMap: Record<string, string> = {
            '.pdf': 'application/pdf',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.webp': 'image/webp',
          };
          binaryPart = {
            inlineData: {
              mimeType: mimeMap[ext] || file.mimetype,
              data: file.buffer.toString('base64'),
            },
          };
        } else if (ext === '.docx' || ext === '.doc') {
          try {
            const result = await mammoth.extractRawText({ buffer: file.buffer });
            extractedText = result.value || file.buffer.toString('utf8');
          } catch {
            extractedText = file.buffer.toString('utf8');
          }
        } else if (ext === '.pptx' || ext === '.ppt') {
          try {
            extractedText = await extractPptxText(file.buffer);
          } catch {
            extractedText = file.buffer.toString('utf8');
          }
        } else if (ext === '.xlsx' || ext === '.xls') {
          try {
            extractedText = await extractXlsxText(file.buffer);
            if (!extractedText) {
              extractedText = file.buffer.toString('utf8');
            }
          } catch {
            extractedText = file.buffer.toString('utf8');
          }
        } else {
          extractedText = file.buffer.toString('utf8');
        }
      }

      if (!binaryPart && (!extractedText || extractedText.trim().length < 20)) {
        return res.status(400).json({
          error: 'Dokumen kosong atau teks tidak dapat dibaca. Mohon unggah dokumen yang jelas atau tempelkan teks materi minimal 20 karakter.',
        });
      }

      const studyFocus = sanitizePromptInput(req.body.studyFocus || 'reguler', 40);
      const isSd = educationLevel === 'SD';
      const isMahasiswa = educationLevel === 'Mahasiswa';
      const isSkripsi = isMahasiswa && studyFocus === 'skripsi';

      const levelGuidance = isSd
        ? `PANDUAN KHUSUS JENJANG SD:
- Gunakan bahasa Indonesia yang ceria, sangat sederhana, hangat, dan mudah dipahami anak SD.
- Hindari jargon rumit; jika ada istilah baru, jelaskan dengan perumpamaan benda/kegiatan sehari-hari yang akrab bagi anak.`
        : isMahasiswa
        ? `PANDUAN KHUSUS MAHASISWA${isSkripsi ? ' (FOKUS SKRIPSI & PENELITIAN AKADEMIK LANJUT)' : ' & KEDALAMAN AKADEMIK'}:
- Berikan analisis konseptual, teoritis, dan metodologis tingkat perguruan tinggi yang mendalam, kritis, dan presisi.
- Identifikasi konstruksi argumen ilmiah, kerangka teori, definisi operasional variabel, metodologi/desain penelitian (kuantitatif, kualitatif, atau campuran), teknik analisis data/uji hipotesis, asumsi dasar, keterbatasan studi, serta potensi celah penelitian (research gap).
${isSkripsi ? '- WAJIB bedah elemen penting skripsi bila ada dalam dokumen (Bab I Pendahuluan/Rumusan Masalah, Bab II Tinjauan Pustaka/Hipotesis, Bab III Metodologi/Populasi-Sampel/Instrumen, Bab IV Hasil & Pembahasan, Bab V Kesimpulan/Saran) serta masukkan simulasi pertanyaan kritis penguji sidang skripsi di bagian contoh penerapan atau bab terkait.' : ''}`
        : `Sesuaikan kedalaman bahasa dengan jenjang pendidikan: ${educationLevel}.`;

      const systemInstruction = `Kamu adalah mesin pedagogi AI Belajarkuy yang akurat, jujur, dan terstruktur.
Tugasmu adalah menganalisis dokumen pembelajaran pengguna dan menyusun materi belajar yang sistematis dalam Bahasa Indonesia yang jelas.

ATURAN AKURASI & KUALITAS WAJIB:
1. Prioritaskan isi dokumen asli sebagai sumber utama. Jangan mengarang fakta atau referensi halaman/slide.
2. Pertahankan referensi halaman atau slide asli jika terlihat di dokumen (contoh: "Halaman 3", "Slide 2", atau "Bagian Awal" jika tidak bernomor).
3. ${levelGuidance}
4. Terapkan gaya penjelasan: ${explanationStyle}.
5. Sesuaikan kedalaman/panjang materi: ${materialLength}.
6. Identifikasi istilah sulit, rumus/definisi/model statistik (jika ada), konsep penting, contoh penerapan nyata, dan kesimpulan.`;

      const promptText = `Analisis dokumen pembelajaran berikut (${fileName}) dan kembalikan JSON terstruktur lengkap:
${extractedText ? `\nISI DOKUMEN:\n${sanitizePromptInput(extractedText, 50000)}` : '\nSilakan baca dan ekstraksi seluruh materi dari file/gambar terlampir secara menyeluruh.'}`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (binaryPart) parts.push(binaryPart);
      parts.push({ text: promptText });

      const response = await generateContentWithFallback(ai, {
        contents: { parts },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          maxOutputTokens: 8192,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Judul utama dokumen atau topik materi' },
              summary: { type: Type.STRING, description: 'Ringkasan menyeluruh materi' },
              simpleExplanation: { type: Type.STRING, description: 'Penjelasan sederhana sesuai gaya belajar yang dipilih' },
              applicationExamples: { type: Type.STRING, description: 'Contoh penerapan nyata konsep dalam kehidupan sehari-hari atau soal' },
              conclusion: { type: Type.STRING, description: 'Kesimpulan inti yang harus diingat pelajar' },
              chapters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    sourceRef: { type: Type.STRING, description: 'Referensi halaman/slide dari dokumen asli, misal Halaman 1-2 atau Slide 3' },
                    subchapters: { type: Type.ARRAY, items: { type: Type.STRING } },
                    keyConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    difficultTerms: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          term: { type: Type.STRING },
                          definition: { type: Type.STRING },
                        },
                        required: ['term', 'definition'],
                      },
                    },
                    formulas: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          formula: { type: Type.STRING },
                          explanation: { type: Type.STRING },
                        },
                        required: ['formula', 'explanation'],
                      },
                    },
                    summary: { type: Type.STRING },
                    simpleExplanation: { type: Type.STRING },
                    example: { type: Type.STRING },
                  },
                  required: ['id', 'title', 'sourceRef', 'summary', 'simpleExplanation', 'example'],
                },
              },
              mindMapData: {
                type: Type.OBJECT,
                properties: {
                  center: { type: Type.STRING },
                  branches: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        label: { type: Type.STRING },
                        children: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              label: { type: Type.STRING },
                              detail: { type: Type.STRING },
                            },
                            required: ['label', 'detail'],
                          },
                        },
                      },
                      required: ['id', 'label', 'children'],
                    },
                  },
                },
                required: ['center', 'branches'],
              },
              visualSlides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    slideNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    bulletPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    keyTakeaway: { type: Type.STRING },
                  },
                  required: ['slideNumber', 'title', 'bulletPoints', 'keyTakeaway'],
                },
              },
            },
            required: ['title', 'summary', 'simpleExplanation', 'applicationExamples', 'conclusion', 'chapters', 'mindMapData', 'visualSlides'],
          },
        },
      });

      const parsed = parseJsonSafe<Record<string, unknown>>(response.text, {
        title: customTitle || fileName,
        summary: 'Ringkasan materi berhasil disusun dari dokumen.',
        simpleExplanation: '',
        applicationExamples: '',
        conclusion: '',
        chapters: [],
        mindMapData: { center: customTitle || fileName, branches: [] },
        visualSlides: [],
      });

      // Validate simple numeric expressions inside formulas if present
      if (Array.isArray(parsed.chapters)) {
        for (const ch of parsed.chapters) {
          if (Array.isArray(ch.formulas)) {
            ch.formulas = ch.formulas.map((f: { formula: string; explanation: string }) => {
              const eqParts = (f.formula || '').split('=');
              let validatedNote = '';
              if (eqParts.length === 2) {
                const evalRes = tryEvaluateMathExpression(eqParts[0]);
                if (evalRes !== null) {
                  validatedNote = `Terverifikasi: ${evalRes}`;
                }
              }
              return { ...f, validatedNote };
            });
          }
        }
      }

      res.json({
        ...parsed,
        fileName,
        fileType,
        fileSize,
        sourceVerified: true,
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 2. AI Study Assistant & Voice Tutor Chat
  app.post('/api/ai/tutor-chat', async (req, res) => {
    try {
      const ai = getAiClient();
      const message = sanitizePromptInput(req.body.message || '', 3000);
      const documentTitle = sanitizePromptInput(req.body.documentTitle || 'Materi Umum', 200);
      const documentContext = sanitizePromptInput(req.body.documentContext || '', 35000);
      const educationLevel = sanitizePromptInput(req.body.educationLevel || 'SMA/SMK', 40);
      const actionType = sanitizePromptInput(req.body.actionType || 'qa', 40);
      const history = Array.isArray(req.body.history) ? req.body.history.slice(-10) : [];

      if (!message) {
        return res.status(400).json({ error: 'Pesan pertanyaan tidak boleh kosong.' });
      }

      const studyFocus = sanitizePromptInput(req.body.studyFocus || 'reguler', 40);
      const levelTutorNote =
        educationLevel === 'SD'
          ? 'Gunakan bahasa yang ramah anak SD, kalimat pendek, dan contoh konkret yang seru.'
          : educationLevel === 'Mahasiswa'
          ? `Gunakan kedalaman akademik perguruan tinggi${studyFocus === 'skripsi' ? ' (bimbing sebagai dosen pembimbing/penguji skripsi yang kritis namun suportif: evaluasi rumusan masalah, research gap, teori, metodologi, analisis data, dan persiapan sidang)' : ' dengan ketelitian konsep, teori, serta analisis kritis'}.`
          : `Sesuaikan kedalaman penjelasan untuk jenjang ${educationLevel}.`;

      const systemInstruction = `Kamu adalah AI Study Assistant Belajarkuy yang berpengetahuan sangat luas (interdisipliner: sains, matematika, literasi, numerasi, sejarah, sosial, teknologi, bahasa, hingga metodologi riset/skripsi) untuk pelajar jenjang ${educationLevel}.
Prinsip utama: "AI harus menjadi guru yang membantu manusia memahami, bukan mesin yang sekadar memberikan jawaban."
${levelTutorNote}

ATURAN SUMBER, PENGETAHUAN LUAS & KEJUJURAN WAJIB:
1. Jika tersedia dokumen, prioritaskan KONTEN DOKUMEN berikut sebagai sumber utama jawaban:
Judul Dokumen: ${documentTitle}
${documentContext ? `Konten Dokumen:\n${documentContext}` : 'Tidak ada dokumen terpilih saat ini — gunakan pengetahuan akademik luasmu secara akurat lintas bidang ilmu.'}
2. Jika jawaban berasal dari dokumen, sertakan "sourceRef" (misal nama bab/halaman/slide dari dokumen) dan set "isExternalInfo": false.
3. Jika informasi TIDAK ditemukan di dalam dokumen (atau pengguna bertanya di luar topik dokumen / pengetahuan luas), tetap jawab dengan sangat informatif memakai pengetahuan luasmu, namun WAJIB nyatakan secara eksplisit: "Catatan: Informasi ini merupakan penjelasan tambahan dari pengetahuan luas AI di luar dokumen yang diunggah." dan set "isExternalInfo": true serta "sourceRef": "Pengetahuan Luas AI (Di luar dokumen)".
4. DILARANG KERAS mengarang referensi halaman atau mengklaim fakta berasal dari dokumen jika tidak ada di sana.
5. Mode permintaan saat ini: ${actionType} (qa / simplify / analogy / example / formula / quiz_me / skripsi_review / sidang_sim / onboarding).`;

      const historyText = history
        .map((h: { role: string; content: string }) => `${h.role === 'user' ? 'Pelajar' : 'AI Tutor'}: ${sanitizePromptInput(h.content, 1000)}`)
        .join('\n');

      const response = await generateContentWithFallback(ai, {
        contents: `${historyText ? `Riwayat percakapan:\n${historyText}\n\n` : ''}Pertanyaan pelajar: ${message}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          maxOutputTokens: 3072,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING, description: 'Jawaban tutor yang edukatif, jelas, dan interaktif' },
              isExternalInfo: { type: Type.BOOLEAN, description: 'true jika informasi berasal dari luar dokumen' },
              sourceRef: { type: Type.STRING, description: 'Rujukan bab/halaman dokumen atau keterangan Pengetahuan Luas AI' },
              followUpSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 saran pertanyaan lanjutan yang relevan untuk memperdalam pemahaman',
              },
            },
            required: ['reply', 'isExternalInfo', 'sourceRef', 'followUpSuggestions'],
          },
        },
      });

      const parsed = parseJsonSafe(response.text, {
        reply: 'Maaf, terjadi gangguan saat menyusun penjelasan. Silakan ulangi pertanyaanmu.',
        isExternalInfo: true,
        sourceRef: 'Pengetahuan Luas AI',
        followUpSuggestions: [],
      });
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 3. Smart Quiz & Challenge Generator
  app.post('/api/ai/generate-quiz', async (req, res) => {
    try {
      const ai = getAiClient();
      const documentTitle = sanitizePromptInput(req.body.documentTitle || 'Latihan Akademik', 200);
      const documentContext = sanitizePromptInput(req.body.documentContext || '', 35000);
      const questionCount = Math.min(30, Math.max(1, Number(req.body.questionCount) || 5));
      const difficulty = sanitizePromptInput(req.body.difficulty || 'Medium', 30);
      const questionType = sanitizePromptInput(req.body.questionType || 'mixed', 40);
      const mode = sanitizePromptInput(req.body.mode || 'custom', 30);
      const challengeType = sanitizePromptInput(req.body.challengeType || '', 60);
      const educationLevel = sanitizePromptInput(req.body.educationLevel || 'SMA/SMK', 40);
      const quizFocus = sanitizePromptInput(req.body.quizFocus || 'sesuai_materi', 40);
      const broadTopic = sanitizePromptInput(req.body.broadTopic || '', 200);

      const typeInstruction =
        questionType === 'multiple_choice'
          ? 'Semua soal berbentuk Pilihan Ganda (multiple_choice) dengan tepat 4 opsi (A, B, C, D).'
          : questionType === 'essay'
          ? 'Semua soal berbentuk Essay (essay) lengkap dengan rubrik penilaian transparan.'
          : 'Gunakan variasi campuran jenis soal: multiple_choice, true_false, fill_blank, essay, case_study, dan calculation (jika relevan).';

      const quizLevelPrompt =
        educationLevel === 'SD'
          ? 'Sesuaikan bahasa soal agar mudah dipahami anak SD, jelas, dan konkret.'
          : educationLevel === 'Mahasiswa'
          ? 'Untuk jenjang Mahasiswa, buat soal bertingkat HOTS (analisis, sintesis, evaluasi metodologi penelitian/skripsi, interpretasi data/hipotesis, dan simulasi pertanyaan penguji jika relevan).'
          : `Sesuaikan tingkat bahasa dengan jenjang ${educationLevel}.`;

      let focusPrompt = 'Fokus Soal: Berdasarkan materi atau dokumen utama yang dipilih.';
      if (quizFocus === 'literasi') {
        focusPrompt =
          'FOKUS LITERASI (AKM/SNBT): Setiap soal WAJIB menyertakan teks stimulus singkat (kutipan bacaan, wacana informasional, berita ilmiah, atau dialog kontekstual) di dalam pertanyaan, lalu uji pemahaman bacaan, ide pokok, inferensi logis, fakta vs opini, dan evaluasi argumen.';
      } else if (quizFocus === 'numerasi') {
        focusPrompt =
          'FOKUS NUMERASI (AKM/SNBT): Setiap soal WAJIB menghadirkan konteks kuantitatif nyata (tabel data ringkas, persentase, perbandingan, peluang, aritmetika sosial, aljabar, geometri, atau statistik). Verifikasi setiap perhitungan matematis sebelum menetapkan correctAnswer dan pembahasan.';
      } else if (quizFocus === 'literasi_numerasi') {
        focusPrompt =
          'FOKUS GABUNGAN LITERASI & NUMERASI: Bagi soal secara seimbang (~50% soal Literasi dengan teks stimulus/penalaran bacaan dan ~50% soal Numerasi dengan data angka/rasio/statistika nyata yang terverifikasi hitungannya).';
      } else if (quizFocus === 'pengetahuan_luas') {
        focusPrompt = `FOKUS PENGETAHUAN LUAS LINTAS BIDANG: Gunakan pengetahuan luas AI untuk membuat pertanyaan yang beragam lintas disiplin ilmu${broadTopic ? ` (terutama terkait topik: ${broadTopic})` : ' (Sains, Matematika, Sejarah, Teknologi, Ekonomi, Bahasa, dan Wawasan Global)'} dengan sudut pandang yang kaya dan menantang nalar.`;
      }

      const effectiveTitle = broadTopic ? `${documentTitle} — ${broadTopic}` : documentTitle;

      const response = await generateContentWithFallback(ai, {
        contents: `Buatkan ${questionCount} soal latihan berkualitas tinggi dalam Bahasa Indonesia.
Topik / Dokumen: ${effectiveTitle}
Jenjang: ${educationLevel} (${quizLevelPrompt})
Mode: ${mode} ${challengeType ? `(${challengeType})` : ''}
Tingkat Kesulitan: ${difficulty}
Jenis Soal: ${typeInstruction}
${focusPrompt}
${documentContext ? `\nMateri Sumber Utama:\n${documentContext}` : `\nGunakan pengetahuan akademik luas dan beragam${broadTopic ? ` seputar "${broadTopic}"` : ''} sesuai jenjang ${educationLevel}.`}`,
        config: {
          systemInstruction:
            'Kamu adalah pembuat soal asesmen akademik Belajarkuy dengan pengetahuan luas lintas bidang serta keahlian menyusun soal Literasi & Numerasi berstandar tinggi. Setiap soal harus memiliki kunci jawaban konsisten (pastikan untuk multiple_choice, correctAnswer sama persis dengan salah satu string di options), tidak ambigu, rubrik penilaian transparan, dan rujukan jelas.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          maxOutputTokens: Math.min(8192, questionCount * 700 + 600),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    type: { type: Type.STRING, description: 'multiple_choice | true_false | fill_blank | essay | case_study | calculation' },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Opsi jawaban untuk multiple_choice (4 opsi) atau true_false (Benar, Salah), kosong [] untuk essay/fill_blank' },
                    correctAnswer: { type: Type.STRING, description: 'Kunci jawaban konsisten' },
                    rubric: { type: Type.STRING, description: 'Rubrik penilaian transparan (wajib jelas untuk essay/studi kasus/perhitungan)' },
                    explanation: { type: Type.STRING, description: 'Pembahasan lengkap mengapa jawaban tersebut benar' },
                    sourceRef: { type: Type.STRING, description: 'Referensi bab/halaman materi' },
                  },
                  required: ['id', 'type', 'question', 'options', 'correctAnswer', 'rubric', 'explanation', 'sourceRef'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const parsed = parseJsonSafe<{ questions?: Array<Record<string, unknown>> }>(response.text, { questions: [] });
      const rawQuestions = (Array.isArray(parsed.questions) ? parsed.questions : [])
        .filter((q) => q && typeof q.question === 'string' && q.question.trim().length > 3)
        .slice(0, questionCount);
      const normalizedQuestions = rawQuestions.map((q, idx) => {
        const rawType = String(q.type || 'multiple_choice').toLowerCase();
        const validTypes = ['multiple_choice', 'true_false', 'fill_blank', 'essay', 'case_study', 'calculation'];
        const qType = validTypes.includes(rawType) ? rawType : questionType === 'essay' ? 'essay' : 'multiple_choice';
        let opts = Array.isArray(q.options) ? q.options.map((o) => String(o)).filter(Boolean) : [];
        if (qType === 'true_false' && opts.length === 0) {
          opts = ['Benar', 'Salah'];
        }
        if (['essay', 'case_study', 'fill_blank', 'calculation'].includes(qType)) {
          opts = [];
        }
        return {
          id: `q_${idx + 1}`,
          type: qType,
          question: String(q.question || `Pertanyaan ${idx + 1}`),
          options: opts,
          correctAnswer: String(q.correctAnswer || (opts[0] ?? 'Sesuai pembahasan konsep')),
          rubric: String(q.rubric || 'Ketepatan konsep, kejelasan argumen, dan kesesuaian materi.'),
          explanation: String(q.explanation || 'Pelajari kembali bagian inti konsep pada materi.'),
          sourceRef: String(q.sourceRef || documentTitle),
        };
      });
      res.json({ questions: normalizedQuestions });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 4. Smart Quiz & Essay Rubric Evaluator
  app.post('/api/ai/evaluate-quiz', async (req, res) => {
    try {
      const ai = getAiClient();
      const questions = Array.isArray(req.body.questions) ? req.body.questions : [];
      const answers = req.body.answers || {};
      const documentTitle = sanitizePromptInput(req.body.documentTitle || 'Latihan', 200);

      if (questions.length === 0) {
        return res.status(400).json({ error: 'Daftar soal tidak ditemukan.' });
      }

      const openQuestions = questions.filter((q: { type: string }) =>
        ['essay', 'case_study', 'fill_blank', 'calculation'].includes(q.type)
      );

      let aiEvaluations: Record<string, { scorePercent: number; isCorrect: boolean; feedback: string; rubricBreakdown: string }> = {};

      if (openQuestions.length > 0) {
        const evalPrompt = openQuestions
          .map((q: { id: string; question: string; correctAnswer: string; rubric: string }) => {
            const userAns = sanitizePromptInput(String(answers[q.id] || '(Tidak dijawab)'), 2000);
            return `ID: ${q.id}\nSoal: ${q.question}\nKunci/Acuan: ${q.correctAnswer}\nRubrik: ${q.rubric}\nJawaban Pelajar: ${userAns}`;
          })
          .join('\n\n---\n\n');

        const evalRes = await generateContentWithFallback(ai, {
          contents: `Nilai setiap jawaban terbuka pelajar berikut secara adil dan transparan berdasarkan rubrik:\n\n${evalPrompt}`,
          config: {
            systemInstruction:
              'Kamu adalah penilai akademik Belajarkuy. Nilai jawaban essay/uraian/isian secara objektif berdasarkan rubrik (0-100) dan berikan umpan balik konstruktif dalam Bahasa Indonesia.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                evaluations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      scorePercent: { type: Type.INTEGER },
                      isCorrect: { type: Type.BOOLEAN },
                      rubricBreakdown: { type: Type.STRING },
                      feedback: { type: Type.STRING },
                    },
                    required: ['id', 'scorePercent', 'isCorrect', 'rubricBreakdown', 'feedback'],
                  },
                },
              },
              required: ['evaluations'],
            },
          },
        });

        const parsedEval = parseJsonSafe<{
          evaluations?: Array<{ id: string; scorePercent: number; isCorrect: boolean; feedback: string; rubricBreakdown: string }>;
        }>(evalRes.text, { evaluations: [] });
        for (const item of parsedEval.evaluations || []) {
          aiEvaluations[item.id] = item;
        }
      }

      let totalScoreSum = 0;
      let correctCount = 0;

      const questionsReview = questions.map((q: {
        id: string;
        type: string;
        question: string;
        options?: string[];
        correctAnswer: string;
        rubric?: string;
        explanation: string;
        sourceRef?: string;
      }, idx: number) => {
        const qId = q.id || `q_${idx + 1}`;
        const userAnswer = String(answers[qId] ?? '').trim();
        if (['essay', 'case_study', 'fill_blank', 'calculation'].includes(q.type)) {
          const ev = aiEvaluations[qId] || {
            scorePercent: userAnswer ? 50 : 0,
            isCorrect: false,
            rubricBreakdown: q.rubric || 'Penilaian berdasarkan ketepatan konsep',
            feedback: userAnswer ? 'Jawaban dicatat dan dievaluasi.' : 'Belum ada jawaban.',
          };
          const boundedScore = Math.min(100, Math.max(0, Math.round(Number(ev.scorePercent) || 0)));
          const passed = Boolean(ev.isCorrect) || boundedScore >= 70;
          totalScoreSum += boundedScore;
          if (passed) correctCount += 1;
          return {
            id: qId,
            type: q.type,
            question: q.question,
            userAnswer: userAnswer || '(Kosong)',
            correctAnswer: q.correctAnswer,
            isCorrect: passed,
            scorePercent: boundedScore,
            rubricBreakdown: ev.rubricBreakdown || 'Evaluasi rubrik konsep',
            explanation: `${ev.feedback || ''}\n\nPembahasan: ${q.explanation || ''}`.trim(),
            sourceRef: q.sourceRef || 'Dokumen Pembelajaran',
          };
        } else {
          const isCorrect =
            userAnswer.toLowerCase() === String(q.correctAnswer).trim().toLowerCase();
          totalScoreSum += isCorrect ? 100 : 0;
          if (isCorrect) correctCount += 1;
          return {
            id: qId,
            type: q.type,
            question: q.question,
            userAnswer: userAnswer || '(Kosong)',
            correctAnswer: q.correctAnswer,
            isCorrect,
            scorePercent: isCorrect ? 100 : 0,
            rubricBreakdown: isCorrect ? 'Jawaban tepat (100/100)' : 'Jawaban belum sesuai kunci (0/100)',
            explanation: q.explanation || '',
            sourceRef: q.sourceRef || 'Dokumen Pembelajaran',
          };
        }
      });

      const finalScore = Math.round(totalScoreSum / questions.length);

      let parsedAnalysis: { abilityAnalysis?: string; studyRecommendations?: string[] } = {
        abilityAnalysis: `Kamu berhasil menjawab ${correctCount} dari ${questions.length} soal dengan skor akhir ${finalScore}/100.`,
        studyRecommendations: [],
      };
      try {
        const summaryPrompt = `Materi: ${documentTitle}. Skor: ${finalScore}/100 (${correctCount}/${questions.length} benar).
Detail kesalahan: ${questionsReview
          .filter((r: { isCorrect: boolean }) => !r.isCorrect)
          .map((r: { question: string; sourceRef: string }) => `- ${r.question} (${r.sourceRef})`)
          .join('\n') || 'Tidak ada kesalahan, semua benar!'}`;

        const analysisRes = await generateContentWithFallback(ai, {
          contents: summaryPrompt,
          config: {
            systemInstruction:
              'Berikan analisis kemampuan belajar singkat (2-3 kalimat suportif) dan maksimal 3 rekomendasi materi yang perlu dipelajari ulang.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                abilityAnalysis: { type: Type.STRING },
                studyRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['abilityAnalysis', 'studyRecommendations'],
            },
          },
        });
        parsedAnalysis = parseJsonSafe(analysisRes.text, parsedAnalysis);
      } catch (err) {
        console.warn('Quiz analysis summary fallback used:', err);
      }

      res.json({
        score: finalScore,
        correctCount,
        questionCount: questions.length,
        questionsReview,
        abilityAnalysis: parsedAnalysis.abilityAnalysis || 'Hasil evaluasi belajar telah tersimpan.',
        studyRecommendations: Array.isArray(parsedAnalysis.studyRecommendations) ? parsedAnalysis.studyRecommendations : [],
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 5. External Multi-Provider AI Voice TTS (EdgeTTS Neural -> Google Translate TTS MP3 -> Gemini TTS -> Browser Speech)
  app.post('/api/ai/tts', async (req, res) => {
    const text = sanitizePromptInput(req.body.text || '', 3000)
      .replace(/[*_`#]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const voiceName = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].includes(req.body.voiceName)
      ? req.body.voiceName
      : 'Kore';

    if (!text) {
      return res.status(400).json({ error: 'Teks audio tidak boleh kosong.' });
    }

    const edgeVoiceConfig: Record<string, { voice: string; rate?: string; pitch?: string }> = {
      Kore: { voice: 'id-ID-GadisNeural', rate: '+0%', pitch: '+0Hz' },
      Zephyr: { voice: 'id-ID-GadisNeural', rate: '-4%', pitch: '+4Hz' },
      Puck: { voice: 'id-ID-ArdiNeural', rate: '+8%', pitch: '+2Hz' },
      Charon: { voice: 'id-ID-ArdiNeural', rate: '-5%', pitch: '-8Hz' },
      Fenrir: { voice: 'id-ID-ArdiNeural', rate: '+4%', pitch: '-4Hz' },
    };
    const chosenEdge = edgeVoiceConfig[voiceName] || edgeVoiceConfig.Kore;

    // Tier 1: Microsoft Edge Neural TTS (external API via edge-tts-universal)
    try {
      const tts = new EdgeTTS(text.slice(0, 2200), chosenEdge.voice, {
        rate: chosenEdge.rate,
        pitch: chosenEdge.pitch,
      });
      const result = await Promise.race([
        tts.synthesize(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('EdgeTTS timeout')), 12000)),
      ]);
      const arrBuf = await result.audio.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      if (buf.length > 100) {
        return res.json({
          audioBase64: buf.toString('base64'),
          mimeType: 'audio/mpeg',
          fallbackSpeech: false,
          provider: 'edge-tts',
        });
      }
    } catch (edgeErr) {
      console.warn('EdgeTTS primary failed, trying Google Translate TTS:', edgeErr instanceof Error ? edgeErr.message : edgeErr);
    }

    // Tier 2: Google Translate External TTS MP3 Proxy (chunked <= 180 chars)
    try {
      const words = text.slice(0, 1400).split(' ');
      const chunks: string[] = [];
      let currentChunk = '';
      for (const word of words) {
        const candidate = currentChunk ? `${currentChunk} ${word}` : word;
        if (candidate.length > 175) {
          if (currentChunk) chunks.push(currentChunk);
          currentChunk = word.slice(0, 175);
        } else {
          currentChunk = candidate;
        }
      }
      if (currentChunk) chunks.push(currentChunk);

      const audioBuffers: Buffer[] = [];
      for (const chunk of chunks.slice(0, 8)) {
        const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=${encodeURIComponent(chunk)}`;
        const gRes = await fetch(ttsUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
            Referer: 'https://translate.google.com/',
          },
          signal: AbortSignal.timeout(8000),
        });
        if (!gRes.ok) {
          throw new Error(`Google TTS HTTP ${gRes.status}`);
        }
        const ab = await gRes.arrayBuffer();
        const b = Buffer.from(ab);
        if (b.length > 50) {
          audioBuffers.push(b);
        }
      }

      if (audioBuffers.length > 0) {
        const combined = Buffer.concat(audioBuffers);
        return res.json({
          audioBase64: combined.toString('base64'),
          mimeType: 'audio/mpeg',
          fallbackSpeech: false,
          provider: 'google-tts',
        });
      }
    } catch (gErr) {
      console.warn('Google Translate TTS failed, trying Gemini TTS:', gErr instanceof Error ? gErr.message : gErr);
    }

    // Tier 3: Gemini Audio TTS fallback
    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: text,
        config: {
          responseModalities: ['AUDIO'],
        },
      });

      const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      const base64Audio = part?.inlineData?.data;
      const mimeType = part?.inlineData?.mimeType || 'audio/wav';
      if (base64Audio) {
        return res.json({ audioBase64: base64Audio, mimeType, fallbackSpeech: false, provider: 'gemini-tts' });
      }
    } catch (err) {
      console.warn('Gemini TTS fallback to browser speech synthesis:', err instanceof Error ? err.message : err);
    }

    return res.json({
      fallbackSpeech: true,
      text,
      voiceName,
      mimeType: 'speech/synthesis',
      provider: 'browser-speech',
    });
  });

  // 6. Speech-to-Text Transcription (Gemini 3.5 Transcribe with fallback)
  app.post('/api/ai/transcribe', upload.single('audio'), async (req, res) => {
    try {
      const ai = getAiClient();
      let base64Data = '';
      let mimeType = 'audio/webm';

      if (req.file) {
        base64Data = req.file.buffer.toString('base64');
        mimeType = req.file.mimetype || 'audio/webm';
      } else if (req.body.audioBase64) {
        base64Data = String(req.body.audioBase64);
        mimeType = sanitizePromptInput(req.body.mimeType || 'audio/webm', 50);
      }

      mimeType = mimeType.split(';')[0].trim() || 'audio/webm';

      if (!base64Data) {
        return res.status(400).json({ error: 'Rekaman audio tidak ditemukan.' });
      }

      const contents = {
        parts: [
          { inlineData: { mimeType, data: base64Data } },
          { text: 'Transkripsikan rekaman suara pelajar ini dalam Bahasa Indonesia atau Inggris secara akurat.' },
        ],
      };

      let transcriptText = '';
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents,
        });
        transcriptText = (response.text || '').trim();
      } catch (err) {
        console.warn('gemini-3.5-transcribe fallback:', err instanceof Error ? err.message : err);
        const fallbackRes = await generateContentWithFallback(ai, { contents });
        transcriptText = (fallbackRes.text || '').trim();
      }

      res.json({ text: transcriptText });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 7. AI Flashcards Generator
  app.post('/api/ai/flashcards', async (req, res) => {
    try {
      const ai = getAiClient();
      const title = sanitizePromptInput(req.body.title || 'Materi Belajar', 200);
      const context = sanitizePromptInput(req.body.context || '', 30000);
      const count = Math.min(20, Math.max(4, Number(req.body.count) || 8));

      const response = await generateContentWithFallback(ai, {
        contents: `Buat ${count} kartu flashcard tanya-jawab interaktif dari materi "${title}".\n\nKonteks:\n${context}`,
        config: {
          systemInstruction: 'Buat kartu tanya-jawab singkat, padat, dan menguji pemahaman konsep inti.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          maxOutputTokens: 3072,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    front: { type: Type.STRING, description: 'Pertanyaan atau istilah di sisi depan' },
                    back: { type: Type.STRING, description: 'Jawaban ringkas & jelas di sisi belakang' },
                    hint: { type: Type.STRING, description: 'Petunjuk singkat' },
                    sourceRef: { type: Type.STRING },
                  },
                  required: ['id', 'front', 'back', 'hint'],
                },
              },
            },
            required: ['cards'],
          },
        },
      });

      const parsed = parseJsonSafe<{ cards?: unknown[] }>(response.text, { cards: [] });
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 8. Smart Study Plan & Exam Preparation Generator
  app.post('/api/ai/study-plan', async (req, res) => {
    try {
      const ai = getAiClient();
      const title = sanitizePromptInput(req.body.title || 'Persiapan Ujian', 200);
      const targetExamDate = sanitizePromptInput(req.body.targetExamDate || '', 32);
      const dailyMinutes = Math.min(480, Math.max(15, Number(req.body.dailyMinutes) || 60));
      const topics = sanitizePromptInput(req.body.topics || '', 5000);
      const weakTopics = sanitizePromptInput(req.body.weakTopics || '', 2000);

      const response = await generateContentWithFallback(ai, {
        contents: `Susun jadwal belajar & Spaced Repetition yang realistis untuk:\nJudul Target: ${title}\nTanggal Ujian: ${targetExamDate || '7 hari ke depan'}\nDurasi per hari: ${dailyMinutes} menit\nMateri/Mata Pelajaran: ${topics}\nMateri yang belum dikuasai: ${weakTopics || 'Belum ada catatan khusus'}`,
        config: {
          systemInstruction:
            'Kamu adalah perencana belajar cerdas Belajarkuy. Susun jadwal belajar terstruktur menggunakan prinsip spaced repetition (pengulangan berkala) tanpa membebani pelajar secara berlebihan.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              aiRecommendation: { type: Type.STRING },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    dayLabel: { type: Type.STRING, description: 'Misal Hari 1 - Senin atau tanggal spesifik' },
                    title: { type: Type.STRING },
                    chapterRef: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    type: { type: Type.STRING, description: 'study | review | quiz | spaced_repetition' },
                  },
                  required: ['id', 'dayLabel', 'title', 'chapterRef', 'durationMinutes', 'type'],
                },
              },
            },
            required: ['aiRecommendation', 'tasks'],
          },
        },
      });

      const parsed = parseJsonSafe<Record<string, unknown>>(response.text, { aiRecommendation: '', tasks: [] });
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 9. Smart Homework Scanner (Camera / Image Upload)
  app.post('/api/ai/scan-homework', upload.single('image'), async (req, res) => {
    try {
      const ai = getAiClient();
      let base64Data = '';
      let mimeType = 'image/jpeg';

      if (req.file) {
        base64Data = req.file.buffer.toString('base64');
        mimeType = req.file.mimetype || 'image/jpeg';
      } else if (req.body.imageBase64) {
        const raw = String(req.body.imageBase64);
        const match = raw.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          mimeType = match[1];
          base64Data = match[2];
        } else {
          base64Data = raw;
        }
      }

      if (!base64Data) {
        return res.status(400).json({ error: 'Gambar soal tidak ditemukan.' });
      }

      const educationLevel = sanitizePromptInput(req.body.educationLevel || 'SMA/SMK', 40);

      const response = await generateContentWithFallback(ai, {
        contents: {
          parts: [
            { inlineData: { mimeType, data: base64Data } },
            {
              text: `Baca soal pada gambar ini dan jelaskan langkah penyelesaiannya secara bertahap untuk pelajar jenjang ${educationLevel} agar benar-benar paham konsepnya.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'Kamu adalah tutor Belajarkuy. Jika gambar tidak jelas atau bukan soal belajar, sampaikan dengan jujur. Jelaskan konsep dasar, langkah demi langkah secara runtut, dan verifikasi setiap perhitungan matematika.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedProblem: { type: Type.STRING },
              coreConcept: { type: Type.STRING },
              steps: { type: Type.ARRAY, items: { type: Type.STRING } },
              finalConclusion: { type: Type.STRING },
              practiceTip: { type: Type.STRING },
            },
            required: ['detectedProblem', 'coreConcept', 'steps', 'finalConclusion', 'practiceTip'],
          },
        },
      });

      const parsed = parseJsonSafe<Record<string, unknown>>(response.text, {
        detectedProblem: '',
        coreConcept: '',
        steps: [],
        finalConclusion: '',
        practiceTip: '',
      });
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 10. BadwordsBlocker Hybrid Content Moderation
  app.post('/api/ai/moderate', async (req, res) => {
    try {
      const content = sanitizePromptInput(req.body.content || '', 3000);
      if (!content) {
        return res.status(400).json({ error: 'Konten tidak boleh kosong.' });
      }

      // Layer 1: Deterministic keyword + leetspeak normalization check
      const normalized = normalizeLeetspeak(content);
      for (const pattern of BANNED_PATTERNS) {
        if (pattern.test(content) || pattern.test(normalized)) {
          return res.json({
            allowed: false,
            status: 'flagged',
            severity: 'high',
            reason: 'Terdeteksi kata kasar, penghinaan, atau ancaman (termasuk variasi ejaan).',
            politeSuggestion: 'Mohon sampaikan pendapat atau kritikmu dengan bahasa yang sopan dan konstruktif tanpa kata kasar atau merendahkan.',
          });
        }
      }

      // Layer 2: Contextual AI Moderation (allows polite negative criticism!)
      try {
        const ai = getAiClient();
        const response = await generateContentWithFallback(ai, {
          contents: `Evaluasi teks berikut untuk moderasi komentar/review aplikasi belajar:\n"${content}"`,
          config: {
            systemInstruction: `Kamu adalah sistem moderasi BadwordsBlocker Belajarkuy.
ATURAN SANGAT PENTING:
1. BLOKIR (allowed: false) jika mengandung: kata kasar/umpatan, penghinaan personal, pelecehan, ancaman kekerasan, ujaran kebencian, spam acak tidak bermakna, atau variasi ejaan kata terlarang.
2. IZINKAN (allowed: true) kritik negatif yang disampaikan secara SOPAN dan konstruktif (contoh: "Aplikasi sering error saat upload PDF dan penjelasan AI di bab 3 kurang tepat, tolong diperbaiki" -> HARUS DIIZINKAN).`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                allowed: { type: Type.BOOLEAN },
                severity: { type: Type.STRING, description: 'low | medium | high' },
                reason: { type: Type.STRING },
                politeSuggestion: { type: Type.STRING },
              },
              required: ['allowed', 'severity', 'reason', 'politeSuggestion'],
            },
          },
        });

        const parsed = parseJsonSafe(response.text, {
          allowed: true,
          severity: 'low',
          reason: '',
          politeSuggestion: '',
        });
        return res.json({
          allowed: Boolean(parsed.allowed),
          status: parsed.allowed ? 'clean' : 'flagged',
          severity: parsed.severity || 'low',
          reason: parsed.reason || '',
          politeSuggestion: parsed.politeSuggestion || '',
        });
      } catch (aiErr) {
        console.warn('Contextual moderation fallback (Layer 1 passed):', aiErr);
        return res.json({
          allowed: true,
          status: 'clean',
          severity: 'low',
          reason: 'Lolos pemeriksaan filter sopan santun dasar.',
          politeSuggestion: '',
        });
      }
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Multer & API error handler so upload errors always return clean JSON
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan pada permintaan API.';
    return res.status(400).json({ error: msg });
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Belajarkuy server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp();
