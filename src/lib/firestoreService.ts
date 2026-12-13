import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  type AcademicRecord,
  type AdmissionConversationDoc,
  type AttendanceRecord,
  type CareerRecommendationDoc,
  type CourseDoc,
  type InterviewSessionDoc,
  type LearningRoadmapDoc,
  type NotificationDoc,
  type ResumeAnalysisDoc,
  type StudentProfile,
  type UserDoc,
} from '../types';

function clampString(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function clampList(arr: string[] | undefined, maxItems: number, maxLen = 190): string[] {
  return (arr ?? [])
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

// --- Users & Roles ---
export async function syncUserAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
}): Promise<UserDoc> {
  const path = `users/${params.uid}`;
  try {
    const userRef = doc(db, 'users', params.uid);
    const snap = await getDoc(userRef);
    const adminRef = doc(db, 'admins', params.uid);
    let isAdminMember = params.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

    if (!isAdminMember) {
      try {
        const adminSnap = await getDoc(adminRef);
        isAdminMember = adminSnap.exists();
      } catch {
        isAdminMember = false;
      }
    }

    if (snap.exists()) {
      const existing = snap.data() as UserDoc;
      await updateDoc(userRef, {
        displayName: clampString(params.displayName || existing.displayName || 'Student', 120),
        ...(params.photoUrl ? { photoUrl: clampString(params.photoUrl, 500) } : {}),
        lastActiveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        role: isAdminMember ? 'admin' : existing.role,
      };
    }

    const role = isAdminMember ? 'admin' : 'student';
    const newUser: Record<string, unknown> = {
      uid: params.uid,
      email: clampString(params.email, 254),
      displayName: clampString(params.displayName || params.email.split('@')[0] || 'User', 120),
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    };
    if (params.photoUrl) {
      newUser.photoUrl = clampString(params.photoUrl, 500);
    }

    await setDoc(userRef, newUser);
    return {
      uid: params.uid,
      email: params.email,
      displayName: String(newUser.displayName),
      role,
      photoUrl: params.photoUrl,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listAllUsersAdmin(): Promise<UserDoc[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

// --- Notifications ---
export async function addNotification(params: {
  userId: string;
  title: string;
  message: string;
  module: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      userId: params.userId,
      title: clampString(params.title, 140),
      message: clampString(params.message, 400),
      module: clampString(params.module, 60),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

export async function listMyNotifications(userId: string): Promise<NotificationDoc[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

// --- Student Profiles ---
export async function getMyStudentProfile(userId: string): Promise<StudentProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'studentProfiles', userId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<StudentProfile, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `studentProfiles/${userId}`);
  }
}

export async function saveStudentProfile(
  profileId: string,
  payload: Omit<StudentProfile, 'id' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `studentProfiles/${profileId}`;
  try {
    const baseData: Record<string, unknown> = {
      userId: payload.userId,
      fullName: clampString(payload.fullName, 120),
      email: clampString(payload.email, 254),
      institution: clampString(payload.institution, 160),
      program: clampString(payload.program, 120),
      semester: clampString(payload.semester, 40),
      graduationYear: Math.min(2040, Math.max(2000, Math.round(payload.graduationYear))),
      gpa: Math.min(10, Math.max(0, Number(payload.gpa))),
      skills: clampList(payload.skills, 25),
      certifications: clampList(payload.certifications, 20),
      interests: clampList(payload.interests, 20),
      enrolledCourses: clampList(payload.enrolledCourses, 20),
      status: payload.status,
      updatedAt: serverTimestamp(),
    };
    if (payload.phone !== undefined) baseData.phone = clampString(payload.phone, 32);
    if (payload.careerGoal !== undefined) baseData.careerGoal = clampString(payload.careerGoal, 160);
    if (payload.studyHoursPerWeek !== undefined) {
      baseData.studyHoursPerWeek = Math.min(100, Math.max(0, Math.round(payload.studyHoursPerWeek)));
    }
    if (payload.bio !== undefined) baseData.bio = clampString(payload.bio, 800);
    if (isNew) {
      if (payload.isDemo !== undefined) baseData.isDemo = payload.isDemo;
      baseData.createdAt = serverTimestamp();
      await setDoc(doc(db, 'studentProfiles', profileId), baseData);
    } else {
      delete baseData.userId;
      delete baseData.email;
      delete baseData.isDemo;
      await updateDoc(doc(db, 'studentProfiles', profileId), baseData);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpdateStudentProfile(
  profileId: string,
  updates: Partial<StudentProfile>
): Promise<void> {
  const path = `studentProfiles/${profileId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.fullName !== undefined) clean.fullName = clampString(updates.fullName, 120);
    if (updates.phone !== undefined) clean.phone = clampString(updates.phone, 32);
    if (updates.institution !== undefined) clean.institution = clampString(updates.institution, 160);
    if (updates.program !== undefined) clean.program = clampString(updates.program, 120);
    if (updates.semester !== undefined) clean.semester = clampString(updates.semester, 40);
    if (updates.graduationYear !== undefined) {
      clean.graduationYear = Math.min(2040, Math.max(2000, Math.round(updates.graduationYear)));
    }
    if (updates.gpa !== undefined) clean.gpa = Math.min(10, Math.max(0, Number(updates.gpa)));
    if (updates.skills !== undefined) clean.skills = clampList(updates.skills, 25);
    if (updates.certifications !== undefined) clean.certifications = clampList(updates.certifications, 20);
    if (updates.interests !== undefined) clean.interests = clampList(updates.interests, 20);
    if (updates.enrolledCourses !== undefined) clean.enrolledCourses = clampList(updates.enrolledCourses, 20);
    if (updates.careerGoal !== undefined) clean.careerGoal = clampString(updates.careerGoal, 160);
    if (updates.studyHoursPerWeek !== undefined) {
      clean.studyHoursPerWeek = Math.min(100, Math.max(0, Math.round(updates.studyHoursPerWeek)));
    }
    if (updates.bio !== undefined) clean.bio = clampString(updates.bio, 800);
    if (updates.status !== undefined) clean.status = updates.status;

    await updateDoc(doc(db, 'studentProfiles', profileId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listStudentProfiles(userId: string, isAdmin: boolean): Promise<StudentProfile[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'studentProfiles'), orderBy('updatedAt', 'desc'), limit(80))
      : query(collection(db, 'studentProfiles'), where('userId', '==', userId), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentProfile, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'studentProfiles');
  }
}

// --- Attendance ---
export async function listAttendance(userId: string, isAdmin: boolean): Promise<AttendanceRecord[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'attendance'), orderBy('updatedAt', 'desc'), limit(80))
      : query(collection(db, 'attendance'), where('userId', '==', userId), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'attendance');
  }
}

export async function addAttendanceRecord(payload: Omit<AttendanceRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> {
  try {
    const attended = Math.max(0, Math.round(payload.attendedClasses));
    const total = Math.max(attended, Math.round(payload.totalClasses));
    const pct = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;
    await addDoc(collection(db, 'attendance'), {
      userId: payload.userId,
      studentProfileId: payload.studentProfileId,
      courseCode: clampString(payload.courseCode, 32),
      courseName: clampString(payload.courseName, 120),
      attendedClasses: attended,
      totalClasses: total,
      percentage: pct,
      term: clampString(payload.term, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'attendance');
  }
}

export async function updateAttendanceCounts(id: string, attendedClasses: number, totalClasses: number, term: string): Promise<void> {
  try {
    const attended = Math.max(0, Math.round(attendedClasses));
    const total = Math.max(attended, Math.round(totalClasses));
    const percentage = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;
    await updateDoc(doc(db, 'attendance', id), {
      attendedClasses: attended,
      totalClasses: total,
      percentage,
      term: clampString(term, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `attendance/${id}`);
  }
}

export async function deleteAttendanceRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'attendance', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `attendance/${id}`);
  }
}

// --- Academic Records & Predictions ---
export async function listAcademicRecords(userId: string, isAdmin = false): Promise<AcademicRecord[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'academicRecords'), orderBy('createdAt', 'desc'), limit(80))
      : query(
          collection(db, 'academicRecords'),
          where('userId', '==', userId),
          orderBy('createdAt', 'desc'),
          limit(30)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AcademicRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'academicRecords');
  }
}

export async function createAcademicRecord(
  payload: Omit<AcademicRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'academicRecords'), {
      userId: payload.userId,
      studentProfileId: payload.studentProfileId,
      semesterLabel: clampString(payload.semesterLabel, 60),
      overallAttendance: Math.min(100, Math.max(0, Number(payload.overallAttendance))),
      previousGpa: Math.min(10, Math.max(0, Number(payload.previousGpa))),
      predictedScore: Math.min(100, Math.max(0, Number(payload.predictedScore))),
      ...(payload.predictedGradeBand ? { predictedGradeBand: clampString(payload.predictedGradeBand, 40) } : {}),
      subjects: payload.subjects.slice(0, 15),
      ...(payload.strongSubjects ? { strongSubjects: clampList(payload.strongSubjects, 15) } : {}),
      ...(payload.weakSubjects ? { weakSubjects: clampList(payload.weakSubjects, 15) } : {}),
      ...(payload.improvementSuggestions ? { improvementSuggestions: clampList(payload.improvementSuggestions, 15) } : {}),
      ...(payload.assumptions ? { assumptions: clampString(payload.assumptions, 1200) } : {}),
      ...(payload.limitations ? { limitations: clampString(payload.limitations, 1200) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'academicRecords');
  }
}

export async function deleteAcademicRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'academicRecords', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `academicRecords/${id}`);
  }
}

// --- Resume Analyses ---
export async function listResumeAnalyses(userId: string, isAdmin = false): Promise<ResumeAnalysisDoc[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'resumeAnalyses'), orderBy('createdAt', 'desc'), limit(60))
      : query(
          collection(db, 'resumeAnalyses'),
          where('userId', '==', userId),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ResumeAnalysisDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'resumeAnalyses');
  }
}

export async function createResumeAnalysis(
  payload: Omit<ResumeAnalysisDoc, 'id' | 'createdAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'resumeAnalyses'), {
      userId: payload.userId,
      fileName: clampString(payload.fileName, 180),
      ...(payload.targetRole ? { targetRole: clampString(payload.targetRole, 120) } : {}),
      ...(payload.hasJobDescription !== undefined ? { hasJobDescription: payload.hasJobDescription } : {}),
      overallScore: Math.min(100, Math.max(0, Number(payload.overallScore))),
      scoringExplanation: clampString(payload.scoringExplanation, 1500),
      ...(payload.skillMatchPercentage !== undefined
        ? { skillMatchPercentage: Math.min(100, Math.max(0, Number(payload.skillMatchPercentage))) }
        : {}),
      technicalSkills: clampList(payload.technicalSkills, 35),
      nonTechnicalSkills: clampList(payload.nonTechnicalSkills, 25),
      ...(payload.missingInformation ? { missingInformation: clampList(payload.missingInformation, 15) } : {}),
      ...(payload.missingKeywords ? { missingKeywords: clampList(payload.missingKeywords, 25) } : {}),
      ...(payload.matchingSkills ? { matchingSkills: clampList(payload.matchingSkills, 35) } : {}),
      strengths: clampList(payload.strengths, 12),
      weaknesses: clampList(payload.weaknesses, 12),
      recommendations: clampList(payload.recommendations, 15),
      ...(payload.educationFeedback ? { educationFeedback: clampString(payload.educationFeedback, 1000) } : {}),
      ...(payload.experienceFeedback ? { experienceFeedback: clampString(payload.experienceFeedback, 1000) } : {}),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'resumeAnalyses');
  }
}

export async function deleteResumeAnalysis(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'resumeAnalyses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `resumeAnalyses/${id}`);
  }
}

// --- Career Recommendations ---
export async function listCareerRecommendations(userId: string, isAdmin = false): Promise<CareerRecommendationDoc[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'careerRecommendations'), orderBy('createdAt', 'desc'), limit(60))
      : query(
          collection(db, 'careerRecommendations'),
          where('userId', '==', userId),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CareerRecommendationDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'careerRecommendations');
  }
}

export async function createCareerRecommendation(
  payload: Omit<CareerRecommendationDoc, 'id' | 'createdAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'careerRecommendations'), {
      userId: payload.userId,
      education: clampString(payload.education, 180),
      interests: clampList(payload.interests, 20),
      technicalSkills: clampList(payload.technicalSkills, 30),
      softSkills: clampList(payload.softSkills, 20),
      preferredDomains: clampList(payload.preferredDomains, 12),
      recommendations: payload.recommendations.slice(0, 8),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'careerRecommendations');
  }
}

// --- Learning Roadmaps & Progress ---
export async function listLearningRoadmaps(userId: string, isAdmin = false): Promise<LearningRoadmapDoc[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'learningRoadmaps'), orderBy('updatedAt', 'desc'), limit(60))
      : query(
          collection(db, 'learningRoadmaps'),
          where('userId', '==', userId),
          orderBy('updatedAt', 'desc'),
          limit(20)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningRoadmapDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'learningRoadmaps');
  }
}

export async function createLearningRoadmap(
  payload: Omit<LearningRoadmapDoc, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'learningRoadmaps'), {
      userId: payload.userId,
      targetCareer: clampString(payload.targetCareer, 140),
      currentLevel: payload.currentLevel,
      weeklyHours: Math.min(80, Math.max(1, Math.round(payload.weeklyHours))),
      cadence: payload.cadence,
      requiredSkills: clampList(payload.requiredSkills, 25),
      stages: payload.stages.slice(0, 5),
      totalTopics: Math.min(100, Math.max(0, Math.round(payload.totalTopics))),
      completedTopicKeys: clampList(payload.completedTopicKeys, 100),
      progressPercentage: Math.min(100, Math.max(0, Number(payload.progressPercentage))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'learningRoadmaps');
  }
}

export async function toggleLearningTopic(params: {
  userId: string;
  roadmapId: string;
  topicKey: string;
  stageName: string;
  topicTitle: string;
  nextCompletedKeys: string[];
  totalTopics: number;
  completed: boolean;
}): Promise<void> {
  const path = `learningRoadmaps/${params.roadmapId}`;
  try {
    const progressPct =
      params.totalTopics > 0 ? Math.round((params.nextCompletedKeys.length / params.totalTopics) * 100) : 0;

    await updateDoc(doc(db, 'learningRoadmaps', params.roadmapId), {
      completedTopicKeys: clampList(params.nextCompletedKeys, 100),
      progressPercentage: Math.min(100, Math.max(0, progressPct)),
      updatedAt: serverTimestamp(),
    });

    const progressId = `${params.roadmapId}_${params.topicKey}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const progressRef = doc(db, 'learningProgress', progressId);
    const existingSnap = await getDoc(progressRef);

    if (existingSnap.exists()) {
      await updateDoc(progressRef, {
        completed: params.completed,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(progressRef, {
        userId: params.userId,
        roadmapId: params.roadmapId,
        topicKey: clampString(params.topicKey, 80),
        stageName: clampString(params.stageName, 80),
        topicTitle: clampString(params.topicTitle, 160),
        completed: params.completed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteLearningRoadmap(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'learningRoadmaps', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `learningRoadmaps/${id}`);
  }
}

// --- Interview Sessions ---
export async function listInterviewSessions(userId: string, isAdmin = false): Promise<InterviewSessionDoc[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'interviewSessions'), orderBy('updatedAt', 'desc'), limit(60))
      : query(
          collection(db, 'interviewSessions'),
          where('userId', '==', userId),
          orderBy('updatedAt', 'desc'),
          limit(25)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InterviewSessionDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'interviewSessions');
  }
}

export async function createInterviewSession(
  payload: Omit<InterviewSessionDoc, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'interviewSessions'), {
      userId: payload.userId,
      jobRole: clampString(payload.jobRole, 120),
      experienceLevel: payload.experienceLevel,
      category: payload.category,
      status: 'active',
      currentQuestionIndex: Math.round(payload.currentQuestionIndex),
      totalQuestions: Math.round(payload.totalQuestions),
      averageScore: Number(payload.averageScore),
      exchanges: payload.exchanges.slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'interviewSessions');
  }
}

export async function updateInterviewSession(
  sessionId: string,
  updates: Pick<InterviewSessionDoc, 'status' | 'currentQuestionIndex' | 'averageScore' | 'exchanges'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'interviewSessions', sessionId), {
      status: updates.status,
      currentQuestionIndex: Math.round(updates.currentQuestionIndex),
      averageScore: Math.min(100, Math.max(0, Number(updates.averageScore))),
      exchanges: updates.exchanges.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `interviewSessions/${sessionId}`);
  }
}

// --- Admission Conversations ---
export async function listAdmissionConversations(userId: string, isAdmin = false): Promise<AdmissionConversationDoc[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'admissionConversations'), orderBy('updatedAt', 'desc'), limit(60))
      : query(
          collection(db, 'admissionConversations'),
          where('userId', '==', userId),
          orderBy('updatedAt', 'desc'),
          limit(25)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdmissionConversationDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admissionConversations');
  }
}

export async function createAdmissionConversation(
  payload: Omit<AdmissionConversationDoc, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'admissionConversations'), {
      userId: payload.userId,
      title: clampString(payload.title, 160),
      academicQualification: clampString(payload.academicQualification, 240),
      targetDegree: clampString(payload.targetDegree, 120),
      ...(payload.preferredField ? { preferredField: clampString(payload.preferredField, 120) } : {}),
      messages: payload.messages.slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'admissionConversations');
  }
}

export async function updateAdmissionConversation(
  id: string,
  updates: Pick<AdmissionConversationDoc, 'title' | 'academicQualification' | 'targetDegree' | 'preferredField' | 'messages'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'admissionConversations', id), {
      title: clampString(updates.title, 160),
      academicQualification: clampString(updates.academicQualification, 240),
      targetDegree: clampString(updates.targetDegree, 120),
      ...(updates.preferredField !== undefined ? { preferredField: clampString(updates.preferredField, 120) } : {}),
      messages: updates.messages.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `admissionConversations/${id}`);
  }
}

