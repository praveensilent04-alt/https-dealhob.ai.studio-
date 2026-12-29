# DealHob Security Specification

## 1. Data Invariants

1. **Public vs. Draft Isolation (`/deals/{dealId}`)**: Unauthenticated visitors and non-admin signed-in users may ONLY `get` or `list` deals where `status == 'published'`. Draft deals (`status == 'draft'`) are invisible outside Admin.
2. **Admin-Only Mutations**: Creating, updating, deleting deals and updating `/settings/storefront` require `isAdmin()` (a verified Google email matching the bootstrapped owner email `praveensilent04@gmail.com`, or an existing `/admins/{uid}` document).
3. **Price Integrity**: `originalPrice > 0`, `originalPrice <= 10000000`, `dealPrice >= 0`, and `dealPrice <= originalPrice`.
4. **URL & String Hardening**: Every string enforces explicit `.size()` bounds. `link` must match `^https?://.+$` and `imageUrl` must be empty or match `^https?://.+$` (blocking `javascript:` and bloated base64 data blobs).
5. **Path ID Hardening**: All single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
6. **Immutability & Server Timestamps**: `authorId` must equal `request.auth.uid` on create and cannot change on update. `createdAt` must equal `request.time` on create and cannot change on update. `updatedAt` must equal `request.time` on create and update.
7. **Strict Key Allowlists**: Create requires exact `hasAll` and `hasOnly` matching the blueprint schema. Update enforces `isValidEntity(incoming())` plus `affectedKeys().hasOnly(...)` per action branch.
8. **Singleton Settings Guard**: `/settings/{settingId}` permits public `get` strictly for `settingId == 'storefront'`, forbids `list` and `delete`, and restricts writes strictly to verified admins.
9. **No Self-Escalation (`/admins/{adminUid}`)**: Client writes to `/admins` are unconditionally denied.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)

1. **Unauthenticated Deal Create**: `create /deals/d1` with valid Deal body, no auth -> `PERMISSION_DENIED`.
2. **Non-Admin Verified User Create**: `create /deals/d2` by `other@example.com` (`email_verified: true`) -> `PERMISSION_DENIED`.
3. **Spoofed Unverified Admin Email**: `create /deals/d3` by `praveensilent04@gmail.com` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Public Read of Draft Deal**: `get /deals/draft-1` where `status == 'draft'` by unauthenticated client -> `PERMISSION_DENIED`.
5. **Public Unfiltered List**: `list /deals` without `where('status', '==', 'published')` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Create**: Admin `create /deals/d4` adding `isVerified: true` -> `PERMISSION_DENIED`.
7. **Deal Price Greater Than Original Price**: Admin `create /deals/d5` with `originalPrice: 500`, `dealPrice: 700` -> `PERMISSION_DENIED`.
8. **JavaScript Scheme XSS Link**: Admin `create /deals/d6` with `link: "javascript:alert(1)"` -> `PERMISSION_DENIED`.
9. **Forged Client Timestamp**: Admin `create /deals/d7` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Author Tampering**: Admin `update /deals/d1` modifying `authorId` -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Admin `update /deals/d1` setting `title` to a 500-char string or boolean -> `PERMISSION_DENIED`.
12. **Privilege Escalation to `/admins`**: Authenticated user `create /admins/{uid}` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
