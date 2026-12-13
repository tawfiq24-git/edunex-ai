# EduNex AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity & Role Integrity**: Every user document in `/users/{userId}` must belong to `request.auth.uid == userId`. Users can never self-assign `role: "admin"` during creation or update; admin privileges require either the verified bootstrap email (`tawfiqmohammed335@gmail.com`) or an admin-granted record in `/admins/{uid}`.
2. **PII Isolation**: `/users/{userId}` and `/studentProfiles/{profileId}` contain emails, phone numbers, and academic records. Only the record owner (`resource.data.userId == request.auth.uid`) or a verified administrator (`isAdmin()`) may `get` or `list` them.
3. **Referential & Relational Integrity**: Every `/learningProgress/{progressId}` write must reference an existing `/learningRoadmaps/{roadmapId}` owned by the caller (`get(...).data.userId == request.auth.uid`).
4. **Terminal State Locking**: Once an `/interviewSessions/{sessionId}` reaches `status == "completed"`, students cannot mutate its answers or scores; only an administrator can modify or delete completed evaluation records.
5. **Temporal & Volumetric Bounds**: All `createdAt` / `updatedAt` timestamps must equal `request.time`. All document IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string and array field enforces explicit `.size()` upper bounds.

## 2. The "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)

1. **Privilege Escalation on Signup**: Create `/users/{uid}` with `role: "admin"` as a non-admin user.
2. **Role Tampering on Update**: Update `/users/{uid}` changing `role` from `"student"` to `"admin"`.
3. **Shadow Field Injection**: Create `/studentProfiles/{uid}` with an unlisted ghost field `isVerified: true`.
4. **Cross-User PII Read**: Non-admin user calls `get(/studentProfiles/{otherUid})`.
5. **Unbounded List Scraping**: Non-admin user queries `/studentProfiles` without `where("userId", "==", uid)`.
6. **ID Poisoning**: Attempt `setDoc` on `/resumeAnalyses/${"a".repeat(200)}` (exceeds 128-char ID guard).
7. **Timestamp Forgery**: Create `/academicRecords/{id}` with backdated `createdAt: new Date("2020-01-01")`.
8. **Orphaned Progress Record**: Create `/learningProgress/{id}` referencing a non-existent `roadmapId`.
9. **Terminal Interview Mutation**: Student attempts to update `averageScore` on an `/interviewSessions/{id}` whose existing `status == "completed"`.
10. **Unauthorized Course Creation**: Student attempts to create a document in `/courses/{courseId}` (admin-only).
11. **Owner Spoofing**: Student A creates `/careerRecommendations/{id}` with `userId: StudentB_UID`.
12. **Email Spoofing**: Caller with `email == "tawfiqmohammed335@gmail.com"` and `email_verified == false` attempts admin access.
