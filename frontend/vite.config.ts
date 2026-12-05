import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base './' keeps asset paths relative: Forge serves Custom UI from a sub-path.
// assetsInlineLimit 0 keeps fonts as files, so the Custom UI CSP never sees data: URLs.
export default defineConfig({ base: './', plugins: [react()], build: { assetsInlineLimit: 0 } });
