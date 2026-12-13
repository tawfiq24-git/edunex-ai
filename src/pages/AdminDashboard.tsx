import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookPlus,
  CheckCircle2,
  Database,
  Edit3,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { BarComparisonChart } from '../components/Charts';
import {
  adminUpdateStudentProfile,
  createCourse,
  deleteCourse,
  seedDemoCohortData,
  updateCourse,
} from '../lib/firestoreService';
import type {
  AcademicRecord,
  AdmissionConversationDoc,
  CareerRecommendationDoc,
  CourseDoc,
  InterviewSessionDoc,
  LearningRoadmapDoc,
  ResumeAnalysisDoc,
  StudentProfile,
  UserDoc,
} from '../types';

interface AdminDashboardProps {
  currentUser: UserDoc;
  allUsers: UserDoc[];
  students: StudentProfile[];
  courses: CourseDoc[];
  academicRecords: AcademicRecord[];
  resumeAnalyses: ResumeAnalysisDoc[];
  careerRecs: CareerRecommendationDoc[];
  roadmaps: LearningRoadmapDoc[];
  interviewSessions: InterviewSessionDoc[];
  admissionChats: AdmissionConversationDoc[];
  onRefreshAll: () => Promise<void>;
}

export function AdminDashboard({
  currentUser,
  allUsers,
  students,
  courses,
  academicRecords,
  resumeAnalyses,
  careerRecs,
  roadmaps,
  interviewSessions,
  admissionChats,
  onRefreshAll,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'students' | 'courses'>('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'graduated'>('all');
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Edit Student modal/inline state
  const [editingStudent, setEditingStudent] = useState<StudentProfile | null>(null);
  const [editProgram, setEditProgram] = useState('');
  const [editSemester, setEditSemester] = useState('');
  const [editGpa, setEditGpa] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'inactive' | 'graduated'>('active');
  const [savingStudent, setSavingStudent] = useState(false);

  // Course creation state
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [courseDomain, setCourseDomain] = useState('Software Development');
  const [courseLevel, setCourseLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [courseInstructor, setCourseInstructor] = useState('');
  const [courseCredits, setCourseCredits] = useState('4');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseUrl, setCourseUrl] = useState('');
  const [savingCourse, setSavingCourse] = useState(false);

  const activeStudents = useMemo(() => students.filter((s) => s.status === 'active'), [students]);
  const avgGpa = useMemo(() => {
    if (students.length === 0) return 0;
    return students.reduce((acc, s) => acc + Number(s.gpa || 0), 0) / students.length;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
      const matchesQuery =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.program.toLowerCase().includes(q) ||
        s.institution.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [students, searchTerm, statusFilter]);

  const moduleUsageData = [
    { label: 'Admissions', value: admissionChats.length, unit: '' },
    { label: 'Predictions', value: academicRecords.length, unit: '' },
    { label: 'Resumes', value: resumeAnalyses.length, unit: '' },
    { label: 'Careers', value: careerRecs.length, unit: '' },
    { label: 'Roadmaps', value: roadmaps.length, unit: '' },
    { label: 'Interviews', value: interviewSessions.length, unit: '' },
  ];
  const maxUsage = Math.max(10, ...moduleUsageData.map((d) => d.value + 2));

  const handleSeedDemo = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      await seedDemoCohortData(currentUser.uid);
      await onRefreshAll();
      setFeedback({ type: 'ok', text: 'Sample cohort students and courses loaded into Firestore.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load sample cohort.' });
    } finally {
      setSeeding(false);
    }
  };

  const openEditStudent = (s: StudentProfile) => {
    setEditingStudent(s);
    setEditProgram(s.program);
    setEditSemester(s.semester);
    setEditGpa(String(s.gpa));
    setEditStatus(s.status);
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setSavingStudent(true);
    setFeedback(null);
    try {
      await adminUpdateStudentProfile(editingStudent.id, {
        program: editProgram,
        semester: editSemester,
        gpa: Math.min(10, Math.max(0, Number(editGpa) || 0)),
        status: editStatus,
      });
      setEditingStudent(null);
      await onRefreshAll();
      setFeedback({ type: 'ok', text: `Updated record for ${editingStudent.fullName}.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setSavingStudent(false);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim() || !courseCode.trim() || !courseInstructor.trim() || !courseDesc.trim()) {
      setFeedback({ type: 'err', text: 'Title, code, instructor, and description are required.' });
      return;
    }
    setSavingCourse(true);
    setFeedback(null);
    try {
      await createCourse({
        title: courseTitle.trim(),
        code: courseCode.trim().toUpperCase(),
        domain: courseDomain,
        level: courseLevel,
        instructor: courseInstructor.trim(),
        credits: Math.max(1, Math.min(12, Math.round(Number(courseCredits) || 3))),
        description: courseDesc.trim(),
        resourceUrl: courseUrl.trim() || undefined,
        isActive: true,
        createdBy: currentUser.uid,
      });
      setCourseTitle('');
      setCourseCode('');
      setCourseInstructor('');
      setCourseDesc('');
      setCourseUrl('');
      await onRefreshAll();
      setFeedback({ type: 'ok', text: 'Course added to platform catalog.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create course.' });
    } finally {
      setSavingCourse(false);
    }
  };

  const handleToggleCourse = async (c: CourseDoc) => {
    try {
      await updateCourse(c.id, { isActive: !c.isActive });
      await onRefreshAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update course status.' });
    }
  };

  const handleDeleteCourse = async (id: string) => {
    try {
      await deleteCourse(id);
      await onRefreshAll();
      setFeedback({ type: 'ok', text: 'Course removed from catalog.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to delete course.' });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
            Institutional Operations · Admin Access Only
          </span>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
            Administrator Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedDemo()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
            Load Sample Cohort & Courses
          </button>
        </div>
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

      {/* Segmented Navigation Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
        {(['overview', 'students', 'courses'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap ${
              activeTab === tab
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab === 'overview' ? 'Analytics Overview' : tab === 'students' ? 'Student Management' : 'Course Catalog'}
          </button>
        ))}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Registered Students</div>
          <div className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {students.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {allUsers.length} authenticated user accounts
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Students</div>
          <div className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {activeStudents.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Currently enrolled across programs
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Cohort Average GPA</div>
          <div className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {avgGpa.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">10-point institutional scale</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Managed Courses</div>
          <div className="mt-2 text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-white">
            {courses.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {courses.filter((c) => c.isActive).length} active resources
          </div>
        </div>
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
              Module Activity Statistics
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Total persisted sessions and analyses across Firestore collections
            </p>
            <BarComparisonChart
              data={moduleUsageData}
              primaryLabel="Recorded Sessions"
              maxValue={maxUsage}
            />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
              Student Performance Snapshot
            </h2>
            {students.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                No student profiles registered yet. Use "Load Sample Cohort & Courses" above or wait for student
                registrations.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">Student</th>
                      <th className="py-2 pr-3 font-medium">Program</th>
                      <th className="py-2 pr-3 font-medium text-right">GPA</th>
                      <th className="py-2 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {students.slice(0, 6).map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">{s.fullName}</td>
                        <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{s.program}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{s.gpa.toFixed(2)}</td>
                        <td className="py-2.5 text-right capitalize text-xs text-slate-600 dark:text-slate-300">
                          {s.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'students' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, email, institution, or program..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
              {(['all', 'active', 'inactive', 'graduated'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {editingStudent && (
            <form
              onSubmit={(e) => void handleSaveStudentEdit(e)}
              className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Edit Student: {editingStudent.fullName}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={editProgram}
                  onChange={(e) => setEditProgram(e.target.value)}
                  placeholder="Program"
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={editSemester}
                  onChange={(e) => setEditSemester(e.target.value)}
                  placeholder="Semester"
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={editGpa}
                  onChange={(e) => setEditGpa(e.target.value)}
                  placeholder="GPA"
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                />
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as 'active' | 'inactive' | 'graduated')}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="graduated">Graduated</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={savingStudent}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800"
              >
                {savingStudent ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Name & Email</th>
                  <th className="py-2.5 pr-4 font-medium">Program & Institution</th>
                  <th className="py-2.5 pr-4 font-medium">Semester</th>
                  <th className="py-2.5 pr-4 font-medium text-right">GPA</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900 dark:text-white">{s.fullName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{s.email}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="text-slate-800 dark:text-slate-200">{s.program}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{s.institution}</div>
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{s.semester}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums font-medium">{s.gpa.toFixed(2)}</td>
                    <td className="py-3 pr-4 capitalize text-xs">
                      {s.status} {s.isDemo ? '· Sample' : ''}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditStudent(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredStudents.length === 0 && (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                No matching student records found.
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'courses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => void handleCreateCourse(e)}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <BookPlus className="w-4 h-4 text-blue-700 dark:text-cyan-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Add Course or Resource
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Course Title *
                </label>
                <input
                  type="text"
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  placeholder="Cloud Native Security"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Course Code *
                </label>
                <input
                  type="text"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="CYB-402"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Credits *</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  required
                  value={courseCredits}
                  onChange={(e) => setCourseCredits(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Domain</label>
                <select
                  value={courseDomain}
                  onChange={(e) => setCourseDomain(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option>Software Development</option>
                  <option>Data Science</option>
                  <option>Artificial Intelligence</option>
                  <option>Cybersecurity</option>
                  <option>Cloud Computing</option>
                  <option>Web Development</option>
                  <option>UI/UX Design</option>
                  <option>Business Analytics</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Level</label>
                <select
                  value={courseLevel}
                  onChange={(e) => setCourseLevel(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Instructor *
                </label>
                <input
                  type="text"
                  required
                  value={courseInstructor}
                  onChange={(e) => setCourseInstructor(e.target.value)}
                  placeholder="Prof. Jordan Wells"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Resource URL
                </label>
                <input
                  type="url"
                  value={courseUrl}
                  onChange={(e) => setCourseUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  placeholder="Key syllabus topics and learning outcomes..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingCourse}
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white"
            >
              {savingCourse ? 'Publishing Course...' : 'Publish Course'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
              Course & Learning Resource Directory ({courses.length})
            </h2>
            {courses.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                No courses published yet. Add a course on the left or load sample cohort courses.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {courses.map((c) => (
                  <div key={c.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-cyan-400">
                          {c.code}
                        </span>
                        <span className="font-semibold text-sm text-slate-900 dark:text-white">{c.title}</span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {c.domain} · {c.level} · {c.credits} credits · {c.instructor} ·{' '}
                        {c.isActive ? 'Active' : 'Archived'}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {c.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleCourse(c)}
                        className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {c.isActive ? 'Archive' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCourse(c.id)}
                        aria-label={`Delete ${c.title}`}
                        className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
