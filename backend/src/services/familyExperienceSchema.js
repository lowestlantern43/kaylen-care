import { query } from '../db/pool.js';

export const familyExperienceSchemaSql = `
CREATE TABLE IF NOT EXISTS child_visual_routines (
  child_id UUID PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  current_index INTEGER NOT NULL DEFAULT 0 CHECK (current_index >= 0),
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS product_feedback_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  target_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS product_feedback_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prompt_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('cancellation', 'request')),
  question TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  dismissed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, prompt_key)
);
CREATE INDEX IF NOT EXISTS product_feedback_answers_created ON product_feedback_answers(created_at DESC);
CREATE INDEX IF NOT EXISTS product_feedback_requests_created ON product_feedback_requests(created_at DESC);
`;
let setup;
let ready=false;
export const familyExperienceSchemaReady=()=>ready;
export async function ensureFamilyExperienceSchema() {
  if (!setup) setup = query(familyExperienceSchemaSql).then(()=>{ready=true;}).catch(error => { setup = null; throw error; });
  await setup;
}
