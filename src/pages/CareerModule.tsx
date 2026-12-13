import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Compass, Loader2 } from 'lucide-react';
import { ProgressBar } from '../components/Charts';
import { apiJson } from '../lib/api';
import { addNotification, createCareerRecommendation } from '../lib/firestoreService';
import type { CareerOption, CareerRecommendationDoc, StudentProfile, UserDoc } from '../types';

const CAREER_DOMAINS = [
  'Software Development',
  'Data Science',
  'Artificial Intelligence',
  'Cybersecurity',
  'Cloud Computing',
  'Web Development',
  'UI/UX Design',
  'Business Analytics',
];

interface CareerModuleProps {
  currentUser: UserDoc;
  studentProfile: StudentProfile | null;
  recommendations: CareerRecommendationDoc[];
  onRefresh: () => Promise<void>;
  onBuildRoadmapForCareer: (careerTitle: string) => void;
}

export function CareerModule({
  currentUser,
  studentProfile,
  recommendations,
  onRefresh,
  onBuildRoadmapForCareer,
}: CareerModuleProps) {
  const [education, setEducation] = useState(
    studentProfile ? `${studentProfile.program} (${studentProfile.institution})` : ''
  );
  const [interestsCsv, setInterestsCsv] = useState(studentProfile?.interests.join(', ') || '');
  const [techSkillsCsv, setTechSkillsCsv] = useState(studentProfile?.skills.join(', ') || '');
  const [softSkillsCsv, setSoftSkillsCsv] = useState('Communication, Problem Solving, Teamwork');
  const [selectedDomains, setSelectedDomains] = useState<string[]>([
    'Software Development',
    'Artificial Intelligence',
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const latestRec = recommendations[0] ?? null;

  const toggleDomain = (domain: string) => {
    setSelectedDomains((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain]
    );
  };

  const handleRecommend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!education.trim() || selectedDomains.length === 0) {
      setError('Please provide your educational qualification and select at least one preferred career domain.');
      return;
    }

    const toArr = (txt: string) =>
      txt
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

    setError('');
    setLoading(true);
    try {
      const res = await apiJson<{ recommendations: CareerOption[] }>('/api/ai/career', {
        education: education.trim(),
        interests: toArr(interestsCsv),
        technicalSkills: toArr(techSkillsCsv),
        softSkills: toArr(softSkillsCsv),
        preferredDomains: selectedDomains,
      });

      await createCareerRecommendation({
        userId: currentUser.uid,
        education: education.trim(),
        interests: toArr(interestsCsv),
        technicalSkills: toArr(techSkillsCsv),
        softSkills: toArr(softSkillsCsv),
        preferredDomains: selectedDomains,
        recommendations: res.recommendations,
      });

      await addNotification({
        userId: currentUser.uid,
        title: 'Career Paths Generated',
        message: `Top match: ${res.recommendations[0]?.title ?? 'Career profile updated'}.`,
        module: 'Career Engine',
      });

      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate career recommendations.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
          Module 05 · Career Recommendation Engine
        </span>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Skill-to-Career Compatibility & Certification Finder
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-3xl">
          Match your educational background, technical & soft skills, and domain preferences to high-fit career
          tracks with transparent compatibility reasoning.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={(e) => void handleRecommend(e)}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Educational Qualification *
            </label>
            <input
              type="text"
              required
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              placeholder="e.g., B.Tech Computer Science, 3rd Year"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Technical Skills (comma-separated)
            </label>
            <input
              type="text"
              value={techSkillsCsv}
              onChange={(e) => setTechSkillsCsv(e.target.value)}
              placeholder="Python, TypeScript, React, SQL, Docker"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Soft Skills (comma-separated)
            </label>
            <input
              type="text"
              value={softSkillsCsv}
              onChange={(e) => setSoftSkillsCsv(e.target.value)}
              placeholder="Leadership, Technical Writing, Analytical Thinking"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Interests (comma-separated)
            </label>
            <input
              type="text"
              value={interestsCsv}
              onChange={(e) => setInterestsCsv(e.target.value)}
              placeholder="Building APIs, Applied AI, Product Strategy"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Preferred Career Domains *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CAREER_DOMAINS.map((domain) => {
                const active = selectedDomains.includes(domain);
                return (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => toggleDomain(domain)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-600'
                    }`}
                  >
                    {domain}
                  </button>
                );
              })}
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
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
            {loading ? 'Evaluating Career Fit...' : 'Generate Career Recommendations'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {!latestRec ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <Compass className="w-8 h-8 text-blue-700 dark:text-cyan-400 mx-auto mb-3" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Discover Your Best-Fit Career Paths
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Select your career domains and skills on the left to receive ranked role recommendations, required
                skills, and industry certifications.
              </p>
            </div>
          ) : (
            latestRec.recommendations.map((rec, idx) => (
              <div
                key={`${rec.title}-${idx}`}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-medium text-cyan-700 dark:text-cyan-400">{rec.domain}</div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                      {rec.title}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl font-bold tabular-nums text-blue-700 dark:text-cyan-400">
                      {Math.round(rec.compatibilityScore)}%
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Compatibility</div>
                  </div>
                </div>

                <ProgressBar value={rec.compatibilityScore} />

                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-2">
                  <p>
                    <strong className="text-slate-900 dark:text-white">Why Recommended:</strong> {rec.whyRecommended}
                  </p>
                  <p>
                    <strong className="text-slate-900 dark:text-white">Score Explanation:</strong>{' '}
                    {rec.compatibilityExplanation}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white mb-1">Required Skills</div>
                    <p className="text-slate-600 dark:text-slate-400">{rec.requiredSkills.join(' · ')}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white mb-1">Potential Job Roles</div>
                    <p className="text-slate-600 dark:text-slate-400">{rec.jobRoles.join(' · ')}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white mb-1">Certifications</div>
                    <p className="text-slate-600 dark:text-slate-400">{rec.certifications.join(' · ')}</p>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onBuildRoadmapForCareer(rec.title)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-cyan-400 hover:underline"
                  >
                    Build Learning Roadmap for {rec.title}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
