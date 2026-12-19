import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {serveDocsBuild} from './plugins/serveDocsBuild';

export default defineConfig(() => {
  return {
    // Variables d'environnement partagées à la racine du monorepo.
    envDir: path.resolve(__dirname, '..'),
    plugins: [react(), tailwindcss(), serveDocsBuild(path.resolve(__dirname, '../docs-public/build'))],
    // Seules les variables explicitement publiques sont exposées au navigateur.
    // Les clés d'IA restent côté backend (jamais dans le bundle).
    envPrefix: ['VITE_'],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/health': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        // /docs est servi depuis docs-public/build par le plugin serveDocsBuild.
      },
    },
  };
});
