import {
  Activity, Award, BarChart3, Bell, Briefcase, CircleUserRound, FileText, FolderGit2, GraduationCap,
  LayoutDashboard, Mail, Rocket, ScrollText, Settings, Sparkles, UserRound,
} from 'lucide-react'
import { LINKS } from './profileIcons'

/* Same routes as src/App.jsx, so pages can move across without changing links. */
export const NAV = [
  {
    title: 'Primary',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/profile', label: 'Profile', icon: UserRound },
      { to: '/admin/experiences', label: 'Experiences', icon: Briefcase },
      { to: '/admin/projects', label: 'Projects', icon: FolderGit2 },
      { to: '/admin/skills', label: 'Skills', icon: Sparkles },
      { to: '/admin/certifications', label: 'Certifications', icon: Award },
      { to: '/admin/blog', label: 'Blog', icon: FileText },
      { to: '/admin/messages', label: 'Messages', icon: Mail },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/admin/education', label: 'Education', icon: GraduationCap },
      { to: '/admin/github', label: 'GitHub', icon: LINKS.find((l) => l.key === 'github').Icon },
      { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/admin/system-health', label: 'System health', icon: Activity },
      { to: '/admin/cicd', label: 'CI/CD', icon: Rocket },
      { to: '/admin/logs', label: 'Logs', icon: ScrollText },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    title: 'Configuration',
    items: [
      { to: '/admin/settings', label: 'Settings', icon: Settings },
      { to: '/admin/account', label: 'Account profile', icon: CircleUserRound },
    ],
  },
]
export const ALL_NAV = NAV.flatMap((g) => g.items)

/* Handled in Shell.jsx, except the last three: Settings.jsx, ui.jsx and Constellation.jsx. */
export const SHORTCUTS = [
  ['Search, jump or create', 'Ctrl K'], ['Quick settings', 'Ctrl .'], ['Collapse the sidebar', 'Ctrl B'], ['Go to the dashboard', 'Ctrl Shift H'], ['Show the shortcuts', '?'],
  ['Search settings, on the Settings page', '/'], ['Close a panel', 'Esc'], ['Move around the portfolio map', 'Arrow keys'],
]

const filled = (key) => (x) => Boolean(Array.isArray(x[key]) ? x[key].length : x[key])

/* A role that has not started yet has nothing to describe, so it is not marked unfinished. */
const upcoming = (e) => /incoming/i.test(e.dates || '')

/**
 * What "finished" means for each kind of content.
 * gap: shown beside the item. todo(n): the recommendation when n items have this gap.
 */
export const CHECKS = {
  projects: [
    { key: 'image', gap: 'No card image', todo: (n) => `Add a card image to ${n} ${n === 1 ? 'project' : 'projects'}`, ok: filled('image') },
    { key: 'code', gap: 'No repository link', todo: (n) => `Link the repository for ${n} ${n === 1 ? 'project' : 'projects'}`, ok: filled('code') },
    { key: 'description', gap: 'No description', todo: (n) => `Describe ${n} ${n === 1 ? 'project' : 'projects'}`, ok: filled('description') },
    { key: 'visible', gap: 'Hidden from site', todo: (n) => `Finish and show ${n} hidden ${n === 1 ? 'project' : 'projects'}`, ok: (p) => !p.hidden },
  ],
  experiences: [
    { key: 'description', gap: 'No description', todo: (n) => `Describe what you did in ${n} ${n === 1 ? 'role' : 'roles'}`, ok: (e) => upcoming(e) || Boolean(e.description || e.bullets?.length) },
    { key: 'dates', gap: 'No dates', todo: (n) => `Add dates to ${n} ${n === 1 ? 'role' : 'roles'}`, ok: filled('dates') },
  ],
  certifications: [
    { key: 'credentialId', gap: 'No credential ID', todo: (n) => `Add a credential ID to ${n} ${n === 1 ? 'certification' : 'certifications'}`, ok: filled('credentialId') },
    { key: 'learned', gap: 'No takeaway', todo: (n) => `Write what you learned for ${n} ${n === 1 ? 'certification' : 'certifications'}`, ok: filled('learned') },
  ],
  skills: [
    { key: 'details', gap: 'No details', todo: (n) => `Add details to ${n} ${n === 1 ? 'skill' : 'skills'}`, ok: filled('details') },
  ],
  profile: [
    { key: 'name', gap: 'No name', todo: () => 'Add your name', ok: filled('name') },
    { key: 'roles', gap: 'No roles', todo: () => 'Add the roles shown under your name', ok: filled('roles') },
    { key: 'story', gap: 'No story', todo: () => 'Write your story', ok: filled('story') },
    { key: 'interests', gap: 'No interests', todo: () => 'Add your interests', ok: filled('interests') },
    { key: 'github', gap: 'No GitHub link', todo: () => 'Add your GitHub link', ok: filled('github') },
    { key: 'linkedin', gap: 'No LinkedIn link', todo: () => 'Add your LinkedIn link', ok: filled('linkedin') },
    { key: 'email', gap: 'No email', todo: () => 'Add your contact email', ok: filled('email') },
    { key: 'resume', gap: 'No resume', todo: () => 'Add a resume PDF without a phone number', ok: filled('resume') },
  ],
}

/* Fields: [key, label, kind, options]. Kinds: text (default), half, area, big, lines, tags, image, file, number, range, switch, select. */
export const TYPES = {
  projects: {
    one: 'project', many: 'Projects', path: '/admin/projects', feature: true,
    sub: (p) => p.tech.slice(0, 4).join(', '),
    fields: [['title', 'Title'], ['description', 'Description', 'area'], ['image', 'Card image', 'image', 'project-images'], ['live', 'Live URL', 'half'], ['code', 'Repository URL', 'half'], ['tech', 'Tech stack', 'tags'], ['categories', 'Categories', 'tags'], ['features', 'Features, one per line', 'lines'], ['badge', 'Badge', 'half'], ['icon', 'Icon class', 'half'], ['order', 'Display order', 'number'], ['featured', 'Feature this project', 'switch'], ['hidden', 'Hide from site while in development', 'switch']],
  },
  experiences: {
    one: 'experience', many: 'Experiences', path: '/admin/experiences', feature: true,
    sub: (e) => [e.org, e.dates].filter(Boolean).join(', '),
    /* Its page and editor are Experiences.jsx and ExperienceEditor.jsx. */
  },
  certifications: {
    one: 'certification', many: 'Certifications', path: '/admin/certifications', feature: true,
    sub: (c) => [c.issuer, c.issued].filter(Boolean).join(', '),
    fields: [['title', 'Title'], ['issuer', 'Issuer', 'half'], ['issued', 'Completed, such as Feb 2026', 'half'], ['credentialId', 'Credential ID', 'half'], ['url', 'Credential URL', 'half'], ['image', 'Certificate', 'certificate'], ['category', 'Category', 'half'], ['project', 'Applied project', 'half'], ['tags', 'Tags', 'tags'], ['learned', 'What you learned', 'area'], ['applied', 'How you applied it', 'area'], ['featured', 'Feature this certification', 'switch']],
  },
  skills: {
    one: 'skill', many: 'Skills', path: '/admin/skills',
    sub: (s) => [s.group, s.level].filter(Boolean).join(', '),
    /* Its page is Skills.jsx. `more` holds what the table also stores, folded away in the editor. */
    fields: [['title', 'Skill name'], ['group', 'Group', 'select', (db) => db.groups.map((g) => g.title)], ['level', 'Proficiency', 'level']],
    more: [['details', 'Details'], ['percent', 'Stored percentage', 'range'], ['related', 'Related project', 'select', (db) => ['', ...db.projects.map((p) => p.title)]], ['icon', 'Icon class', 'half'], ['order', 'Display order', 'number']],
  },
  groups: {
    one: 'skill group', many: 'Skill groups', path: '/admin/skills',
    sub: () => '',
    fields: [['title', 'Group name'], ['icon', 'Icon class', 'half'], ['order', 'Display order', 'number']],
  },
  blog: {
    one: 'post', many: 'Blog', path: '/admin/blog',
    sub: (b) => b.excerpt || 'No excerpt',
    fields: [['title', 'Title'], ['slug', 'URL name', 'half'], ['tags', 'Tags', 'tags'], ['excerpt', 'Excerpt', 'area'], ['image', 'Cover image', 'image', 'blog-images'], ['content', 'Content (Markdown)', 'big']],
  },
}
export const CONTENT = ['projects', 'experiences', 'certifications', 'skills']
