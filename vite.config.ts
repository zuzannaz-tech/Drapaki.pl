import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('preload-helper') || id.includes('commonjsHelpers')) return 'react';
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|scheduler|zustand|use-sync-external-store|@babel\/runtime)\//.test(id)) return 'react';
          if (/node_modules\/three\//.test(id)) return 'three';
          if (/node_modules\/(@react-three\/postprocessing|postprocessing)\//.test(id)) return 'fx';
          if (/node_modules\/(@react-three|react-reconciler|three-stdlib|its-fine|suspend-react)/.test(id)) return 'r3f';
          return undefined;
        },
      },
    },
  },
});
