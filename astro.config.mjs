// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

const enNetlify = process.env.TUBIT_NETLIFY === '1';
export default defineConfig({
  site: enNetlify ? process.env.URL : undefined,
  adapter: enNetlify
    ? (await import('@astrojs/netlify')).default({
        cacheOnDemandPages: false, imageCDN: false, devFeatures: false,
        excludeFiles: ['privado/**', '.env*', 'supabase/**', 'tests/**'],
      })
    : node({mode: 'standalone'}),
  integrations: [react()],

  vite: {
    define: { 'import.meta.env.TUBIT_FOTO_MB': enNetlify ? '4' : '12' },
    server: {
      watch: { ignored: ['**/privado/**'] },
      fs: { deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/privado/**'] }
    },
    ssr: { external: ['@electric-sql/pglite', 'sharp'] },
    plugins: [tailwindcss()]
  }
});
