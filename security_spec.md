# Belajarkuy Security Specification (Phase 0)

## 1. Data Invariants
1. **Atomic NIP & Student ID Integrity**: Every user receives a unique `nip` (`bljrkuy-DDYYSEQCODE[SEQ]`), `studentId`, and `studentCode` generated via an atomic transaction on `/counters/users`. Users cannot mutate `nip`, `studentId`, `studentCode`, `sequenceNumber`, or `joinedAt` after creation.
2. **Self-Assigned Role Prevention**: Regular users creating `/users/{uid}` MUST set `role: 'student'` and `status: 'Active'`. Only verified administrators (`isAdmin()`) may assign `admin` role or modify `status`.
3. **PII Isolation**: Private user records (`/users/{uid}`) containing email and settings are accessible only to the owner (`uid`) or an admin. Public rankings live in `/leaderboard/{uid}` with zero PII.
4. **Document & Study Ownership**: All `/documents`, `/quizResults`, `/flashcardDecks`, `/studyPlans`, and `/tutorSessions` belong strictly to `userId == request.auth.uid`.
5. **Master Gate on Study Room Messages**: `/studyRooms/{roomId}/messages/{messageId}` requires the parent `/studyRooms/{roomId}` document to exist and have `status == 'open'`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read on `/users/uid_123` -> `PERMISSION_DENIED`.
2. Authenticated non-owner read (`get`) on `/users/other_uid` -> `PERMISSION_DENIED`.
3. Authenticated non-admin `list` on `/users` -> `PERMISSION_DENIED`.
4. User creation with `role: 'admin'` by non-admin -> `PERMISSION_DENIED`.
5. Shadow field injection (`isVerified: true`) on `/users/{uid}` update -> `PERMISSION_DENIED`.
6. Unverified email (`email_verified: false`) attempting admin access -> `PERMISSION_DENIED`.
7. Owner attempting to overwrite `nip` or `studentId` on `/users/{uid}` update -> `PERMISSION_DENIED`.
8. Non-owner attempting to read or list `/documents` belonging to another `userId` -> `PERMISSION_DENIED`.
9. Injecting oversized 2MB string into document ID (`isValidId` check) -> `PERMISSION_DENIED`.
10. Counter manipulation (`nextSequence: 999` or decrement) on `/counters/users` -> `PERMISSION_DENIED`.
11. Sending a message into a closed or non-existent `/studyRooms/{roomId}/messages/{msgId}` -> `PERMISSION_DENIED`.
12. Non-admin updating `adminReply` or `status: 'resolved'` on `/reviews/{reviewId}` -> `PERMISSION_DENIED`.
