import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Compass,
  FileText,
  GraduationCap,
  LineChart,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import type { AppView } from '../types';

interface LandingPageProps {
  isAuthenticated: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNavigate: (view: AppView) => void;
}

const MODULES = [
  {
    num: '01',
    title: 'AI Admission Assistant',
    description:
      'Conversational guidance on eligibility criteria, admission workflows, required documents, and degree pathways with transparent separation between general guidance and verified institutional rules.',
    icon: GraduationCap,
  },
  {
    num: '02',
    title: 'Smart Student Management',
    description:
      'Centralized academic profiles, course enrollments, certifications, attendance tracking, and role-based records accessible to students and academic administrators.',
    icon: Users,
  },
  {
    num: '03',
    title: 'Performance Prediction',
    description:
      'Transparent weighted projections combining internal marks, assignments, attendance, and prior GPA to highlight strong and at-risk subjects early.',
    icon: LineChart,
  },
  {
    num: '04',
    title: 'AI Resume Analyzer',
    description:
      'Upload PDF or DOCX resumes for skill extraction, ATS readiness scoring with full breakdown, target job description keyword matching, and downloadable reports.',
    icon: FileText,
  },
  {
    num: '05',
    title: 'Career Recommendation Engine',
    description:
      'Matches technical skills, soft skills, academic background, and domain preferences to ranked career tracks with compatibility explanations and certifications.',
    icon: Compass,
  },
  {
    num: '06',
    title: 'Personalized Learning Path',
    description:
      'Adapts to your current level and weekly study hours to build beginner, intermediate, and advanced roadmaps with curated resources and hands-on projects.',
    icon: BookOpen,
  },
  {
    num: '07',
    title: 'AI Interview Preparation',
    description:
      'Interactive one-question-at-a-time mock interviews across Technical, HR, Behavioral, and Programming categories with rubric feedback and model answers.',
    icon: MessageSquare,
  },
];

export function LandingPage({
  isAuthenticated,
  darkMode,
  onToggleDarkMode,
  onNavigate,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            EduNex AI
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#modules"
              className="hover:text-blue-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#workflow"
              className="hover:text-blue-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#security"
              className="hover:text-blue-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'login')}
              className="hover:text-blue-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Dashboard' : 'Sign In'}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Open Workspace' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section className="max-w-[1280px] mx-auto px-6 pt-14 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <p className="text-sm font-medium text-cyan-700 dark:text-cyan-400 mb-4">
                  EduNex AI · Education & Career Intelligence
                </p>
                <h1 className="font-display font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.1] text-balance mb-6">
                  From university admissions to career readiness in one unified platform.
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
                  EduNex AI connects admission guidance, student academic tracking, transparent performance
                  forecasting, resume auditing, career matching, adaptive learning roadmaps, and mock interviews in a
                  single workspace for students and institutions.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'login')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
                >
                  {isAuthenticated ? 'Go to Student Dashboard' : 'Launch Student Portal'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  Student Registration
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                <img
                  src="/src/assets/images/hero_career_platform_1797157945882.jpg"
                  alt="Modern university innovation studio and student career intelligence hub"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-column metric strip below hero */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-b border-slate-200 dark:border-slate-800 py-6">
            <div>
              <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                07 Modules
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Admission, Academics, Resume, Career, Learning & Interviews
              </div>
            </div>
            <div>
              <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                PDF & DOCX
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Server-side text extraction and ATS job-match scoring
              </div>
            </div>
            <div>
              <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                Gemini AI
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Structured JSON reasoning routed securely on the server
              </div>
            </div>
            <div>
              <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
                Student & Admin
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Role-based dashboards backed by Cloud Firestore rules
              </div>
            </div>
          </div>
        </section>

        {/* 7 Modules Grid */}
        <section id="modules" className="max-w-[1280px] mx-auto px-6 py-14">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Seven connected intelligence modules
            </h2>
            <p className="text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              Every module reads and persists structured student data so insights from your academics, resume, and
              career goals reinforce one another.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              const isWide = idx === 0;
              return (
                <div
                  key={mod.num}
                  className={`${
                    isWide ? 'md:col-span-2 lg:col-span-2' : ''
                  } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="font-mono text-xs font-medium text-cyan-700 dark:text-cyan-400 tabular-nums">
                        {mod.num} · Core Module
                      </span>
                      <Icon className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
                      {mod.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{mod.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Mechanism-to-Outcome & Security Section */}
        <section id="workflow" className="bg-white dark:bg-slate-900 border-t border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-[1280px] mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-4">
                Built for academic transparency and real-world career readiness
              </h2>
              <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  <strong className="text-slate-900 dark:text-white">Honest Academic Predictions:</strong> Performance
                  forecasts display exact weighting across internal assessments, assignments, attendance, and past GPA—with
                  explicit assumptions and limitations.
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-white">Verified Guidance Boundaries:</strong> The Admission
                  Assistant clearly separates general degree eligibility guidance from institutional cutoffs and deadlines
                  you should verify directly.
                </p>
                <p id="security" className="flex items-start gap-2 pt-2">
                  <ShieldCheck className="w-5 h-5 text-blue-700 dark:text-cyan-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900 dark:text-white">Zero-Trust Data Isolation:</strong> Every student
                    profile, resume report, and interview evaluation is strictly scoped to its authenticated owner or
                    verified institutional administrator.
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[4/3]">
                <img
                  src="/src/assets/images/module_admission_campus_1797157945536.jpg"
                  alt="University admissions campus atrium"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[4/3]">
                <img
                  src="/src/assets/images/module_interview_studio_1797157945627.jpg"
                  alt="Modern technical interview preparation room"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-[1280px] mx-auto px-6 py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Ready to map your academic and career trajectory?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Sign in with Google to access your personalized EduNex AI dashboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'login')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Briefcase className="w-4 h-4" />
            {isAuthenticated ? 'Return to Dashboard' : 'Sign In to EduNex AI'}
          </button>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-[1280px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>EduNex AI · Education & Career Intelligence Platform</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-slate-900 dark:hover:text-white">
              Login
            </button>
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-slate-900 dark:hover:text-white">
              Student Registration
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
