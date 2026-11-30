import { useId, useState, type ReactNode } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { useMotionPreference } from './hooks/useMotionPreference'
import { ArrowDown, ArrowUpRight, ArrowUp, Plus, Minus, Code2, Radio, Layers } from 'lucide-react'
import { getProjects, projectFilters } from './data/projects'
import { getExperience } from './data/experience'
import { socialLinks } from './data/social'
import { skills } from './data/skills'
import type { Project, ProjectCategory } from './types'
import './portfolio.css'
import { CircuitJourney } from './components/layout/CircuitJourney'
import { CinematicScroll } from './components/layout/CinematicScroll'
import { DisciplineGrid } from './components/sections/DisciplineGrid'
import { SceneDirector } from './components/layout/SceneDirector'
import './components/layout/scenes.css'

function Reveal({ children, className = '' }: { children: ReactNode; className?: string; delay?: number }) {
  return <div className={className}>{children}</div>
}

function Circuit({ className = '' }: { className?: string }) {
  const gradientId = useId()
  return <svg className={className} viewBox="0 0 700 520" fill="none" aria-hidden="true"><defs><linearGradient id={gradientId}><stop stopColor="#ff402f" /><stop offset="1" stopColor="#7c160e" /></linearGradient></defs><path className="circuit-outline" d="M110 355 L65 270 Q50 240 84 224 L210 175 Q235 164 240 135 L250 90 Q255 65 285 80 L440 165 Q460 176 485 165 L555 135 Q585 120 600 150 L630 215 Q640 240 615 255 L535 300 Q515 312 530 330 L562 372 Q577 395 550 410 L485 444 Q463 455 440 437 L345 365 Q325 350 305 367 L245 420 Q220 443 195 423 Z" /><path className="circuit-line" style={{ stroke: `url(#${gradientId})` }} d="M110 355 L65 270 Q50 240 84 224 L210 175 Q235 164 240 135 L250 90 Q255 65 285 80 L440 165 Q460 176 485 165 L555 135 Q585 120 600 150 L630 215 Q640 240 615 255 L535 300 Q515 312 530 330 L562 372 Q577 395 550 410 L485 444 Q463 455 440 437 L345 365 Q325 350 305 367 L245 420 Q220 443 195 423 Z" /><circle cx="110" cy="355" r="7" fill="#d4ff00" /><path d="M110 355H185M485 165V100M440 437V480" stroke="#888" strokeWidth="1" strokeDasharray="3 5" /><text x="190" y="359">START / FINISH</text><text x="465" y="88">SECTOR 01</text><text x="410" y="499">SECTOR 03</text></svg>
}

