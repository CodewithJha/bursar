import { describe, expect, it } from 'vitest';
import { PING_REPLY } from '../config/keys';
import { ping } from './resolvers';

describe('ping', () => {
  it('returns the success envelope', () => {
    expect(ping()).toEqual({ ok: true, data: PING_REPLY, warnings: [] });
  });
});
