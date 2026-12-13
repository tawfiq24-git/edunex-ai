import React, { useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckSquare,
  FileCheck2,
  GraduationCap,
  Info,
  Loader2,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { apiJson } from '../lib/api';
import {
  addNotification,
  createAdmissionConversation,
  deleteAdmissionConversation,
  updateAdmissionConversation,
} from '../lib/firestoreService';
import type { AdmissionConversationDoc, AdmissionMessage, StudentProfile, UserDoc } from '../types';

interface AdmissionApiResult {
  reply: string;
  eligibilitySummary: string;
  admissionProcessSteps: string[];
  requiredDocuments: string[];
  suggestedPrograms: string[];
  guidanceDisclaimer: string;
}

interface AdmissionModuleProps {
  currentUser: UserDoc;
  studentProfile: StudentProfile | null;
  conversations: AdmissionConversationDoc[];
  onRefresh: () => Promise<void>;
}

const STARTER_PROMPTS = [
  'What are the typical eligibility requirements and documents needed for a Master of Science in Computer Science?',
  'Explain the step-by-step undergraduate engineering admission workflow and entrance preparation checklist.',
  'Which degree programs fit a background in mathematics, statistics, and introductory Python?',
];

export function AdmissionModule({
  currentUser,
  studentProfile,
  conversations,
  onRefresh,
}: AdmissionModuleProps) {
  const [selectedId, setSelectedId] = useState<string | null>(conversations[0]?.id ?? null);
  const activeConv = conversations.find((c) => c.id === selectedId) ?? null;

  const [qualification, setQualification] = useState(
    activeConv?.academicQualification ||
      (studentProfile ? `${studentProfile.program} (${studentProfile.semester}, GPA ${studentProfile.gpa})` : '')
  );
  const [targetDegree, setTargetDegree] = useState(activeConv?.targetDegree || 'Bachelor / Undergraduate');
  const [preferredField, setPreferredField] = useState(activeConv?.preferredField || '');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const selectConversation = (conv: AdmissionConversationDoc) => {
    setSelectedId(conv.id);
    setQualification(conv.academicQualification);
    setTargetDegree(conv.targetDegree);
    setPreferredField(conv.preferredField || '');
    setError('');
  };

  const handleNewChat = () => {
    setSelectedId(null);
    setQuestion('');
    setError('');
  };

  const handleDeleteChat = async (id: string) => {
    try {
      await deleteAdmissionConversation(id);
      if (selectedId === id) setSelectedId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete conversation.');
    }
  };

  const sendQuestion = async (textOverride?: string) => {
    const qText = (textOverride ?? question).trim();
    if (!qualification.trim() || !targetDegree.trim() || !qText) {
      setError('Please enter your academic qualification, target degree, and your admission question.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const history = (activeConv?.messages ?? []).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await apiJson<AdmissionApiResult>('/api/ai/admission', {
        academicQualification: qualification.trim(),
        targetDegree: targetDegree.trim(),
        preferredField: preferredField.trim(),
        question: qText,
        history,
      });

      const now = new Date().toISOString();
      const userMsg: AdmissionMessage = {
        role: 'user',
        content: qText,
        timestamp: now,
      };
      const assistantMsg: AdmissionMessage = {
        role: 'assistant',
        content: res.reply,
        eligibilitySummary: res.eligibilitySummary,
        admissionProcessSteps: res.admissionProcessSteps,
        requiredDocuments: res.requiredDocuments,
        suggestedPrograms: res.suggestedPrograms,
        guidanceDisclaimer: res.guidanceDisclaimer,
        timestamp: now,
      };

      const nextMessages = [...(activeConv?.messages ?? []), userMsg, assistantMsg];

      if (activeConv) {
        await updateAdmissionConversation(activeConv.id, {
          title: activeConv.title,
          academicQualification: qualification.trim(),
          targetDegree: targetDegree.trim(),
          preferredField: preferredField.trim(),
          messages: nextMessages,
        });
      } else {
        const newId = await createAdmissionConversation({
          userId: currentUser.uid,
          title: qText.slice(0, 80),
          academicQualification: qualification.trim(),
          targetDegree: targetDegree.trim(),
          preferredField: preferredField.trim(),
          messages: nextMessages,
        });
        setSelectedId(newId);
        await addNotification({
          userId: currentUser.uid,
          title: 'Admission Consultation Saved',
          message: `Guidance saved for ${targetDegree}.`,
          module: 'Admission Assistant',
        });
      }

      setQuestion('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Admission Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const latestAssistantMsg = [...(activeConv?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'assistant');

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
              Module 01 · AI Admission Assistant
            </span>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Academic Eligibility & Admission Counselor
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed max-w-2xl">
              Enter your current academic qualifications to receive structured eligibility guidance, document
              checklists, admission process steps, and course recommendations powered by Gemini AI.
            </p>
          </div>
          <div className="mt-4 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
            <Info className="w-4 h-4 text-blue-700 dark:text-cyan-400 shrink-0 mt-0.5" />
            <span>
              <strong>Guidance Notice:</strong> Responses provide general admission guidance and never invent official
              cutoffs or application deadlines. Always confirm institution-specific dates and cutoff scores on official
              university portals.
            </span>
          </div>
        </div>
        <div className="lg:col-span-4 min-h-[180px] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">
          <img
            src="/src/assets/images/module_admission_campus_1797157945536.jpg"
            alt="University admission campus atrium"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar: Saved Conversations & Profile Context */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Your Academic Context
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Current Qualification *
              </label>
              <input
                type="text"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="e.g., High School PCM 91% / B.Tech CSE 8.4 GPA"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Target Degree Level *
              </label>
              <select
                value={targetDegree}
                onChange={(e) => setTargetDegree(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option>Bachelor / Undergraduate</option>
                <option>Master / Graduate (M.S. / M.Tech / MBA)</option>
                <option>Diploma / Certificate</option>
                <option>Ph.D. / Doctoral Research</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Preferred Field / Country (Optional)
              </label>
              <input
                type="text"
                value={preferredField}
                onChange={(e) => setPreferredField(e.target.value)}
                placeholder="e.g., Computer Science, Data Analytics"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Saved Consultations
              </h2>
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-cyan-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                New Chat
              </button>
            </div>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                Your admission guidance threads will appear here.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                      conv.id === selectedId
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectConversation(conv)}
                      className="text-left truncate flex-1 font-medium"
                    >
                      {conv.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteChat(conv.id)}
                      aria-label="Delete consultation"
                      className="text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Chat & Structured Breakdown */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col min-h-[420px]">
            <div className="flex-1 space-y-4 overflow-y-auto max-h-[420px] pr-1 mb-4">
              {!activeConv || activeConv.messages.length === 0 ? (
                <div className="py-6 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                    <GraduationCap className="w-4 h-4 text-blue-700 dark:text-cyan-400" />
                    Start an admission question or try a prompt below:
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {STARTER_PROMPTS.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => void sendQuestion(sp)}
                        className="text-left text-xs p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-cyan-500 text-slate-700 dark:text-slate-300 transition-colors"
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeConv.messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-xl text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-blue-700 text-white ml-8'
                        : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mr-4 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="text-[11px] font-medium opacity-75 mb-1">
                      {msg.role === 'user' ? 'You' : 'EduNex AI Admission Advisor'}
                    </div>
                    <p className="whitespace-pre-line">{msg.content}</p>
                    {msg.guidanceDisclaimer && (
                      <p className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        {msg.guidanceDisclaimer}
                      </p>
                    )}
                  </div>
                ))
              )}
              {loading && (
                <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-cyan-400 py-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing qualifications and preparing admission guidance...
                </div>
              )}
            </div>

            {error && (
              <div className="mb-3 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => void sendQuestion()}
                    className="ml-2 underline font-semibold"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuestion();
              }}
              className="flex items-center gap-3 pt-3 border-t border-slate-200 dark:border-slate-800"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about eligibility, admission steps, required documents, or degree paths..."
                className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                Ask
              </button>
            </form>
          </div>

          {/* Structured Admission Guidance Panels from Latest Assistant Reply */}
          {latestAssistantMsg && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  <CheckSquare className="w-4 h-4 text-blue-700 dark:text-cyan-400" />
                  General Eligibility Guidance
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {latestAssistantMsg.eligibilitySummary}
                </p>
                {latestAssistantMsg.suggestedPrograms && latestAssistantMsg.suggestedPrograms.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white mb-1.5">
                      Suggested Degree & Program Tracks
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                      {latestAssistantMsg.suggestedPrograms.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div>
                  <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                    <FileCheck2 className="w-4 h-4 text-blue-700 dark:text-cyan-400" />
                    Required Documents Checklist
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                    {(latestAssistantMsg.requiredDocuments ?? []).map((docItem, i) => (
                      <li key={i}>{docItem}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                    <BookMarked className="w-4 h-4 text-blue-700 dark:text-cyan-400" />
                    Typical Admission Process
                  </div>
                  <ol className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4">
                    {(latestAssistantMsg.admissionProcessSteps ?? []).map((step, i) => (
                      <li key={i}>{step}</li>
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
