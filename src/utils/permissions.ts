export const ROOT_ADMIN_EMAIL = 'vothanhnien@gmail.com';

export interface PermissionUserLike {
  email?: string | null;
  emailVerified?: boolean | null;
}

/**
 * Unified Root Admin detector for HVSlot.
 * Returns true whenever the active signed-in user or email matches vothanhnien@gmail.com.
 * Bypasses ownerUid, adminUids, brandSlugs, and role restrictions across all workspaces.
 */
export function isRootAdmin(
  userOrEmail?: PermissionUserLike | string | null
): boolean {
  if (!userOrEmail) return false;
  if (typeof userOrEmail === 'string') {
    return userOrEmail.trim().toLowerCase() === ROOT_ADMIN_EMAIL;
  }
  const email = (userOrEmail.email || '').trim().toLowerCase();
  return email === ROOT_ADMIN_EMAIL;
}

/**
 * Checks if the user has full workspace edit/delete privileges for a given brand.
 */
export function canManageBrandWorkspace(params: {
  userEmail?: string | null;
  userUid?: string | null;
  ownerUid?: string | null;
  adminUids?: string[] | null;
  brandSlugs?: string[] | null;
  brandSlug?: string | null;
  isPrimaryAdmin?: boolean;
}): boolean {
  if (params.isPrimaryAdmin || isRootAdmin(params.userEmail)) {
    return true;
  }
  const uid = (params.userUid || '').trim();
  const slug = (params.brandSlug || '').trim().toLowerCase();
  if (uid && params.ownerUid && uid === params.ownerUid) return true;
  if (uid && Array.isArray(params.adminUids) && params.adminUids.includes(uid)) return true;
  if (slug && Array.isArray(params.brandSlugs) && params.brandSlugs.includes(slug)) return true;
  return false;
}
