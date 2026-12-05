import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base './' keeps asset paths relative: Forge serves Custom UI from a sub-path.
export default defineConfig({ base: './', plugins: [react()] });