export async function deleteAdmissionConversation(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admissionConversations', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admissionConversations/${id}`);
  }
}

// --- Courses ---
export async function listCourses(): Promise<CourseDoc[]> {
  try {
    const q = query(collection(db, 'courses'), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CourseDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'courses');
  }
}

export async function createCourse(payload: Omit<CourseDoc, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'courses'), {
      title: clampString(payload.title, 160),
      code: clampString(payload.code, 32),
      domain: clampString(payload.domain, 80),
      level: payload.level,
      instructor: clampString(payload.instructor, 120),
      credits: Math.min(12, Math.max(1, Math.round(payload.credits))),
      description: clampString(payload.description, 600),
      ...(payload.resourceUrl ? { resourceUrl: clampString(payload.resourceUrl, 500) } : {}),
      isActive: payload.isActive,
      createdBy: payload.createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'courses');
  }
}

export async function updateCourse(
  id: string,
  updates: Partial<Omit<CourseDoc, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) clean.title = clampString(updates.title, 160);
    if (updates.code !== undefined) clean.code = clampString(updates.code, 32);
    if (updates.domain !== undefined) clean.domain = clampString(updates.domain, 80);
    if (updates.level !== undefined) clean.level = updates.level;
    if (updates.instructor !== undefined) clean.instructor = clampString(updates.instructor, 120);
    if (updates.credits !== undefined) clean.credits = Math.min(12, Math.max(1, Math.round(updates.credits)));
    if (updates.description !== undefined) clean.description = clampString(updates.description, 600);
    if (updates.resourceUrl !== undefined) clean.resourceUrl = clampString(updates.resourceUrl, 500);
    if (updates.isActive !== undefined) clean.isActive = updates.isActive;
    await updateDoc(doc(db, 'courses', id), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `courses/${id}`);
  }
}

