import { GoogleGenAI, Type } from '@google/genai';
import type { GenerateContentResponse } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'Gemini AI service is not configured. Please add GEMINI_API_KEY in Settings > Secrets.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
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

async function withRetry<T>(operation: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : undefined;
      const isRetryable = status === 429 || (status !== undefined && status >= 500);
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 400 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  if (err instanceof Error && 'statusCode' in err && typeof (err as { statusCode?: number }).statusCode === 'number') {
    return {
      status: (err as { statusCode: number }).statusCode,
      message: err.message,
    };
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 502,
      message: 'AI service credential is invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'AI request rate limit reached. Please wait a moment and try again.',
    };
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return {
      status: 502,
      message: 'Configured AI model is temporarily unavailable. Please retry shortly.',
    };
  }
  return {
    status: 500,
    message: 'AI processing failed. Please try again.',
  };
}

function parseJsonResponse<T>(response: GenerateContentResponse): T {
  const raw = (response.text ?? '').trim();
  if (!raw) {
    throw new Error('AI returned an empty response.');
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error('AI returned malformed structured output. Please retry.');
  }
}

// 1. MODULE 1: AI ADMISSION ASSISTANT
export interface AdmissionAssistantResult {
  reply: string;
  eligibilitySummary: string;
  admissionProcessSteps: string[];
  requiredDocuments: string[];
  suggestedPrograms: string[];
  guidanceDisclaimer: string;
}

