import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Shield, UserPlus } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { addNotification, saveStudentProfile } from '../lib/firestoreService';
import type { AppView, StudentProfile, UserDoc } from '../types';

interface LoginPageProps {
  onNavigate: (view: AppView) => void;
  onAuthSuccess: () => void;
}

export function LoginPage({ onNavigate, onAuthSuccess }: LoginPageProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onAuthSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in popup was closed before completion. Please try again.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-12 px-6">
      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          <div className="mb-6">
            <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
              EduNex AI · Account Access
            </span>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Sign in to your workspace
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Access your student intelligence dashboard, resume analyses, learning roadmaps, and interview practice
              sessions.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {loading ? 'Connecting with Google...' : 'Continue with Google'}
          </button>

          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-start gap-2">
              <Shield className="w-4 h-4 text-blue-700 dark:text-cyan-400 shrink-0 mt-0.5" />
              <span>
                Verified Google authentication protects your academic records, resume reports, and interview scores.
              </span>
            </div>
            <div className="flex items-center justify-between pt-2">
              <span>New student to EduNex AI?</span>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="font-semibold text-blue-700 dark:text-cyan-400 hover:underline"
              >
                Register Student Profile
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RegisterPageProps {
  currentUser: UserDoc | null;
  existingProfile: StudentProfile | null;
  onNavigate: (view: AppView) => void;
  onProfileSaved: () => Promise<void>;
}

export function RegisterPage({
  currentUser,
  existingProfile,
  onNavigate,
  onProfileSaved,
}: RegisterPageProps) {
  const [authLoading, setAuthLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [fullName, setFullName] = useState(existingProfile?.fullName || currentUser?.displayName || '');
  const [phone, setPhone] = useState(existingProfile?.phone || '');
  const [institution, setInstitution] = useState(existingProfile?.institution || '');
  const [program, setProgram] = useState(existingProfile?.program || '');
  const [semester, setSemester] = useState(existingProfile?.semester || 'Semester 1');
  const [graduationYear, setGraduationYear] = useState(String(existingProfile?.graduationYear || 2027));
  const [gpa, setGpa] = useState(String(existingProfile?.gpa ?? 8.2));
  const [skillsText, setSkillsText] = useState(existingProfile?.skills.join(', ') || '');
  const [certificationsText, setCertificationsText] = useState(existingProfile?.certifications.join(', ') || '');
  const [interestsText, setInterestsText] = useState(existingProfile?.interests.join(', ') || '');
  const [careerGoal, setCareerGoal] = useState(existingProfile?.careerGoal || '');
  const [studyHours, setStudyHours] = useState(String(existingProfile?.studyHoursPerWeek ?? 10));
  const [bio, setBio] = useState(existingProfile?.bio || '');

  const handleConnectGoogle = async () => {
    setError('');
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setError('Please connect your Google account first to complete registration.');
      return;
    }

    if (!fullName.trim() || !institution.trim() || !program.trim()) {
      setError('Full Name, Institution, and Academic Program are required.');
      return;
    }

    const parsedGpa = Number(gpa);
    const parsedYear = Number(graduationYear);
    if (Number.isNaN(parsedGpa) || parsedGpa < 0 || parsedGpa > 10) {
      setError('GPA must be between 0 and 10.');
      return;
    }
    if (Number.isNaN(parsedYear) || parsedYear < 2000 || parsedYear > 2040) {
      setError('Graduation year must be between 2000 and 2040.');
      return;
    }

    const splitCsv = (txt: string) =>
      txt
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    setError('');
    setSaving(true);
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
          graduationYear: Math.round(parsedYear),
          gpa: parsedGpa,
          skills: splitCsv(skillsText),
          certifications: splitCsv(certificationsText),
          interests: splitCsv(interestsText),
          enrolledCourses: existingProfile?.enrolledCourses ?? [],
          careerGoal: careerGoal.trim(),
          studyHoursPerWeek: Math.max(1, Math.min(80, Math.round(Number(studyHours) || 10))),
          bio: bio.trim(),
          status: 'active',
          isDemo: false,
        },
        !existingProfile
      );

      if (!existingProfile) {
        await addNotification({
          userId: currentUser.uid,
          title: 'Welcome to EduNex AI',
          message: 'Your student profile is registered. Explore all seven intelligence modules from your dashboard.',
          module: 'Registration',
        });
      }

      await onProfileSaved();
      onNavigate('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-6">
      <div className="max-w-3xl mx-auto">
        <button
          type="button"
          onClick={() => onNavigate(currentUser ? 'dashboard' : 'landing')}
          className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          {currentUser ? 'Back to Dashboard' : 'Back to Home'}
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
                Smart Student Onboarding
              </span>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
                Student Registration
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Create your verified academic and career profile to personalize predictions, roadmaps, and mock
                interviews.
              </p>
            </div>
            <UserPlus className="w-6 h-6 text-blue-700 dark:text-cyan-400 shrink-0" />
          </div>

          {!currentUser ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 max-w-md mx-auto">
                Step 1: Verify your email identity with Google before entering your student academic details.
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={handleConnectGoogle}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors"
              >
                {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Continue with Google to Register
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="pt-6 space-y-6">
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3.5 py-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Signed in as {currentUser.email}</span>
              </div>

              {error && (
                <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Priya Sharma"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 555 234 5678"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Institution / University *
                  </label>
                  <input
                    type="text"
                    required
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g., State Institute of Technology"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Degree & Major *
                  </label>
                  <input
                    type="text"
                    required
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    placeholder="e.g., B.Tech Computer Science"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Current Semester *
                  </label>
                  <input
                    type="text"
                    required
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="Semester 5"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Grad Year *
                    </label>
                    <input
                      type="number"
                      min={2000}
                      max={2040}
                      required
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      GPA (0–10) *
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={10}
                      required
                      value={gpa}
                      onChange={(e) => setGpa(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Target Career Goal
                  </label>
                  <input
                    type="text"
                    value={careerGoal}
                    onChange={(e) => setCareerGoal(e.target.value)}
                    placeholder="e.g., Full-Stack AI Engineer"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Weekly Study Hours
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={studyHours}
                    onChange={(e) => setStudyHours(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Technical & Core Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="Python, TypeScript, React, Data Structures, SQL"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Certifications (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={certificationsText}
                    onChange={(e) => setCertificationsText(e.target.value)}
                    placeholder="AWS Cloud Practitioner, Google Data Analytics"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Academic & Career Interests (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={interestsText}
                    onChange={(e) => setInterestsText(e.target.value)}
                    placeholder="Machine Learning, Cloud Systems, Product Design"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Short Academic Summary / Bio
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share your academic focus, projects, or admission goals..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {saving ? 'Saving Profile...' : existingProfile ? 'Update Registration' : 'Complete Registration'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
