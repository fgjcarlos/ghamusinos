import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'standalone',
  // app/global-not-found.tsx: without it, a wrong address gets the English page of Next.js.
  experimental: { globalNotFound: true },
  redirects: async () => [{ source: '/', destination: '/gl', permanent: false }],
  headers: async () => [{ source: '/portada/:imaxe', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] }],
}

export default config
