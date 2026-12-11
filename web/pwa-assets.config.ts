// Icons of the installable app (issue #368), generated from public/icon.svg:
//   pnpm exec pwa-assets-generator
// The PNGs are committed; rerun only when the icon changes.

import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#0a0f0d' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#0a0f0d' } },
  },
  images: ['public/icon.svg'],
});
