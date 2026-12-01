# Security Specification — Hearth & Hue Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All paths outside explicitly matched collections (`/users/{userId}` and `/projects/{projectId}`) are unconditionally denied.
2. **PII Isolation**: `/users/{userId}` contains `email`. Only the authenticated user whose `request.auth.uid == userId` may `get`, `create`, `update`, or `delete` their own profile. `list` on `/users` is strictly denied to prevent user enumeration or email harvesting.
3. **Project Ownership**: Every `/projects/{projectId}` document belongs exclusively to `ownerId == request.auth.uid`. Users may only `get`, `list`, `create`, `update`, or `delete` projects where `ownerId` matches their authenticated UID.
4. **Verified Writes**: All write mutations (`create`, `update`, `delete`) require `request.auth.token.email_verified == true`.
5. **Immutable Fields**: `uid` and `createdAt` on `/users/{userId}` and `ownerId`, `sourceType`, `stockPageId`, `customLineArtDataUrl`, and `createdAt` on `/projects/{projectId}` are immutable after creation.
6. **Temporal Integrity**: `createdAt == request.time` on `create` and `updatedAt == request.time` on both `create` and `update`.
7. **Volumetric & Type Bounds**: Every string field has strict `.size()` limits synchronized with `firebase-blueprint.json`, IDs match `^[a-zA-Z0-9_\\-]+$`, and `hasAll` / `hasOnly` / `affectedKeys().hasOnly(...)` reject all ghost/shadow fields.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Project Read**: `GET /projects/proj_1` with `auth = null`.
2. **Cross-User Project Read**: `GET /projects/proj_alice` as `bob`.
3. **Unscoped List Query**: `LIST /projects` without `where('ownerId', '==', auth.uid)`.
4. **User Directory Enumeration (PII Leak)**: `LIST /users` as any signed-in user.
5. **Cross-User PII Get**: `GET /users/alice` as `bob`.
6. **Identity Spoofing on Create**: `CREATE /projects/proj_fake` by `bob` with `{ ownerId: "alice", ... }`.
7. **Unverified Email Write**: `CREATE /projects/proj_unverified` with `email_verified: false`.
8. **Shadow / Ghost Field Injection**: `CREATE /projects/proj_ghost` including `{ isAdmin: true }`.
9. **Immutable Owner Transfer on Update**: `UPDATE /projects/proj_alice` changing `ownerId` to `"bob"`.
10. **Client-Spoofed Timestamp**: `CREATE /projects/proj_backdate` with `createdAt` set to a past client timestamp instead of `request.time`.
11. **ID Poisoning Attack**: `CREATE /projects/invalid$$id..123` with illegal characters or >128 bytes.
12. **Value Poisoning / Volumetric Overflow**: `UPDATE /projects/proj_alice` setting `title` to a 500-character string or non-string boolean.
