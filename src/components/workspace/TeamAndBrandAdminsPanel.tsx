import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  fetchBrandTeamAndInvites,
  inviteBrandTeamMember,
  removeBrandTeamMember,
  revokeBrandInvite,
  updateBrandMemberRole,
} from '../../services/teamService';
import type {
  BrandInviteRecord,
  BrandTeamMember,
  BrandTeamRole,
} from '../../types/hvslot';

interface TeamAndBrandAdminsPanelProps {
  brandSlug: string;
  brandName: string;
  currentRole: BrandTeamRole | 'platform_admin';
  currentUserEmail: string;
  currentUserUid: string;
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
  onTeamChanged,
}: TeamAndBrandAdminsPanelProps) {
  const [ownerUid, setOwnerUid] = useState('');
  const [teamMembers, setTeamMembers] = useState<BrandTeamMember[]>([]);
  const [invites, setInvites] = useState<BrandInviteRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'brand_admin' | 'staff'>('brand_admin');
  const [submitting, setSubmitting] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [busyInviteEmail, setBusyInviteEmail] = useState<string | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedInviteKey, setCopiedInviteKey] = useState<string | null>(null);

  const canManageTeam =
    currentRole === 'primary_owner' || currentRole === 'platform_admin';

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
      const res = await inviteBrandTeamMember({
        brandSlug,
        brandName,
        email: inviteEmail,
        name: inviteName,
        brandRole: inviteRole,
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
        text: err instanceof Error ? err.message : 'Could not send invite.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeRole = async (memberUid: string, nextRole: 'brand_admin' | 'staff') => {
    if (!canManageTeam) return;
    setBusyUid(memberUid);
    setFeedback(null);
    try {
      await updateBrandMemberRole({ brandSlug, memberUid, nextRole });
      setFeedback({
        type: 'ok',
        text: `Updated workspace role to ${nextRole === 'brand_admin' ? 'Brand Admin' : 'Staff'} ✓`,
      });
      await loadTeam();
      onTeamChanged?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update role.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleRemoveMember = async (member: BrandTeamMember) => {
    if (!canManageTeam) return;
    setBusyUid(member.uid);
    setFeedback(null);
    try {
      await removeBrandTeamMember({ brandSlug, memberUid: member.uid });
      setConfirmRemoveUid(null);
      setFeedback({
        type: 'ok',
        text: `Removed workspace access for ${member.email || member.name} ✓`,
      });
      await loadTeam();
      onTeamChanged?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not remove member.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleRevokeInvite = async (email: string) => {
    if (!canManageTeam) return;
    setBusyInviteEmail(email);
    setFeedback(null);
    try {
      await revokeBrandInvite({ brandSlug, email });
      setFeedback({ type: 'ok', text: `Revoked invite for ${email} ✓` });
      await loadTeam();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not revoke invite.',
      });
    } finally {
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
            Your Role: {ROLE_LABELS[currentRole]}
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
              : 'bg-cream border-espresso/40 text-espresso'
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
        {/* Left: Invite Form + Role Guide */}
        <div className="lg:col-span-5 space-y-4">
          {canManageTeam ? (
            <form
              onSubmit={(e) => void handleInviteSubmit(e)}
              className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-4"
            >
              <div className="flex items-center gap-2 border-b border-champagne/25 pb-2.5">
                <UserPlus className="w-4 h-4 text-champagne" />
                <h3 className="text-sm font-bold text-espresso">
                  Invite Brand Admin or Staff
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
                  onChange={(e) => setInviteRole(e.target.value as 'brand_admin' | 'staff')}
                  className="w-full h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none focus:border-champagne"
                >
                  <option value="brand_admin">
                    Brand Admin (Full Shop, Catalog, R2 &amp; Settings)
                  </option>
                  <option value="staff">
                    Staff (Bookings &amp; Live Guest Chat Only)
                  </option>
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                <span>{submitting ? 'Creating Invite...' : 'Send Workspace Invite'}</span>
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
                <strong className="text-espresso">Platform Admin</strong> can invite or remove
                workspace team members.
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
                <span>Active Brand Admins &amp; Staff ({teamMembers.length})</span>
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

                  return (
                    <div
                      key={member.uid}
                      className="rounded-xl bg-cream border border-champagne/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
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
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isPrimaryOwner ? (
                          <span className="text-[11px] font-semibold text-slate px-2.5 py-1 rounded-lg bg-white border border-champagne/30">
                            Protected Owner
                          </span>
                        ) : canManageTeam ? (
                          <>
                            <select
                              aria-label={`Workspace role for ${member.name}`}
                              value={member.brandRole}
                              disabled={isBusy}
                              onChange={(e) =>
                                void handleChangeRole(
                                  member.uid,
                                  e.target.value as 'brand_admin' | 'staff'
                                )
                              }
                              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/50 text-xs font-bold text-espresso focus:outline-none disabled:opacity-50"
                            >
                              <option value="brand_admin">Brand Admin</option>
                              <option value="staff">Staff</option>
                            </select>

                            {confirmRemoveUid === member.uid ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleRemoveMember(member)}
                                  className="px-2.5 min-h-[34px] rounded-lg bg-espresso text-sunburst text-[11px] font-bold"
                                >
                                  Confirm Remove
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveUid(null)}
                                  className="px-2 min-h-[34px] rounded-lg bg-white border border-champagne/40 text-[11px] text-slate"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmRemoveUid(member.uid)}
                                className="px-2.5 min-h-[34px] rounded-lg bg-white border border-champagne/45 hover:border-espresso text-[11px] font-bold text-espresso inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                <Trash2 className="w-3 h-3 text-champagne" />
                                <span>Remove Access</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <span className="text-[11px] text-slate">Managed by Owner</span>
                        )}
                      </div>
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
                            onClick={() => void handleRevokeInvite(inv.email)}
                            className="px-2.5 min-h-[34px] rounded-lg bg-white border border-champagne/40 hover:border-espresso text-[11px] font-semibold text-slate hover:text-espresso inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Revoke</span>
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
    </div>
  );
}
