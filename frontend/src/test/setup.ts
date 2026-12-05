import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom has no matchMedia; the theme code asks for the system colour scheme.
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));

// jsdom has no WebGL, so the scenes take their CSS path; stub getContext to keep jsdom quiet.
HTMLCanvasElement.prototype.getContext = () => null;

afterEach(cleanup);
