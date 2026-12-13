import React, { useState } from 'react';
import {
  AlertCircle,
  Download,
  FileText,
  FileUp,
  Loader2,
  Trash2,
} from 'lucide-react';
import { ProgressBar } from '../components/Charts';
import { apiFormData } from '../lib/api';
import { addNotification, createResumeAnalysis, deleteResumeAnalysis } from '../lib/firestoreService';
import type { ResumeAnalysisDoc, UserDoc } from '../types';

interface ResumeApiResponse {
  fileName: string;
  extractedPreview: string;
  analysis: {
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
  };
}

interface ResumeModuleProps {
  currentUser: UserDoc;
  analyses: ResumeAnalysisDoc[];
  onRefresh: () => Promise<void>;
}

export function ResumeModule({ currentUser, analyses, onRefresh }: ResumeModuleProps) {
  const [file, setFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(analyses[0]?.id ?? null);
  const [extractedPreview, setExtractedPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeAnalysis = analyses.find((a) => a.id === selectedId) ?? analyses[0] ?? null;

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && resumeText.trim().length < 40) {
      setError('Please upload a PDF/DOCX/TXT resume file or paste at least 40 characters of resume content.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      if (file) {
        formData.append('file', file);
      } else {
        formData.append('resumeText', resumeText.trim());
        formData.append('fileName', targetRole.trim() ? `${targetRole.trim()} Resume` : 'Pasted Resume');
      }
      formData.append('targetRole', targetRole.trim());
      formData.append('jobDescription', jobDescription.trim());

      const res = await apiFormData<ResumeApiResponse>('/api/ai/resume', formData);
      setExtractedPreview(res.extractedPreview);

      const newId = await createResumeAnalysis({
        userId: currentUser.uid,
        fileName: res.fileName,
        targetRole: targetRole.trim() || undefined,
        hasJobDescription: jobDescription.trim().length > 20,
        overallScore: res.analysis.overallScore,
        scoringExplanation: res.analysis.scoringExplanation,
        skillMatchPercentage: res.analysis.skillMatchPercentage,
        technicalSkills: res.analysis.technicalSkills,
        nonTechnicalSkills: res.analysis.nonTechnicalSkills,
        missingInformation: res.analysis.missingInformation,
        missingKeywords: res.analysis.missingKeywords,
        matchingSkills: res.analysis.matchingSkills,
        strengths: res.analysis.strengths,
        weaknesses: res.analysis.weaknesses,
        recommendations: res.analysis.recommendations,
        educationFeedback: res.analysis.educationFeedback,
        experienceFeedback: res.analysis.experienceFeedback,
      });

      await addNotification({
        userId: currentUser.uid,
        title: 'Resume Analysis Complete',
        message: `${res.fileName} scored ${Math.round(res.analysis.overallScore)}/100.`,
        module: 'Resume Analyzer',
      });

      setSelectedId(newId);
      setFile(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReport = (item: ResumeAnalysisDoc) => {
    const lines = [
      `EDUNEX AI — RESUME ANALYSIS REPORT`,
      `========================================`,
      `File: ${item.fileName}`,
      `Target Role: ${item.targetRole || 'General'}`,
      `Overall Resume Score: ${Math.round(item.overallScore)}/100`,
      item.hasJobDescription ? `Job Description Skill Match: ${Math.round(item.skillMatchPercentage ?? 0)}%` : '',
      '',
      `SCORING EXPLANATION`,
      item.scoringExplanation,
      '',
      `TECHNICAL SKILLS DETECTED`,
      (item.technicalSkills ?? []).join(', ') || 'None detected',
      '',
      `NON-TECHNICAL SKILLS`,
      (item.nonTechnicalSkills ?? []).join(', ') || 'None detected',
      '',
      `MATCHING SKILLS`,
      (item.matchingSkills ?? []).join(', ') || 'N/A',
      '',
      `MISSING KEYWORDS`,
      (item.missingKeywords ?? []).join(', ') || 'None',
      '',
      `MISSING INFORMATION`,
      (item.missingInformation ?? []).map((m) => `- ${m}`).join('\n') || 'None',
      '',
      `EDUCATION EVALUATION`,
      item.educationFeedback || 'N/A',
      '',
      `EXPERIENCE EVALUATION`,
      item.experienceFeedback || 'N/A',
      '',
      `STRENGTHS`,
      item.strengths.map((s) => `- ${s}`).join('\n'),
      '',
      `WEAKNESSES`,
      item.weaknesses.map((w) => `- ${w}`).join('\n'),
      '',
      `ACTIONABLE RECOMMENDATIONS`,
      item.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n'),
    ]
      .filter((line) => line !== undefined)
      .join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resume-report-${item.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
          Module 04 · AI Resume Analyzer
        </span>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Resume Audit & Job Description Skill Matcher
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-3xl">
          Upload a PDF or DOCX resume (or paste text), optionally compare against a target job description, and
          download a complete diagnostic report.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload & JD Panel */}
        <form
          onSubmit={(e) => void handleAnalyze(e)}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Upload Resume (PDF, DOCX, or TXT · Max 5MB)
            </label>
            <label className="flex flex-col items-center justify-center p-5 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-950 hover:border-blue-600 cursor-pointer transition-colors text-center">
              <FileUp className="w-6 h-6 text-blue-700 dark:text-cyan-400 mb-2" />
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                {file ? file.name : 'Choose a PDF or DOCX resume file'}
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5">
                Text is extracted securely on the server
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Or Paste Resume Text
            </label>
            <textarea
              rows={4}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste resume text here if not uploading a file..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Target Job Role (Optional)
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Backend Software Engineer"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Target Job Description (Optional — enables JD Skill Match %)
            </label>
            <textarea
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job requirements to measure keyword match and missing skills..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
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
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            {loading ? 'Extracting & Analyzing Resume...' : 'Analyze Resume'}
          </button>

          {extractedPreview && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Extracted Text Preview
              </div>
              <pre className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-pre-wrap max-h-36 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800">
                {extractedPreview}
              </pre>
            </div>
          )}
        </form>

        {/* Analysis Results */}
        <div className="lg:col-span-7 space-y-6">
          {analyses.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
              <select
                value={activeAnalysis?.id || ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 max-w-xs"
              >
                {analyses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fileName} — {Math.round(a.overallScore)}/100
                  </option>
                ))}
              </select>

              {activeAnalysis && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadReport(activeAnalysis)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Report
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteResumeAnalysis(activeAnalysis.id).then(onRefresh)}
                    aria-label="Delete resume analysis"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 border border-slate-200 dark:border-slate-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {!activeAnalysis ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <FileText className="w-8 h-8 text-blue-700 dark:text-cyan-400 mx-auto mb-3" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                No Resume Analyzed Yet
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Upload your PDF or DOCX resume on the left to receive a transparent quality score, extracted skills,
                and job-description matching analysis.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Score & JD Match */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {activeAnalysis.fileName}
                      {activeAnalysis.targetRole ? ` · Target: ${activeAnalysis.targetRole}` : ''}
                    </div>
                    <div className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {Math.round(activeAnalysis.overallScore)}/100
                    </div>
                  </div>
                  {activeAnalysis.hasJobDescription && (
                    <div className="text-right">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Job Description Match</div>
                      <div className="font-display text-2xl font-bold tabular-nums text-cyan-700 dark:text-cyan-400 mt-1">
                        {Math.round(activeAnalysis.skillMatchPercentage ?? 0)}%
                      </div>
                    </div>
                  )}
                </div>

                <ProgressBar value={activeAnalysis.overallScore} label="Overall Resume Readiness" />
                {activeAnalysis.hasJobDescription && (
                  <ProgressBar
                    value={activeAnalysis.skillMatchPercentage ?? 0}
                    label="Job Description Skill Match"
                    tone="cyan"
                  />
                )}

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
                  <strong>Scoring Explanation:</strong> {activeAnalysis.scoringExplanation}
                </p>
              </div>

              {/* Skills & Keywords */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Extracted Skills
                  </h3>
                  <div className="text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">Technical: </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {activeAnalysis.technicalSkills.join(' · ') || 'None detected'}
                    </span>
                  </div>
                  <div className="text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="font-medium text-slate-700 dark:text-slate-300">Non-Technical: </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {activeAnalysis.nonTechnicalSkills.join(' · ') || 'None detected'}
                    </span>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Keyword & Section Gaps
                  </h3>
                  <div className="text-xs">
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">Relevant / Matching: </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {(activeAnalysis.matchingSkills ?? []).join(' · ') || 'Provide a JD to compare'}
                    </span>
                  </div>
                  <div className="text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="font-medium text-amber-700 dark:text-amber-400">Missing Keywords: </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {(activeAnalysis.missingKeywords ?? []).join(' · ') || 'None flagged'}
                    </span>
                  </div>
                  <div className="text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="font-medium text-rose-700 dark:text-rose-400">Missing Info: </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {(activeAnalysis.missingInformation ?? []).join(' · ') || 'All core sections present'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section Feedback & Recommendations */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white mb-1">Education Evaluation</div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {activeAnalysis.educationFeedback}
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white mb-1">Experience Evaluation</div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {activeAnalysis.experienceFeedback}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">Strengths</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                      {activeAnalysis.strengths.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold text-amber-700 dark:text-amber-400 mb-1.5">Weaknesses</div>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                      {activeAnalysis.weaknesses.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1.5">
                    Actionable Improvement Recommendations
                  </div>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeAnalysis.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
