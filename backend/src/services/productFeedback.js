import { query } from '../db/pool.js';
import { ensureFamilyExperienceSchema } from './familyExperienceSchema.js';

export const feedbackReasons = ['cost', 'not_using', 'missing_features', 'difficult_to_use', 'technical_problems', 'needs_changed', 'other'];

export async function pendingFeedbackPrompts(userId) {
  await ensureFamilyExperienceSchema();
  const { rows: answers } = await query('SELECT prompt_key, created_at FROM product_feedback_answers WHERE user_id = $1', [userId]);
  const answered = new Set(answers.map(answer => answer.prompt_key));
  const { rows: cancellations } = await query(`
    SELECT s.family_id, s.stripe_subscription_id, s.current_period_end
    FROM subscriptions s
    JOIN family_members fm ON fm.family_id = s.family_id AND fm.user_id = $1 AND fm.role = 'owner' AND fm.deleted_at IS NULL
    JOIN families f ON f.id = s.family_id AND f.deleted_at IS NULL
    WHERE s.stripe_subscription_id IS NOT NULL
      AND (s.cancel_at_period_end = true OR COALESCE(s.billing_status, s.status) IN ('canceled', 'cancelled'))
    ORDER BY s.updated_at DESC LIMIT 10
  `, [userId]);
  for (const row of cancellations) {
    const period = row.current_period_end ? new Date(row.current_period_end).toISOString() : 'ended';
    const key = `cancellation:${row.family_id}:${row.stripe_subscription_id}:${period}`;
    if (!answered.has(key)) return [{ key, kind: 'cancellation', question: 'What could we improve about FamilyTrack?', title: 'Would you share why you’re leaving?' }];
  }
  // A new request must not repeatedly interrupt a family that recently responded
  // or declined. Cancellation feedback remains independent of this cooldown.
  if (answers.some(answer => answer.prompt_key.startsWith('request:') && new Date(answer.created_at).getTime() > Date.now() - 7 * 86400000)) return [];
  const { rows: requests } = await query(`
    SELECT id, question FROM product_feedback_requests
    WHERE active = true AND (target_user_id IS NULL OR target_user_id = $1)
      AND created_at > now() - interval '30 days'
    ORDER BY created_at DESC LIMIT 1
  `, [userId]);
  const request = requests[0];
  if (!request || answered.has(`request:${request.id}`)) return [];
  return [{ key: `request:${request.id}`, kind: 'request', title: 'Help shape FamilyTrack', question: request.question }];
}