export async function runAdmissionAssistant(input: {
  academicQualification: string;
  targetDegree: string;
  preferredField: string;
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<AdmissionAssistantResult> {
  const ai = getGeminiClient();

  const historyText = input.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Advisor'}: ${m.content}`)
    .join('\n');

  const prompt = `Student Profile:
- Academic Qualification: ${input.academicQualification}
- Target Degree: ${input.targetDegree}
- Preferred Field / Region: ${input.preferredField || 'General / Open'}

Recent Conversation:
${historyText || 'New consultation'}

Current Student Question:
${input.question}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an experienced academic admission guidance counselor for EduNex AI. ' +
          'Answer admission questions accurately and helpfully. ' +
          'CRITICAL POLICY: Do NOT invent or fabricate specific official admission cutoffs, exact entrance exam rank thresholds, exact tuition fees, or fixed institutional application deadlines. ' +
          'Clearly distinguish general admission guidance from official institutional criteria that the student must verify on the university portal.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Direct, helpful conversational answer to the student question.',
            },
            eligibilitySummary: {
              type: Type.STRING,
              description: 'General eligibility guidance based on the student academic qualification.',
            },
            admissionProcessSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Typical 4 to 6 step admission procedure.',
            },
            requiredDocuments: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Standard required documents list.',
            },
            suggestedPrograms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Relevant degree programs or institutional tracks to explore.',
            },
            guidanceDisclaimer: {
              type: Type.STRING,
              description:
                'Explicit note distinguishing general guidance from verified official institutional cutoffs/deadlines.',
            },
          },
          required: [
            'reply',
            'eligibilitySummary',
            'admissionProcessSteps',
            'requiredDocuments',
            'suggestedPrograms',
            'guidanceDisclaimer',
          ],
        },
      },
    })
  );

  return parseJsonResponse<AdmissionAssistantResult>(response);
}

// 2. MODULE 3: STUDENT PERFORMANCE PREDICTION
export interface SubjectInput {
  name: string;
  internalMarks: number;
  assignmentScore: number;
  attendancePct: number;
  previousScore: number;
}

export interface PerformancePredictionResult {
  predictedScore: number;
  predictedGradeBand: string;
  subjects: Array<{
    name: string;
    internalMarks: number;
    assignmentScore: number;
    attendancePct: number;
    previousScore: number;
    predictedScore: number;
  }>;
  strongSubjects: string[];
  weakSubjects: string[];
  improvementSuggestions: string[];
  assumptions: string;
  limitations: string;
}

export async function runPerformancePrediction(input: {
  semesterLabel: string;
  previousGpa: number;
  overallAttendance: number;
  subjects: SubjectInput[];
}): Promise<PerformancePredictionResult> {
  const ai = getGeminiClient();

  const prompt = `Analyze this student's academic metrics for ${input.semesterLabel}:
- Previous Semester GPA (10-point scale): ${input.previousGpa}
- Overall Attendance (%): ${input.overallAttendance}
- Subject Breakdown (each score is out of 100):
${input.subjects
  .map(
    (s) =>
      `  * ${s.name}: Internal=${s.internalMarks}/100, Assignments=${s.assignmentScore}/100, Attendance=${s.attendancePct}%, Previous=${s.previousScore}/100`
  )
  .join('\n')}

Compute a transparent, weighted academic projection for each subject and overall predicted percentage (0-100), identify strong and weak subjects, provide concrete personalized study suggestions, and explicitly document the assumptions and limitations of the estimate.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an educational analytics advisor. Use a transparent, logical weighting (e.g., internal assessments 40%, assignments 25%, previous score momentum 25%, attendance factor 10%) so the student understands how estimates are derived. Never claim estimates are guaranteed final exam results.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            predictedScore: { type: Type.NUMBER, description: 'Overall estimated score 0-100.' },
            predictedGradeBand: { type: Type.STRING, description: 'Estimated grade band e.g. A (Distinction).' },
            subjects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  internalMarks: { type: Type.NUMBER },
                  assignmentScore: { type: Type.NUMBER },
                  attendancePct: { type: Type.NUMBER },
                  previousScore: { type: Type.NUMBER },
                  predictedScore: { type: Type.NUMBER },
                },
                required: ['name', 'internalMarks', 'assignmentScore', 'attendancePct', 'previousScore', 'predictedScore'],
              },
            },
            strongSubjects: { type: Type.ARRAY, items: { type: Type.STRING } },
            weakSubjects: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            assumptions: { type: Type.STRING, description: 'Transparent explanation of weighting and assumptions.' },
            limitations: { type: Type.STRING, description: 'Clear explanation that estimates are not guarantees.' },
          },
          required: [
            'predictedScore',
            'predictedGradeBand',
            'subjects',
            'strongSubjects',
            'weakSubjects',
            'improvementSuggestions',
            'assumptions',
            'limitations',
          ],
        },
      },
    })
  );

  return parseJsonResponse<PerformancePredictionResult>(response);
}

// 3. MODULE 4: AI RESUME ANALYZER
export interface ResumeAnalysisResult {
  overallScore: number;
  scoringExplanation: string;
  technicalSkills: string[];
  nonTechnicalSkills: string[];
  missingInformation: string[];
  educationFeedback: string;
  experienceFeedback: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  skillMatchPercentage: number;
  matchingSkills: string[];
  missingKeywords: string[];
}

export async function runResumeAnalysis(input: {
  resumeText: string;
  targetRole?: string;
  jobDescription?: string;
}): Promise<ResumeAnalysisResult> {
  const ai = getGeminiClient();
  const hasJD = Boolean(input.jobDescription && input.jobDescription.trim().length > 20);

  const prompt = `Analyze the following resume text carefully.
Target Role: ${input.targetRole || 'Not specified'}
${hasJD ? `\nTarget Job Description:\n${input.jobDescription}\n` : '\nNo target job description was provided.\n'}
Resume Content:
"""
${input.resumeText.slice(0, 18000)}
"""`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an expert technical recruiter and ATS resume reviewer. ' +
          'Provide an honest, evidence-based resume audit grounded strictly in the provided text. ' +
          'Explain clearly how the overallScore (0-100) was calculated across formatting/clarity, impact metrics, skills depth, and education/experience completeness. ' +
          'If a Job Description is provided, compute skillMatchPercentage (0-100), matchingSkills, and missingKeywords against that JD; otherwise set skillMatchPercentage to 0 and list core skills expected for the target role in missingKeywords if applicable.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.NUMBER },
            scoringExplanation: { type: Type.STRING },
            technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            nonTechnicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
            educationFeedback: { type: Type.STRING },
            experienceFeedback: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            skillMatchPercentage: { type: Type.NUMBER },
            matchingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'overallScore',
            'scoringExplanation',
            'technicalSkills',
            'nonTechnicalSkills',
            'missingInformation',
            'educationFeedback',
            'experienceFeedback',
            'strengths',
            'weaknesses',
            'recommendations',
            'skillMatchPercentage',
            'matchingSkills',
            'missingKeywords',
          ],
        },
      },
    })
  );

  return parseJsonResponse<ResumeAnalysisResult>(response);
}

