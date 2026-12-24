import type { Metadata, Viewport } from 'next'
import '@fontsource/lilita-one'
import '@fontsource-variable/fredoka'
import './globals.css'
import { FR } from '@/lib/edicion'

export const metadata: Metadata = {
  title: 'Navidad',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#134b57' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={FR ? 'fr' : 'es'}>
      <body className="font-texto antialiased">{children}</body>
    </html>
  )
}
