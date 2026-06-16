import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import Sidebar from "@/components/Sidebar"
import ThemeProvider from "@/components/ThemeProvider"
import SwRegister from "@/components/SwRegister"
import InstallPrompt from "@/components/InstallPrompt"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "FonAnaliz — TEFAS",
  description: "TEFAS yatırım fonu analiz ve karşılaştırma platformu",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FonAnaliz",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <meta name="theme-color" content="#1d4ed8" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="FonAnaliz" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="min-h-full flex bg-gray-950">
        <ThemeProvider>
          <Sidebar />
          <main className="flex-1 overflow-y-auto pt-14 lg:pt-0">{children}</main>
        </ThemeProvider>
        <InstallPrompt />
        <SwRegister />
      </body>
    </html>
  )
}
