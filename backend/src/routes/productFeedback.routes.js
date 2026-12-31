import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePlatformAdmin } from '../middleware/platformAdmin.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { requireString, requireUuid } from '../validators/simple.js';
import { ensureFamilyExperienceSchema } from '../services/familyExperienceSchema.js';
import { feedbackReasons, pendingFeedbackPrompts } from '../services/productFeedback.js';

export const productFeedbackRouter = Router();
productFeedbackRouter.use(requireAuth);
productFeedbackRouter.get('/prompts', asyncHandler(async (req, res) => {
  res.json({ data: req.user.is_platform_admin ? [] : await pendingFeedbackPrompts(req.user.id), error: null });
}));
productFeedbackRouter.post('/answers', asyncHandler(async (req, res) => {
  const key = requireString(req.body, 'key', 'Feedback request');
  const prompt = (await pendingFeedbackPrompts(req.user.id)).find(item => item.key === key);
  if (!prompt) throw notFound('This feedback request is no longer available.');
  const dismissed = req.body.dismissed === true;
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
  if (message.length > 3000 || (reason && !feedbackReasons.includes(reason))) throw badRequest('Check your feedback and try again.');
  if (!dismissed && !reason && !message) throw badRequest('Choose a reason or add a suggestion, or select Not now.');
  await query(`INSERT INTO product_feedback_answers (user_id, prompt_key, kind, question, reason, message, dismissed)
    VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(user_id, prompt_key) DO NOTHING`,
    [req.user.id, key, prompt.kind, prompt.question, dismissed ? '' : reason, dismissed ? '' : message, dismissed]);
  res.status(201).json({ data: { saved: true }, error: null });
}));

productFeedbackRouter.use('/admin', requirePlatformAdmin);
productFeedbackRouter.get('/admin', asyncHandler(async (_req, res) => {
  await ensureFamilyExperienceSchema();
  const { rows: answers } = await query(`SELECT a.id, a.kind, a.question, a.reason, a.message, a.dismissed,
    a.created_at AS "createdAt", u.full_name AS "fullName", u.email
    FROM product_feedback_answers a JOIN users u ON u.id = a.user_id AND u.deleted_at IS NULL
    ORDER BY a.created_at DESC LIMIT 200`);
  const { rows: requests } = await query(`SELECT r.id, r.question, r.active, r.created_at AS "createdAt", u.email AS "targetEmail"
    FROM product_feedback_requests r LEFT JOIN users u ON u.id = r.target_user_id ORDER BY r.created_at DESC LIMIT 30`);
  res.json({ data: { answers, requests }, error: null });
}));
productFeedbackRouter.post('/admin/requests', asyncHandler(async (req, res) => {
  await ensureFamilyExperienceSchema();
  const question = requireString(req.body, 'question', 'Question');
  if (question.length > 300) throw badRequest('Keep the question to 300 characters.');
  const email = typeof req.body.targetEmail === 'string' ? req.body.targetEmail.trim().toLowerCase() : '';
  let targetId = null;
  if (email) {
    const { rows } = await query('SELECT id FROM users WHERE lower(email) = $1 AND deleted_at IS NULL AND is_platform_admin = false', [email]);
    if (!rows[0]) throw notFound('No family account was found for that email.');
    targetId = rows[0].id;
  }
  const { rows } = await query(`INSERT INTO product_feedback_requests (question, target_user_id, created_by_user_id)
    VALUES ($1,$2,$3) RETURNING id`, [question, targetId, req.user.id]);
  res.status(201).json({ data: rows[0], error: null });
}));
productFeedbackRouter.patch('/admin/requests/:id', asyncHandler(async (req, res) => {
  await ensureFamilyExperienceSchema();
  const id = requireUuid(req.params.id);
  if (typeof req.body.active !== 'boolean') throw badRequest('Choose whether this request is active.');
  const { rows } = await query('UPDATE product_feedback_requests SET active = $2 WHERE id = $1 RETURNING id', [id, req.body.active]);
  if (!rows[0]) throw notFound('Feedback request not found.');
  res.json({ data: rows[0], error: null });
}));
