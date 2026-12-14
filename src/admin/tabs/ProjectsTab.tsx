import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, X, Check, FolderGit2, Loader2 } from 'lucide-react'
import {
  getProjects,
  getPrototypeCover,
  projects as seedProjects,
  PROJECTS_KEY,
  resolveProjectImage,
} from '../../data/projects'
import type { Project, ProjectCategory } from '../../types'

interface GitHubRepo {
  id: number
  name: string
  full_name: string
  description: string | null
  html_url: string
  homepage: string | null
  language: string | null
  topics?: string[]
  stargazers_count: number
  fork: boolean
}

function inferCategory(repo: GitHubRepo): Exclude<ProjectCategory, 'all'> {
  const haystack = `${repo.language ?? ''} ${(repo.topics ?? []).join(' ')} ${repo.name}`.toLowerCase()
  if (/(android|ios|swift|kotlin|flutter|react-native|mobile)/.test(haystack)) return 'mobile'
  if (/(figma|design|ui-kit|css|framer)/.test(haystack)) return 'design'
  return 'web'
}

function mapRepoToProject(repo: GitHubRepo): Project {
  const tech = repo.topics?.length
    ? repo.topics.slice(0, 5)
    : repo.language
      ? [repo.language]
      : ['Web']

  const category = inferCategory(repo)
  const title = repo.name.replace(/[-_]+/g, ' ')
  const liveUrl = repo.homepage?.trim() || repo.html_url

  return {
    id: `gh-${repo.id}`,
    title,
    description: repo.description?.trim() || 'Engineered and published on GitHub.',
    category,
    image: resolveProjectImage({
      title,
      githubUrl: repo.html_url,
      liveUrl,
      image: '',
      category,
    }),
    tech,
    liveUrl,
    githubUrl: repo.html_url,
    performance: Math.min(99, 85 + Math.min(14, (repo.stargazers_count || 0) * 2)),
  }
}

const CATEGORIES: Exclude<ProjectCategory, 'all'>[] = ['web', 'mobile', 'design']

const emptyProject = (): Project => ({
  id: Date.now().toString(),
  title: '',
  description: '',
  category: 'web',
  image: 'linear-gradient(135deg, #1a0000 0%, #E10600 40%, #0a0a0a 100%)',
  tech: [],
  liveUrl: '#',
  githubUrl: '#',
  performance: 80,
})

interface ModalProps {
  project: Project
  onSave: (p: Project) => void
  onClose: () => void
}

