import { view } from '@forge/bridge';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initTheme, resolveScheme } from './theme';

vi.mock('@forge/bridge', () => ({
  view: { getContext: vi.fn(), theme: { enable: vi.fn() } },
}));
const getContext = vi.mocked(view.getContext);
const enable = vi.mocked(view.theme.enable);

const stubSystemDark = (matches: boolean): void => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches, addEventListener: vi.fn() })),
  );
};
const scheme = (): string | null => document.documentElement.getAttribute('data-scheme');

describe('resolveScheme', () => {
  it.each([
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['auto', true, 'dark'],
    [undefined, false, 'light'],
    [null, true, 'dark'],
  ] as const)('mode %s with system dark %s gives %s', (mode, systemDark, expected) => {
    expect(resolveScheme(mode, systemDark)).toBe(expected);
  });
});

describe('initTheme', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-scheme');
    document.documentElement.removeAttribute('data-color-mode');
    enable.mockResolvedValue(undefined);
    stubSystemDark(false);
  });

  it('applies the Jira colour mode and follows later switches', async () => {
    getContext.mockResolvedValue({ theme: { colorMode: 'dark' } } as never);
    await initTheme();
    expect(scheme()).toBe('dark');
    expect(enable).toHaveBeenCalled();

    document.documentElement.setAttribute('data-color-mode', 'light');
    await vi.waitFor(() => {
      expect(scheme()).toBe('light');
    });
  });

  it('falls back to the system scheme outside Jira', async () => {
    stubSystemDark(true);
    getContext.mockRejectedValue(new Error('not in Jira'));
    await initTheme();
    expect(scheme()).toBe('dark');
  });
});
