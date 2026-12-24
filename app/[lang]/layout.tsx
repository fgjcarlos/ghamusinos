import type { Metadata, Viewport } from 'next'
import { Archivo } from 'next/font/google'
import type { ReactNode } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import '../globals.css'

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'] })

export const metadata: Metadata = { title: 'ghamusinos' }
export const viewport: Viewport = { themeColor: '#161c1a', viewportFit: 'cover' }

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  return (
    <html lang={(await params).lang}>
      <body className={archivo.className}>{children}</body>
    </html>
  )
}
