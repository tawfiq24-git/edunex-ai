import path from 'path';
import fs from 'fs';
import express from 'express';
import dotenv from 'dotenv';
import multer from 'multer';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { requireFirebaseAuth } from './server/authMiddleware.ts';
import type { AuthenticatedRequest } from './server/authMiddleware.ts';
import {
  evaluateInterviewAnswer,
  formatGeminiError,
  generateInterviewQuestion,
  runAdmissionAssistant,
  runCareerRecommendation,
  runLearningPathGenerator,
  runPerformancePrediction,
  runResumeAnalysis,
} from './server/gemini.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

app.get('/api/health', (_req, res) => {
  const key = process.env.GEMINI_API_KEY?.trim();
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(key && key !== 'MY_GEMINI_API_KEY'),
  });
});

// Module 1: AI Admission Assistant
app.post('/api/ai/admission', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { academicQualification, targetDegree, preferredField, question, history } = req.body ?? {};
    if (
      typeof academicQualification !== 'string' ||
      !academicQualification.trim() ||
      typeof targetDegree !== 'string' ||
      !targetDegree.trim() ||
      typeof question !== 'string' ||
      !question.trim()
    ) {
      res.status(400).json({ error: 'Academic qualification, target degree, and question are required.' });
      return;
    }

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (h): h is { role: 'user' | 'assistant'; content: string } =>
              typeof h === 'object' &&
              h !== null &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.content === 'string'
          )
          .slice(-8)
      : [];

    const result = await runAdmissionAssistant({
      academicQualification: academicQualification.trim().slice(0, 240),
      targetDegree: targetDegree.trim().slice(0, 120),
      preferredField: typeof preferredField === 'string' ? preferredField.trim().slice(0, 120) : '',
      question: question.trim().slice(0, 1200),
      history: safeHistory,
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Module 3: Student Performance Prediction
app.post('/api/ai/performance', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { semesterLabel, previousGpa, overallAttendance, subjects } = req.body ?? {};
    if (typeof semesterLabel !== 'string' || !semesterLabel.trim() || !Array.isArray(subjects) || subjects.length === 0) {
      res.status(400).json({ error: 'Semester label and at least one subject are required.' });
      return;
    }

    const sanitizedSubjects = subjects.slice(0, 12).map((s) => ({
      name: String(s?.name ?? 'Subject').trim().slice(0, 80),
      internalMarks: Math.min(100, Math.max(0, Number(s?.internalMarks ?? 0))),
      assignmentScore: Math.min(100, Math.max(0, Number(s?.assignmentScore ?? 0))),
      attendancePct: Math.min(100, Math.max(0, Number(s?.attendancePct ?? 0))),
      previousScore: Math.min(100, Math.max(0, Number(s?.previousScore ?? 0))),
    }));

    const result = await runPerformancePrediction({
      semesterLabel: semesterLabel.trim().slice(0, 60),
      previousGpa: Math.min(10, Math.max(0, Number(previousGpa ?? 0))),
      overallAttendance: Math.min(100, Math.max(0, Number(overallAttendance ?? 0))),
      subjects: sanitizedSubjects,
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Module 4: AI Resume Analyzer (PDF / DOCX / Plain Text)
app.post('/api/ai/resume', requireFirebaseAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    let extractedText = typeof req.body?.resumeText === 'string' ? req.body.resumeText.trim() : '';
    let fileName = typeof req.body?.fileName === 'string' && req.body.fileName.trim() ? req.body.fileName.trim() : 'Pasted Resume';

    if (req.file) {
      fileName = req.file.originalname || 'Uploaded Resume';
      const lower = fileName.toLowerCase();
      const mime = req.file.mimetype || '';

      if (lower.endsWith('.pdf') || mime === 'application/pdf') {
        const parser = new PDFParse({ data: req.file.buffer });
        try {
          const parsed = await parser.getText();
          extractedText = (parsed.text ?? '').trim();
        } finally {
          await parser.destroy().catch(() => undefined);
        }
      } else if (
        lower.endsWith('.docx') ||
        mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        const parsed = await mammoth.extractRawText({ buffer: req.file.buffer });
        extractedText = (parsed.value ?? '').trim();
      } else if (lower.endsWith('.txt') || mime === 'text/plain') {
        extractedText = req.file.buffer.toString('utf-8').trim();
      } else {
        res.status(400).json({ error: 'Unsupported file format. Please upload a PDF, DOCX, or TXT resume.' });
        return;
      }
    }

    if (!extractedText || extractedText.length < 40) {
      res.status(400).json({
        error:
          'Could not extract enough readable text from this resume. If it is a scanned image PDF, please paste the resume text or upload a text-based PDF/DOCX.',
      });
      return;
    }

    const targetRole = typeof req.body?.targetRole === 'string' ? req.body.targetRole.trim().slice(0, 120) : '';
    const jobDescription =
      typeof req.body?.jobDescription === 'string' ? req.body.jobDescription.trim().slice(0, 6000) : '';

    const analysis = await runResumeAnalysis({
      resumeText: extractedText,
      targetRole,
      jobDescription,
    });

    res.json({
      fileName: fileName.slice(0, 180),
      extractedPreview: extractedText.slice(0, 2000),
      analysis,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Module 5: Career Recommendation Engine
app.post('/api/ai/career', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { education, interests, technicalSkills, softSkills, preferredDomains } = req.body ?? {};
    if (typeof education !== 'string' || !education.trim()) {
      res.status(400).json({ error: 'Educational qualification is required.' });
      return;
    }

    const toArray = (v: unknown, max: number) =>
      Array.isArray(v)
        ? v
            .map((item) => String(item).trim())
            .filter(Boolean)
            .slice(0, max)
        : [];

    const result = await runCareerRecommendation({
      education: education.trim().slice(0, 180),
      interests: toArray(interests, 20),
      technicalSkills: toArray(technicalSkills, 30),
      softSkills: toArray(softSkills, 20),
      preferredDomains: toArray(preferredDomains, 12),
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Module 6: Personalized Learning Path Generator
app.post('/api/ai/learning-path', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { targetCareer, currentLevel, weeklyHours, cadence, existingSkills } = req.body ?? {};
    if (typeof targetCareer !== 'string' || !targetCareer.trim()) {
      res.status(400).json({ error: 'Target career or skill is required.' });
      return;
    }

    const level =
      currentLevel === 'Intermediate' || currentLevel === 'Advanced' ? currentLevel : 'Beginner';
    const hours = Math.min(80, Math.max(1, Math.round(Number(weeklyHours ?? 8))));
    const cadenceSafe = cadence === 'monthly' ? 'monthly' : 'weekly';
    const skills = Array.isArray(existingSkills)
      ? existingSkills.map((s) => String(s).trim()).filter(Boolean).slice(0, 25)
      : [];

    const result = await runLearningPathGenerator({
      targetCareer: targetCareer.trim().slice(0, 140),
      currentLevel: level,
      weeklyHours: hours,
      cadence: cadenceSafe,
      existingSkills: skills,
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Module 7: AI Interview Preparation Assistant
app.post('/api/ai/interview/question', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { jobRole, experienceLevel, category, previousQuestions, questionNumber, totalQuestions } = req.body ?? {};
    if (typeof jobRole !== 'string' || !jobRole.trim()) {
      res.status(400).json({ error: 'Job role is required.' });
      return;
    }

    const result = await generateInterviewQuestion({
      jobRole: jobRole.trim().slice(0, 120),
      experienceLevel: typeof experienceLevel === 'string' ? experienceLevel.slice(0, 40) : 'Entry / Intern',
      category: typeof category === 'string' ? category.slice(0, 30) : 'Technical',
      previousQuestions: Array.isArray(previousQuestions)
        ? previousQuestions.map((q) => String(q)).slice(0, 15)
        : [],
      questionNumber: Math.max(1, Number(questionNumber ?? 1)),
      totalQuestions: Math.min(10, Math.max(1, Number(totalQuestions ?? 5))),
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/interview/evaluate', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { jobRole, experienceLevel, category, question, userAnswer } = req.body ?? {};
    if (
      typeof jobRole !== 'string' ||
      !jobRole.trim() ||
      typeof question !== 'string' ||
      !question.trim() ||
      typeof userAnswer !== 'string' ||
      !userAnswer.trim()
    ) {
      res.status(400).json({ error: 'Job role, question, and your answer are required.' });
      return;
    }

    const result = await evaluateInterviewAnswer({
      jobRole: jobRole.trim().slice(0, 120),
      experienceLevel: typeof experienceLevel === 'string' ? experienceLevel.slice(0, 40) : 'Entry / Intern',
      category: typeof category === 'string' ? category.slice(0, 30) : 'Technical',
      question: question.trim().slice(0, 1000),
      userAnswer: userAnswer.trim().slice(0, 5000),
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduNex AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
