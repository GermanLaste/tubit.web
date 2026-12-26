// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  adapter: node({mode: 'standalone'}),
  integrations: [react()],

  vite: {
    server: {
      watch: { ignored: ['**/privado/**'] },
      fs: { deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/privado/**'] }
    },
    ssr: { external: ['@electric-sql/pglite', 'sharp'] },
    plugins: [tailwindcss()]
  }
});
