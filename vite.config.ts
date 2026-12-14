import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Pin the project root to this folder so Tailwind always scans src/,
// even when the build is started from another directory.
const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root,
  plugins: [react()],
  define: {
    // Which build a feedback report came from (the Vercel commit, or "dev" locally).
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(
      (process.env.VERCEL_GIT_COMMIT_SHA || 'dev').slice(0, 7),
    ),
  },
});
