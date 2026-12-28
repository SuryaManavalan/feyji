// Dev server: no hot reload, so the page never reloads under you while agents edit files. A manual refresh
// still picks up every change (Vite transforms files when asked for them). HMR=1 npm run dev turns it back on.
import { defineConfig } from 'vite';

export default defineConfig({
  server: { hmr: process.env.HMR === '1' },
});
