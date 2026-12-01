import { motion } from 'framer-motion'
import { useState } from 'react'
import { skills } from '../../data/skills'
import { SectionHeading } from '../ui/SectionHeading'

export function About() {
  const [radioFeedActive, setRadioFeedActive] = useState(false)
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null)

  return (
    <section id="about" className="section-padding relative mx-auto max-w-6xl">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

      <SectionHeading
        eyebrow="Telemetry"
        title="Engineering DNA"
        subtitle="Driver profile and live systems diagnostics — every skill rev-mapped to race-ready output."
      />

      <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
        <motion.div
          className="relative mx-auto w-full max-w-md lg:mx-0"
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
        >
          <div className="absolute -inset-1 rounded-sm bg-gradient-to-br from-[#E10600] via-neutral-800 to-[#d4ff00] opacity-80" />
          <div className="relative overflow-hidden rounded-sm border-2 border-neutral-800 bg-neutral-950 p-1">
            {/* Outer gradient/border is preserved above */}
            <div
              className="group relative flex aspect-square items-center justify-center overflow-hidden bg-neutral-900 touch-manipulation"
              onTouchStart={() => setRadioFeedActive(true)}
              onTouchEnd={() => setRadioFeedActive(false)}
              onTouchCancel={() => setRadioFeedActive(false)}
            >
              {/* Image layer - fills the square. Replace '/pfp.jpg' with your chosen filename if needed. */}
              {/* If migrating to Next.js, swap this <img> for `import Image from 'next/image'` and use layout/ fill props. */}
              <img
                src="/pfp.jpg"
                alt="Driver profile"
                className="absolute inset-0 h-full w-full object-cover"
              />

              <div
                className={
                  radioFeedActive
                    ? 'absolute top-4 left-4 right-4 z-[5] flex items-center justify-between pointer-events-none opacity-100 translate-y-0 transition-all duration-300 ease-out'
                    : 'absolute top-4 left-4 right-4 z-[5] flex items-center justify-between pointer-events-none opacity-0 -translate-y-1 transition-all duration-300 ease-out group-hover:opacity-100 group-hover:translate-y-0'
                }
              >
                <div className="flex items-center gap-2 rounded-sm border border-lime-400/30 bg-neutral-950/70 px-2.5 py-1 backdrop-blur-sm">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime-400 shadow-[0_0_10px_rgba(163,230,53,0.9)]" />
                  <span className="font-mono text-[10px] tracking-wider text-lime-400">
                    LIVE FEED // MV1: Simply Lovely!!
                  </span>
                </div>

                <div className="flex h-3 items-end gap-[2px]">
                  <div className="w-[2px] rounded-full bg-lime-400 animate-bounce [animation-delay:-0.4s] [animation-duration:1.1s] [height:0.55rem]" />
                  <div className="w-[2px] rounded-full bg-lime-400 animate-bounce [animation-delay:-0.2s] [animation-duration:0.9s] [height:0.85rem]" />
                  <div className="w-[2px] rounded-full bg-lime-400 animate-bounce [animation-delay:-0.35s] [animation-duration:1.05s] [height:0.65rem]" />
                  <div className="w-[2px] rounded-full bg-lime-400 animate-bounce [animation-delay:-0.15s] [animation-duration:0.95s] [height:1rem]" />
                </div>
              </div>

              {/* Scanline / matrix overlay - sits on top of the image */}
              <div className="absolute inset-0 z-10 bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,255,255,0.03)_2px,rgba(255,255,255,0.03)_4px)] pointer-events-none" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <p className="text-lg leading-relaxed text-zinc-300">
            I&apos;m a Dynamic, tech-driven engineer specializing in end-to-end event operations and high-performance frontend development. 
            Adept at leveraging modern React ecosystems alongside AI to prototype and deploy digital solutions at lightning speed.
          </p>
          <p className="mt-4 leading-relaxed text-zinc-500">
            Versatile with a proven track record of managing logistics, complex AV setups, and PR strategies. 
            Combining an analytical engineering mindset with multi-domain productivity
          </p>

          <div className="mt-10 mb-4 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.2em] text-[#E10600]">
              Systems Telemetry
            </h3>
            <span className="font-mono-data text-[10px] uppercase tracking-widest text-zinc-500">
              {selectedSkill ? `ECU // ${selectedSkill}` : 'Tap Gauge'}
            </span>
          </div>

          <ul className="grid grid-cols-2 gap-3">
            {skills.map((skill, i) => {
              const isSelected = selectedSkill === skill.name
              const radius = 20
              const circumference = 2 * Math.PI * radius
              const dashOffset = circumference * (1 - skill.level / 100)
              const segments = 8
              const filledSegments = Math.round((skill.level / 100) * segments)

              return (
                <motion.li
                  key={skill.name}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06, duration: 0.35 }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSkill(isSelected ? null : skill.name)}
                    className={`glass-pit flex w-full cursor-pointer flex-col gap-2.5 rounded-sm border p-3 text-left transition-all duration-200 ${
                      isSelected
                        ? 'border-[#d4ff00]/60 bg-neutral-900/90 f1-tire-glow'
                        : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                        <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48">
                          <circle
                            cx="24"
                            cy="24"
                            r={radius}
                            fill="none"
                            stroke="rgba(255,255,255,0.08)"
                            strokeWidth="3.5"
                          />
                          <motion.circle
                            cx="24"
                            cy="24"
                            r={radius}
                            fill="none"
                            stroke={skill.level >= 90 ? '#d4ff00' : '#E10600'}
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            initial={{ strokeDashoffset: circumference }}
                            whileInView={{ strokeDashoffset: dashOffset }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.85, delay: i * 0.06, ease: 'easeOut' }}
                          />
                        </svg>
                        <span className="absolute font-mono-data text-[10px] font-bold text-white">
                          {skill.level}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <span className="block truncate font-display text-[11px] font-bold uppercase tracking-wider text-white sm:text-xs">
                          {skill.name}
                        </span>
                        <span className="mt-0.5 block font-mono-data text-[9px] uppercase tracking-widest text-zinc-500">
                          {skill.level >= 90 ? 'Peak Mode' : 'Race Pace'}
                        </span>
                      </div>
                    </div>

                    {/* Segmented LED rev bar */}
                    <div className="grid grid-cols-8 gap-1">
                      {Array.from({ length: segments }, (_, segIdx) => {
                        const active = segIdx < filledSegments
                        const segColor =
                          segIdx >= 6
                            ? 'bg-[#d4ff00]'
                            : segIdx >= 4
                              ? 'bg-amber-400'
                              : 'bg-[#E10600]'
                        return (
                          <span
                            key={segIdx}
                            className={`h-1 rounded-full transition-opacity ${
                              active ? segColor : 'bg-white/10'
                            }`}
                          />
                        )
                      })}
                    </div>
                  </button>
                </motion.li>
              )
            })}
          </ul>
        </motion.div>
      </div>
    </section>
  )
}
