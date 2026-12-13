"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState, useEffect } from "react"
import {
  TrendingUp, GitCompare, Calculator, Bell, BarChart2, Brain, Wallet,
  Newspaper, MessageCircle, CalendarDays, SearchCheck, Filter, Award,
  Dices, PieChart, RefreshCcw, ShieldAlert, Zap, ChevronLeft, ChevronRight, Menu, X, Sun, Moon, Eye, Receipt, CalendarClock, Sunset, TrendingDown, Lightbulb, Coins, Globe, Trophy, PiggyBank
} from "lucide-react"
import { useTheme } from "./ThemeProvider"

const LINKLER = [
  { href: "/", label: "Fonlar", icon: TrendingUp },
  { href: "/abd-fonlar", label: "ABD Fonları", icon: Globe },
  { href: "/tavsiye", label: "Tavsiye", icon: Brain },
  { href: "/screener", label: "Screener", icon: Filter },
  { href: "/portfoy-olustur", label: "AI Portföy", icon: Wallet },
  { href: "/portfoy-takip", label: "Portföy Takip", icon: PieChart },
  { href: "/rebalance", label: "Rebalance", icon: RefreshCcw },
  { href: "/piyasa-ozeti", label: "Piyasa", icon: Newspaper },
  { href: "/haftalik-ozet", label: "Haftalık Özet", icon: CalendarDays },
  { href: "/benchmark", label: "Benchmark", icon: Award },
  { href: "/dogal-arama", label: "AI Arama", icon: SearchCheck },
  { href: "/chat", label: "AI Asistan", icon: MessageCircle },
  { href: "/karsilastirma", label: "Karşılaştır", icon: GitCompare },
  { href: "/simulasyon", label: "Simülatör", icon: Calculator },
  { href: "/monte-carlo", label: "Monte Carlo", icon: Dices },
  { href: "/risk-testi", label: "Risk Testi", icon: ShieldAlert },
  { href: "/anomali", label: "Anomali", icon: Zap },
  { href: "/heatmap", label: "Isı Haritası", icon: BarChart2 },
  { href: "/en-tutarli-fonlar", label: "En Tutarlı Fonlar", icon: Trophy },
  { href: "/mevduati-gecenler", label: "Mevduatı Geçenler", icon: PiggyBank },
  { href: "/dca", label: "DCA Hesap", icon: CalendarClock },
  { href: "/emeklilik", label: "Emeklilik", icon: Sunset },
  { href: "/vergi", label: "Vergi Hesap", icon: Receipt },
  { href: "/vergi-optimizasyon", label: "Vergi Optim.", icon: Lightbulb },
  { href: "/gider-karsilastirma", label: "Gider Karşılaştır", icon: Coins },
  { href: "/drawdown", label: "Drawdown", icon: TrendingDown },
  { href: "/izleme-listesi", label: "İzleme Listesi", icon: Eye },
  { href: "/alarmlar", label: "Alarmlar", icon: Bell },
]

export default function Sidebar() {
  const pathname = usePathname()
  const [acik, setAcik] = useState(true)
  const [mobilAcik, setMobilAcik] = useState(false)
  const { tema, togglaTema } = useTheme()

  // Sayfa değişince mobil menüyü kapat
  useEffect(() => {
    setMobilAcik(false)
  }, [pathname])

  // Mobilde scroll'u kilitle
  useEffect(() => {
    if (mobilAcik) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => { document.body.style.overflow = "" }
  }, [mobilAcik])

  const SidebarIcerik = ({ kapat }: { kapat?: () => void }) => (
    <>
      <div className={`flex items-center h-14 px-4 border-b border-gray-800 shrink-0 ${acik ? "gap-2" : "justify-center"}`}>
        <span className="text-xl">📈</span>
        {acik && <span className="font-bold text-white text-base whitespace-nowrap">FonAnaliz</span>}
        {kapat && (
          <button onClick={kapat} className="ml-auto text-gray-400 hover:text-white">
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-2 scrollbar-hide">
        {LINKLER.map(({ href, label, icon: Icon }) => {
          const aktif = pathname === href
          return (
            <Link
              key={href}
              href={href}
              title={!acik ? label : undefined}
              className={`flex items-center gap-3 mx-2 my-0.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                aktif ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white hover:bg-gray-800"
              } ${!acik ? "justify-center" : ""}`}
            >
              <Icon size={16} className="shrink-0" />
              {acik && <span className="whitespace-nowrap">{label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* Tema toggle */}
      <button
        onClick={togglaTema}
        title={tema === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
        className="flex items-center gap-2 border-t border-gray-800 text-gray-500 hover:text-white hover:bg-gray-800 transition-colors shrink-0 px-4 h-10"
      >
        {tema === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        {acik && <span className="text-xs">{tema === "dark" ? "Açık Tema" : "Koyu Tema"}</span>}
      </button>

      {!kapat && (
        <button
          onClick={() => setAcik(!acik)}
          className="flex items-center justify-center h-10 border-t border-gray-800 text-gray-500 hover:text-white hover:bg-gray-800 transition-colors shrink-0"
        >
          {acik ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>
      )}
    </>
  )

  return (
    <>
      {/* Mobil üst bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 flex items-center gap-3 h-14 px-4 bg-gray-900 border-b border-gray-800">
        <button onClick={() => setMobilAcik(true)} className="text-gray-400 hover:text-white">
          <Menu size={22} />
        </button>
        <span className="text-xl">📈</span>
        <span className="font-bold text-white text-base">FonAnaliz</span>
      </div>

      {/* Mobil overlay */}
      {mobilAcik && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60"
          onClick={() => setMobilAcik(false)}
        />
      )}

      {/* Mobil sidebar (drawer) */}
      <aside className={`lg:hidden fixed top-0 left-0 z-50 flex flex-col bg-gray-900 border-r border-gray-800 h-full w-64 transition-transform duration-300 ${mobilAcik ? "translate-x-0" : "-translate-x-full"}`}>
        <SidebarIcerik kapat={() => setMobilAcik(false)} />
      </aside>

      {/* Masaüstü sidebar */}
      <aside className={`hidden lg:flex flex-col bg-gray-900 border-r border-gray-800 h-screen sticky top-0 transition-all duration-300 shrink-0 ${acik ? "w-52" : "w-16"}`}>
        <SidebarIcerik />
      </aside>
    </>
  )
}
