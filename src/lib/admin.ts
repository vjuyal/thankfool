import type { Category } from './categories';
import { SELFIE_BUCKET } from './onboarding';
import { currentSession } from './session';
import { supabase } from './supabase';

export type PendingVerification = {
  id: string;
  first_name: string | null;
  phone: string | null;
  submitted_at: string | null;
  has_selfie: boolean;
  review_approved: boolean | null;
};

export type AdminReport = {
  id: string;
  created_at: string;
  resolved_at: string | null;
  reason: string;
  reporter_id: string;
  reporter_name: string | null;
  reported_user_id: string | null;
  reported_name: string | null;
  target_type: 'post' | 'water_point' | 'user';
  target_id: string;
  target_title: string | null;
  target_exists: boolean;
  report_state: 'pending' | 'actioned' | 'dismissed';
  undone_at: string | null;
  post_state: 'active' | 'removed' | null;
  user_state: 'active' | 'restricted' | null;
  target_photo_url: string | null;
  category: Category | null;
  member_since: string | null;
  verified: boolean | null;
  post_count: number;
  removed_count: number;
  reports_30d: number;
  can_undo: boolean;
  pending_count: number;
};

export async function isCurrentUserAdmin() {
  if (!(await currentSession())) return false;
  const { data, error } = await supabase.rpc('is_current_user_admin');
  if (error) throw error;
  return data === true;
}

export async function getPendingVerifications() {
  if (!(await currentSession())) return [];
  const { data, error } = await supabase.rpc('admin_pending_verifications');
  if (error) throw error;
  return (data ?? []) as PendingVerification[];
}

export async function getAdminSelfieUrl(row: PendingVerification) {
  if (!(await currentSession())) return;
  const { data: submission, error: lookupError } = await supabase
    .rpc('admin_pending_selfie', {
      target_user_id: row.id,
      expected_submission: row.submitted_at,
    })
    .maybeSingle<{ selfie_path: string | null }>();
  if (lookupError) throw lookupError;
  if (!submission?.selfie_path) throw new Error('Selfie unavailable.');
  const { data, error } = await supabase.storage
    .from(SELFIE_BUCKET)
    .createSignedUrl(submission.selfie_path, 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function reviewVerification(
  userId: string,
  action: 'approve' | 'reject',
  submittedAt: string | null,
) {
  if (!(await currentSession())) return;
  const args = {
    target_user_id: userId,
    expected_submission: submittedAt,
    approved: action === 'approve',
  };
  const { data: submission, error: beginError } = await supabase
    .rpc('admin_begin_verification', args)
    .maybeSingle<{ selfie_path: string | null }>();
  if (beginError) throw beginError;
  if (!submission) throw new Error('This submission has changed. Refresh the queue.');
  if (submission.selfie_path) {
    const { error } = await supabase.storage
      .from(SELFIE_BUCKET)
      .remove([submission.selfie_path]);
    if (error) throw error;
  }
  const { error } = await supabase.rpc('admin_finish_verification', {
    ...args,
    expected_path: submission.selfie_path,
  });
  if (error) throw error;
}

export async function getAdminReports() {
  if (!(await currentSession())) return [];
  const { data, error } = await supabase.rpc('admin_reports');
  if (error) throw error;
  return (data ?? []) as AdminReport[];
}

export type ReportDecision = 'remove_post' | 'restrict_person' | 'dismiss';

export async function decideReport(reportId: string, decision: ReportDecision) {
  if (!(await currentSession())) return;
  const { error } = await supabase.rpc('admin_decide_report', {
    report_id: reportId,
    decision,
  });
  if (error) throw error;
}

export async function undoReport(reportId: string) {
  if (!(await currentSession())) return;
  const { error } = await supabase.rpc('admin_undo_report', { report_id: reportId });
  if (error) throw error;
}
