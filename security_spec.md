# HVSlot Firestore Security Specification

## 1. Data Invariants
1. **User PII Isolation (`/users/{userId}`):** Only the authenticated user (`request.auth.uid == userId`) can read, create, or update their private profile. Collection listing on `/users` is strictly restricted to verified admins. Immutable `uid` and `role` cannot be escalated after creation.
2. **Unique Brand Ownership & Primary Admin Publication Gate (`/brands/{brandSlug}`):** A brand storefront document may only be created if the authenticated owner sets `ownerUid == request.auth.uid`. Non-admin brand registrations MUST start with `status == 'pending_setup'`, `subdomainStatus == 'pending'`, and `templateId == 'default'`. Only the verified Primary Admin (`vothanhnien@gmail.com`) may update `status`, `subdomainStatus`, or `templateId` to activate subdomains or assign custom templates.
3. **Zero-Login Guest Bookings + Owner Isolation (`/bookings/{bookingCode}`):** Guests can create bookings/pre-orders/inquiries with zero login using valid `HVS-XXXXXX` IDs and fetch by exact `bookingCode`, while collection `list` queries are strictly locked to `resource.data.ownerUid == request.auth.uid || resource.data.guestUid == request.auth.uid || isAdmin()`.
4. **No Raw Base64 Uploads in Firestore:** Attachment entries are bounded (`<= 5`), must use `https://` or `http://` URLs (Cloudflare R2 `https://media.hvslot.com/...`), and are size-capped (`<= 10 MB`).
5. **Strict Timestamps & Schema Keys:** Every create/update enforces `request.time` on `createdAt`/`updatedAt` and allowlists exact keys (`keys().hasAll` + `keys().hasOnly` on create, `affectedKeys().hasOnly` on update).
6. **Updates & Promos Micro-CMS (`/brands/{brandSlug}/updates/{updateId}`):** Only published updates are publicly readable (`existing().published == true`), while owners and admins can manage drafts, pinning, and expiration dates (`expiresAt`).
7. **Anonymous-Auth Live Guest Chat (`/brands/{brandSlug}/chatThreads/{threadId}` & `/messages/{msgId}`):** Guests use Firebase `signInAnonymously()` and may only create/read/append to threads where `guestSessionUid == request.auth.uid`. Business owners and admins can list/read/reply to threads belonging to their brand.
8. **Member Follow-Up Isolation (`/memberFollowUps/{followUpId}`):** Follow-up notes, priority, and outreach history are readable/listable only by the owning brand (`ownerUid == request.auth.uid`), the member themselves (`get` only), or verified admins.
9. **Brand Media Subcollection (`/brands/{brandSlug}/media/{mediaId}`):** Only `https?://` R2 URLs up to 10 MB metadata are allowed. Only the brand owner or admin can create/delete `logos`, `catalog`, and `general` brand assets or view private `attachments`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Reading `/users/other-uid` as a signed-in user with a different UID.
2. Listing `/users` collection without verified admin claims.
3. Updating `/users/{uid}` to escalate `role` from `"guest"` to `"admin"`.
4. Non-admin owner creating `/brands/newshop` with `status: "active"` or `templateId: "rosiewellnessspa"`.
5. Non-admin owner updating `/brands/theirshop` to flip `status` from `"pending_setup"` to `"active"`.
6. Cross-brand owner (`rosiewellnessspa`) updating `/brands/henryvoselects`.
7. Listing `/bookings` without `where('ownerUid', '==', uid)` or `where('guestUid', '==', uid)`.
8. Unauthenticated guest updating a booking's `status`, `assignedStaff`, or `confirmedTimeWindow`.
9. Injecting a `> 100` item `messages` array or oversized string into `/bookings/{code}`.
10. Anonymous user reading another guest's `/brands/{slug}/chatThreads/{otherThreadId}`.
11. Creating a `/reviews/{id}` document with `approved: true` pre-approved by a guest, or writing `ownerReply` as non-owner.
12. Creating `/brands/{slug}/media/{id}` with a `data:image/png;base64,...` URI.