export async function deleteCourse(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `courses/${id}`);
  }
}

// --- Admin One-Time Sample Cohort Seeding (Clearly Labeled Demo Data) ---
export async function seedDemoCohortData(adminUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);

    const demoCourses = [
      {
        id: 'course_cs301',
        title: 'Distributed Systems & Cloud Architecture',
        code: 'CS-301',
        domain: 'Cloud Computing',
        level: 'Intermediate',
        instructor: 'Dr. Elena Rostova',
        credits: 4,
        description: 'Fault-tolerant distributed services, container orchestration, and cloud observability patterns.',
        resourceUrl: 'https://cloud.google.com/learn',
        isActive: true,
      },
      {
        id: 'course_ai204',
        title: 'Applied Machine Learning & Neural Systems',
        code: 'AI-204',
        domain: 'Artificial Intelligence',
        level: 'Intermediate',
        instructor: 'Prof. Arvind Krishnan',
        credits: 4,
        description: 'Supervised learning, feature engineering, transformer architectures, and model evaluation.',
        resourceUrl: 'https://www.kaggle.com/learn',
        isActive: true,
      },
      {
        id: 'course_web110',
        title: 'Full-Stack TypeScript Engineering',
        code: 'SE-110',
        domain: 'Web Development',
        level: 'Beginner',
        instructor: 'Maya Lin',
        credits: 3,
        description: 'Modern React interfaces, REST API architecture, relational & NoSQL persistence, and testing.',
        resourceUrl: 'https://react.dev/learn',
        isActive: true,
      },
    ];

    for (const c of demoCourses) {
      batch.set(doc(db, 'courses', c.id), {
        title: c.title,
        code: c.code,
        domain: c.domain,
        level: c.level,
        instructor: c.instructor,
        credits: c.credits,
        description: c.description,
        resourceUrl: c.resourceUrl,
        isActive: c.isActive,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const demoStudents = [
      {
        id: 'demo_student_1',
        userId: 'demo_student_1',
        fullName: 'Aarav Patel (Sample)',
        email: 'aarav.sample@careerpilot.edu',
        institution: 'National Institute of Engineering',
        program: 'B.Tech Computer Science',
        semester: 'Semester 6',
        graduationYear: 2027,
        gpa: 8.7,
        skills: ['TypeScript', 'React', 'Node.js', 'SQL', 'Docker'],
        certifications: ['AWS Cloud Practitioner'],
        interests: ['Cloud Architecture', 'Backend Engineering'],
        enrolledCourses: ['CS-301', 'SE-110'],
        careerGoal: 'Cloud Software Engineer',
        studyHoursPerWeek: 14,
        status: 'active',
        isDemo: true,
      },
      {
        id: 'demo_student_2',
        userId: 'demo_student_2',
        fullName: 'Sophia Chen (Sample)',
        email: 'sophia.sample@careerpilot.edu',
        institution: 'Pacific Tech University',
        program: 'M.S. Data Science',
        semester: 'Semester 3',
        graduationYear: 2026,
        gpa: 9.1,
        skills: ['Python', 'PyTorch', 'Pandas', 'Statistics', 'SQL'],
        certifications: ['TensorFlow Developer Certificate'],
        interests: ['Applied ML', 'NLP'],
        enrolledCourses: ['AI-204', 'CS-301'],
        careerGoal: 'Machine Learning Engineer',
        studyHoursPerWeek: 18,
        status: 'active',
        isDemo: true,
      },
      {
        id: 'demo_student_3',
        userId: 'demo_student_3',
        fullName: 'Liam OConnor (Sample)',
        email: 'liam.sample@careerpilot.edu',
        institution: 'Metropolitan State College',
        program: 'B.S. Information Security',
        semester: 'Semester 5',
        graduationYear: 2027,
        gpa: 7.9,
        skills: ['Linux', 'Networking', 'Python', 'OWASP'],
        certifications: ['CompTIA Security+'],
        interests: ['Application Security', 'Cloud Security'],
        enrolledCourses: ['CS-301'],
        careerGoal: 'Security Analyst',
        studyHoursPerWeek: 10,
        status: 'active',
        isDemo: true,
      },
    ];

    for (const s of demoStudents) {
      batch.set(doc(db, 'studentProfiles', s.id), {
        userId: s.userId,
        fullName: s.fullName,
        email: s.email,
        institution: s.institution,
        program: s.program,
        semester: s.semester,
        graduationYear: s.graduationYear,
        gpa: s.gpa,
        skills: s.skills,
        certifications: s.certifications,
        interests: s.interests,
        enrolledCourses: s.enrolledCourses,
        careerGoal: s.careerGoal,
        studyHoursPerWeek: s.studyHoursPerWeek,
        status: s.status,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'demo_cohort_batch');
  }
}
