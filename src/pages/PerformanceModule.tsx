import React, { useState } from 'react';
import {
  AlertCircle,
  Info,
  LineChart,
  Loader2,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { BarComparisonChart, TrendLineChart } from '../components/Charts';
import { apiJson } from '../lib/api';
import { addNotification, createAcademicRecord, deleteAcademicRecord } from '../lib/firestoreService';
import type { AcademicRecord, StudentProfile, SubjectMetric, UserDoc } from '../types';

interface PerformanceApiResult {
  predictedScore: number;
  predictedGradeBand: string;
  subjects: SubjectMetric[];
  strongSubjects: string[];
  weakSubjects: string[];
  improvementSuggestions: string[];
  assumptions: string;
  limitations: string;
}

interface PerformanceModuleProps {
  currentUser: UserDoc;
  studentProfile: StudentProfile | null;
  records: AcademicRecord[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_SUBJECTS = [
  { name: 'Data Structures & Algorithms', internalMarks: 82, assignmentScore: 88, attendancePct: 92, previousScore: 79 },
  { name: 'Database Management Systems', internalMarks: 74, assignmentScore: 80, attendancePct: 86, previousScore: 76 },
  { name: 'Operating Systems', internalMarks: 65, assignmentScore: 72, attendancePct: 78, previousScore: 68 },
  { name: 'Computer Networks', internalMarks: 79, assignmentScore: 84, attendancePct: 90, previousScore: 81 },
];

export function PerformanceModule({
  currentUser,
  studentProfile,
  records,
  onRefresh,
}: PerformanceModuleProps) {
  const [semesterLabel, setSemesterLabel] = useState('Semester 6');
  const [previousGpa, setPreviousGpa] = useState(String(studentProfile?.gpa ?? 8.2));
  const [overallAttendance, setOverallAttendance] = useState('86');
  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(records[0]?.id ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeRecord = records.find((r) => r.id === selectedRecordId) ?? records[0] ?? null;

  const updateSubjectField = (
    idx: number,
    field: 'name' | 'internalMarks' | 'assignmentScore' | 'attendancePct' | 'previousScore',
    value: string
  ) => {
    setSubjects((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'name') return { ...item, name: value };
        const num = Math.min(100, Math.max(0, Number(value) || 0));
        return { ...item, [field]: num };
      })
    );
  };

  const addSubjectRow = () => {
    if (subjects.length >= 12) return;
    setSubjects((prev) => [
      ...prev,
      { name: `Subject ${prev.length + 1}`, internalMarks: 75, assignmentScore: 75, attendancePct: 85, previousScore: 75 },
    ]);
  };

  const removeSubjectRow = (idx: number) => {
    if (subjects.length <= 1) return;
    setSubjects((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!semesterLabel.trim() || subjects.some((s) => !s.name.trim())) {
      setError('Semester label and all subject names are required.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const result = await apiJson<PerformanceApiResult>('/api/ai/performance', {
        semesterLabel: semesterLabel.trim(),
        previousGpa: Math.min(10, Math.max(0, Number(previousGpa) || 0)),
        overallAttendance: Math.min(100, Math.max(0, Number(overallAttendance) || 0)),
        subjects,
      });

      const newId = await createAcademicRecord({
        userId: currentUser.uid,
        studentProfileId: studentProfile?.id || currentUser.uid,
        semesterLabel: semesterLabel.trim(),
        overallAttendance: Math.min(100, Math.max(0, Number(overallAttendance) || 0)),
        previousGpa: Math.min(10, Math.max(0, Number(previousGpa) || 0)),
        predictedScore: result.predictedScore,
        predictedGradeBand: result.predictedGradeBand,
        subjects: result.subjects,
        strongSubjects: result.strongSubjects,
        weakSubjects: result.weakSubjects,
        improvementSuggestions: result.improvementSuggestions,
        assumptions: result.assumptions,
        limitations: result.limitations,
      });

      await addNotification({
        userId: currentUser.uid,
        title: 'Performance Forecast Ready',
        message: `${semesterLabel.trim()} predicted score: ${Math.round(result.predictedScore)}% (${result.predictedGradeBand}).`,
        module: 'Performance Prediction',
      });

      setSelectedRecordId(newId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate prediction.');
    } finally {
      setLoading(false);
    }
  };

  const subjectChartData = activeRecord
    ? activeRecord.subjects.map((s) => ({
        label: s.name,
        value: s.predictedScore,
        secondaryValue: s.previousScore,
      }))
    : [];

  const semesterTrendData = [...records]
    .reverse()
    .map((r) => ({ label: r.semesterLabel, value: r.predictedScore }));

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
          Module 03 · Student Performance Prediction
        </span>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Transparent Academic Forecast & Subject Diagnostics
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-3xl">
          Enter internal marks, assignment scores, attendance, and prior semester results to identify strong vs. weak
          subjects and receive actionable study recommendations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Form */}
        <form
          onSubmit={(e) => void handleAnalyze(e)}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Academic Metrics Input
            </h2>
            <button
              type="button"
              onClick={addSubjectRow}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-cyan-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Subject
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Semester</label>
              <input
                type="text"
                required
                value={semesterLabel}
                onChange={(e) => setSemesterLabel(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Prior GPA</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={previousGpa}
                onChange={(e) => setPreviousGpa(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Attendance %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={overallAttendance}
                onChange={(e) => setOverallAttendance(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {subjects.map((subj, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    value={subj.name}
                    onChange={(e) => updateSubjectField(idx, 'name', e.target.value)}
                    placeholder="Subject Name"
                    className="flex-1 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  {subjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSubjectRow(idx)}
                      aria-label="Remove subject"
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px]">
                  <div>
                    <span className="block text-slate-500 mb-0.5">Internal</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={subj.internalMarks}
                      onChange={(e) => updateSubjectField(idx, 'internalMarks', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <span className="block text-slate-500 mb-0.5">Assign.</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={subj.assignmentScore}
                      onChange={(e) => updateSubjectField(idx, 'assignmentScore', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <span className="block text-slate-500 mb-0.5">Attend %</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={subj.attendancePct}
                      onChange={(e) => updateSubjectField(idx, 'attendancePct', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <span className="block text-slate-500 mb-0.5">Prior</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={subj.previousScore}
                      onChange={(e) => updateSubjectField(idx, 'previousScore', e.target.value)}
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ))}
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
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
            {loading ? 'Analyzing Performance...' : 'Run Performance Prediction'}
          </button>
        </form>

        {/* Results & Charts */}
        <div className="lg:col-span-7 space-y-6">
          {records.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Saved Predictions ({records.length})
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={activeRecord?.id || ''}
                  onChange={(e) => setSelectedRecordId(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {records.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.semesterLabel} — {Math.round(r.predictedScore)}%
                    </option>
                  ))}
                </select>
                {activeRecord && (
                  <button
                    type="button"
                    onClick={() => void deleteAcademicRecord(activeRecord.id).then(onRefresh)}
                    aria-label="Delete prediction record"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 border border-slate-200 dark:border-slate-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {!activeRecord ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <LineChart className="w-8 h-8 text-blue-700 dark:text-cyan-400 mx-auto mb-3" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                No Performance Forecast Yet
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Adjust your subject scores on the left and click "Run Performance Prediction" to generate subject
                charts, risk insights, and improvement steps.
              </p>
            </div>
          ) : (
            <>
              {/* Score Header */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {activeRecord.semesterLabel} · Estimated Outcome
                  </div>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {Math.round(activeRecord.predictedScore)}%
                    </span>
                    <span className="text-sm font-semibold text-cyan-700 dark:text-cyan-400">
                      {activeRecord.predictedGradeBand}
                    </span>
                  </div>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <div>
                    Attendance: <span className="font-mono tabular-nums">{activeRecord.overallAttendance}%</span>
                  </div>
                  <div>
                    Prior GPA: <span className="font-mono tabular-nums">{activeRecord.previousGpa.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Charts */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
                  Subject Projection vs. Previous Score
                </h3>
                <BarComparisonChart
                  data={subjectChartData}
                  primaryLabel="Predicted Score (%)"
                  secondaryLabel="Previous Score (%)"
                />
              </div>

              {semesterTrendData.length > 1 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
                    Progress Over Semesters
                  </h3>
                  <TrendLineChart data={semesterTrendData} />
                </div>
              )}

              {/* Strong / Weak & Suggestions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                  <div>
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">
                      Strong Subjects
                    </div>
                    <ul className="text-xs text-slate-700 dark:text-slate-300 list-disc pl-4 space-y-1">
                      {(activeRecord.strongSubjects ?? []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
                      Focus / At-Risk Subjects
                    </div>
                    <ul className="text-xs text-slate-700 dark:text-slate-300 list-disc pl-4 space-y-1">
                      {(activeRecord.weakSubjects ?? []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                    Personalized Improvement Suggestions
                  </div>
                  <ul className="text-xs text-slate-600 dark:text-slate-300 list-disc pl-4 space-y-1.5 leading-relaxed">
                    {(activeRecord.improvementSuggestions ?? []).map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Transparent Assumptions & Limitations */}
              <div className="bg-slate-100/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                  <Info className="w-4 h-4 text-blue-700 dark:text-cyan-400" />
                  Transparent Prediction Method & Limitations
                </div>
                <p>
                  <strong>Assumptions:</strong> {activeRecord.assumptions}
                </p>
                <p>
                  <strong>Limitations:</strong> {activeRecord.limitations}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
