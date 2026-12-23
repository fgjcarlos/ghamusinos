import type { NextConfig } from 'next'

const config: NextConfig = {
  redirects: async () => [{ source: '/', destination: '/gl/rutas/petroglifos', permanent: false }],
}

export default config
