import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  Trash2,
} from 'lucide-react';
import { BarComparisonChart, ProgressBar } from '../components/Charts';
import { apiJson } from '../lib/api';
import {
  addNotification,
  createLearningRoadmap,
  deleteLearningRoadmap,
  toggleLearningTopic,
} from '../lib/firestoreService';
import type { LearningRoadmapDoc, LearningStage, StudentProfile, UserDoc } from '../types';

interface LearningModuleProps {
  currentUser: UserDoc;
  studentProfile: StudentProfile | null;
  roadmaps: LearningRoadmapDoc[];
  prefilledCareer?: string;
  onRefresh: () => Promise<void>;
}

export function LearningModule({
  currentUser,
  studentProfile,
  roadmaps,
  prefilledCareer,
  onRefresh,
}: LearningModuleProps) {
  const [targetCareer, setTargetCareer] = useState(
    prefilledCareer || studentProfile?.careerGoal || 'Full-Stack Software Engineer'
  );
  const [currentLevel, setCurrentLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [weeklyHours, setWeeklyHours] = useState(String(studentProfile?.studyHoursPerWeek ?? 10));
  const [cadence, setCadence] = useState<'weekly' | 'monthly'>('weekly');
  const [selectedId, setSelectedId] = useState<string | null>(roadmaps[0]?.id ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (prefilledCareer) setTargetCareer(prefilledCareer);
  }, [prefilledCareer]);

  const activeRoadmap = roadmaps.find((r) => r.id === selectedId) ?? roadmaps[0] ?? null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCareer.trim()) {
      setError('Target career or skill is required.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await apiJson<{ requiredSkills: string[]; stages: LearningStage[] }>('/api/ai/learning-path', {
        targetCareer: targetCareer.trim(),
        currentLevel,
        weeklyHours: Math.max(1, Math.min(80, Math.round(Number(weeklyHours) || 10))),
        cadence,
        existingSkills: studentProfile?.skills ?? [],
      });

      const totalTopics = res.stages.reduce((acc, s) => acc + s.topics.length, 0);

      const newId = await createLearningRoadmap({
        userId: currentUser.uid,
        targetCareer: targetCareer.trim(),
        currentLevel,
        weeklyHours: Math.max(1, Math.min(80, Math.round(Number(weeklyHours) || 10))),
        cadence,
        requiredSkills: res.requiredSkills,
        stages: res.stages,
        totalTopics,
        completedTopicKeys: [],
        progressPercentage: 0,
      });

      await addNotification({
        userId: currentUser.uid,
        title: 'Learning Roadmap Created',
        message: `${res.stages.length}-stage ${cadence} roadmap ready for ${targetCareer.trim()}.`,
        module: 'Learning Path',
      });

      setSelectedId(newId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate learning roadmap.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleTopic = async (stageName: string, topicKey: string, topicTitle: string) => {
    if (!activeRoadmap) return;
    const isCompleted = activeRoadmap.completedTopicKeys.includes(topicKey);
    const nextKeys = isCompleted
      ? activeRoadmap.completedTopicKeys.filter((k) => k !== topicKey)
      : [...activeRoadmap.completedTopicKeys, topicKey];

    try {
      await toggleLearningTopic({
        userId: currentUser.uid,
        roadmapId: activeRoadmap.id,
        topicKey,
        stageName,
        topicTitle,
        nextCompletedKeys: nextKeys,
        totalTopics: activeRoadmap.totalTopics,
        completed: !isCompleted,
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update milestone.');
    }
  };

  const stageChartData = activeRoadmap
    ? activeRoadmap.stages.map((st) => {
        const done = st.topics.filter((t) => activeRoadmap.completedTopicKeys.includes(t.key)).length;
        const pct = st.topics.length > 0 ? Math.round((done / st.topics.length) * 100) : 0;
        return { label: st.level || st.stageName, value: pct };
      })
    : [];

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
          Module 06 · Personalized Learning Path Generator
        </span>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Adaptive Skill Roadmap, Resources & Hands-On Projects
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-3xl">
          Tailor beginner, intermediate, and advanced learning stages to your starting skill level and weekly study
          capacity. Mark milestones complete to track real progress.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={(e) => void handleGenerate(e)}
          className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Configure Roadmap
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Target Career or Skill *
            </label>
            <input
              type="text"
              required
              value={targetCareer}
              onChange={(e) => setTargetCareer(e.target.value)}
              placeholder="e.g., Machine Learning Engineer"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Current Skill Level
            </label>
            <select
              value={currentLevel}
              onChange={(e) => setCurrentLevel(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Study Hours / Week
              </label>
              <input
                type="number"
                min={1}
                max={80}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Plan Cadence
              </label>
              <select
                value={cadence}
                onChange={(e) => setCadence(e.target.value as 'weekly' | 'monthly')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="weekly">Weekly Milestones</option>
                <option value="monthly">Monthly Milestones</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
            {loading ? 'Building Personalized Path...' : 'Generate Learning Path'}
          </button>

          {roadmaps.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Saved Roadmaps</div>
              {roadmaps.map((rm) => (
                <div
                  key={rm.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                    rm.id === activeRoadmap?.id
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(rm.id)}
                    className="text-left flex-1 truncate font-medium"
                  >
                    {rm.targetCareer} ({Math.round(rm.progressPercentage)}%)
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteLearningRoadmap(rm.id).then(onRefresh)}
                    aria-label="Delete roadmap"
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>

        <div className="lg:col-span-8 space-y-6">
          {!activeRoadmap ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <BookOpen className="w-8 h-8 text-blue-700 dark:text-cyan-400 mx-auto mb-3" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                No Learning Roadmap Generated Yet
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Choose your target career, current skill level, and weekly study hours on the left to build your
                structured learning roadmap.
              </p>
            </div>
          ) : (
            <>
              {/* Overview & Stage Progress Chart */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-cyan-700 dark:text-cyan-400 font-medium">
                      {activeRoadmap.currentLevel} · {activeRoadmap.weeklyHours} hrs/week · {activeRoadmap.cadence}
                    </div>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                      {activeRoadmap.targetCareer}
                    </h2>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Required Skills: {activeRoadmap.requiredSkills.join(' · ')}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-2xl font-bold text-blue-700 dark:text-cyan-400">
                      {Math.round(activeRoadmap.progressPercentage)}%
                    </div>
                    <div className="text-xs text-slate-500">
                      {activeRoadmap.completedTopicKeys.length}/{activeRoadmap.totalTopics} milestones
                    </div>
                  </div>
                </div>

                <ProgressBar value={activeRoadmap.progressPercentage} tone="cyan" />

                <div className="pt-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Completion by Learning Stage
                  </div>
                  <BarComparisonChart data={stageChartData} primaryLabel="Stage Completion (%)" height={180} />
                </div>
              </div>

              {/* Stages */}
              {activeRoadmap.stages.map((stage, sIdx) => (
                <div
                  key={`${stage.stageName}-${sIdx}`}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">{stage.level}</span>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {stage.stageName}
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {stage.durationLabel}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {stage.topics.map((topic) => {
                      const done = activeRoadmap.completedTopicKeys.includes(topic.key);
                      return (
                        <div key={topic.key} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => void handleToggleTopic(stage.stageName, topic.key, topic.title)}
                            aria-label={done ? `Mark ${topic.title} incomplete` : `Mark ${topic.title} complete`}
                            className="mt-0.5 text-blue-700 dark:text-cyan-400 shrink-0"
                          >
                            {done ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 hover:text-blue-600" />
                            )}
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`text-sm font-semibold ${
                                  done
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {topic.title}
                              </span>
                              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                {topic.timeframe}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                              {topic.description}
                            </p>
                            {topic.resources && topic.resources.length > 0 && (
                              <div className="flex flex-wrap items-center gap-3 mt-2">
                                {topic.resources.map((res, rIdx) => {
                                  const safeHref =
                                    res.url.startsWith('https://') || res.url.startsWith('http://')
                                      ? res.url
                                      : 'https://developer.mozilla.org';
                                  return (
                                    <a
                                      key={rIdx}
                                      href={safeHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-cyan-400 hover:underline"
                                    >
                                      {res.title} ({res.type})
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {stage.projects && stage.projects.length > 0 && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                        Practical Stage Projects
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {stage.projects.map((proj, pIdx) => (
                          <div
                            key={pIdx}
                            className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5"
                          >
                            <div className="font-semibold text-slate-900 dark:text-white">{proj.title}</div>
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{proj.summary}</p>
                            <ul className="list-disc pl-4 text-slate-500 dark:text-slate-400 space-y-0.5">
                              {proj.deliverables.map((d, dIdx) => (
                                <li key={dIdx}>{d}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
