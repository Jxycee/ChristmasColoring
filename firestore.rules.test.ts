/**
 * Security Rules Verification Suite — Dirty Dozen Adversarial Payloads
 * Matches security_spec.md invariants for Hearth & Hue Firestore Rules.
 * Intended to run against the Firebase Firestore Rules Emulator (@firebase/rules-unit-testing).
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Project Read',
    operation: 'get',
    path: 'projects/proj_alice_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User Project Read',
    operation: 'get',
    path: 'projects/proj_alice_1',
    auth: { uid: 'bob_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unscoped List Query (Missing ownerId filter)',
    operation: 'list',
    path: 'projects',
    auth: { uid: 'bob_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'User Directory Enumeration (PII Leak)',
    operation: 'list',
    path: 'users',
    auth: { uid: 'bob_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-User PII Get',
    operation: 'get',
    path: 'users/alice_uid',
    auth: { uid: 'bob_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: 'projects/proj_spoof',
    auth: { uid: 'bob_uid', email_verified: true },
    payload: {
      ownerId: 'alice_uid',
      title: 'Spoofed',
      category: 'Christmas',
      sourceType: 'stock',
      stockPageId: 'xmas-01',
      lineStyle: 'bold',
      thumbnailDataUrl: '',
      paintLayerDataUrl: '',
      customLineArtDataUrl: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Unverified Email Write',
    operation: 'create',
    path: 'projects/proj_unverified',
    auth: { uid: 'bob_uid', email_verified: false },
    payload: {
      ownerId: 'bob_uid',
      title: 'Unverified',
      category: 'Christmas',
      sourceType: 'stock',
      stockPageId: 'xmas-01',
      lineStyle: 'bold',
      thumbnailDataUrl: '',
      paintLayerDataUrl: '',
      customLineArtDataUrl: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: 'projects/proj_ghost',
    auth: { uid: 'alice_uid', email_verified: true },
    payload: {
      ownerId: 'alice_uid',
      title: 'Ghost Field',
      category: 'Christmas',
      sourceType: 'stock',
      stockPageId: 'xmas-01',
      lineStyle: 'bold',
      thumbnailDataUrl: '',
      paintLayerDataUrl: '',
      customLineArtDataUrl: '',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable Owner Transfer on Update',
    operation: 'update',
    path: 'projects/proj_alice_1',
    auth: { uid: 'alice_uid', email_verified: true },
    payload: { ownerId: 'bob_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-Spoofed Timestamp',
    operation: 'create',
    path: 'projects/proj_backdate',
    auth: { uid: 'alice_uid', email_verified: true },
    payload: {
      ownerId: 'alice_uid',
      title: 'Backdated',
      category: 'Christmas',
      sourceType: 'stock',
      stockPageId: 'xmas-01',
      lineStyle: 'bold',
      thumbnailDataUrl: '',
      paintLayerDataUrl: '',
      customLineArtDataUrl: '',
      createdAt: new Date('2020-01-01T00:00:00Z'),
      updatedAt: new Date('2020-01-01T00:00:00Z'),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'ID Poisoning Attack',
    operation: 'create',
    path: 'projects/invalid$$id..poison',
    auth: { uid: 'alice_uid', email_verified: true },
    payload: { ownerId: 'alice_uid', title: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value Poisoning / Volumetric Overflow',
    operation: 'update',
    path: 'projects/proj_alice_1',
    auth: { uid: 'alice_uid', email_verified: true },
    payload: { title: 'A'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
];
