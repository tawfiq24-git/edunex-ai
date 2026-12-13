import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Play,
  Send,
} from 'lucide-react';
import { ProgressBar, TrendLineChart } from '../components/Charts';
import { apiJson } from '../lib/api';
import {
  addNotification,
  createInterviewSession,
  updateInterviewSession,
} from '../lib/firestoreService';
import type { InterviewExchange, InterviewSessionDoc, StudentProfile, UserDoc } from '../types';

interface InterviewModuleProps {
  currentUser: UserDoc;
  studentProfile: StudentProfile | null;
  sessions: InterviewSessionDoc[];
  onRefresh: () => Promise<void>;
}

export function InterviewModule({
  currentUser,
  studentProfile,
  sessions,
  onRefresh,
}: InterviewModuleProps) {
  const [jobRole, setJobRole] = useState(studentProfile?.careerGoal || 'Software Engineer');
  const [experienceLevel, setExperienceLevel] = useState<InterviewSessionDoc['experienceLevel']>('Entry / Intern');
  const [category, setCategory] = useState<InterviewSessionDoc['category']>('Technical');
  const [totalQuestions, setTotalQuestions] = useState(3);

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(sessions[0]?.id ?? null);
  const [answerText, setAnswerText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeSession = sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? null;

  const startInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobRole.trim()) {
      setError('Please enter a target job role.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const qRes = await apiJson<{ question: string; focusArea: string; interviewerNote: string }>(
        '/api/ai/interview/question',
        {
          jobRole: jobRole.trim(),
          experienceLevel,
          category,
          previousQuestions: [],
          questionNumber: 1,
          totalQuestions,
        }
      );

      const newId = await createInterviewSession({
        userId: currentUser.uid,
        jobRole: jobRole.trim(),
        experienceLevel,
        category,
        status: 'active',
        currentQuestionIndex: 0,
        totalQuestions,
        averageScore: 0,
        exchanges: [
          {
            question: qRes.question,
            focusArea: qRes.focusArea,
            interviewerNote: qRes.interviewerNote,
          },
        ],
      });

      setSelectedSessionId(newId);
      setAnswerText('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start interview.');
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || activeSession.status === 'completed') return;
    if (!answerText.trim()) {
      setError('Please enter your interview answer before submitting.');
      return;
    }

    const idx = activeSession.currentQuestionIndex;
    const currentExchange = activeSession.exchanges[idx];
    if (!currentExchange) return;

    setError('');
    setLoading(true);
    try {
      const evalRes = await apiJson<{
        score: number;
        feedback: string;
        strengths: string[];
        improvements: string[];
        modelAnswer: string;
      }>('/api/ai/interview/evaluate', {
        jobRole: activeSession.jobRole,
        experienceLevel: activeSession.experienceLevel,
        category: activeSession.category,
        question: currentExchange.question,
        userAnswer: answerText.trim(),
      });

      const updatedExchanges: InterviewExchange[] = activeSession.exchanges.map((ex, i) =>
        i === idx
          ? {
              ...ex,
              userAnswer: answerText.trim(),
              score: evalRes.score,
              feedback: evalRes.feedback,
              strengths: evalRes.strengths,
              improvements: evalRes.improvements,
              modelAnswer: evalRes.modelAnswer,
            }
          : ex
      );

      const scored = updatedExchanges.filter((ex) => typeof ex.score === 'number');
      const avg =
        scored.length > 0
          ? Math.round(scored.reduce((acc, ex) => acc + (ex.score ?? 0), 0) / scored.length)
          : 0;

      const isLast = idx + 1 >= activeSession.totalQuestions;

      await updateInterviewSession(activeSession.id, {
        status: isLast ? 'completed' : 'active',
        currentQuestionIndex: idx,
        averageScore: avg,
        exchanges: updatedExchanges,
      });

      if (isLast) {
        await addNotification({
          userId: currentUser.uid,
          title: 'Mock Interview Completed',
          message: `${activeSession.jobRole} (${activeSession.category}) average score: ${avg}%.`,
          module: 'Interview Prep',
        });
      }

      setAnswerText('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate your answer.');
    } finally {
      setLoading(false);
    }
  };

  const fetchNextQuestion = async () => {
    if (!activeSession || activeSession.status === 'completed') return;
    const nextIdx = activeSession.currentQuestionIndex + 1;
    if (nextIdx >= activeSession.totalQuestions) return;

    setError('');
    setLoading(true);
    try {
      const qRes = await apiJson<{ question: string; focusArea: string; interviewerNote: string }>(
        '/api/ai/interview/question',
        {
          jobRole: activeSession.jobRole,
          experienceLevel: activeSession.experienceLevel,
          category: activeSession.category,
          previousQuestions: activeSession.exchanges.map((ex) => ex.question),
          questionNumber: nextIdx + 1,
          totalQuestions: activeSession.totalQuestions,
        }
      );

      const nextExchanges = [
        ...activeSession.exchanges,
        {
          question: qRes.question,
          focusArea: qRes.focusArea,
          interviewerNote: qRes.interviewerNote,
        },
      ];

      await updateInterviewSession(activeSession.id, {
        status: 'active',
        currentQuestionIndex: nextIdx,
        averageScore: activeSession.averageScore,
        exchanges: nextExchanges,
      });

      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate next question.');
    } finally {
      setLoading(false);
    }
  };

  const currentExchange = activeSession
    ? activeSession.exchanges[activeSession.currentQuestionIndex] ?? null
    : null;
  const currentAnswered = Boolean(currentExchange?.userAnswer);

  const scoreTrendData = [...sessions]
    .filter((s) => s.averageScore > 0)
    .reverse()
    .map((s, idx) => ({ label: `Session ${idx + 1}`, value: s.averageScore }));

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
              Module 07 · AI Interview Preparation Assistant
            </span>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Interactive Mock Interview & Answer Evaluator
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed max-w-2xl">
              Practice realistic one-question-at-a-time interviews across Technical, HR, Behavioral, and Programming
              tracks. Receive detailed scoring, coaching suggestions, and model answers.
            </p>
          </div>
        </div>
        <div className="lg:col-span-4 min-h-[160px] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">
          <img
            src="/src/assets/images/module_interview_studio_1797157945627.jpg"
            alt="Minimalist technical interview room"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Start Session & Session History */}
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={(e) => void startInterview(e)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Start New Mock Interview
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target Job Role *
              </label>
              <input
                type="text"
                required
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                placeholder="e.g., Full-Stack Developer"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Experience Level
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as InterviewSessionDoc['experienceLevel'])}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="Entry / Intern">Entry / Intern</option>
                <option value="Junior (1-2 yrs)">Junior (1-2 yrs)</option>
                <option value="Mid-Level (3-5 yrs)">Mid-Level (3-5 yrs)</option>
                <option value="Senior (5+ yrs)">Senior (5+ yrs)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as InterviewSessionDoc['category'])}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="Technical">Technical</option>
                  <option value="HR">HR</option>
                  <option value="Behavioral">Behavioral</option>
                  <option value="Programming">Programming</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Questions</label>
                <select
                  value={totalQuestions}
                  onChange={(e) => setTotalQuestions(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                >
                  <option value={3}>3 Questions</option>
                  <option value={5}>5 Questions</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Begin Interview
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Interview Sessions ({sessions.length})
            </h3>
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No practice sessions started yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {sessions.map((sess) => (
                  <button
                    key={sess.id}
                    type="button"
                    onClick={() => setSelectedSessionId(sess.id)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-colors ${
                      sess.id === activeSession?.id
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-white">
                      <span className="truncate">{sess.jobRole}</span>
                      <span className="font-mono tabular-nums text-blue-700 dark:text-cyan-400">
                        {Math.round(sess.averageScore)}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
                      {sess.category} · {sess.experienceLevel} · {sess.status}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Interview Stage & Transcript */}
        <div className="lg:col-span-8 space-y-6">
          {error && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!activeSession ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <MessageSquare className="w-8 h-8 text-blue-700 dark:text-cyan-400 mx-auto mb-3" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Ready for Your Mock Interview
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Configure your target role, experience level, and interview category on the left to start practicing.
              </p>
            </div>
          ) : (
            <>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
                      {activeSession.category} · {activeSession.experienceLevel}
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {activeSession.jobRole}
                    </h2>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs text-slate-500">
                      Question {activeSession.currentQuestionIndex + 1} of {activeSession.totalQuestions}
                    </div>
                    <div className="text-sm font-bold text-blue-700 dark:text-cyan-400">
                      Avg Score: {Math.round(activeSession.averageScore)}%
                    </div>
                  </div>
                </div>

                <ProgressBar
                  value={
                    (activeSession.exchanges.filter((e) => typeof e.score === 'number').length /
                      activeSession.totalQuestions) *
                    100
                  }
                  label="Session Completion"
                  tone="cyan"
                />

                {activeSession.status === 'completed' && (
                  <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Interview session completed with an average score of {Math.round(activeSession.averageScore)}%.
                      Review all questions, feedback, and model answers below.
                    </span>
                  </div>
                )}

                {activeSession.status === 'active' && currentExchange && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-medium text-cyan-700 dark:text-cyan-400 mb-1">
                        Interviewer · Focus: {currentExchange.focusArea}
                      </div>
                      <p className="text-base font-medium text-slate-900 dark:text-white leading-relaxed">
                        {currentExchange.question}
                      </p>
                      {currentExchange.interviewerNote && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                          Tip: {currentExchange.interviewerNote}
                        </p>
                      )}
                    </div>

                    {!currentAnswered ? (
                      <form onSubmit={(e) => void submitAnswer(e)} className="space-y-3">
                        <textarea
                          rows={5}
                          required
                          value={answerText}
                          onChange={(e) => setAnswerText(e.target.value)}
                          placeholder="Type your interview response clearly..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={loading}
                            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white"
                          >
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                            {loading ? 'Evaluating Answer...' : 'Submit Answer'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => void fetchNextQuestion()}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white"
                        >
                          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                          Next Question
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Conversation & Evaluation Log */}
              <div className="space-y-4">
                {activeSession.exchanges.map((ex, i) =>
                  ex.userAnswer ? (
                    <div
                      key={i}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          Q{i + 1}: {ex.question}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-blue-700 dark:text-cyan-400 shrink-0">
                          {Math.round(ex.score ?? 0)}/100
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                        <div className="font-semibold mb-1">Your Answer</div>
                        <p className="whitespace-pre-line">{ex.userAnswer}</p>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white mb-1">Evaluation Feedback</div>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{ex.feedback}</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <div>
                          <div className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">Strengths</div>
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                            {(ex.strengths ?? []).map((s, sIdx) => (
                              <li key={sIdx}>{s}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="font-semibold text-amber-700 dark:text-amber-400 mb-1">Improvements</div>
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                            {(ex.improvements ?? []).map((imp, impIdx) => (
                              <li key={impIdx}>{imp}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                        <div className="font-semibold text-blue-700 dark:text-cyan-400 mb-1">Model Answer</div>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                          {ex.modelAnswer}
                        </p>
                      </div>
                    </div>
                  ) : null
                )}
              </div>

              {scoreTrendData.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                    Interview Score Progression
                  </h3>
                  <TrendLineChart data={scoreTrendData} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
