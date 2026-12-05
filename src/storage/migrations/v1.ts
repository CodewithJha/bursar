import type { Migration } from './runner';

/** Baseline: the initial schema needs no data change; it only records version 1. */
export const v1: Migration = { version: 1, up: () => Promise.resolve() };
