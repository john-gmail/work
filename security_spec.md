# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}/...` belongs solely to `userId` (`ownerId == request.auth.uid == userId`). No user can read, list, create, update, or delete another user's workspace data.
2. **PII Split Isolation**: User email is strictly isolated under `/users/{userId}/private/info` and readable/writable only by `isOwner(userId)`.
3. **Verified Authentication Gate**: Every read and write operation requires `request.auth != null && request.auth.token.email_verified == true`.
4. **Temporal & Identity Immutability**: `ownerId` and `createdAt` are immutable after creation; `createdAt` on create and `updatedAt` on update must strictly equal `request.time`.
5. **Immutable Audit Logs**: `focusSessions` and `backups` cannot be modified after creation (`allow update: if false`).
6. **Volumetric & Array Guards**: Every string enforces explicit `.size()` bounds; `tags` is capped at 8 items (<= 32 chars each) and `completedDates` is capped at 366 items (exact YYYY-MM-DD format).
7. **ID Poisoning Guard**: Every single-document path ID (`userId`, `taskId`, `eventId`, `articleId`, `noteId`, `sessionId`, `habitId`, `backupId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
8. **Zero Shadow Fields**: Every `create` enforces `hasAll` + `hasOnly`, and every `update` uses action-based `affectedKeys().hasOnly(...)` combined with `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing**: Creating `/users/alice/tasks/t1` while authenticated as `bob` (`ownerId: "alice"`).
2. **Cross-Tenant List Scraping**: Listing `/users/alice/tasks` as `bob` without matching `resource.data.ownerId == request.auth.uid`.
3. **Unverified Email Bypass**: Writing a task with `auth.token.email_verified == false`.
4. **Shadow Field Injection (Create)**: Creating a task with an extra `"isAdmin": true` ghost field.
5. **Shadow Field Injection (Update)**: Updating a task's status while sneaking `"ownerId": "eve"` or `"role": "admin"`.
6. **Client Timestamp Forgery**: Creating a task with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **Immortal Field Tampering**: Updating a task and altering `createdAt` to `request.time`.
8. **ID Poisoning**: Creating a task at `/users/alice/tasks/../../evil$id` or with a 200-character document ID.
9. **Resource Exhaustion (Oversized String)**: Creating a task with a 10,000-character `title` (limit 160).
10. **Array Overflow**: Creating an article with 15 `tags` (limit 8) or a non-string first element `[123]`.
11. **Immutable Log Tampering**: Updating an existing document in `/users/alice/focusSessions/fs1`.
12. **PII Leak Attempt**: Reading `/users/alice/private/info` while authenticated as `bob`.
