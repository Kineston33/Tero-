import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset URLs keep the build usable from a future Capacitor WebView.
  base: './',
  server: {
    host: '0.0.0.0',
    // Vite runs behind Arena's preview proxy, which supplies a generated host.
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
