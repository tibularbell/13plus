# Firestore Security Rules Specification

## 1. Data Invariants
1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are rejected (`allow read, write: if false`).
2. **Verified Identity & Anti-Spoofing**: All writes require `request.auth != null && request.auth.token.email_verified == true`. Creator/owner UID fields (`ownerUid`, `memberUid`, `createdByUid`) must equal `request.auth.uid` on creation and remain immutable on update.
3. **PII Isolation**: User email and private profile details live strictly under `/users/{userId}/private/profile` and are readable/writable only by `userId == request.auth.uid` (no blanket reads or list queries).
4. **Master Gate & Atomic Team Creation**: Creating `/teams/{teamId}` requires `existsAfter(/databases/$(database)/documents/teams/$(teamId)/members/$(request.auth.uid))`, guaranteeing the creator is atomically added as `'owner'`. Access to `/teams/{teamId}/claims/{claimId}` is gated via `exists(/databases/$(database)/documents/teams/$(teamId)/members/$(request.auth.uid))`.
5. **Terminal State Locking**: Once a `ClaimAuditItem` reaches `status == 'resolved'`, regular team members cannot alter it; only the creator (personal) or team owner can reopen/update a resolved claim.
6. **Temporal Integrity & Strict Allowlists**: `createdAt`, `joinedAt`, and `updatedAt` must equal `request.time`. Every collection validates exact keys (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update) and enforces explicit `.size()` and regex bounds on every string and array.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/u1` -> `PERMISSION_DENIED`.
2. Unverified email (`email_verified: false`) attempting create on `/teams/team1` -> `PERMISSION_DENIED`.
3. Cross-user PII read on `/users/victimUid/private/profile` by `attackerUid` -> `PERMISSION_DENIED`.
4. Blanket `list` query on `/teams` or `/users` -> `PERMISSION_DENIED`.
5. Identity spoofing: creating `/users/u1/claims/c1` with `createdByUid: "victimUid"` -> `PERMISSION_DENIED`.
6. Ghost/shadow field injection (`isAdmin: true`) during create or update -> `PERMISSION_DENIED`.
7. Oversized `id` path variable (`> 128` chars or invalid characters like `../`) -> `PERMISSION_DENIED`.
8. Non-member reading or writing `/teams/t1/claims/c1` -> `PERMISSION_DENIED`.
9. Regular team member escalating role to `'owner'` on `/teams/t1/members/{uid}` -> `PERMISSION_DENIED`.
10. Non-owner member modifying a `'resolved'` claim in `/teams/t1/claims/c1` -> `PERMISSION_DENIED`.
11. Client-forged `updatedAt` / `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
12. Oversized array (`pinnedActivityIds.size() > 8`) or `payloadPreview.size() > 8000` -> `PERMISSION_DENIED`.
