import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { auth } from './lib/firebase';
import {
  getMyStudentProfile,
  listAcademicRecords,
  listAdmissionConversations,
  listAllUsersAdmin,
  listAttendance,
  listCareerRecommendations,
  listCourses,
  listInterviewSessions,
  listLearningRoadmaps,
  listMyNotifications,
  listResumeAnalyses,
  listStudentProfiles,
  syncUserAccount,
} from './lib/firestoreService';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdmissionModule } from './pages/AdmissionModule';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { CareerModule } from './pages/CareerModule';
import { InterviewModule } from './pages/InterviewModule';
import { LandingPage } from './pages/LandingPage';
import { LearningModule } from './pages/LearningModule';
import { PerformanceModule } from './pages/PerformanceModule';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { ResumeModule } from './pages/ResumeModule';
import { StudentDashboard } from './pages/StudentDashboard';
import { StudentsModule } from './pages/StudentsModule';
import type {
  AcademicRecord,
  AdmissionConversationDoc,
  AppView,
  AttendanceRecord,
  CareerRecommendationDoc,
  CourseDoc,
  InterviewSessionDoc,
  LearningRoadmapDoc,
  NotificationDoc,
  ResumeAnalysisDoc,
  StudentProfile,
  UserDoc,
} from './types';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserDoc | null>(null);
  const [view, setView] = useState<AppView>('landing');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cp_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [loadingData, setLoadingData] = useState(false);
  const [prefilledCareer, setPrefilledCareer] = useState<string | undefined>(undefined);

  // Domain state
  const [myProfile, setMyProfile] = useState<StudentProfile | null>(null);
  const [allStudents, setAllStudents] = useState<StudentProfile[]>([]);
  const [allUsers, setAllUsers] = useState<UserDoc[]>([]);
  const [courses, setCourses] = useState<CourseDoc[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [academicRecords, setAcademicRecords] = useState<AcademicRecord[]>([]);
  const [resumeAnalyses, setResumeAnalyses] = useState<ResumeAnalysisDoc[]>([]);
  const [careerRecs, setCareerRecs] = useState<CareerRecommendationDoc[]>([]);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmapDoc[]>([]);
  const [interviewSessions, setInterviewSessions] = useState<InterviewSessionDoc[]>([]);
  const [admissionChats, setAdmissionChats] = useState<AdmissionConversationDoc[]>([]);
  const [notifications, setNotifications] = useState<NotificationDoc[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('cp_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const loadWorkspaceData = useCallback(async (user: UserDoc) => {
    setLoadingData(true);
    try {
      const isAdmin = user.role === 'admin';
      const [
        profileDoc,
        studentsList,
        coursesList,
        attendanceList,
        academicsList,
        resumesList,
        careersList,
        roadmapsList,
        interviewsList,
        admissionsList,
        notifList,
        usersList,
      ] = await Promise.all([
        getMyStudentProfile(user.uid),
        listStudentProfiles(user.uid, isAdmin),
        listCourses(),
        listAttendance(user.uid, isAdmin),
        listAcademicRecords(user.uid, isAdmin),
        listResumeAnalyses(user.uid, isAdmin),
        listCareerRecommendations(user.uid, isAdmin),
        listLearningRoadmaps(user.uid, isAdmin),
        listInterviewSessions(user.uid, isAdmin),
        listAdmissionConversations(user.uid, isAdmin),
        listMyNotifications(user.uid),
        isAdmin ? listAllUsersAdmin() : Promise.resolve([]),
      ]);

      setMyProfile(profileDoc);
      setAllStudents(studentsList);
      setCourses(coursesList);
      setAttendance(attendanceList);
      setAcademicRecords(academicsList);
      setResumeAnalyses(resumesList);
      setCareerRecs(careersList);
      setRoadmaps(roadmapsList);
      setInterviewSessions(interviewsList);
      setAdmissionChats(admissionsList);
      setNotifications(notifList);
      setAllUsers(usersList);

      return profileDoc;
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }

      const synced = await syncUserAccount({
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Student',
        photoUrl: fbUser.photoURL || undefined,
      });

      setCurrentUser(synced);
      const profile = await loadWorkspaceData(synced);
      setAuthReady(true);

      setView((prev) => {
        if (prev === 'login') {
          if (!profile && synced.role !== 'admin') return 'register';
          return synced.role === 'admin' ? 'admin' : 'dashboard';
        }
        return prev;
      });
    });

    return unsub;
  }, [loadWorkspaceData]);

  const handleLogout = async () => {
    await signOut(auth);
    setCurrentUser(null);
    setMyProfile(null);
    setView('landing');
  };

  const refreshAll = async () => {
    if (!currentUser) return;
    await loadWorkspaceData(currentUser);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-blue-700 dark:text-cyan-400" />
          Initializing EduNex AI...
        </div>
      </div>
    );
  }

  // Public views
  if (view === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(currentUser)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onNavigate={(next) => {
          if (!currentUser && next !== 'landing' && next !== 'login' && next !== 'register') {
            setView('login');
          } else {
            setView(next);
          }
        }}
      />
    );
  }

  if (view === 'login' && !currentUser) {
    return (
      <LoginPage
        onNavigate={setView}
        onAuthSuccess={() => {
          // onAuthStateChanged routes appropriately
        }}
      />
    );
  }

  if (view === 'register') {
    return (
      <RegisterPage
        currentUser={currentUser}
        existingProfile={myProfile}
        onNavigate={setView}
        onProfileSaved={refreshAll}
      />
    );
  }

  // Guard authenticated workspace
  if (!currentUser) {
    return (
      <LoginPage
        onNavigate={setView}
        onAuthSuccess={() => undefined}
      />
    );
  }

  const effectiveView: AppView =
    view === 'admin' && currentUser.role !== 'admin' ? 'dashboard' : view;

  return (
    <WorkspaceLayout
      activeView={effectiveView}
      currentUser={currentUser}
      studentProfile={myProfile}
      notifications={notifications}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
      onNavigate={setView}
      onLogout={handleLogout}
      onRefreshNotifications={refreshAll}
    >
      {loadingData && !myProfile && allStudents.length === 0 ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
          Loading workspace records...
        </div>
      ) : null}

      {effectiveView === 'dashboard' && (
        <StudentDashboard
          currentUser={currentUser}
          studentProfile={myProfile}
          academicRecords={academicRecords}
          resumeAnalyses={resumeAnalyses}
          careerRecs={careerRecs}
          roadmaps={roadmaps}
          interviewSessions={interviewSessions}
          admissionChats={admissionChats}
          onNavigate={setView}
        />
      )}

      {effectiveView === 'admin' && currentUser.role === 'admin' && (
        <AdminDashboard
          currentUser={currentUser}
          allUsers={allUsers}
          students={allStudents}
          courses={courses}
          academicRecords={academicRecords}
          resumeAnalyses={resumeAnalyses}
          careerRecs={careerRecs}
          roadmaps={roadmaps}
          interviewSessions={interviewSessions}
          admissionChats={admissionChats}
          onRefreshAll={refreshAll}
        />
      )}

      {effectiveView === 'admission' && (
        <AdmissionModule
          currentUser={currentUser}
          studentProfile={myProfile}
          conversations={admissionChats}
          onRefresh={refreshAll}
        />
      )}

      {effectiveView === 'students' && (
        <StudentsModule
          currentUser={currentUser}
          myProfile={myProfile}
          allStudents={allStudents}
          courses={courses}
          attendance={attendance}
          academicRecords={academicRecords}
          onRefresh={refreshAll}
        />
      )}

      {effectiveView === 'performance' && (
        <PerformanceModule
          currentUser={currentUser}
          studentProfile={myProfile}
          records={academicRecords}
          onRefresh={refreshAll}
        />
      )}

      {effectiveView === 'resume' && (
        <ResumeModule
          currentUser={currentUser}
          analyses={resumeAnalyses}
          onRefresh={refreshAll}
        />
      )}

      {effectiveView === 'career' && (
        <CareerModule
          currentUser={currentUser}
          studentProfile={myProfile}
          recommendations={careerRecs}
          onRefresh={refreshAll}
          onBuildRoadmapForCareer={(careerTitle) => {
            setPrefilledCareer(careerTitle);
            setView('learning');
          }}
        />
      )}

      {effectiveView === 'learning' && (
        <LearningModule
          currentUser={currentUser}
          studentProfile={myProfile}
          roadmaps={roadmaps}
          prefilledCareer={prefilledCareer}
          onRefresh={refreshAll}
        />
      )}

      {effectiveView === 'interview' && (
        <InterviewModule
          currentUser={currentUser}
          studentProfile={myProfile}
          sessions={interviewSessions}
          onRefresh={refreshAll}
        />
      )}

      {effectiveView === 'profile' && (
        <ProfileSettingsPage
          currentUser={currentUser}
          studentProfile={myProfile}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onProfileUpdated={refreshAll}
          onLogout={handleLogout}
        />
      )}
    </WorkspaceLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
