import { Inter } from 'next/font/google'
import { getLocale } from 'next-intl/server'
import type { ReactNode } from 'react'
import './globals.css'

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] })
const fontClassName = `${inter.variable} h-full antialiased`

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale()
  return (
    <html lang={locale} suppressHydrationWarning className={fontClassName}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}
