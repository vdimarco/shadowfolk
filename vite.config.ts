/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { cpSync } from 'node:fs';
import { iwsdkDev } from '@iwsdk/vite-plugin-dev';
import { defineConfig, type Plugin } from 'vite';

const PROFILE_CDN = 'https://cdn.jsdelivr.net/npm/@webxr-input-profiles/assets@1.0/dist/profiles';

/**
 * The PICO app plays with no internet, so its build (vite build --mode pico)
 * takes the hand and controller models from pico/profiles instead of the CDN
 * that IWSDK and src/assets.ts name.
 */
function picoOffline(outDir: string): Plugin {
  return {
    name: 'shadowfolk-pico-offline',
    renderChunk: (code) => (code.includes(PROFILE_CDN) ? { code: code.replaceAll(PROFILE_CDN, './profiles'), map: null } : null),
    closeBundle: () => cpSync('pico/profiles', `${outDir}/profiles`, { recursive: true }),
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [iwsdkDev(), ...(mode === 'pico' ? [picoOffline('dist-pico')] : [])],
  server: { host: '0.0.0.0', port: 8081, open: false },
  build: {
    outDir: mode === 'pico' ? 'dist-pico' : 'dist',
    sourcemap: process.env.NODE_ENV !== 'production',
    target: 'esnext',
    rollupOptions: { input: './index.html' },
  },
  esbuild: { target: 'esnext' },
  // @drawcall/uikitml otherwise pulls a second three/@pmndrs/uikit graph
  // (its own three vs the app's super-three alias). Duplicate Component classes break
  // instanceof checks → "Only pmndrs/uikit components can be added as children".
  resolve: {
    dedupe: [
      'three',
      '@pmndrs/uikit',
      '@pmndrs/uikit-horizon',
      '@pmndrs/uikit-lucide',
    ],
  },
  optimizeDeps: {
    exclude: ['@babylonjs/havok'],
    include: [
      'three',
      '@pmndrs/uikit',
      '@pmndrs/uikit-horizon',
      '@pmndrs/uikit-lucide',
      '@drawcall/uikitml',
    ],
    esbuildOptions: { target: 'esnext' },
  },
  publicDir: 'public',
  base: './',
}));
