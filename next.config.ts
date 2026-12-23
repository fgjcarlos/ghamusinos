import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'standalone',
  redirects: async () => [{ source: '/', destination: '/gl/rutas/petroglifos', permanent: false }],
}

export default config