function ProjectModal({ project, onSave, onClose }: ModalProps) {
  const [form, setForm] = useState<Project>(project)
  const [techInput, setTechInput] = useState(project.tech.join(', '))

  const handle = <K extends keyof Project>(key: K, value: Project[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const handleSave = () => {
    onSave({
      ...form,
      tech: techInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-lg overflow-hidden rounded border border-white/10 bg-zinc-900"
      >
        <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#E10600] to-transparent" />
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-mono text-sm font-bold uppercase tracking-widest text-white">
            {project.id === '' ? 'New Project' : 'Edit Project'}
          </h2>
          <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {(
            [
              { key: 'title', label: 'Title', type: 'text' },
              { key: 'liveUrl', label: 'Live URL', type: 'text' },
              { key: 'githubUrl', label: 'GitHub URL', type: 'text' },
            ] as { key: keyof Project; label: string; type: string }[]
          ).map(({ key, label, type }) => (
            <div key={key}>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                {label}
              </label>
              <input
                type={type}
                value={form[key] as string}
                onChange={(e) => handle(key, e.target.value as never)}
                className="w-full rounded border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#d4ff00]/50 transition-colors"
              />
            </div>
          ))}

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => handle('description', e.target.value)}
              className="w-full resize-none rounded border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#d4ff00]/50 transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => handle('category', e.target.value as Exclude<ProjectCategory, 'all'>)}
                className="w-full rounded border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#d4ff00]/50 transition-colors"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                Performance (0–100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.performance}
                onChange={(e) => handle('performance', Number(e.target.value))}
                className="w-full rounded border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#d4ff00]/50 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">
              Tech Stack (comma-separated)
            </label>
            <input
              type="text"
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              placeholder="React, TypeScript, Tailwind"
              className="w-full rounded border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#d4ff00]/50 transition-colors"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-zinc-500">
              Cover Image URL or CSS Gradient
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.image}
                onChange={(e) => handle('image', e.target.value)}
                className="flex-1 rounded border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#d4ff00]/50 transition-colors"
              />
              {/^(https?:\/\/|\/|data:image)/.test(form.image) ? (
                <img
                  src={form.image}
                  alt={form.title || 'Project cover preview'}
                  className="h-10 w-14 shrink-0 rounded border border-white/10 object-cover"
                />
              ) : (
                <div
                  className="h-10 w-14 shrink-0 rounded border border-white/10"
                  style={{ background: form.image }}
                />
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-white/10 px-6 py-4">
          <button
            onClick={onClose}
            className="rounded border border-white/10 px-4 py-2 font-mono text-xs uppercase tracking-widest text-zinc-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 rounded bg-[#d4ff00] px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest text-black hover:bg-[#c5ef00] transition-colors"
          >
            <Check size={14} />
            Save Project
          </button>
        </div>
      </motion.div>
    </div>
  )
}

export function ProjectsTab() {
  const [projects, setProjectsList] = useState<Project[]>(() => getProjects())
  const [editing, setEditing] = useState<Project | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [showGitHubModal, setShowGitHubModal] = useState(false)
  const [ghUsername, setGhUsername] = useState('Nigel777123')
  const [ghRepos, setGhRepos] = useState<GitHubRepo[]>([])
  const [selectedRepoIds, setSelectedRepoIds] = useState<Set<number>>(new Set())
  const [ghLoading, setGhLoading] = useState(false)
  const [ghError, setGhError] = useState<string | null>(null)

  const commit = (list: Project[]) => {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(list))
    setProjectsList(list)
  }

  const fetchGitHubRepos = async () => {
    const cleanUser = ghUsername.trim()
    if (!cleanUser) return
    setGhLoading(true)
    setGhError(null)
    try {
      const headers = { Accept: 'application/vnd.github+json' }
      const encodedUser = encodeURIComponent(cleanUser)
      const [reposRes, eventsRes, prsRes, commitsRes] = await Promise.all([
        fetch(
          `https://api.github.com/users/${encodedUser}/repos?sort=updated&per_page=100&type=all`,
          { headers },
        ),
        fetch(`https://api.github.com/users/${encodedUser}/events/public?per_page=100`, {
          headers,
        }),
        fetch(
          `https://api.github.com/search/issues?q=author:${encodedUser}+type:pr&per_page=100`,
          { headers },
        ),
        fetch(
          `https://api.github.com/search/commits?q=author:${encodedUser}&per_page=100`,
          { headers },
        ),
      ])

      if (!reposRes.ok) throw new Error(`GitHub returned ${reposRes.status}`)

      const ownedRepos = (await reposRes.json()) as GitHubRepo[]
      const repoMap = new Map<string, GitHubRepo>()
      for (const repo of ownedRepos) {
        repoMap.set(repo.full_name.toLowerCase(), repo)
      }

      const collabNames = new Set<string>()
      if (eventsRes.ok) {
        const events = (await eventsRes.json()) as { type: string; repo?: { name?: string } }[]
        const collabEventTypes = new Set([
          'PushEvent',
          'PullRequestEvent',
          'CreateEvent',
          'IssuesEvent',
          'PullRequestReviewEvent',
        ])
        for (const ev of events) {
          if (collabEventTypes.has(ev.type) && ev.repo?.name) {
            collabNames.add(ev.repo.name)
          }
        }
      }
      if (prsRes.ok) {
        const prs = (await prsRes.json()) as { items?: { repository_url?: string }[] }
        for (const pr of prs.items ?? []) {
          if (pr.repository_url) {
            collabNames.add(pr.repository_url.replace('https://api.github.com/repos/', ''))
          }
        }
      }
      if (commitsRes.ok) {
        const commits = (await commitsRes.json()) as {
          items?: { repository?: { full_name?: string } }[]
        }
        for (const c of commits.items ?? []) {
          if (c.repository?.full_name) {
            collabNames.add(c.repository.full_name)
          }
        }
      }

      const missingCollabNames = [...collabNames].filter(
        (name) => !repoMap.has(name.toLowerCase()),
      )
      await Promise.all(
        missingCollabNames.map(async (fullName) => {
          try {
            const r = await fetch(`https://api.github.com/repos/${fullName}`, { headers })
            if (r.ok) {
              const repo = (await r.json()) as GitHubRepo
              repoMap.set(repo.full_name.toLowerCase(), repo)
            }
          } catch {
            // ignore individual repo errors
          }
        }),
      )

      const profileRepoKey = `${cleanUser.toLowerCase()}/${cleanUser.toLowerCase()}`
      const data = [...repoMap.values()].filter(
        (r) => r.full_name.toLowerCase() !== profileRepoKey,
      )
      setGhRepos(data)
      const existingUrls = new Set(projects.map((p) => p.githubUrl.toLowerCase()))
      setSelectedRepoIds(
        new Set(
          data
            .filter((r) => !r.fork && !existingUrls.has(r.html_url.toLowerCase()))
            .map((r) => r.id),
        ),
      )
    } catch {
      setGhError('Could not load repositories. Check the username or try again.')
    } finally {
      setGhLoading(false)
    }
  }

  const handleImportSelected = () => {
    const existingUrls = new Set(projects.map((p) => p.githubUrl.toLowerCase()))
    const imported = ghRepos
      .filter((r) => selectedRepoIds.has(r.id) && !existingUrls.has(r.html_url.toLowerCase()))
      .map(mapRepoToProject)
    if (imported.length > 0) {
      commit([...imported, ...projects])
    }
    setShowGitHubModal(false)
  }

  const handleSave = (p: Project) => {
    if (isNew) {
      commit([...projects, p])
    } else {
      commit(projects.map((x) => (x.id === p.id ? p : x)))
    }
    setEditing(null)
    setIsNew(false)
  }

  const handleDelete = (id: string) => {
    commit(projects.filter((p) => p.id !== id))
    setDeleteId(null)
  }

  const handleReset = () => {
    localStorage.removeItem(PROJECTS_KEY)
    setProjectsList(seedProjects)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs text-zinc-500">{projects.length} projects in garage</p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setShowGitHubModal(true)
              if (ghRepos.length === 0) void fetchGitHubRepos()
            }}
            className="flex items-center gap-1.5 rounded border border-white/15 bg-zinc-900 px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-zinc-200 hover:border-[#d4ff00]/50 hover:text-[#d4ff00] transition-colors"
          >
            <FolderGit2 size={13} />
            Import GitHub
          </button>
          <button
            onClick={handleReset}
            className="rounded border border-white/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-zinc-500 hover:border-[#E10600]/50 hover:text-[#E10600] transition-colors"
          >
            Reset to defaults
          </button>
          <button
            onClick={() => {
              setIsNew(true)
              setEditing(emptyProject())
            }}
            className="flex items-center gap-1.5 rounded bg-[#d4ff00] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-black hover:bg-[#c5ef00] transition-colors"
          >
            <Plus size={13} />
            Add Project
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {projects.map((p) => (
          <motion.div
            key={p.id}
            layout
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            className="flex items-center gap-4 rounded border border-white/8 bg-zinc-900/60 p-4"
          >
            {/^(https?:\/\/|\/|data:image)/.test(p.image) ? (
              <img
                src={p.image}
                alt={p.title}
                onError={(e) => {
                  const fallback = getPrototypeCover(p)
                  if (!e.currentTarget.src.endsWith(fallback)) {
                    e.currentTarget.src = fallback
                  }
                }}
                className="h-10 w-16 shrink-0 rounded object-cover object-top border border-white/10"
              />
            ) : (
              <div
                className="h-10 w-16 shrink-0 rounded"
                style={{ background: p.image }}
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-white truncate">{p.title}</span>
                <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400">
                  {p.category}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-xs text-zinc-500 truncate">{p.tech.join(' · ')}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-xs text-[#d4ff00]">{p.performance}%</span>
              <button
                onClick={() => { setIsNew(false); setEditing(p) }}
                className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-white transition-colors"
              >
                <Pencil size={14} />
              </button>
              <button
                onClick={() => setDeleteId(p.id)}
                className="rounded p-1.5 text-zinc-500 hover:bg-[#E10600]/10 hover:text-[#E10600] transition-colors"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Edit / New Modal */}
      <AnimatePresence>
        {editing && (
          <ProjectModal
            project={editing}
            onSave={handleSave}
            onClose={() => { setEditing(null); setIsNew(false) }}
          />
        )}
      </AnimatePresence>

      {/* GitHub Import Modal */}
      <AnimatePresence>
        {showGitHubModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded border border-white/10 bg-zinc-900"
            >
              <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#d4ff00] to-transparent" />
              <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
                <div className="flex items-center gap-2">
                  <FolderGit2 size={16} className="text-[#d4ff00]" />
                  <h2 className="font-mono text-sm font-bold uppercase tracking-widest text-white">
                    Import GitHub Repositories
                  </h2>
                </div>
                <button
                  onClick={() => setShowGitHubModal(false)}
                  className="text-zinc-500 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex gap-2 border-b border-white/10 px-6 py-3">
                <input
                  type="text"
                  value={ghUsername}
                  onChange={(e) => setGhUsername(e.target.value)}
                  placeholder="GitHub username"
                  className="flex-1 rounded border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#d4ff00]/50"
                />
                <button
                  type="button"
                  onClick={() => void fetchGitHubRepos()}
                  disabled={ghLoading}
                  className="flex items-center gap-1.5 rounded bg-white/10 px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-white/20 disabled:opacity-50"
                >
                  {ghLoading && <Loader2 size={12} className="animate-spin" />}
                  Fetch Repos
                </button>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto p-6">
                {ghError && (
                  <p className="rounded border border-[#E10600]/40 bg-[#E10600]/10 px-3 py-2 font-mono text-xs text-[#E10600]">
                    {ghError}
                  </p>
                )}
                {!ghLoading && ghRepos.length === 0 && !ghError && (
                  <p className="py-8 text-center font-mono text-xs text-zinc-500">
                    Click &ldquo;Fetch Repos&rdquo; to load public repositories.
                  </p>
                )}
                {ghRepos.map((repo) => {
                  const checked = selectedRepoIds.has(repo.id)
                  const repoCategory = inferCategory(repo)
                  const repoTitle = repo.name.replace(/[-_]+/g, ' ')
                  const repoLiveUrl = repo.homepage?.trim() || repo.html_url
                  const previewUrl = resolveProjectImage({
                    title: repoTitle,
                    githubUrl: repo.html_url,
                    liveUrl: repoLiveUrl,
                    image: '',
                    category: repoCategory,
                  })
                  return (
                    <label
                      key={repo.id}
                      className={`flex cursor-pointer items-center gap-3 rounded border p-3 transition-colors ${
                        checked
                          ? 'border-[#d4ff00]/50 bg-zinc-950/90'
                          : 'border-white/10 bg-zinc-950/40 hover:border-white/25'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedRepoIds((prev) => {
                            const next = new Set(prev)
                            if (next.has(repo.id)) next.delete(repo.id)
                            else next.add(repo.id)
                            return next
                          })
                        }}
                        className="accent-[#d4ff00]"
                      />
                      <img
                        src={previewUrl}
                        alt={repo.name}
                        loading="lazy"
                        className="h-11 w-20 shrink-0 rounded border border-white/10 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate font-mono text-xs font-bold text-white">
                            {repo.full_name}
                          </p>
                          {repo.fork && (
                            <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[8px] uppercase text-zinc-400">
                              Fork
                            </span>
                          )}
                          {!repo.full_name.toLowerCase().startsWith(`${ghUsername.trim().toLowerCase()}/`) && (
                            <span className="shrink-0 rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[8px] uppercase text-cyan-300">
                              Collab
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
                          {repo.description || 'No description'}
                        </p>
                      </div>
                      {repo.language && (
                        <span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                          {repo.language}
                        </span>
                      )}
                    </label>
                  )
                })}
              </div>

              <div className="flex items-center justify-between border-t border-white/10 px-6 py-4">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedRepoIds.size === ghRepos.length) {
                      setSelectedRepoIds(new Set())
                    } else {
                      setSelectedRepoIds(new Set(ghRepos.map((r) => r.id)))
                    }
                  }}
                  className="font-mono text-[10px] uppercase tracking-widest text-zinc-400 hover:text-white"
                >
                  {selectedRepoIds.size === ghRepos.length ? 'Deselect All' : 'Select All'}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGitHubModal(false)}
                    className="rounded border border-white/10 px-4 py-2 font-mono text-[10px] uppercase tracking-widest text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleImportSelected}
                    disabled={selectedRepoIds.size === 0}
                    className="rounded bg-[#d4ff00] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-black hover:bg-[#c5ef00] disabled:opacity-40"
                  >
                    Import Selected ({selectedRepoIds.size})
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete confirmation */}
      <AnimatePresence>
        {deleteId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded border border-[#E10600]/30 bg-zinc-900 p-6 max-w-sm w-full"
            >
              <p className="font-mono text-sm text-white">Remove this project from the garage?</p>
              <p className="mt-1 font-mono text-xs text-zinc-500">This cannot be undone unless you reset to defaults.</p>
              <div className="mt-5 flex gap-3">
                <button
                  onClick={() => setDeleteId(null)}
                  className="flex-1 rounded border border-white/10 py-2 font-mono text-xs uppercase tracking-widest text-zinc-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(deleteId)}
                  className="flex-1 rounded bg-[#E10600] py-2 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-[#c00500] transition-colors"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
