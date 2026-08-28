'use client';

import { motion, useInView } from "framer-motion"
import { useRef, useEffect, useState } from "react"
import { listContent, getMemoryGraph } from "@/lib/api"
import { useRefreshListener } from "@/lib/refresh-bus"

interface Stat {
  value: number
  suffix: string
  label: string
}

const EMPTY_STATS: Stat[] = [
  { value: 0, suffix: "", label: "Content Items Ingested" },
  { value: 0, suffix: "", label: "Memory Entries Logged" },
  { value: 0, suffix: "", label: "Approved Examples" },
  { value: 0, suffix: "", label: "Assets Generated" },
]

function AnimatedCounter({ 
  value, 
  suffix, 
  isInView 
}: { 
  value: number
  suffix: string
  isInView: boolean 
}) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!isInView) return

    const duration = 2000
    const steps = 60
    const increment = value / steps
    let current = 0

    const timer = setInterval(() => {
      current += increment
      if (current >= value) {
        setCount(value)
        clearInterval(timer)
      } else {
        setCount(current)
      }
    }, duration / steps)

    return () => clearInterval(timer)
  }, [isInView, value])

  const displayValue = Math.round(count)

  return (
    <span>
      {displayValue}{suffix}
    </span>
  )
}

export function StatsSection() {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: "-100px" })
  const [stats, setStats] = useState<Stat[]>(EMPTY_STATS)

  const loadStats = () => {
    Promise.all([listContent(), getMemoryGraph()]).then(([items, graph]) => {
      const memoryNodes = graph.nodes.filter((n) => n.type === "memory")
      const approved = memoryNodes.filter((n) => n.category === "approved_example")
      const assetNodes = graph.nodes.filter((n) => n.type === "draft" || n.type === "image" || n.type === "audio")
      setStats([
        { value: items.length, suffix: "", label: "Content Items Ingested" },
        { value: memoryNodes.length, suffix: "", label: "Memory Entries Logged" },
        { value: approved.length, suffix: "", label: "Approved Examples" },
        { value: assetNodes.length, suffix: "", label: "Assets Generated" },
      ])
    })
  }

  useEffect(() => {
    loadStats()
  }, [])
  useRefreshListener(loadStats)

  return (
    <section ref={ref} className="py-16 bg-[#F0FFF4]/40 border-y border-[#90EE90]/20 relative overflow-hidden">
      <div className="container mx-auto px-6 lg:px-12 relative z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
              transition={{ duration: 0.6, delay: index * 0.1 }}
              className="text-center"
            >
              <div 
                className="text-4xl md:text-5xl lg:text-6xl font-bold mb-2 text-em-dark-green display-text italic"
              >
                <AnimatedCounter 
                  value={stat.value} 
                  suffix={stat.suffix} 
                  isInView={isInView} 
                />
              </div>
              <div className="text-em-charcoal font-medium text-xs md:text-sm uppercase tracking-wider">
                {stat.label}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
