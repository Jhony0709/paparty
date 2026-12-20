import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Don Pepo · Navidad',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#0d1410' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="antialiased">{children}</body>
    </html>
  )
}
