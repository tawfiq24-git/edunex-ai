export type UserRole = 'student' | 'admin';

export type AppView =
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'admin'
  | 'admission'
  | 'students'
  | 'performance'
  | 'resume'
  | 'career'
  | 'learning'
  | 'interview'
  | 'profile';

export interface UserDoc {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  photoUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  lastActiveAt?: unknown;
}

export interface StudentProfile {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  institution: string;
  program: string;
  semester: string;
  graduationYear: number;
  gpa: number;
  skills: string[];
  certifications: string[];
  interests: string[];
  enrolledCourses: string[];
  careerGoal?: string;
  studyHoursPerWeek?: number;
  bio?: string;
  status: 'active' | 'inactive' | 'graduated';
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubjectMetric {
  name: string;
  internalMarks: number;
  assignmentScore: number;
  attendancePct: number;
  previousScore: number;
  predictedScore: number;
}

export interface AcademicRecord {
  id: string;
  userId: string;
  studentProfileId: string;
  semesterLabel: string;
  overallAttendance: number;
  previousGpa: number;
  predictedScore: number;
  predictedGradeBand?: string;
  subjects: SubjectMetric[];
  strongSubjects?: string[];
  weakSubjects?: string[];
  improvementSuggestions?: string[];
  assumptions?: string;
  limitations?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  studentProfileId: string;
  courseCode: string;
  courseName: string;
  attendedClasses: number;
  totalClasses: number;
  percentage: number;
  term: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResumeAnalysisDoc {
  id: string;
  userId: string;
  fileName: string;
  targetRole?: string;
  hasJobDescription?: boolean;
  overallScore: number;
  scoringExplanation: string;
  skillMatchPercentage?: number;
  technicalSkills: string[];
  nonTechnicalSkills: string[];
  missingInformation?: string[];
  missingKeywords?: string[];
  matchingSkills?: string[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  educationFeedback?: string;
  experienceFeedback?: string;
  createdAt?: unknown;
}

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

export interface CareerRecommendationDoc {
  id: string;
  userId: string;
  education: string;
  interests: string[];
  technicalSkills: string[];
  softSkills: string[];
  preferredDomains: string[];
  recommendations: CareerOption[];
  createdAt?: unknown;
}

export interface LearningResource {
  title: string;
  type: string;
  url: string;
}

export interface LearningTopic {
  key: string;
  title: string;
  timeframe: string;
  description: string;
  resources: LearningResource[];
}

export interface LearningProject {
  title: string;
  summary: string;
  deliverables: string[];
}

export interface LearningStage {
  stageName: string;
  level: string;
  durationLabel: string;
  topics: LearningTopic[];
  projects: LearningProject[];
}

export interface LearningRoadmapDoc {
  id: string;
  userId: string;
  targetCareer: string;
  currentLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  weeklyHours: number;
  cadence: 'weekly' | 'monthly';
  requiredSkills: string[];
  stages: LearningStage[];
  totalTopics: number;
  completedTopicKeys: string[];
  progressPercentage: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InterviewExchange {
  question: string;
  focusArea: string;
  interviewerNote?: string;
  userAnswer?: string;
  score?: number;
  feedback?: string;
  strengths?: string[];
  improvements?: string[];
  modelAnswer?: string;
}

export interface InterviewSessionDoc {
  id: string;
  userId: string;
  jobRole: string;
  experienceLevel: 'Entry / Intern' | 'Junior (1-2 yrs)' | 'Mid-Level (3-5 yrs)' | 'Senior (5+ yrs)';
  category: 'Technical' | 'HR' | 'Behavioral' | 'Programming';
  status: 'active' | 'completed';
  currentQuestionIndex: number;
  totalQuestions: number;
  averageScore: number;
  exchanges: InterviewExchange[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdmissionMessage {
  role: 'user' | 'assistant';
  content: string;
  eligibilitySummary?: string;
  admissionProcessSteps?: string[];
  requiredDocuments?: string[];
  suggestedPrograms?: string[];
  guidanceDisclaimer?: string;
  timestamp: string;
}

export interface AdmissionConversationDoc {
  id: string;
  userId: string;
  title: string;
  academicQualification: string;
  targetDegree: string;
  preferredField?: string;
  messages: AdmissionMessage[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourseDoc {
  id: string;
  title: string;
  code: string;
  domain: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  instructor: string;
  credits: number;
  description: string;
  resourceUrl?: string;
  isActive: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationDoc {
  id: string;
  userId: string;
  title: string;
  message: string;
  module: string;
  read: boolean;
  createdAt?: unknown;
}

export const ADMIN_BOOTSTRAP_EMAIL = 'tawfiqmohammed335@gmail.com';
