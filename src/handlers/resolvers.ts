import Resolver from '@forge/resolver';
import { PING_REPLY, RESOLVERS } from '../config/keys';
import type { Envelope } from '../contracts';

/** Liveness check for the frontend; returns the standard success envelope. */
export function ping(): Envelope<string> {
  return { ok: true, data: PING_REPLY, warnings: [] };
}

const resolver = new Resolver();
resolver.define(RESOLVERS.ping, ping);

export const handler = resolver.getDefinitions();