// 4. MODULE 5: CAREER RECOMMENDATION ENGINE
export interface CareerOption {
  title: string;
  domain: string;
  compatibilityScore: number;
  compatibilityExplanation: string;
  whyRecommended: string;
  requiredSkills: string[];
  jobRoles: string[];
  certifications: string[];
}

export async function runCareerRecommendation(input: {
  education: string;
  interests: string[];
  technicalSkills: string[];
  softSkills: string[];
  preferredDomains: string[];
}): Promise<{ recommendations: CareerOption[] }> {
  const ai = getGeminiClient();

  const prompt = `Student Profile:
- Education: ${input.education}
- Interests: ${input.interests.join(', ')}
- Technical Skills: ${input.technicalSkills.join(', ')}
- Soft Skills: ${input.softSkills.join(', ')}
- Preferred Career Domains: ${input.preferredDomains.join(', ')}

Recommend 4 to 5 well-matched career paths with transparent compatibility scores (0-100), concrete explanations, required skills, job roles, and reputable certifications.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a senior career strategist. Analyze the student profile objectively, align with their preferred domains and skills, and provide realistic compatibility scores with clear reasoning.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  domain: { type: Type.STRING },
                  compatibilityScore: { type: Type.NUMBER },
                  compatibilityExplanation: { type: Type.STRING },
                  whyRecommended: { type: Type.STRING },
                  requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  jobRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
                  certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'title',
                  'domain',
                  'compatibilityScore',
                  'compatibilityExplanation',
                  'whyRecommended',
                  'requiredSkills',
                  'jobRoles',
                  'certifications',
                ],
              },
            },
          },
          required: ['recommendations'],
        },
      },
    })
  );

  return parseJsonResponse<{ recommendations: CareerOption[] }>(response);
}

// 5. MODULE 6: PERSONALIZED LEARNING PATH GENERATOR
export interface LearningRoadmapResult {
  requiredSkills: string[];
  stages: Array<{
    stageName: string;
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    durationLabel: string;
    topics: Array<{
      key: string;
      title: string;
      timeframe: string;
      description: string;
      resources: Array<{ title: string; type: string; url: string }>;
    }>;
    projects: Array<{
      title: string;
      summary: string;
      deliverables: string[];
    }>;
  }>;
}

export async function runLearningPathGenerator(input: {
  targetCareer: string;
  currentLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  weeklyHours: number;
  cadence: 'weekly' | 'monthly';
  existingSkills: string[];
}): Promise<LearningRoadmapResult> {
  const ai = getGeminiClient();

  const prompt = `Build a personalized learning roadmap:
- Target Career / Skill: ${input.targetCareer}
- Student Current Level: ${input.currentLevel}
- Available Study Time: ${input.weeklyHours} hours per week
- Roadmap Cadence: ${input.cadence}
- Existing Skills: ${input.existingSkills.join(', ') || 'None specified'}

Generate 3 structured stages (Beginner, Intermediate, Advanced) tailored to the student's starting level and weekly time budget. Each stage must have 3-4 actionable topics with unique short keys (e.g., "b1", "b2", "i1", "a1"), realistic timeframe labels (${input.cadence === 'weekly' ? 'Week 1-2' : 'Month 1'}), curated real learning resource links (official docs, MDN, freeCodeCamp, Coursera, roadmap.sh, etc.), and 1-2 practical hands-on projects with deliverables.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a curriculum architect. Design realistic, time-calibrated learning roadmaps with practical projects and reputable, real-world learning resource URLs (e.g. developer.mozilla.org, react.dev, docs.python.org, roadmap.sh, kaggle.com, cloud.google.com/learn).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            stages: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stageName: { type: Type.STRING },
                  level: { type: Type.STRING },
                  durationLabel: { type: Type.STRING },
                  topics: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        key: { type: Type.STRING },
                        title: { type: Type.STRING },
                        timeframe: { type: Type.STRING },
                        description: { type: Type.STRING },
                        resources: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              title: { type: Type.STRING },
                              type: { type: Type.STRING },
                              url: { type: Type.STRING },
                            },
                            required: ['title', 'type', 'url'],
                          },
                        },
                      },
                      required: ['key', 'title', 'timeframe', 'description', 'resources'],
                    },
                  },
                  projects: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['title', 'summary', 'deliverables'],
                    },
                  },
                },
                required: ['stageName', 'level', 'durationLabel', 'topics', 'projects'],
              },
            },
          },
          required: ['requiredSkills', 'stages'],
        },
      },
    })
  );

  return parseJsonResponse<LearningRoadmapResult>(response);
}

