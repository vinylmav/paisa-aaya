import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  plugins: [react()],
  // The build stamp the app shows, so a stale deploy is obvious during a demo.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: {
    // `npm run dev` serves the UI on 5173; `npm run dev:api` runs the API on 3000.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
