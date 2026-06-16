"use client"

import { createContext, useContext, useEffect, useState } from "react"

type Tema = "dark" | "light"

const TemaContext = createContext<{ tema: Tema; togglaTema: () => void }>({
  tema: "dark",
  togglaTema: () => {},
})

export function useTheme() {
  return useContext(TemaContext)
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [tema, setTema] = useState<Tema>("dark")

  useEffect(() => {
    const kayitli = localStorage.getItem("tema") as Tema | null
    if (kayitli) {
      setTema(kayitli)
      document.documentElement.setAttribute("data-tema", kayitli)
    }
  }, [])

  const togglaTema = () => {
    const yeni: Tema = tema === "dark" ? "light" : "dark"
    setTema(yeni)
    localStorage.setItem("tema", yeni)
    document.documentElement.setAttribute("data-tema", yeni)
  }

  return (
    <TemaContext.Provider value={{ tema, togglaTema }}>
      {children}
    </TemaContext.Provider>
  )
}
