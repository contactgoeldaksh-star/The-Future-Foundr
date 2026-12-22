/**
 * Security Rules Verification Spec for The Future Foundr
 * Documents expected ALLOW / DENY outcomes for the Dirty Dozen adversarial payloads
 * against firestore.rules. Run via Firebase Emulator when testing rules locally.
 */
export const SECURITY_TEST_CASES = [
  { id: 1, name: 'Unauthenticated edition create', path: '/editions/2026-12-22', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email bookmark write', path: '/users/u1/bookmarks/a1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-user bookmark get', path: '/users/u2/bookmarks/a1', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Cross-user bookmark list', path: '/users/u2/bookmarks', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Spoofed createdBy on edition', path: '/editions/2026-12-22', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Spoofed userId on bookmark', path: '/users/u1/bookmarks/a1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Shadow field isAdmin injected', path: '/users/u1/bookmarks/a1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: '200-char poisoned editionId', path: `/editions/${'x'.repeat(200)}`, op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Forged client timestamp', path: '/users/u1/bookmarks/a1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unauthorized edition update', path: '/editions/2026-12-22', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Incomplete edition (<16 articles)', path: '/editions/2026-12-22', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Poisoned history topics type', path: '/users/u1/history/2026-12-22', op: 'create', expected: 'PERMISSION_DENIED' },
] as const;
