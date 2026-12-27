import type { Project, ProjectCategory } from '../types'

export const PROJECTS_KEY = 'admin_projects'
const COLLAB_SYNC_KEY = 'admin_projects_synced_github_collabs_v1'

export const projectFilters: { label: string; value: ProjectCategory }[] = [
  { label: 'All', value: 'all' },
  { label: 'Web', value: 'web' },
  { label: 'Mobile', value: 'mobile' },
  { label: 'Design', value: 'design' },
]

export function isLiveWebsiteUrl(url?: string): boolean {
  const trimmed = url?.trim() ?? ''
  if (!/^https?:\/\//i.test(trimmed)) return false
  try {
    const parsed = new URL(trimmed)
    const host = parsed.hostname.toLowerCase()
    if (
      host === 'github.com' ||
      host.endsWith('.github.com') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    ) {
      return false
    }
    return true
  } catch {
    return false
  }
}

export function getLiveScreenshotUrl(liveUrl: string): string {
  return `https://api.microlink.io/?url=${encodeURIComponent(liveUrl.trim())}&screenshot=true&meta=false&embed=screenshot.url&viewport.width=1280&viewport.height=720`
}

export const projects: Project[] = [
  {
    id: 'gh-1299482762',
    title: 'Council Tracker',
    description:
      'Comprehensive 3-stage event lifecycle and approval management system for CRCE student councils, clubs, and university authorities.',
    category: 'web',
    image: getLiveScreenshotUrl('https://crce-councils.vercel.app'),
    tech: ['React 19', 'Vite', 'Tailwind', 'Firebase', 'Cloudinary'],
    liveUrl: 'https://crce-councils.vercel.app',
    githubUrl: 'https://github.com/Soah1312/Council-Tracker',
    performance: 95,
  },
  {
    id: 'gh-1431842944',
    title: 'Crescendo Fuel Rush',
    description:
      'High-octane retro-arcade top-down racing game where players manage a 10-second fuel tank and recharge by answering engineering trivia.',
    category: 'web',
    image: getLiveScreenshotUrl('https://crescendo-fuel-rush.vercel.app'),
    tech: ['Phaser 3', 'TypeScript', 'Vite', 'Supabase'],
    liveUrl: 'https://crescendo-fuel-rush.vercel.app',
    githubUrl: 'https://github.com/Soah1312/TechnicalAspect',
    performance: 94,
  },
  {
    id: 'gh-1348145144',
    title: 'Krypsis',
    description:
      'On-device browser privacy firewall that redacts sensitive data, detects prompt injection attacks, and enforces governance policies over vision AI agents.',
    category: 'web',
    image: '/projects/krypsis.svg',
    tech: ['TypeScript', 'Privacy Firewall', 'AI Security'],
    liveUrl: 'https://github.com/automatronous/Krypsis',
    githubUrl: 'https://github.com/automatronous/Krypsis',
    performance: 93,
  },
  {
    id: 'gh-1288275973',
    title: 'QR GPT',
    description:
      'Next.js AI QR code generator creating stylized, scannable QR codes from a URL and text prompt with Replicate, Vercel Blob, and Vercel KV.',
    category: 'web',
    image: '/projects/qr-gpt.jpg',
    tech: ['Next.js', 'TypeScript', 'Replicate', 'Vercel'],
    liveUrl: 'https://github.com/Nigel777123/QR-GPT',
    githubUrl: 'https://github.com/Nigel777123/QR-GPT',
    performance: 91,
  },
  {
    id: 'gh-1348790273',
    title: 'Smart College Timetable Conflict Detection',
    description:
      'Automated academic scheduling and conflict detection system for managing college timetables, classrooms, and faculty allocations clash-free.',
    category: 'web',
    image: '/projects/smart-college-timetable.jpg',
    tech: ['Java', 'Scheduling', 'Conflict Detection'],
    liveUrl:
      'https://github.com/ChaitanyaAmbardekar/Smart-College-Timetable-Management-Conflict-Detection-System',
    githubUrl:
      'https://github.com/ChaitanyaAmbardekar/Smart-College-Timetable-Management-Conflict-Detection-System',
    performance: 90,
  },
  {
    id: 'gh-1175456111',
    title: 'ASL Detector',
    description:
      'Real-time American Sign Language hand-tracking and gesture recognition web application.',
    category: 'design',
    image: getLiveScreenshotUrl('https://asl-liart.vercel.app'),
    tech: ['HTML', 'JavaScript', 'Computer Vision', 'Vercel'],
    liveUrl: 'https://asl-liart.vercel.app',
    githubUrl: 'https://github.com/Nigel777123/ASL_detect',
    performance: 92,
  },
  {
    id: 'gh-1168844901',
    title: 'Campus Reconnect',
    description:
      'Developed an interactive web platform to help students report, search, and recover lost items on campus.',
    category: 'web',
    image: '/projects/campus-reconnect.svg',
    tech: ['React', 'TypeScript', 'Tailwind'],
    liveUrl: 'https://github.com/Nigel777123/Campus_Reconnect',
    githubUrl: 'https://github.com/Nigel777123/Campus_Reconnect',
    performance: 88,
  },
]

const PROJECT_COVER_RULES: { pattern: RegExp; cover: string }[] = [
  { pattern: /krypsis/i, cover: '/projects/krypsis.svg' },
  { pattern: /qr[\s_-]*gpt/i, cover: '/projects/qr-gpt.jpg' },
  { pattern: /timetable|conflict[\s_-]*detection|smart[\s_-]*college/i, cover: '/projects/smart-college-timetable.jpg' },
  { pattern: /technical[\s_-]*aspect|crescendo[\s_-]*fuel/i, cover: '/projects/technical-aspect.jpg' },
  { pattern: /campus[\s_-]*reconnect|aurora[\s_-]*dashboard/i, cover: '/projects/campus-reconnect.svg' },
  { pattern: /crowd[\s_-]*sense/i, cover: '/projects/crowd-sense.svg' },
  { pattern: /\basl\b|asl_detect|sign[\s_-]*language/i, cover: '/projects/asl-detector.svg' },
  { pattern: /orbit[\s_-]*commerce/i, cover: '/projects/orbit-commerce.svg' },
]

const CATEGORY_FALLBACK_COVERS: Record<Exclude<ProjectCategory, 'all'>, string> = {
  web: '/projects/technical-aspect.jpg',
  mobile: '/projects/crowd-sense.svg',
  design: '/projects/orbit-commerce.svg',
}

const LIVE_URL_OVERRIDES: { pattern: RegExp; liveUrl: string }[] = [
  { pattern: /council[\s_-]*tracker|crce[\s_-]*councils/i, liveUrl: 'https://crce-councils.vercel.app' },
  { pattern: /technical[\s_-]*aspect|crescendo[\s_-]*fuel/i, liveUrl: 'https://crescendo-fuel-rush.vercel.app' },
  { pattern: /\basl\b|asl_detect|sign[\s_-]*language/i, liveUrl: 'https://asl-liart.vercel.app' },
]

export function getPrototypeCover(
  project: Pick<Project, 'title' | 'githubUrl' | 'category'>,
): string {
  const haystack = `${project.title} ${project.githubUrl}`
  const matched = PROJECT_COVER_RULES.find((rule) => rule.pattern.test(haystack))
  if (matched) return matched.cover
  return CATEGORY_FALLBACK_COVERS[project.category] ?? '/projects/technical-aspect.jpg'
}

export function resolveProjectLiveUrl(
  project: Pick<Project, 'title' | 'githubUrl' | 'liveUrl'>,
): string {
  if (isLiveWebsiteUrl(project.liveUrl)) return project.liveUrl
  const haystack = `${project.title} ${project.githubUrl}`
  const matched = LIVE_URL_OVERRIDES.find((rule) => rule.pattern.test(haystack))
  return matched ? matched.liveUrl : project.liveUrl
}

export function resolveProjectImage(
  project: Pick<Project, 'title' | 'githubUrl' | 'liveUrl' | 'image' | 'category'>,
): string {
  const raw = project.image?.trim() ?? ''
  const isGitHubPlaceholder = /opengraph\.githubassets\.com/i.test(raw)
  const isLocalPrototype = raw.startsWith('/projects/')
  const isCustomImage =
    /^(https?:\/\/|\/|data:image)/.test(raw) && !isGitHubPlaceholder && !isLocalPrototype

  if (isCustomImage) return raw

  const effectiveLiveUrl = resolveProjectLiveUrl(project)
  if (isLiveWebsiteUrl(effectiveLiveUrl)) {
    return getLiveScreenshotUrl(effectiveLiveUrl)
  }

  if (isLocalPrototype) return raw

  return getPrototypeCover(project)
}

function isExcludedProject(project: Pick<Project, 'title' | 'githubUrl'>): boolean {
  const title = project.title.trim().toLowerCase()
  const github = project.githubUrl.trim().toLowerCase()
  return title === 'nigel777123' || /github\.com\/nigel777123\/nigel777123\/?$/i.test(github)
}

export function getProjects(): Project[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY)
    if (raw) {
      let parsed = (JSON.parse(raw) as Project[]).filter((project) => !isExcludedProject(project))

      // One-time sync to merge collaborated GitHub repos into existing localStorage lists
      if (!localStorage.getItem(COLLAB_SYNC_KEY)) {
        const existingGithubUrls = new Set(
          parsed.map((p) => p.githubUrl.trim().toLowerCase().replace(/\/+$/, '')),
        )
        const missing = projects.filter(
          (seed) => !existingGithubUrls.has(seed.githubUrl.trim().toLowerCase().replace(/\/+$/, '')),
        )
        if (missing.length > 0) {
          parsed = [...missing, ...parsed]
          localStorage.setItem(PROJECTS_KEY, JSON.stringify(parsed))
        }
        localStorage.setItem(COLLAB_SYNC_KEY, '1')
      }

      return parsed.map((project) => {
        const liveUrl = resolveProjectLiveUrl(project)
        const seedMatch = projects.find(
          (s) =>
            s.githubUrl.trim().toLowerCase().replace(/\/+$/, '') ===
            project.githubUrl.trim().toLowerCase().replace(/\/+$/, ''),
        )
        const description =
          project.description?.trim() && project.description !== 'Engineered and published on GitHub.'
            ? project.description
            : seedMatch?.description ?? project.description
        return {
          ...project,
          description,
          liveUrl,
          image: resolveProjectImage({ ...project, liveUrl }),
        }
      })
    }
  } catch {
    // ignore
  }
  return projects
}
