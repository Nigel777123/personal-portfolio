import { useId, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import './discipline-grid.css'

const disciplines = [
  { title: 'Frontend development', cue: 'BUILT FOR SPEED', description: 'Responsive interfaces. Thoughtful interactions. Code that goes the distance.', href: '#projects', link: 'Explore the builds' },
  { title: 'Interface design', cue: 'EVERY DETAIL COUNTS', description: 'Turning complex ideas into clear, intuitive experiences — down to the last pixel.', href: '#projects', link: 'See the details' },
  { title: 'Creative engineering', cue: 'BEYOND THE BLUEPRINT', description: 'A little curiosity, a lot of experimentation. Finding new ways to make ideas move.', href: '#about', link: 'Meet the builder' },
  { title: 'Event operations', cue: 'READY FOR LIGHTS OUT', description: 'Behind the scenes and ahead of the moment. Bringing live experiences together.', href: '#experience', link: 'Explore the experience' },
]

export function DisciplineGrid() {
  const [active, setActive] = useState(0)
  const id = useId()
  const selected = disciplines[active]

  return <section className="performance-grid" aria-label="Specialties">
    <div className="performance-heading"><span><span className="performance-signal" aria-hidden="true"/> THE PERFORMANCE GRID</span><span>04 DISCIPLINES / ONE MINDSET</span></div>
    <div className="performance-sectors">
      {disciplines.map((discipline, index) => <button
        key={discipline.title}
        className={`performance-sector${active === index ? ' is-active' : ''}`}
        aria-pressed={active === index}
        aria-controls={`${id}-detail`}
        onClick={() => setActive(index)}
        onMouseEnter={() => setActive(index)}
        onFocus={() => setActive(index)}
      >
        <span className="sector-meta"><span>SECTOR 0{index + 1}</span><ArrowUpRight size={16} aria-hidden="true"/></span>
        <span className="sector-title">{discipline.title}</span>
        <span className="sector-track" aria-hidden="true"><span/><b>0{index + 1}</b></span>
      </button>)}
    </div>
    <div className="performance-detail" id={`${id}-detail`}>
      <span className="performance-cue">{selected.cue}</span>
      <p>{selected.description}</p>
      <a href={selected.href}>{selected.link}<ArrowUpRight size={14} aria-hidden="true"/></a>
    </div>
  </section>
}
