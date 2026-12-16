import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Edit3,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  deleteBrandInvite,
  fetchBrandTeamAndInvites,
  inviteBrandTeamMember,
  removeBrandTeamMember,
  revokeBrandInvite,
  rootAdminDirectAddTeamMember,
  setBrandPrimaryOwner,
  updateBrandTeamMemberDetails,
} from '../../services/teamService';
import type {
  BrandInviteRecord,
  BrandTeamMember,
  BrandTeamRole,
} from '../../types/hvslot';
import { isRootAdmin } from '../../utils/permissions';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface TeamAndBrandAdminsPanelProps {
  brandSlug: string;
  brandName: string;
  currentRole: BrandTeamRole | 'platform_admin';
  currentUserEmail: string;
  currentUserUid: string;
  isRootAdminMode?: boolean;
  onTeamChanged?: () => void;
}

const ROLE_LABELS: Record<BrandTeamRole | 'platform_admin', string> = {
  platform_admin: 'Platform Admin',
  primary_owner: 'Primary Owner',
  brand_admin: 'Brand Admin',
  staff: 'Staff',
};

export function TeamAndBrandAdminsPanel({
  brandSlug,
  brandName,
  currentRole,
  currentUserEmail,
  currentUserUid,
  isRootAdminMode,
  onTeamChanged,
}: TeamAndBrandAdminsPanelProps) {
  const rootMode = Boolean(isRootAdminMode || isRootAdmin(currentUserEmail));
  const [ownerUid, setOwnerUid] = useState('');
  const [teamMembers, setTeamMembers] = useState<BrandTeamMember[]>([]);
  const [invites, setInvites] = useState<BrandInviteRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<BrandTeamRole>('brand_admin');
  const [directUid, setDirectUid] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [busyInviteEmail, setBusyInviteEmail] = useState<string | null>(null);
  const [editingMemberUid, setEditingMemberUid] = useState<string | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberRole, setEditMemberRole] = useState<BrandTeamRole>('brand_admin');

  const [pendingDeleteMember, setPendingDeleteMember] = useState<BrandTeamMember | null>(null);
  const [pendingDeleteInvite, setPendingDeleteInvite] = useState<BrandInviteRecord | null>(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedInviteKey, setCopiedInviteKey] = useState<string | null>(null);

  const canManageTeam =
    rootMode || currentRole === 'primary_owner' || currentRole === 'platform_admin';

  const loadTeam = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchBrandTeamAndInvites(brandSlug);
      setOwnerUid(res.ownerUid);
      setTeamMembers(res.teamMembers);
      setInvites(res.invites);
    } finally {
      setLoading(false);
    }
  }, [brandSlug]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const buildInviteLink = () => `https://app.hvslot.com?inviteBrand=${brandSlug}`;

  const handleCopyInviteLink = async (key: string) => {
    try {
      await navigator.clipboard.writeText(buildInviteLink());
      setCopiedInviteKey(key);
      setTimeout(() => setCopiedInviteKey(null), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageTeam || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      if (rootMode && directUid.trim()) {
        const res = await rootAdminDirectAddTeamMember({
          brandSlug,
          uid: directUid.trim(),
          email: inviteEmail,
          name: inviteName,
          brandRole: inviteRole,
          addedBy: currentUserEmail,
        });
        if (!res.ok) {
          setFeedback({ type: 'err', text: res.message });
          return;
        }
        setFeedback({ type: 'ok', text: res.message });
        setInviteEmail('');
        setInviteName('');
        setDirectUid('');
        await loadTeam();
        onTeamChanged?.();
        return;
      }

      const safeInviteRole: 'brand_admin' | 'staff' =
        inviteRole === 'staff' ? 'staff' : 'brand_admin';

      const res = await inviteBrandTeamMember({
        brandSlug,
        brandName,
        email: inviteEmail,
        name: inviteName,
        brandRole: safeInviteRole,
        invitedBy: currentUserEmail,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.message });
        return;
      }
      setFeedback({ type: 'ok', text: res.message });
      setInviteEmail('');
      setInviteName('');
      await loadTeam();
      onTeamChanged?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not add or invite member.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const startEditMember = (member: BrandTeamMember) => {
    setEditingMemberUid(member.uid);
    setEditMemberName(member.name);
    setEditMemberRole(member.uid === ownerUid ? 'primary_owner' : member.brandRole);
  };

  const handleSaveMemberDetails = async (member: BrandTeamMember) => {
    if (!canManageTeam) return;
    setBusyUid(member.uid);
    setFeedback(null);
    try {
      await updateBrandTeamMemberDetails({
        brandSlug,
        memberUid: member.uid,
        name: editMemberName.trim() || member.name,
        brandRole: editMemberRole,
        memberEmail: member.email,
        actorEmail: currentUserEmail,
      });
      setEditingMemberUid(null);
      setFeedback({
        type: 'ok',
        text: `Updated ${editMemberName.trim() || member.name} (${ROLE_LABELS[editMemberRole]}) ✓`,
      });
      await loadTeam();
      onTeamChanged?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update member details.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handlePromotePrimaryOwner = async (member: BrandTeamMember) => {
    if (!rootMode) return;
    setBusyUid(member.uid);
    setFeedback(null);
    try {
      await setBrandPrimaryOwner({
        brandSlug,
        memberUid: member.uid,
        memberEmail: member.email,
        memberName: member.name,
        actorEmail: currentUserEmail,
      });
      setFeedback({
        type: 'ok',
        text: `${member.name} (${member.email || member.uid}) is now the Primary Owner ✓`,
      });
      await loadTeam();
      onTeamChanged?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not transfer Primary Owner.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!canManageTeam || !pendingDeleteMember) return;
    setDeletingTarget(true);
    setBusyUid(pendingDeleteMember.uid);
    setFeedback(null);
    try {
      await removeBrandTeamMember({
        brandSlug,
        memberUid: pendingDeleteMember.uid,
        allowPrimaryOwnerRemoval: rootMode,
        memberEmail: pendingDeleteMember.email,
      });
      setFeedback({
        type: 'ok',
        text: `Permanently removed workspace access for ${
          pendingDeleteMember.email || pendingDeleteMember.name
        } ✓`,
      });
      setPendingDeleteMember(null);
      await loadTeam();
      onTeamChanged?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not remove member.',
      });
    } finally {
      setDeletingTarget(false);
      setBusyUid(null);
    }
  };

  const handleConfirmDeleteInvite = async () => {
    if (!canManageTeam || !pendingDeleteInvite) return;
    setDeletingTarget(true);
    setBusyInviteEmail(pendingDeleteInvite.email);
    setFeedback(null);
    try {
      if (rootMode) {
        await deleteBrandInvite({ brandSlug, email: pendingDeleteInvite.email });
        setFeedback({
          type: 'ok',
          text: `Deleted invite for ${pendingDeleteInvite.email} ✓`,
        });
      } else {
        await revokeBrandInvite({ brandSlug, email: pendingDeleteInvite.email });
        setFeedback({
          type: 'ok',
          text: `Revoked invite for ${pendingDeleteInvite.email} ✓`,
        });
      }
      setPendingDeleteInvite(null);
      await loadTeam();
      onTeamChanged?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not remove invite.',
      });
    } finally {
      setDeletingTarget(false);
      setBusyInviteEmail(null);
    }
  };

  const pendingInvites = invites.filter((i) => i.status === 'pending');

  return (
    <div className="space-y-5">
      {/* Overview Header */}
      <div className="bg-white rounded-2xl border border-champagne/65 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-base font-bold text-espresso">
            <ShieldCheck className="w-5 h-5 text-champagne" />
            <span>Team &amp; Brand Admins · {brandName}</span>
          </div>
          <p className="text-xs text-slate mt-1">
            Grant co-owners, managers, or staff private login access to{' '}
            <span className="font-mono text-espresso">app.hvslot.com/{brandSlug}</span>. Booking
            guests and sales leads remain separate under{' '}
            <strong className="text-espresso">Customers &amp; Follow-Ups</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-lg bg-sunburst/35 border border-champagne text-xs font-bold text-espresso">
            {rootMode ? '🛡️ Root Admin' : `Your Role: ${ROLE_LABELS[currentRole]}`}
          </span>
          <button
            type="button"
            onClick={() => void loadTeam()}
            disabled={loading}
            className="w-9 h-9 rounded-xl bg-cream border border-champagne/45 hover:border-champagne flex items-center justify-center text-espresso disabled:opacity-50"
            title="Refresh team list"
          >
            <RefreshCw className={`w-4 h-4 text-champagne ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-sunburst/25 border-champagne text-espresso'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate hover:text-espresso text-[11px] font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Invite / Direct Bind Form + Role Guide */}
        <div className="lg:col-span-5 space-y-4">
          {canManageTeam ? (
            <form
              onSubmit={(e) => void handleInviteSubmit(e)}
              className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-4"
            >
              <div className="flex items-center gap-2 border-b border-champagne/25 pb-2.5">
                <UserPlus className="w-4 h-4 text-champagne" />
                <h3 className="text-sm font-bold text-espresso">
                  {rootMode ? 'Invite or Bind Owner / Admin / Staff' : 'Invite Brand Admin or Staff'}
                </h3>
              </div>

              <div>
                <label
                  htmlFor="team-invite-email"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Work or Google Email <span className="text-champagne">*</span>
                </label>
                <input
                  id="team-invite-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="manager@yourbrand.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>

              <div>
                <label
                  htmlFor="team-invite-name"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Display Name
                </label>
                <input
                  id="team-invite-name"
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g., Minh Nguyen"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>

              <div>
                <label
                  htmlFor="team-invite-role"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Workspace Role
                </label>
                <select
                  id="team-invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as BrandTeamRole)}
                  className="w-full h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none focus:border-champagne"
                >
                  {rootMode && directUid.trim() && (
                    <option value="primary_owner">
                      Primary Owner (Transfers Brand Ownership)
                    </option>
                  )}
                  <option value="brand_admin">
                    Brand Admin (Full Shop, Catalog, R2 &amp; Settings)
                  </option>
                  <option value="staff">
                    Staff (Bookings &amp; Live Guest Chat Only)
                  </option>
                </select>
              </div>

              {rootMode && (
                <div>
                  <label
                    htmlFor="team-direct-uid"
                    className="text-xs font-bold text-espresso block mb-1"
                  >
                    Direct Firebase UID <span className="text-slate font-normal">(Optional · Root Admin)</span>
                  </label>
                  <input
                    id="team-direct-uid"
                    type="text"
                    value={directUid}
                    onChange={(e) => setDirectUid(e.target.value)}
                    placeholder="Leave blank to send email invite; paste UID to bind immediately"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-mono text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Saving...'
                    : rootMode && directUid.trim()
                      ? 'Bind User Immediately'
                      : 'Send Workspace Invite'}
                </span>
              </button>

              <p className="text-[11px] text-slate leading-relaxed">
                When they sign in or register on{' '}
                <span className="font-mono text-espresso">app.hvslot.com</span> using that exact
                email (including existing guest accounts), access is granted automatically.
              </p>
            </form>
          ) : (
            <div className="bg-white rounded-2xl border border-champagne/55 p-5 space-y-2 text-xs">
              <div className="font-bold text-espresso">Brand Admin Permissions</div>
              <p className="text-slate leading-relaxed">
                You have Brand Admin access to manage Bookings, Live Guest Chat, Customers &amp;
                Follow-Ups, Updates &amp; Promos, Catalog &amp; R2 Media, Reviews, and Business
                Settings. Only the <strong className="text-espresso">Primary Owner</strong> or{' '}
                <strong className="text-espresso">Root Admin</strong> can invite or remove workspace
                team members.
              </p>
            </div>
          )}

          {/* Role Permission Matrix */}
          <div className="bg-white rounded-2xl border border-champagne/50 p-4 space-y-2.5 text-[11px]">
            <div className="font-bold text-espresso text-xs">Workspace Role Permissions</div>
            <div className="rounded-xl bg-cream border border-champagne/30 p-2.5 space-y-1">
              <div className="font-bold text-espresso">Primary Owner</div>
              <div className="text-slate">
                Full control over all workspace tabs, Brand Settings, R2 media, and Team invites.
              </div>
            </div>
            <div className="rounded-xl bg-cream border border-champagne/30 p-2.5 space-y-1">
              <div className="font-bold text-espresso">Brand Admin</div>
              <div className="text-slate">
                Manages Bookings, Chat, Customers, Updates, Catalog &amp; R2 Media, Reviews, and
                Business Info (cannot remove Primary Owner).
              </div>
            </div>
            <div className="rounded-xl bg-cream border border-champagne/30 p-2.5 space-y-1">
              <div className="font-bold text-espresso">Staff</div>
              <div className="text-slate">
                Reconfirms Bookings, assigns slots/staff, reschedules, and replies in Live Guest
                Chat. Read-only Catalog &amp; Settings; no Team access.
              </div>
            </div>
          </div>
        </div>

        {/* Right: Active Team Members + Pending Invites */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Team Members */}
          <div className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-champagne/25 pb-2.5">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-espresso">
                <Users className="w-4 h-4 text-champagne" />
                <span>Active Brand Owners, Admins &amp; Staff ({teamMembers.length})</span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInviteLink('header-link')}
                className="px-3 min-h-[34px] rounded-xl bg-cream border border-champagne/50 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1"
              >
                {copiedInviteKey === 'header-link' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-champagne" />
                    <span>Invite Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-champagne" />
                    <span>Copy Invite Link</span>
                  </>
                )}
              </button>
            </div>

            {loading && teamMembers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate">Loading team roster...</div>
            ) : teamMembers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate">
                No team members listed yet. Invite a Brand Admin or Staff member on the left.
              </div>
            ) : (
              <div className="space-y-2.5">
                {teamMembers.map((member) => {
                  const isPrimaryOwner =
                    member.brandRole === 'primary_owner' || member.uid === ownerUid;
                  const isSelf = member.uid === currentUserUid;
                  const isBusy = busyUid === member.uid;
                  const isEditing = editingMemberUid === member.uid;

                  return (
                    <div
                      key={member.uid}
                      className="rounded-xl bg-cream border border-champagne/40 p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-xs text-espresso truncate">
                              {member.name}
                            </span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-white border border-champagne/50 text-[10px] font-bold text-espresso">
                                You
                              </span>
                            )}
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                isPrimaryOwner
                                  ? 'bg-sunburst/45 border-champagne text-espresso'
                                  : 'bg-white border-champagne/45 text-espresso'
                              }`}
                            >
                              {isPrimaryOwner
                                ? 'Primary Owner'
                                : ROLE_LABELS[member.brandRole] || 'Brand Admin'}
                            </span>
                          </div>
                          {member.email && (
                            <div className="text-[11px] font-mono text-slate mt-0.5 truncate">
                              {member.email}
                            </div>
                          )}
                          <div className="text-[10px] text-slate mt-0.5">
                            Added by {member.addedBy || 'owner'}
                            {rootMode && member.uid ? ` · UID: ${member.uid.slice(0, 12)}…` : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {!isPrimaryOwner && rootMode && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePromotePrimaryOwner(member)}
                              title="Transfer Primary Owner to this user"
                              className="px-2.5 min-h-[34px] rounded-lg bg-sunburst/60 hover:bg-sunburst border border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <Crown className="w-3 h-3" />
                              <span>Set Primary Owner</span>
                            </button>
                          )}

                          {canManageTeam && (!isPrimaryOwner || rootMode) && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                isEditing ? setEditingMemberUid(null) : startEditMember(member)
                              }
                              className="px-2.5 min-h-[34px] rounded-lg bg-white border border-champagne/50 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              {isEditing ? (
                                <>
                                  <X className="w-3 h-3" />
                                  <span>Close</span>
                                </>
                              ) : (
                                <>
                                  <Edit3 className="w-3 h-3 text-champagne" />
                                  <span>Edit</span>
                                </>
                              )}
                            </button>
                          )}

                          {(!isPrimaryOwner || rootMode) && canManageTeam ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setPendingDeleteMember(member)}
                              className="px-2.5 min-h-[34px] rounded-lg bg-white border border-red-200 hover:bg-red-50 text-[11px] font-bold text-red-700 inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          ) : isPrimaryOwner ? (
                            <span className="text-[11px] font-semibold text-slate px-2.5 py-1 rounded-lg bg-white border border-champagne/30">
                              Protected Owner
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate">Managed by Owner</span>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="pt-2.5 border-t border-champagne/30 grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                          <div>
                            <label className="text-[10px] font-bold text-slate block mb-1">
                              Display Name
                            </label>
                            <input
                              type="text"
                              value={editMemberName}
                              onChange={(e) => setEditMemberName(e.target.value)}
                              className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/50 text-xs font-semibold text-espresso"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate block mb-1">
                              Workspace Role
                            </label>
                            <select
                              value={editMemberRole}
                              onChange={(e) =>
                                setEditMemberRole(e.target.value as BrandTeamRole)
                              }
                              className="w-full h-9 px-2 rounded-lg bg-white border border-champagne/50 text-xs font-bold text-espresso"
                            >
                              {rootMode && <option value="primary_owner">Primary Owner</option>}
                              <option value="brand_admin">Brand Admin</option>
                              <option value="staff">Staff</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveMemberDetails(member)}
                            className="h-9 px-3 rounded-lg bg-sunburst hover:brightness-95 text-xs font-bold text-espresso inline-flex items-center justify-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save Member</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending Invites */}
          <div className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-3.5">
            <div className="border-b border-champagne/25 pb-2.5">
              <h3 className="text-sm font-bold text-espresso">
                Pending Email Invites ({pendingInvites.length})
              </h3>
              <p className="text-[11px] text-slate mt-0.5">
                Share the invite link below. Once the invited person signs in on{' '}
                <span className="font-mono">app.hvslot.com</span>, they move to Active Team
                automatically.
              </p>
            </div>

            {pendingInvites.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate">
                No pending invites for {brandName}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingInvites.map((inv) => {
                  const isCopied = copiedInviteKey === inv.email;
                  const isBusy = busyInviteEmail === inv.email;
                  return (
                    <div
                      key={inv.email}
                      className="rounded-xl bg-cream border border-champagne/45 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-espresso truncate">
                            {inv.email}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-sunburst/35 border border-champagne text-[10px] font-bold text-espresso">
                            {inv.brandRole === 'brand_admin' ? 'Brand Admin' : 'Staff'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate mt-0.5">
                          {inv.name ? `${inv.name} · ` : ''}Invited by {inv.invitedBy}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopyInviteLink(inv.email)}
                          className="px-3 min-h-[34px] rounded-lg bg-white border border-champagne/50 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-champagne" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-champagne" />
                              <span>Copy Invite Link</span>
                            </>
                          )}
                        </button>

                        {canManageTeam && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setPendingDeleteInvite(inv)}
                            className="px-2.5 min-h-[34px] rounded-lg bg-white border border-red-200 hover:bg-red-50 text-[11px] font-bold text-red-700 inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>{rootMode ? 'Delete' : 'Revoke'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteMember)}
        title="Remove Team Member Access?"
        message="Are you sure you want to permanently remove this user from the brand workspace? Their admin access and brand email alert routing will be cleaned up immediately."
        itemLabel={
          pendingDeleteMember
            ? `${pendingDeleteMember.name} (${pendingDeleteMember.email || pendingDeleteMember.uid})`
            : undefined
        }
        confirmButtonLabel="Remove Access"
        busy={deletingTarget}
        onCancel={() => setPendingDeleteMember(null)}
        onConfirm={handleConfirmRemoveMember}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteInvite)}
        title={rootMode ? 'Delete Pending Invite?' : 'Revoke Pending Invite?'}
        message="Are you sure you want to permanently remove this pending invitation?"
        itemLabel={pendingDeleteInvite?.email}
        confirmButtonLabel={rootMode ? 'Delete Invite' : 'Revoke Invite'}
        busy={deletingTarget}
        onCancel={() => setPendingDeleteInvite(null)}
        onConfirm={handleConfirmDeleteInvite}
      />
    </div>
  );
}
