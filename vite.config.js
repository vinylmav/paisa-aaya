import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // `npm run dev` serves the UI on 5173; `npm run dev:api` runs the API on 3000.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
