# HVSlot Firestore Security Specification

## 1. Data Invariants
1. **User PII Isolation (`/users/{userId}`):** Only the authenticated user (`request.auth.uid == userId`) can read, create, or update their private profile (except Primary Admin `vothanhnien@gmail.com` assigning `brandSlugs` / `brandSlug`). Collection listing on `/users` is strictly restricted to verified admins. Immutable `uid` and `role` cannot be escalated by non-admins.
2. **Multi-Owner Brand Governance & Publication Gate (`/brands/{brandSlug}`):** A brand storefront document may only be created if the authenticated owner sets `ownerUid == request.auth.uid`. Non-admin brand registrations MUST start with `status == 'pending_setup'`, `subdomainStatus == 'pending'`, and `templateId == 'default'`. Only the verified Primary Admin (`vothanhnien@gmail.com`) may update `status`, `subdomainStatus`, `templateId`, or reassign `ownerUid`. Only `primary_owner` or Primary Admin may modify `adminUids` or `teamMembers` (except an invited user atomically claiming their own `pending` invite doc). `brand_admin` may manage catalog/updates/reviews/settings; `staff` is read-only on catalog/settings and cannot access team management.
3. **Brand Team Email Invites (`/brands/{brandSlug}/invites/{normalizedEmail}`):** Only `primary_owner` or verified admins can create or revoke team invites. An authenticated user whose token email matches `invite.email` may read and mark their `pending` invite as `accepted` while atomically joining `brands/{brandSlug}.adminUids`/`teamMembers` and `users/{uid}.brandSlugs`.
4. **Zero-Login Guest Bookings + Team Isolation (`/bookings/{bookingCode}`):** Guests can create bookings/pre-orders/inquiries with zero login using valid `HVS-XXXXXX` IDs and fetch by exact `bookingCode`, while collection `list` queries are strictly locked to `resource.data.ownerUid == request.auth.uid || resource.data.guestUid == request.auth.uid || userHasBrandSlug(resource.data.brandSlug) || isAdmin()`, and CRM updates require `isBrandTeamMember(existing().brandSlug)`.
5. **No Raw Base64 Uploads in Firestore:** Attachment entries are bounded (`<= 5`), must use `https://` or `http://` URLs (Cloudflare R2 `https://media.hvslot.com/...`), and are size-capped (`<= 10 MB`).
6. **Strict Timestamps & Schema Keys:** Every create/update enforces `request.time` on `createdAt`/`updatedAt` and allowlists exact keys (`keys().hasAll` + `keys().hasOnly` on create, `affectedKeys().hasOnly` on update).
7. **Updates & Promos Micro-CMS (`/brands/{brandSlug}/updates/{updateId}`):** Only published updates are publicly readable (`existing().published == true`), while `primary_owner`, `brand_admin`, and admins manage drafts, pinning, and expiration dates (`expiresAt`).
8. **Anonymous-Auth Live Guest Chat (`/brands/{brandSlug}/chatThreads/{threadId}` & `/messages/{msgId}`):** Guests use Firebase `signInAnonymously()` and may only create/read/append to threads where `guestSessionUid == request.auth.uid`. Authorized brand team members (`primary_owner`, `brand_admin`, `staff`) and admins can list/read/reply to threads belonging to their brand.
9. **Customers & Follow-Ups Isolation (`/memberFollowUps/{followUpId}`):** Follow-up notes, priority, and outreach history are listable/readable only by authorized brand members, the customer themselves (`get` only), or verified admins.
10. **Brand Media Subcollection (`/brands/{brandSlug}/media/{mediaId}`):** Only `https?://` R2 URLs up to 10 MB metadata are allowed. Only `primary_owner`, `brand_admin`, or admins can create/delete `logos`, `catalog`, and `general` brand assets.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Reading `/users/other-uid` as a signed-in user with a different UID.
2. Listing `/users` collection without verified admin claims.
3. Updating `/users/{uid}` to escalate `role` from `"guest"` to `"admin"`.
4. Non-admin owner creating `/brands/newshop` with `status: "active"` or `templateId: "rosiewellnessspa"`.
5. Non-admin owner updating `/brands/theirshop` to flip `status` from `"pending_setup"` to `"active"`.
6. Cross-brand owner or uninvited user updating `/brands/henryvoselects` or adding themselves to `adminUids` without a matching pending invite.
7. `staff` team member updating `/brands/{slug}` storefront catalog/settings or creating/revoking `/brands/{slug}/invites/{email}`.
8. `brand_admin` removing `primary_owner` from `/brands/{slug}.teamMembers` or changing `ownerUid`.
9. Listing `/bookings` without authorized `ownerUid`, `guestUid`, or `brandSlugs` scope.
10. Anonymous user reading another guest's `/brands/{slug}/chatThreads/{otherThreadId}`.
11. Creating a `/reviews/{id}` document with `approved: true` pre-approved by a guest, or writing `ownerReply` as `staff` or non-member.
12. Creating `/brands/{slug}/media/{id}` with a `data:image/png;base64,...` URI.
