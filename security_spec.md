# HVSlot Firestore Security Specification

## 1. Data Invariants
1. **User PII Isolation (`/users/{userId}`):** Only the authenticated user (`request.auth.uid == userId`) can read, create, or update their private profile. Collection listing on `/users` is strictly denied. Immutable `uid` and `role` cannot be escalated after creation.
2. **Unique Brand Ownership (`/brands/{brandSlug}`):** A brand storefront document may only be created if the authenticated owner sets `ownerUid == request.auth.uid`, and can only be updated by the existing `ownerUid`. No PII (`email`, `whatsapp`, `phone`) may be stored on `/brands/{brandSlug}`.
3. **Zero-Login Guest Bookings + Owner Isolation (`/bookings/{bookingCode}`):** Guests can create bookings with zero login using valid `HVS-XXXXXX` IDs and fetch by exact `bookingCode`, while collection `list` queries are strictly locked to `resource.data.ownerUid == request.auth.uid || resource.data.guestUid == request.auth.uid`.
4. **No Raw Base64 Uploads in Firestore:** Attachment entries are bounded (`<= 5`), must use `https://` or `http://` URLs, and are size-capped to prevent document bloat.
5. **Strict Timestamps & Schema Keys:** Every create/update enforces `request.time` on `createdAt`/`updatedAt` and allowlists exact keys (`keys().hasAll` + `keys().hasOnly` on create, `affectedKeys().hasOnly` on update).
6. **Member Follow-Up Isolation (`/memberFollowUps/{followUpId}`):** Follow-up notes, priority, and outreach history are strictly readable/listable only by the owning brand (`ownerUid == request.auth.uid`), the member themselves (single-doc `get` only), or verified admin (`vothanhnien@gmail.com` with `email_verified == true`). Guests cannot inject staff notes or alter follow-up statuses.
7. **Brand Media Subcollection (`/brands/{brandSlug}/media/{mediaId}`):** Only `https?://` R2/hosted URLs (never base64 data URIs) up to 10 MB metadata are allowed. Only the brand owner or admin can create/delete `logos`, `catalog`, and `general` brand assets or view private `attachments`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Reading `/users/other-uid` as a signed-in user with different UID.
2. Listing `/users` collection to scrape emails/WhatsApp numbers.
3. Updating `/users/{uid}` to escalate `role` from `"guest"` to `"business"`.
4. Creating `/brands/henryvoselects` while setting `ownerUid` to another user's UID.
5. Updating `/brands/henryvoselects` while signed in as `rosiewellnessspa`.
6. Injecting a ghost field `isAdmin: true` into `/brands/{brandSlug}` create/update.
7. Listing `/bookings` without `where('ownerUid', '==', uid)` or `where('guestUid', '==', uid)`.
8. Updating a booking's `status` from `"Completed"` to `"Pending"` as an unauthenticated guest.
9. Injecting a `> 100` item `messages` array or oversized string (>100KB) into `/bookings/{code}`.
10. Creating a `/reviews/{id}` document with `approved: true` pre-approved by an unauthenticated guest.
11. Approving a `/reviews/{id}` document while signed in as a different brand owner (`rosiewellnessspa`).
12. Creating `/bookings/invalid-id-longer-than-128-chars...` to bypass ID format constraints.
13. Listing `/memberFollowUps` as a guest member or cross-brand owner (`rosiewellnessspa` querying `henryvoselects` follow-ups).
14. Guest updating `followUpStatus` or `followUpNote` on `/memberFollowUps/{id}`.
15. Unauthenticated guest creating a `/brands/henryvoselects/media/{id}` doc in `folder: "logos"` or storing a `data:image/png;base64,...` URL.
16. Cross-brand owner (`rosiewellnessspa`) listing private `attachments` under `/brands/henryvoselects/media`.
