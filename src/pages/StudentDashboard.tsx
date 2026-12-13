import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileText,
  GraduationCap,
  LineChart,
  MessageSquare,
  Users,
} from 'lucide-react';
import { BarComparisonChart, ProgressBar, TrendLineChart } from '../components/Charts';
import type {
  AcademicRecord,
  AdmissionConversationDoc,
  AppView,
  CareerRecommendationDoc,
  InterviewSessionDoc,
  LearningRoadmapDoc,
  ResumeAnalysisDoc,
  StudentProfile,
  UserDoc,
} from '../types';

interface StudentDashboardProps {
  currentUser: UserDoc;
  studentProfile: StudentProfile | null;
  academicRecords: AcademicRecord[];
  resumeAnalyses: ResumeAnalysisDoc[];
  careerRecs: CareerRecommendationDoc[];
  roadmaps: LearningRoadmapDoc[];
  interviewSessions: InterviewSessionDoc[];
  admissionChats: AdmissionConversationDoc[];
  onNavigate: (view: AppView) => void;
}

export function StudentDashboard({
  currentUser,
  studentProfile,
  academicRecords,
  resumeAnalyses,
  careerRecs,
  roadmaps,
  interviewSessions,
  admissionChats,
  onNavigate,
}: StudentDashboardProps) {
  const latestResume = resumeAnalyses[0];
  const latestAcademic = academicRecords[0];
  const latestCareer = careerRecs[0];
  const activeRoadmap = roadmaps[0];
  const completedInterviews = interviewSessions.filter((s) => s.status === 'completed');
  const avgInterviewScore =
    interviewSessions.length > 0
      ? Math.round(interviewSessions.reduce((acc, s) => acc + (s.averageScore || 0), 0) / interviewSessions.length)
      : null;

  const upcomingMilestones = activeRoadmap
    ? activeRoadmap.stages
        .flatMap((stage) =>
          stage.topics
            .filter((t) => !activeRoadmap.completedTopicKeys.includes(t.key))
            .map((t) => ({ ...t, stageName: stage.stageName }))
        )
        .slice(0, 4)
    : [];

  const academicTrendData = [...academicRecords]
    .reverse()
    .map((rec) => ({ label: rec.semesterLabel, value: rec.predictedScore }));

  const moduleReadinessData = [
    { label: 'Resume', value: latestResume ? latestResume.overallScore : 0 },
    { label: 'Academics', value: latestAcademic ? latestAcademic.predictedScore : 0 },
    { label: 'Learning', value: activeRoadmap ? activeRoadmap.progressPercentage : 0 },
    { label: 'Interview', value: avgInterviewScore ?? 0 },
    {
      label: 'Career Match',
      value: latestCareer?.recommendations?.[0]?.compatibilityScore ?? 0,
    },
  ];

  const moduleQuickCards = [
    {
      view: 'admission' as AppView,
      title: 'AI Admission Assistant',
      metric: `${admissionChats.length} sessions`,
      summary: 'Eligibility checks, document checklists, and degree Q&A.',
      icon: GraduationCap,
    },
    {
      view: 'students' as AppView,
      title: 'Smart Student Management',
      metric: studentProfile ? `${studentProfile.enrolledCourses.length} courses` : 'Setup required',
      summary: 'Profile details, skills, certifications, and attendance.',
      icon: Users,
    },
    {
      view: 'performance' as AppView,
      title: 'Performance Prediction',
      metric: latestAcademic ? `${Math.round(latestAcademic.predictedScore)}% forecast` : 'No forecast yet',
      summary: 'Subject-level marks analysis and improvement suggestions.',
      icon: LineChart,
    },
    {
      view: 'resume' as AppView,
      title: 'AI Resume Analyzer',
      metric: latestResume ? `${Math.round(latestResume.overallScore)}/100 score` : 'Upload resume',
      summary: 'PDF/DOCX parsing, ATS score breakdown, and JD matching.',
      icon: FileText,
    },
    {
      view: 'career' as AppView,
      title: 'Career Engine',
      metric: latestCareer ? `${latestCareer.recommendations.length} paths matched` : 'Explore careers',
      summary: 'Role compatibility scores, skills, and certifications.',
      icon: Compass,
    },
    {
      view: 'learning' as AppView,
      title: 'Learning Path Generator',
      metric: activeRoadmap ? `${Math.round(activeRoadmap.progressPercentage)}% complete` : 'Build roadmap',
      summary: 'Adaptive weekly milestones, resources, and projects.',
      icon: BookOpen,
    },
    {
      view: 'interview' as AppView,
      title: 'AI Interview Prep',
      metric: `${interviewSessions.length} mock interviews`,
      summary: 'One-at-a-time technical, HR, and behavioral practice.',
      icon: MessageSquare,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome & Student Profile Summary */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2">
          <div className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
            Student Intelligence Overview
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Welcome back, {studentProfile?.fullName || currentUser.displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
            <span>{studentProfile ? studentProfile.program : 'Profile incomplete'}</span>
            <span aria-hidden="true">·</span>
            <span>{studentProfile ? studentProfile.institution : 'Complete registration to personalize'}</span>
            {studentProfile && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">GPA {studentProfile.gpa.toFixed(2)}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!studentProfile ? (
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap"
            >
              Complete Student Profile
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Edit Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('admission')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap"
          >
            Ask Admission Assistant
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Core KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Resume Quality Score</div>
          <div className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {latestResume ? `${Math.round(latestResume.overallScore)}/100` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {latestResume ? latestResume.fileName : 'Analyze a PDF or DOCX resume'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Predicted Academic Score</div>
          <div className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {latestAcademic ? `${Math.round(latestAcademic.predictedScore)}%` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {latestAcademic ? `${latestAcademic.semesterLabel} projection` : 'Run a performance analysis'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Learning Roadmap Progress</div>
          <div className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {activeRoadmap ? `${Math.round(activeRoadmap.progressPercentage)}%` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {activeRoadmap ? activeRoadmap.targetCareer : 'Generate a personalized roadmap'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Interview Prep Average</div>
          <div className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {avgInterviewScore !== null ? `${avgInterviewScore}%` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {completedInterviews.length} completed · {interviewSessions.length} total sessions
          </p>
        </div>
      </section>

      {/* Interactive Analytics Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Readiness Across Modules
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live scores calculated from your saved analyses and progress
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="text-xs font-medium text-blue-700 dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              Career Engine
            </button>
          </div>
          <BarComparisonChart data={moduleReadinessData} primaryLabel="Current Readiness (%)" />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Academic Performance Trajectory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Recorded semester predictions over time
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('performance')}
              className="text-xs font-medium text-blue-700 dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              Add Assessment
            </button>
          </div>
          {academicTrendData.length > 0 ? (
            <TrendLineChart data={academicTrendData} />
          ) : (
            <div className="h-44 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                No academic predictions saved yet. Enter internal marks and attendance to view your trajectory.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('performance')}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800"
              >
                Predict Performance
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Career Recommendations & Upcoming Milestones */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Top Career Recommendations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="text-xs font-medium text-blue-700 dark:text-cyan-400 hover:underline"
            >
              View All
            </button>
          </div>
          {latestCareer && latestCareer.recommendations.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {latestCareer.recommendations.slice(0, 3).map((rec, idx) => (
                <div key={`${rec.title}-${idx}`} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium text-sm text-slate-900 dark:text-white">{rec.title}</div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-cyan-400">
                      {Math.round(rec.compatibilityScore)}% match
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {rec.domain} · {rec.jobRoles.slice(0, 2).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                Run the Career Recommendation Engine to discover aligned roles and certifications.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('career')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800"
              >
                Analyze Career Fit
              </button>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Learning Milestones
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('learning')}
              className="text-xs font-medium text-blue-700 dark:text-cyan-400 hover:underline"
            >
              Open Roadmap
            </button>
          </div>
          {activeRoadmap ? (
            <div className="space-y-4">
              <ProgressBar
                value={activeRoadmap.progressPercentage}
                label={`${activeRoadmap.targetCareer} (${activeRoadmap.completedTopicKeys.length}/${activeRoadmap.totalTopics} topics)`}
                tone="cyan"
              />
              {upcomingMilestones.length > 0 ? (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {upcomingMilestones.map((m) => (
                    <div key={m.key} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{m.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {m.stageName} · {m.timeframe}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('learning')}
                        className="text-xs font-medium text-blue-700 dark:text-cyan-400 hover:underline shrink-0"
                      >
                        Study
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-emerald-700 dark:text-emerald-400">
                  All topics in this roadmap are completed. Generate a new target roadmap anytime.
                </p>
              )}
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                No active learning roadmap yet. Generate a weekly or monthly plan tailored to your study hours.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('learning')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800"
              >
                Create Learning Path
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Quick Access to All Seven Modules */}
      <section>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
          All Seven Modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {moduleQuickCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.view}
                type="button"
                onClick={() => onNavigate(card.view)}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-cyan-500 rounded-xl p-5 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <Icon className="w-5 h-5 text-blue-700 dark:text-cyan-400" />
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {card.metric}
                    </span>
                  </div>
                  <div className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    {card.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{card.summary}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-cyan-400">
                  Open Module
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
