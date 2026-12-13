import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, LogOut, Moon, ShieldCheck, Sun } from 'lucide-react';
import { saveStudentProfile } from '../lib/firestoreService';
import type { StudentProfile, UserDoc } from '../types';

interface ProfileSettingsPageProps {
  currentUser: UserDoc;
  studentProfile: StudentProfile | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onProfileUpdated: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export function ProfileSettingsPage({
  currentUser,
  studentProfile,
  darkMode,
  onToggleDarkMode,
  onProfileUpdated,
  onLogout,
}: ProfileSettingsPageProps) {
  const [fullName, setFullName] = useState(studentProfile?.fullName || currentUser.displayName);
  const [phone, setPhone] = useState(studentProfile?.phone || '');
  const [institution, setInstitution] = useState(studentProfile?.institution || '');
  const [program, setProgram] = useState(studentProfile?.program || '');
  const [semester, setSemester] = useState(studentProfile?.semester || 'Semester 1');
  const [graduationYear, setGraduationYear] = useState(String(studentProfile?.graduationYear || 2027));
  const [gpa, setGpa] = useState(String(studentProfile?.gpa ?? 8.0));
  const [careerGoal, setCareerGoal] = useState(studentProfile?.careerGoal || '');
  const [studyHours, setStudyHours] = useState(String(studentProfile?.studyHoursPerWeek ?? 10));
  const [skillsCsv, setSkillsCsv] = useState(studentProfile?.skills.join(', ') || '');
  const [certsCsv, setCertsCsv] = useState(studentProfile?.certifications.join(', ') || '');
  const [interestsCsv, setInterestsCsv] = useState(studentProfile?.interests.join(', ') || '');
  const [bio, setBio] = useState(studentProfile?.bio || '');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !institution.trim() || !program.trim()) {
      setFeedback({ type: 'err', text: 'Full Name, Institution, and Program are required.' });
      return;
    }

    const toArr = (s: string) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

    setSaving(true);
    setFeedback(null);
    try {
      await saveStudentProfile(
        currentUser.uid,
        {
          userId: currentUser.uid,
          fullName: fullName.trim(),
          email: currentUser.email,
          phone: phone.trim(),
          institution: institution.trim(),
          program: program.trim(),
          semester: semester.trim() || 'Semester 1',
          graduationYear: Math.max(2000, Math.min(2040, Math.round(Number(graduationYear) || 2027))),
          gpa: Math.max(0, Math.min(10, Number(gpa) || 0)),
          skills: toArr(skillsCsv),
          certifications: toArr(certsCsv),
          interests: toArr(interestsCsv),
          enrolledCourses: studentProfile?.enrolledCourses ?? [],
          careerGoal: careerGoal.trim(),
          studyHoursPerWeek: Math.max(1, Math.min(80, Math.round(Number(studyHours) || 10))),
          bio: bio.trim(),
          status: studentProfile?.status ?? 'active',
          isDemo: false,
        },
        !studentProfile
      );
      await onProfileUpdated();
      setFeedback({ type: 'ok', text: 'Profile and preferences updated successfully.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save profile.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">Account & Preferences</span>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Profile & Settings
        </h1>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Account & Theme Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={currentUser.photoUrl || '/src/assets/images/avatar_student_default_1797157947030.jpg'}
            alt={currentUser.displayName}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
          />
          <div>
            <div className="font-display font-semibold text-base text-slate-900 dark:text-white">
              {currentUser.displayName}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{currentUser.email}</div>
            <div className="inline-flex items-center gap-1.5 text-xs text-blue-700 dark:text-cyan-400 mt-1 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Role: {currentUser.role === 'admin' ? 'Administrator' : 'Student'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Profile Editor */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Academic & Career Profile Details
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Institution *</label>
            <input
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Academic Program *
            </label>
            <input
              type="text"
              required
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Semester</label>
            <input
              type="text"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Grad Year</label>
              <input
                type="number"
                min={2000}
                max={2040}
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">GPA (0–10)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Career Goal</label>
            <input
              type="text"
              value={careerGoal}
              onChange={(e) => setCareerGoal(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Weekly Study Hours
            </label>
            <input
              type="number"
              min={1}
              max={80}
              value={studyHours}
              onChange={(e) => setStudyHours(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Skills (comma-separated)
          </label>
          <input
            type="text"
            value={skillsCsv}
            onChange={(e) => setSkillsCsv(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Certifications (comma-separated)
            </label>
            <input
              type="text"
              value={certsCsv}
              onChange={(e) => setCertsCsv(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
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
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Bio / Summary</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
