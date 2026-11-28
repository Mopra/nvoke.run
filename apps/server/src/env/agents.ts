import { z } from 'zod';
import { flag, list } from './helpers.js';

/** Agent sign-up and the claim email it sends. */
export const agents = {
  // POST /v1/agents/signup. Off answers 503 signup_unavailable.
  AGENT_SIGNUP_ENABLED: flag('true'),
  // Sender of the claim email to the human behind an agent sign-up, through Day3.
  CLAIM_EMAIL_FROM: z.string().min(3).default('nvoke <hello@nvoke.run>'),
  // Glama ownership tokens (glama_claim_...), comma separated, served in
  // /.well-known/glama.json. Copied from Glama's "Claim ownership" panel.
  GLAMA_CLAIM: list.pipe(z.array(z.string().regex(/^glama_claim_[A-Za-z0-9_-]{32}$/))),
};
