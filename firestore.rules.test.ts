// Firestore Security Rules Verification Spec for Belajarkuy
// Validates the "Dirty Dozen" adversarial payloads against firestore.rules

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated user read', path: '/users/u1', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user PII read', path: '/users/u2', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Non-admin user collection list', path: '/users', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Self-assigned admin role on signup', path: '/users/u1', op: 'create', payload: { role: 'admin' }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection on user update', path: '/users/u1', op: 'update', payload: { isVerified: true }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unverified email spoofing root admin', path: '/admins/u1', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Immutable NIP mutation attempt', path: '/users/u1', op: 'update', payload: { nip: 'bljrkuy-hacked' }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Cross-user document read', path: '/documents/d_other', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Invalid document ID poisoning', path: '/documents/invalid id with spaces!', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Atomic sequence counter jump', path: '/counters/users', op: 'update', payload: { nextSequence: 999 }, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Message write to closed study room', path: '/studyRooms/closed_room/messages/m1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-admin review status/reply mutation', path: '/reviews/r1', op: 'update', payload: { status: 'resolved', adminReply: 'Fake' }, expected: 'PERMISSION_DENIED' }
];
