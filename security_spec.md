# Security Specification — Classic Checkers (Draughts)

## 1. Data Invariants
1. **PII Isolation**: `email` lives exclusively in `/users/{userId}` and is readable/writable only by `request.auth.uid == userId`. `/profiles/{userId}` contains zero PII.
2. **Ownership Integrity**: Every `/profiles/{userId}`, `/users/{userId}`, and `/profiles/{userId}/matches/{matchId}` document must have `uid` / `ownerId` strictly equal to `request.auth.uid` and immutable after creation.
3. **Room Code Integrity**: `/rooms/{roomId}` requires `roomId == incoming().roomCode` matching `^[A-Z0-9]{6}$`.
4. **Membership Gate**: Only `hostUid` and `guestUid` (stored in bounded `memberUids` size 1–2) may list rooms, make moves, read/write `/moves`, or read/write `/emotes`.
5. **Turn Enforcement**: Only the player whose assigned side (`hostSide` or opposite) equals `existing().currentPlayer` may submit a move update, incrementing `moveCount` by strictly `+1`.
6. **Terminal State Locking**: Once a room reaches `status` in `['win', 'draw', 'abandoned']`, board state, winner, reason, and moves are permanently locked. Only setting `rematchRoomCode` once (when empty) is permitted.
7. **Atomicity Guarantee**: Every `/rooms/{roomId}/moves/{moveId}` create must occur in the same batch as updating the parent room's `moveCount` to equal `incoming().moveIndex`, verified via `getAfter(...)`.
8. **Strict Timestamps & Schema**: All `createdAt`/`updatedAt` fields must equal `request.time`. Every write calls `isValid[Entity](incoming())` enforcing exact allowed/required keys and string/list bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **PII Read Theft**: Authenticated User B performs `get /users/{userA}` -> DENIED (owner-only).
2. **Profile Impersonation**: User B performs `create /profiles/{userA}` with `{ uid: userA }` -> DENIED.
3. **Shadow Field Injection**: User A updates `/profiles/{userA}` adding `{ isAdmin: true }` -> DENIED (`hasOnly`).
4. **Unverified Email Write**: User A with `email_verified: false` creates `/rooms/ABC123` -> DENIED.
5. **Resource Poisoning (ID)**: User A creates `/rooms/AAAA...<500 chars>` -> DENIED (`^[A-Z0-9]{6}$`).
6. **Invalid Board String**: User A updates `/rooms/ABC123` with `boardStr: "hacked"` -> DENIED (`^[0-4]{64}$`).
7. **Out-of-Turn Move**: Guest (Black) submits a move when `currentPlayer == 1` (Red) -> DENIED.
8. **Third-Party Room Hijack**: User C updates a `playing` room belonging to Host A & Guest B -> DENIED.
9. **Terminal State Rewrite**: Host A changes `winner: 2` back to `winner: 1` after `status == 'win'` -> DENIED.
10. **Orphaned Move Write**: Host A writes `/rooms/ABC123/moves/m099` without atomically updating parent `moveCount == 99` -> DENIED (`getAfter`).
11. **Free-Text Emote Injection**: Guest B sends `/rooms/ABC123/emotes/e1` with `code: "abuse text"` -> DENIED (enum check).
12. **Blanket Room Scrape**: User C executes `list /rooms` without scoping to `memberUids` -> DENIED (`request.auth.uid in resource.data.memberUids`).