function ProjectVisual({ project, index }: { project: Project; index: number }) {
  const actualImage = /^(https?:\/\/|\/|data:image)/.test(project.image)
  if (actualImage) return <img className="project-image" src={project.image} alt={`${project.title} preview`} loading="lazy" />
  return <div className={`project-art art-${index % 4}`} aria-hidden="true">
    <span className="art-grid" /><span className="art-orbit" />
    {index % 4 === 0 ? <div className="mock-window"><div className="window-bar"><i /><i /><i /><span>CAMPUS / RECONNECT</span></div><div className="mock-body"><span className="micro">LOST SOMETHING?</span><strong>Find your way<br />back to it.</strong><div className="mock-search">Search the campus <ArrowUpRight size={14} /></div><div className="mock-tiles"><span>01<br />Everyday essentials</span><span>02<br />Found & connected</span></div></div></div> : index % 4 === 1 ? <div className="mock-phone"><div className="phone-notch" /><span className="micro">CROWD SENSE</span><strong>A little space.<br />A safer place.</strong><div className="density-map">{Array.from({ length: 48 }, (_, i) => <i key={i} style={{ opacity: 0.2 + ((i * 7) % 9) / 10 }} />)}</div><span className="phone-status"><i /> Live crowd intelligence</span></div> : index % 4 === 2 ? <div className="gesture-art"><span>HELLO.</span><div className="gesture-frame"><Radio size={90} strokeWidth={0.75} /><i /><i /><i /><i /></div><small>HUMAN EXPRESSION. DIGITAL CONNECTION.</small></div> : <div className="commerce-art"><span>ORBIT®</span><div className="product-sculpture" /><small>EVERYDAY. EXTRAORDINARY.</small></div>}
    <span className="art-caption">{project.category} / interface study</span>
  </div>
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  const links = [['View project', project.liveUrl], ['Source code', project.githubUrl]].filter(([, href]) => /^https?:\/\//.test(href))
  return <article className="project-card">
    <div className="project-preview"><div className="project-parallax"><ProjectVisual project={project} index={index} /></div><span className="project-number">0{index + 1}</span></div>
    <div className="project-info"><div><span className="eyebrow">{project.category} development</span><h3>{project.title}</h3></div><span className="project-arrow"><ArrowUpRight size={27} /></span></div>
    {project.description && <p>{project.description}</p>}<div className="project-bottom"><div className="tags">{project.tech.map(tech => <span key={tech}>{tech}</span>)}</div><div className="project-links">{links.length ? links.map(([label, href]) => <a key={label} href={href} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={14} /></a>) : <span className="micro">Preview only</span>}</div></div>
  </article>
}

export default function App() {
  const [filter, setFilter] = useState<ProjectCategory>('all')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [projects] = useState(getProjects)
  const [experience] = useState(getExperience)
  const reduced = useMotionPreference()
  const [motionPaused, setMotionPaused] = useState(false)
  const motionDisabled = !!reduced || motionPaused
  const { scrollYProgress } = useScroll()
  const heroTitleScale = useTransform(scrollYProgress, [0, 0.22], [1, 0.86])
  const heroTitleY = useTransform(scrollYProgress, [0, 0.22], [0, -48])
  const heroTitleOpacity = useTransform(scrollYProgress, [0, 0.2], [1, 0.25])
  const heroTitleRotateX = useTransform(scrollYProgress, [0, 0.22], [0, 8])

  return <div className="portfolio" data-motion={motionDisabled ? 'off' : 'on'}>
    <a className="skip-link" href="#about">Skip to content</a>
    <motion.div className="reading-progress" style={{ scaleX: scrollYProgress }} />
    <CircuitJourney disabled={motionDisabled} />
    <CinematicScroll disabled={motionDisabled} onToggle={() => setMotionPaused(value => !value)} />
    <SceneDirector disabled={motionDisabled} projectKey={filter} />
    <main>
      <div className="cinematic-intro">
        <section id="home" className="hero">
          <div className="hero-grid" aria-hidden="true" />
          <div className="hero-topline"><span><i className="status-dot" /> AVAILABLE FOR COLLABORATIONS</span><span>PORTFOLIO / 2026</span></div>
          <motion.div
            className="hero-content"
            style={motionDisabled ? undefined : {
              perspective: 1200,
              scale: heroTitleScale,
              y: heroTitleY,
              opacity: heroTitleOpacity,
              rotateX: heroTitleRotateX,
            }}
          ><Reveal><p className="eyebrow">DEVELOPER. DESIGNER. DRIVEN.</p><h1><span className="hero-name-first">NIGEL</span><span className="hero-name-last">FERNANDES</span></h1></Reveal><Reveal><div className="hero-intro"><span className="red-line" /><p>Engineered for performance.<br />Designed to make you <em>feel something.</em></p></div><div className="hero-actions"><a className="button button-red" href="#projects">Explore my work <ArrowUpRight size={19} /></a><a className="text-link" href="#about">Meet the driver <ArrowDown size={16} /></a></div></Reveal></motion.div>
          <div className="hero-bottom"><a href="#about"><span className="scroll-icon"><ArrowDown size={16} /></span>SCROLL TO EXPLORE</a><span className="hero-coordinate">CRAFT × CODE × A LITTLE ADRENALINE</span><span className="hero-number">#19<span>ALWAYS PUSHING.</span></span></div>
          <div className="film-title" aria-hidden="true"><p>CRAFT. CONTROL. COMMITMENT.</p><h2>PRECISION<br />IN <em>MOTION.</em></h2><span>EVERY DETAIL. EVERY FRAME. EVERY EXPERIENCE.</span></div>
        </section>
      </div>
      <DisciplineGrid />
      <section id="about" className="about section-shell"><Reveal className="section-label"><span>01 / THE DRIVER</span><span>PASSION MEETS PRECISION</span></Reveal><div className="about-layout"><Reveal className="portrait-wrap"><img src="/pfp.jpg" alt="Nigel Fernandes" loading="lazy" /><div className="portrait-number">19</div><div className="portrait-footer"><span>NIGEL FERNANDES</span><span><i className="status-dot" /> IN THE ZONE</span></div></Reveal><div className="about-copy"><Reveal><h2>A builder’s mind.<br />A racer’s <em>instinct.</em></h2><p className="lead">The best experiences don’t happen by accident. They’re engineered, refined, and pushed a little further.</p><p>I’m Nigel, a tech-driven engineer working at the intersection of frontend development, thoughtful design, and live experiences. I build responsive interfaces with React and TypeScript, turning complex ideas into something intuitive.</p><p>Off screen, I bring the same precision to event operations, audio-visual production, and the moments that bring people together.</p></Reveal><Reveal className="capability-row"><div><Code2 /><span>Code with purpose</span></div><div><Layers /><span>Design with intent</span></div><div><Radio /><span>Deliver under pressure</span></div></Reveal></div></div><Reveal className="toolkit"><span className="eyebrow">UNDER THE HOOD</span><div>{skills.map(skill => <span key={skill.name}>{skill.name}</span>)}</div></Reveal></section>
      <section id="projects" className="projects section-shell"><Reveal className="section-label"><span>02 / THE GARAGE</span><span>IDEAS, TAKEN TO THE LIMIT</span></Reveal><Reveal className="section-title-row"><h2>Built to <em>perform.</em></h2><p>A selection of digital builds.<br />From first sketch to final pixel.</p></Reveal><div className="project-filters" aria-label="Filter projects">{projectFilters.map(item => <button key={item.value} onClick={() => setFilter(item.value)} aria-pressed={filter === item.value}>{item.label}<span>{item.value === 'all' ? projects.length : projects.filter(p => p.category === item.value).length}</span></button>)}</div><div className="projects-grid">{projects.filter(project => filter === 'all' || project.category === filter).map(project => <ProjectCard key={project.id} project={project} index={projects.indexOf(project)} />)}</div></section>
      <section className="manifesto"><Reveal><span className="eyebrow">THE MINDSET</span><h2>GOOD IS THE START.<br /><span>BETTER IS</span> THE DRIVE.</h2><p>Every detail. Every interaction. Every last millisecond.</p></Reveal><span className="manifesto-mark" aria-hidden="true">↗</span></section>
      <section id="experience" className="experience section-shell"><Reveal className="section-label"><span>03 / TRACK RECORD</span><span>EXPERIENCE IN MOTION</span></Reveal><div className="experience-layout"><Reveal><h2>Different tracks.<br />Same <em>drive.</em></h2><p>Building on screen. Delivering on the ground.<br />Always learning on the next lap.</p><div className="track-mini"><Circuit /></div></Reveal><div className="experience-list">{experience.map((item, i) => <Reveal key={item.id} delay={i * 0.06}><article className={`experience-item ${expanded === item.id ? 'is-open' : ''}`}><button onClick={() => setExpanded(expanded === item.id ? null : item.id)} aria-expanded={expanded === item.id} aria-controls={`experience-${item.id}`}><span className="experience-index">0{i + 1}</span><span><span className="eyebrow">{item.period}</span><strong>{item.role}</strong><span className="company">{item.company}</span></span>{expanded === item.id ? <Minus size={20} /> : <Plus size={20} />}</button><div id={`experience-${item.id}`} hidden={expanded !== item.id} className="experience-details"><p>{item.summary}</p><ul>{item.details.map(detail => <li key={detail}>{detail}</li>)}</ul></div></article></Reveal>)}</div></div></section>
      <section id="contact" className="contact section-shell"><Reveal className="section-label"><span>04 / TEAM RADIO</span><span><i className="status-dot" /> CHANNEL OPEN</span></Reveal><Reveal><p className="eyebrow">HAVE SOMETHING IN MIND?</p><h2>LET’S BUILD<br />THE <em>NEXT.</em><a href="mailto:nigelfrcrce22@gmail.com" aria-label="Email Nigel"><ArrowUpRight /></a></h2><div className="contact-bottom"><p>A bold idea. A new challenge. A simple hello.<br />Great things start with a conversation.</p><a className="email-link" href="mailto:nigelfrcrce22@gmail.com">nigelfrcrce22@gmail.com<ArrowUpRight size={20} /></a></div></Reveal></section>
    </main>
    <footer className="site-footer"><a className="wordmark" href="#home" aria-label="Back to top">n<span>f</span><i>19</i></a><span>© {new Date().getFullYear()} NIGEL FERNANDES</span><div>{socialLinks.filter(link => link.icon !== 'mail').map(link => <a key={link.name} href={link.href} target="_blank" rel="noreferrer">{link.name}<ArrowUpRight size={13} /></a>)}</div><a className="back-top" href="#home" aria-label="Back to top"><ArrowUp size={18} /></a></footer>
  </div>
}
