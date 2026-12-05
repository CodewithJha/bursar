let cached: boolean | undefined;

/** True when a WebGL context can be created here; the Forge iframe sandbox is not documented either way. */
export function supportsWebGL(): boolean {
  if (cached !== undefined) return cached;
  try {
    const gl =
      document.createElement('canvas').getContext('webgl2') ??
      document.createElement('canvas').getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    cached = Boolean(gl);
  } catch {
    cached = false;
  }
  return cached;
}
