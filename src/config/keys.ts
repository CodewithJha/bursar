/** Resolver names; the frontend invokes these and manifest.yml wires the handler. */
export const RESOLVERS = { ping: 'ping' } as const;

export const PING_REPLY = 'pong';
