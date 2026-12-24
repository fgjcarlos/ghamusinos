import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'standalone',
  redirects: async () => [{ source: '/', destination: '/gl', permanent: false }],
  headers: async () => [{ source: '/portada/:imaxe', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] }],
}

export default config
