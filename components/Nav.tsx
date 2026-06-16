"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { TrendingUp, GitCompare, Calculator, Bell, BarChart2, Brain, Wallet, Newspaper, MessageCircle, CalendarDays, SearchCheck, Filter, Award, Dices, PieChart, RefreshCcw, ShieldAlert, Zap } from "lucide-react"

const LINKLER = [
  { href: "/", label: "Fonlar", icon: TrendingUp },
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
  { href: "/alarmlar", label: "Alarmlar", icon: Bell },
]

export default function Nav() {
  const pathname = usePathname()

  return (
    <nav className="bg-gray-900 border-b border-gray-800 sticky top-0 z-40">
      <div className="max-w-screen-2xl mx-auto px-4 flex items-center gap-1 h-14 overflow-x-auto scrollbar-hide">
        <span className="font-bold text-white mr-4 text-lg">📈 FonAnaliz</span>
        {LINKLER.map(({ href, label, icon: Icon }) => {
          const aktif = pathname === href
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                aktif
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
              }`}
            >
              <Icon size={14} />
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
