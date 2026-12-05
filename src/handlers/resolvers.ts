import Resolver from '@forge/resolver';
import { PING_REPLY, RESOLVERS } from '../config/keys';

/** Liveness check for the frontend; returns the standard success envelope. */
export function ping(): { ok: true; data: string } {
  return { ok: true, data: PING_REPLY };
}

const resolver = new Resolver();
resolver.define(RESOLVERS.ping, ping);

export const handler = resolver.getDefinitions();
