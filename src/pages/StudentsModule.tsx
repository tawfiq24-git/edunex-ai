import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { ProgressBar } from '../components/Charts';
import {
  addAttendanceRecord,
  deleteAttendanceRecord,
  saveStudentProfile,
  updateAttendanceCounts,
} from '../lib/firestoreService';
import type {
  AcademicRecord,
  AttendanceRecord,
  CourseDoc,
  StudentProfile,
  UserDoc,
} from '../types';

interface StudentsModuleProps {
  currentUser: UserDoc;
  myProfile: StudentProfile | null;
  allStudents: StudentProfile[];
  courses: CourseDoc[];
  attendance: AttendanceRecord[];
  academicRecords: AcademicRecord[];
  onRefresh: () => Promise<void>;
}

export function StudentsModule({
  currentUser,
  myProfile,
  allStudents,
  courses,
  attendance,
  academicRecords,
  onRefresh,
}: StudentsModuleProps) {
  const isAdmin = currentUser.role === 'admin';
  const [search, setSearch] = useState('');
  const [selectedProfileId, setSelectedProfileId] = useState<string>(myProfile?.id || allStudents[0]?.id || '');

  const activeProfile =
    allStudents.find((s) => s.id === selectedProfileId) || myProfile || allStudents[0] || null;

  // Profile editor state
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(activeProfile?.fullName || currentUser.displayName);
  const [phone, setPhone] = useState(activeProfile?.phone || '');
  const [institution, setInstitution] = useState(activeProfile?.institution || '');
  const [program, setProgram] = useState(activeProfile?.program || '');
  const [semester, setSemester] = useState(activeProfile?.semester || 'Semester 1');
  const [gpa, setGpa] = useState(String(activeProfile?.gpa ?? 8.0));
  const [skillsCsv, setSkillsCsv] = useState(activeProfile?.skills.join(', ') || '');
  const [certsCsv, setCertsCsv] = useState(activeProfile?.certifications.join(', ') || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Attendance form state
  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const [attended, setAttended] = useState('18');
  const [total, setTotal] = useState('20');
  const [term, setTerm] = useState('Fall 2026');
  const [savingAtt, setSavingAtt] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const visibleStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allStudents.filter(
      (s) =>
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.program.toLowerCase().includes(q) ||
        s.institution.toLowerCase().includes(q)
    );
  }, [allStudents, search]);

  const studentAttendance = useMemo(() => {
    if (!activeProfile) return [];
    return attendance.filter((a) => a.studentProfileId === activeProfile.id || a.userId === activeProfile.userId);
  }, [attendance, activeProfile]);

  const studentAcademics = useMemo(() => {
    if (!activeProfile) return [];
    return academicRecords.filter(
      (r) => r.studentProfileId === activeProfile.id || r.userId === activeProfile.userId
    );
  }, [academicRecords, activeProfile]);

  const overallAttendancePct = useMemo(() => {
    if (studentAttendance.length === 0) return null;
    const sumAtt = studentAttendance.reduce((acc, a) => acc + a.attendedClasses, 0);
    const sumTot = studentAttendance.reduce((acc, a) => acc + a.totalClasses, 0);
    return sumTot > 0 ? Math.round((sumAtt / sumTot) * 1000) / 10 : 0;
  }, [studentAttendance]);

  const startEditProfile = (p: StudentProfile | null) => {
    setFullName(p?.fullName || currentUser.displayName);
    setPhone(p?.phone || '');
    setInstitution(p?.institution || '');
    setProgram(p?.program || '');
    setSemester(p?.semester || 'Semester 1');
    setGpa(String(p?.gpa ?? 8.0));
    setSkillsCsv(p?.skills.join(', ') || '');
    setCertsCsv(p?.certifications.join(', ') || '');
    setEditing(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !institution.trim() || !program.trim()) {
      setFeedback({ type: 'err', text: 'Full Name, Institution, and Program are required.' });
      return;
    }

    const targetId = activeProfile?.id || currentUser.uid;
    const targetUserId = activeProfile?.userId || currentUser.uid;
    const splitCsv = (s: string) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

    setSavingProfile(true);
    setFeedback(null);
    try {
      await saveStudentProfile(
        targetId,
        {
          userId: targetUserId,
          fullName: fullName.trim(),
          email: activeProfile?.email || currentUser.email,
          phone: phone.trim(),
          institution: institution.trim(),
          program: program.trim(),
          semester: semester.trim(),
          graduationYear: activeProfile?.graduationYear ?? 2027,
          gpa: Math.min(10, Math.max(0, Number(gpa) || 0)),
          skills: splitCsv(skillsCsv),
          certifications: splitCsv(certsCsv),
          interests: activeProfile?.interests ?? [],
          enrolledCourses: activeProfile?.enrolledCourses ?? [],
          careerGoal: activeProfile?.careerGoal,
          studyHoursPerWeek: activeProfile?.studyHoursPerWeek ?? 10,
          bio: activeProfile?.bio,
          status: activeProfile?.status ?? 'active',
          isDemo: activeProfile?.isDemo ?? false,
        },
        !activeProfile
      );
      setEditing(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Student profile saved successfully.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleEnroll = async (code: string) => {
    if (!activeProfile) return;
    const current = activeProfile.enrolledCourses ?? [];
    const next = current.includes(code) ? current.filter((c) => c !== code) : [...current, code];
    try {
      await saveStudentProfile(
        activeProfile.id,
        { ...activeProfile, enrolledCourses: next },
        false
      );
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Enrollment update failed.' });
    }
  };

  const handleAddAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile || !courseCode.trim() || !courseName.trim()) {
      setFeedback({ type: 'err', text: 'Select a student profile and enter course code & name.' });
      return;
    }
    setSavingAtt(true);
    setFeedback(null);
    try {
      await addAttendanceRecord({
        userId: activeProfile.userId,
        studentProfileId: activeProfile.id,
        courseCode: courseCode.trim().toUpperCase(),
        courseName: courseName.trim(),
        attendedClasses: Number(attended) || 0,
        totalClasses: Number(total) || 1,
        percentage: 0,
        term: term.trim() || 'Fall 2026',
      });
      setCourseCode('');
      setCourseName('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Attendance record logged.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to log attendance.' });
    } finally {
      setSavingAtt(false);
    }
  };

  const handleIncrementAttendance = async (rec: AttendanceRecord, present: boolean) => {
    try {
      await updateAttendanceCounts(
        rec.id,
        rec.attendedClasses + (present ? 1 : 0),
        rec.totalClasses + 1,
        rec.term
      );
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
            Module 02 · Smart Student Management
          </span>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {isAdmin ? 'Student Records, Enrollment & Attendance' : 'My Academic Profile, Courses & Attendance'}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => startEditProfile(activeProfile)}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap self-start sm:self-auto"
        >
          {activeProfile ? 'Update Student Details' : 'Create Student Profile'}
        </button>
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

      {isAdmin && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter student roster..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <select
            value={activeProfile?.id || ''}
            onChange={(e) => {
              setSelectedProfileId(e.target.value);
              setEditing(false);
            }}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 min-w-[240px]"
          >
            {visibleStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} — {s.program}
              </option>
            ))}
          </select>
        </div>
      )}

      {editing && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Edit Academic Profile
            </h2>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Institution"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              placeholder="Program / Major"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="Semester"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              required
              value={gpa}
              onChange={(e) => setGpa(e.target.value)}
              placeholder="GPA"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
            />
            <input
              type="text"
              value={skillsCsv}
              onChange={(e) => setSkillsCsv(e.target.value)}
              placeholder="Skills (comma-separated)"
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <input
              type="text"
              value={certsCsv}
              onChange={(e) => setCertsCsv(e.target.value)}
              placeholder="Certifications (comma-separated)"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white"
          >
            {savingProfile ? 'Saving...' : 'Save Student Profile'}
          </button>
        </form>
      )}

      {!activeProfile ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
            No student profile found yet. Click "Create Student Profile" above to set up academic details.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Student Overview & Course Enrollment */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {activeProfile.fullName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeProfile.email} {activeProfile.phone ? `· ${activeProfile.phone}` : ''}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-blue-700 dark:text-cyan-400">
                  GPA {activeProfile.gpa.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Institution</div>
                  <div className="font-medium text-slate-900 dark:text-white mt-0.5">{activeProfile.institution}</div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Program & Term</div>
                  <div className="font-medium text-slate-900 dark:text-white mt-0.5">
                    {activeProfile.program} · {activeProfile.semester}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs space-y-2">
                <div>
                  <span className="font-medium text-slate-700 dark:text-slate-300">Skills: </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {activeProfile.skills.length > 0 ? activeProfile.skills.join(' · ') : 'None added yet'}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-slate-700 dark:text-slate-300">Certifications: </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {activeProfile.certifications.length > 0
                      ? activeProfile.certifications.join(' · ')
                      : 'None added yet'}
                  </span>
                </div>
              </div>
            </div>

            {/* Course Enrollment */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <div className="flex items-center gap-2 mb-3">
                <BookOpenCheck className="w-4 h-4 text-blue-700 dark:text-cyan-400" />
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Course Enrollment
                </h2>
              </div>
              {courses.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No institutional courses published yet. Administrators can publish courses in the Admin Console.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {courses
                    .filter((c) => c.isActive)
                    .map((course) => {
                      const enrolled = activeProfile.enrolledCourses.includes(course.code);
                      return (
                        <div key={course.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {course.code} · {course.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {course.instructor} · {course.credits} credits
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleToggleEnroll(course.code)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md shrink-0 transition-colors ${
                              enrolled
                                ? 'bg-blue-700 text-white hover:bg-blue-800'
                                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {enrolled ? 'Enrolled' : 'Enroll'}
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Attendance Tracking & Academic History */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-blue-700 dark:text-cyan-400" />
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Attendance Tracking
                  </h2>
                </div>
                {overallAttendancePct !== null && (
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                    Overall: {overallAttendancePct}%
                  </span>
                )}
              </div>

              <form onSubmit={(e) => void handleAddAttendance(e)} className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <input
                  type="text"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="Code (CS-301)"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
                <input
                  type="text"
                  required
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="Course Name"
                  className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={attended}
                    onChange={(e) => setAttended(e.target.value)}
                    title="Attended Classes"
                    className="w-full px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                  />
                  <span className="text-xs text-slate-400">/</span>
                  <input
                    type="number"
                    min={1}
                    value={total}
                    onChange={(e) => setTotal(e.target.value)}
                    title="Total Classes"
                    className="w-full px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingAtt}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Log
                </button>
              </form>

              {studentAttendance.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                  No attendance records yet. Log your first course attendance entry above.
                </p>
              ) : (
                <div className="space-y-4">
                  {studentAttendance.map((rec) => (
                    <div key={rec.id} className="pt-3 border-t border-slate-200 dark:border-slate-800 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div>
                          <span className="font-mono text-xs font-semibold text-blue-700 dark:text-cyan-400 mr-2">
                            {rec.courseCode}
                          </span>
                          <span className="text-sm font-medium text-slate-900 dark:text-white">{rec.courseName}</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
                            · {rec.attendedClasses}/{rec.totalClasses} classes ({rec.term})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleIncrementAttendance(rec, true)}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            + Present
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleIncrementAttendance(rec, false)}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            + Absent
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteAttendanceRecord(rec.id).then(onRefresh)}
                            aria-label="Delete attendance"
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <ProgressBar
                        value={rec.percentage}
                        tone={rec.percentage >= 75 ? 'emerald' : 'amber'}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Academic Performance History */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Academic Performance Records
              </h2>
              {studentAcademics.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No semester prediction records found for this student.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {studentAcademics.map((rec) => (
                    <div key={rec.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">{rec.semesterLabel}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {rec.subjects.length} subjects · Attendance {rec.overallAttendance}% · Prior GPA{' '}
                          {rec.previousGpa}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono tabular-nums font-semibold text-blue-700 dark:text-cyan-400">
                          {Math.round(rec.predictedScore)}%
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{rec.predictedGradeBand}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