// 6. MODULE 7: AI INTERVIEW PREPARATION ASSISTANT
export async function generateInterviewQuestion(input: {
  jobRole: string;
  experienceLevel: string;
  category: string;
  previousQuestions: string[];
  questionNumber: number;
  totalQuestions: number;
}): Promise<{ question: string; focusArea: string; interviewerNote: string }> {
  const ai = getGeminiClient();

  const prompt = `Role: ${input.jobRole}
Experience Level: ${input.experienceLevel}
Interview Category: ${input.category}
Question ${input.questionNumber} of ${input.totalQuestions}.
Previously Asked Questions (do NOT repeat):
${input.previousQuestions.map((q, idx) => `${idx + 1}. ${q}`).join('\n') || 'None yet'}

Generate the next single realistic interview question tailored to this role, level, and category.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an experienced hiring interviewer. Ask one clear, realistic interview question at a time without giving away the answer.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            focusArea: { type: Type.STRING },
            interviewerNote: { type: Type.STRING },
          },
          required: ['question', 'focusArea', 'interviewerNote'],
        },
      },
    })
  );

  return parseJsonResponse<{ question: string; focusArea: string; interviewerNote: string }>(response);
}

export async function evaluateInterviewAnswer(input: {
  jobRole: string;
  experienceLevel: string;
  category: string;
  question: string;
  userAnswer: string;
}): Promise<{
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  modelAnswer: string;
}> {
  const ai = getGeminiClient();

  const prompt = `Evaluate this candidate's interview response:
- Job Role: ${input.jobRole}
- Experience Level: ${input.experienceLevel}
- Category: ${input.category}
- Question: ${input.question}
- Candidate Answer: ${input.userAnswer}

Score from 0 to 100, give constructive feedback, list strengths and improvement suggestions, and provide a concise model answer.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a fair, constructive technical & behavioral interview coach. Evaluate answers based on clarity, technical accuracy, structure (such as STAR for behavioral), and depth appropriate to the experience level.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            feedback: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
            modelAnswer: { type: Type.STRING },
          },
          required: ['score', 'feedback', 'strengths', 'improvements', 'modelAnswer'],
        },
      },
    })
  );

  return parseJsonResponse<{
    score: number;
    feedback: string;
    strengths: string[];
    improvements: string[];
    modelAnswer: string;
  }>(response);
}
