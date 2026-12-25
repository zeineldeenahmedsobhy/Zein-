# Sproutly Security Specification

## Core Data Invariants
1. Guests can use Sproutly fully offline via `localStorage` without signing in; cloud writes always require an authenticated Firebase user.
2. Live site configuration (`/appConfig/live`), bilingual facts (`/facts/*`), and custom plants (`/customPlants/*`) are readable by everyone when published, and writable exclusively by the primary admin (`zeineldeenahmedsobhy@gmail.com` with verified email) or verified co-admins listed in `/coAdmins/{emailKey}`.
3. User PII (`email`) is strictly isolated in `/users/{userId}/private/info` and readable only by the owning user or an admin.
4. Personal garden plants (`/users/{userId}/plants/*`) and green spots (`/users/{userId}/spots/*`) are strictly isolated to the owner.
5. Public leaderboard entries (`/communityBoard/*`) contain zero PII, bind `ownerId == request.auth.uid`, and require `publicVisible == true` for public queries.

## Adversarial Test Cases ("Dirty Dozen")
1. Unauthenticated write to `/appConfig/live` -> DENIED.
2. Non-admin verified user updating `/appConfig/live` hero copy -> DENIED.
3. Spoofed admin email with `email_verified: false` modifying `/coAdmins` -> DENIED.
4. Non-admin reading another user's `/users/{otherId}/private/info` -> DENIED.
5. Authenticated user creating `/users/{otherId}/plants/p1` with spoofed `ownerId` -> DENIED.
6. Shadow field injection (`isAdmin: true`) during `/users/{uid}` create -> DENIED.
7. Oversized 10KB string injected into `displayName` or `heroTitleEn` -> DENIED.
8. Invalid path ID containing spaces or punctuation (`../../evil`) -> DENIED.
9. Negative `points` or `co2PerYear` written to leaderboard or plant docs -> DENIED.
10. Unbounded array (> 50 items) pushed into `completedMissionIds` -> DENIED.
11. Modifying immutable `ownerId` during `update` of `/communityBoard/{id}` -> DENIED.
12. Deleting a fact document in `/facts/{id}` as a regular user -> DENIED.
