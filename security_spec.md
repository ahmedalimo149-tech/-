# Security Specification & Payload-First TDD (`برامج المخزن`)

## 1. Data Invariants
1. **PII Isolation**: User emails reside exclusively in `/users/{userId}` and are readable/writable only by `request.auth.uid == userId`. Company member lists (`/companies/{companyId}/members/{memberId}`) never store emails or phone numbers.
2. **RBAC Master Source of Truth**: Access to any company collection (`clients`, `rawItems`, `finishedProducts`, `finishedLogs`, `movements`) is gated on an active membership document at `/companies/{companyId}/members/$(request.auth.uid)` with `status == 'active'`.
3. **Balance Integrity Invariants**:
   - `rawItems`: `currentPieces == totalInPieces - totalOutPieces` on every create and update, and `clientId` must belong to an existing `/companies/{companyId}/clients/{clientId}` document on create and remain immutable on update.
   - `finishedProducts`: `currentStockPieces == totalProducedPieces - totalLoadedPieces` on every create and update; balances are strictly view-only in the UI and driven solely by atomic transactions paired with `finishedLogs` and `movements`.
4. **No Self-Assigned Privileges**:
   - Creating a company requires `ownerId == request.auth.uid`, and the owner member document can only be created by the company owner.
   - Joining a company via `/invites/{inviteCode}` requires a valid `'open'` invite whose `companyId` and `role` strictly match the created member document, and forces `invite.status` to transition atomically to `'used'`.
5. **Tiered Identity Permissions**:
   - `viewer`: read-only across all company clients, raw materials, finished goods, and logs.
   - `storekeeper`: can read all company items, create items, update operational stock counters, and append immutable `finishedLogs` & `movements`; cannot delete items or alter company settings/members.
   - `manager` / `owner`: full operational control including renaming/deleting items, creating invites, and revoking non-owner members (only `owner` can modify `company.name` or promote/demote managers).
6. **Immutable Audit Trail**: Documents in `finishedLogs` and `movements` cannot be updated or deleted by any client, and `actorId` must strictly equal `request.auth.uid` on create.
7. **Temporal Integrity & Strict Keys**: Every `createdAt` equals `request.time` on create and remains immutable on update; `updatedAt` equals `request.time` on create and update. All documents enforce `keys().hasAll(...) && keys().hasOnly(...)` and bounded string lengths.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Read/Write**: Read `/companies/comp1/rawItems/item1` with `auth == null`.
2. **Unverified Email Write**: Create `/companies/comp1` with `auth.token.email_verified == false`.
3. **PII Cross-Read**: User B attempts `get` on `/users/userA`.
4. **Ghost Field Shadow Injection**: Authenticated owner creates `/companies/comp1/rawItems/item1` with extra key `isApproved: true`.
5. **Self-Promoted Role on Join**: Viewer user creates `/companies/comp1/members/userB` with `role: 'owner'` without owning `/companies/comp1` or holding an `'owner'` invite.
6. **Member Role Escalation**: Storekeeper updates own `/companies/comp1/members/userB` changing `role` from `'storekeeper'` to `'owner'`.
7. **Revoked Member Access**: Member with `status == 'revoked'` attempts `list` or `update` on `/companies/comp1/rawItems`.
8. **Audit Log Tampering**: Owner attempts `update` or `delete` on `/companies/comp1/finishedLogs/log1` or `/companies/comp1/movements/mov1`.
9. **Actor Spoofing in Movement Log**: Storekeeper creates `/companies/comp1/movements/mov2` with `actorId: 'someone_else'`.
10. **Client Timestamp Forgery**: Owner creates `/companies/comp1/rawItems/item1` with backdated `createdAt` != `request.time`.
11. **Balance Math Bypass**: Storekeeper updates `/companies/comp1/finishedProducts/fin1` with `currentStockPieces` != `totalProducedPieces - totalLoadedPieces`.
12. **Viewer Write Bypass**: Member with `role == 'viewer'` attempts `update` on `/companies/comp1/rawItems/item1`.
