import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAtLeastRole, requireFamilyMember } from '../middleware/familyAccess.js';
import { requirePlanAccess } from '../middleware/planAccess.js';
import { ensureFamilyExperienceSchema } from '../services/familyExperienceSchema.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, HttpError, notFound } from '../utils/httpError.js';
import { requireUuid } from '../validators/simple.js';

export const visualRoutineRouter = Router({ mergeParams: true });
visualRoutineRouter.use(requireAuth, requireFamilyMember, asyncHandler(async (req, _res, next) => {
  const childId = requireUuid(req.params.childId, 'Care profile');
  const { rows } = await query('SELECT id FROM children WHERE id = $1 AND family_id = $2 AND deleted_at IS NULL', [childId, req.params.familyId]);
  if (!rows[0]) throw notFound('Care profile not found.');
  await ensureFamilyExperienceSchema();
  next();
}));
const columns = 'steps, current_index AS "currentIndex", version';
visualRoutineRouter.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT ${columns} FROM child_visual_routines WHERE child_id = $1`, [req.params.childId]);
  res.json({ data: rows[0] || { steps: [], currentIndex: 0, version: 0 }, error: null });
}));
visualRoutineRouter.patch('/', requireAtLeastRole('carer'), requirePlanAccess('write'), asyncHandler(async (req, res) => {
  const { steps, currentIndex, expectedVersion } = req.body;
  const icons = ['food','drink','play','wash','dress','school','home','sleep','toilet','quiet','book','outside'];
  if (!Array.isArray(steps) || steps.length > 12 || steps.some(step => !step || typeof step.label !== 'string' || !step.label.trim() || step.label.length > 60 || !icons.includes(step.icon))) throw badRequest('Add up to 12 cards, each with a label and picture.');
  if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex > steps.length || !Number.isInteger(expectedVersion) || expectedVersion < 0) throw badRequest('Check the routine position.');
  const clean = steps.map(step => ({ label: step.label.trim(), icon: step.icon }));
  // A zero version can insert only; concurrent first saves must not overwrite.
  const statement = expectedVersion === 0
    ? `INSERT INTO child_visual_routines (child_id, steps, current_index) VALUES ($1,$2,$3) ON CONFLICT(child_id) DO NOTHING RETURNING ${columns}`
    : `UPDATE child_visual_routines SET steps=$2, current_index=$3, version=version+1, updated_at=now() WHERE child_id=$1 AND version=$4 RETURNING ${columns}`;
  const { rows } = await query(statement, expectedVersion === 0 ? [req.params.childId, JSON.stringify(clean), currentIndex] : [req.params.childId, JSON.stringify(clean), currentIndex, expectedVersion]);
  if (!rows[0]) throw new HttpError(409, 'routine_changed', 'Another carer changed this routine. Reload it before making changes.');
  res.json({ data: rows[0], error: null });
}));
