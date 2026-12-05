import { invoke } from '@forge/bridge';
import { z } from 'zod';

const PING_RESOLVER = 'ping';
const pingSchema = z.object({ ok: z.literal(true), data: z.string() });

/** Calls the ping resolver; rejects if the response is not the expected envelope. */
export async function ping(): Promise<string> {
  return pingSchema.parse(await invoke(PING_RESOLVER)).data;
}
