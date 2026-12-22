# Security Specification — The Future Foundr

## 1. Data Invariants
1. **No PII Stored in Firestore**: User identity relies solely on Firebase Auth (`request.auth.uid`); no emails, phone numbers, or addresses are written to `editions`, `bookmarks`, or `history`.
2. **Edition Immutability & Creator Integrity**: Daily editions at `/editions/{editionId}` are publicly readable non-PII publications. Creation requires a verified authenticated user whose `request.auth.uid` matches `createdBy`, server timestamp `request.time` for `createdAt`, valid ID regex, strict allowed/required keys, and bounded `articles` array (`16 <= size <= 24`). Published editions cannot be silently overwritten (`allow update: if false`).
3. **Private Bookmark Isolation**: `/users/{userId}/bookmarks/{articleId}` is strictly readable, listable, creatable, and deletable ONLY by `request.auth.uid == userId` (with `email_verified == true` for writes). `resource.data.userId == request.auth.uid` is enforced on `allow list` to prevent query delegation.
4. **Private History Isolation**: `/users/{userId}/history/{entryId}` is strictly accessible ONLY by the owner UID, with bounded `topics` array (`size <= 40`) and string element validation on index 0.
5. **Strict Key & Timestamp Enforcement**: Every `create` uses `hasAll` + `hasOnly` and `request.time`; IDs enforce `^[a-zA-Z0-9_\\-]+$` and max length 128.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated edition injection**: Anonymous client attempts `create` on `/editions/2026-12-22`. -> `PERMISSION_DENIED`.
2. **Unverified email bookmark write**: Authenticated user with `email_verified: false` writes bookmark. -> `PERMISSION_DENIED`.
3. **Cross-user bookmark read**: User A attempts `get` on `/users/userB/bookmarks/art_1`. -> `PERMISSION_DENIED`.
4. **Cross-user bookmark list scraping**: User A attempts `list` on `/users/userB/bookmarks`. -> `PERMISSION_DENIED`.
5. **Identity spoofing on edition**: User A writes `/editions/2026-12-22` with `createdBy: "userB"`. -> `PERMISSION_DENIED`.
6. **Identity spoofing on bookmark**: User A writes `/users/userA/bookmarks/art_1` with `userId: "userB"`. -> `PERMISSION_DENIED`.
7. **Shadow field injection**: User A adds `isAdmin: true` or `verified: true` to bookmark or edition. -> `PERMISSION_DENIED`.
8. **Malformed / 1.5KB ID poisoning**: Client creates `/editions/` with 200-char ID or invalid chars (`../bad`). -> `PERMISSION_DENIED`.
9. **Timestamp forgery**: Client passes hardcoded past ISO timestamp instead of `serverTimestamp()`. -> `PERMISSION_DENIED`.
10. **Edition overwrite tampering**: User B tries to `update` or `delete` an edition created by User A. -> `PERMISSION_DENIED`.
11. **Incomplete edition array**: Client creates edition with `articles.size() == 2` (< 16 required categories). -> `PERMISSION_DENIED`.
12. **History array bloat / type poisoning**: Client writes `topics` with 500 elements or non-string first item `[123]`. -> `PERMISSION_DENIED`.
