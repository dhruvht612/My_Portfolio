import { badgeLabel, serializeProjectBadge } from './projectBadge'
import { screenshotFor } from '../components/futuristic/portfolioSystems'

/* How each kind of content is stored: the table, its order, and one [name here, column, read, write] per field.
   Columns match src/schemas. `ctx` holds the raw groups and projects, for the two fields stored as ids. */
const text = (v) => v ?? ''
const list = (v) => (Array.isArray(v) ? v : [])
const whole = (v) => Math.trunc(Number(v)) || 0
/* The tables hold "#" where there is no link. */
const link = (v) => (!v || v === '#' ? '' : v)
const idOf = (rows, key, name) => rows.find((r) => r[key] === name)?.id ?? null
const BULLET = ' • '

const plain = (key, column = key) => [key, column, text]
const items = (key, column = key) => [key, column, list]
const flag = (key, column) => [key, column, Boolean]

export const TABLES = {
  projects: {
    table: 'projects', order: 'display_order',
    fields: [
      plain('title'), plain('description'), items('features'), items('tech', 'tech_stack'),
      ['categories', 'categories', (v) => list(v).map((c) => String(c).toLowerCase()), (v) => v.map((c) => c.toLowerCase())],
      ['badge', 'badge', (v) => (v ? badgeLabel(v) : ''), (v, raw) => serializeProjectBadge(v, raw?.badge)],
      ['live', 'live_url', link], ['code', 'code_url', link], plain('icon', 'icon_class'), ['order', 'display_order', Number, whole],
      flag('featured', 'is_featured'), flag('hidden', 'is_disabled'),
      /* A project without its own picture shows the screenshot the public site uses. */
      ['image', 'image_url', (v, raw) => v || screenshotFor(raw)?.src.replace(/\.webp$/, '-480.webp') || ''],
    ],
  },
  experiences: {
    table: 'experiences', order: 'display_order',
    fields: [
      plain('title', 'role_title'), plain('org', 'organization'), plain('sub', 'organization_sub'), plain('type', 'employment_type'),
      plain('dates', 'date_range'), plain('location'), plain('mode', 'work_mode'), plain('logo', 'logo_url'), plain('description'),
      items('bullets'), items('skills', 'skills_used'), ['order', 'display_order', Number, whole], flag('featured', 'is_featured'),
    ],
  },
  certifications: {
    table: 'certifications', order: 'issued_date', descending: true,
    fields: [
      plain('title'), plain('issuer'), plain('issued', 'issued_date'), ['credentialId', 'credential_id', text, (v) => v || null], ['url', 'credential_url', link],
      items('tags'), plain('category'), flag('featured', 'is_featured'), plain('learned'), plain('applied'), plain('project', 'applied_project'), plain('image', 'image_url'),
    ],
  },
  groups: {
    table: 'skill_groups', order: 'display_order',
    fields: [plain('title', 'group_name'), plain('icon', 'icon_class'), ['order', 'display_order', Number, whole]],
  },
  skills: {
    table: 'skills', order: 'display_order',
    fields: [
      plain('title', 'name'), plain('level'), ['percent', 'proficiency', Number, whole], plain('icon', 'icon_class'), ['order', 'display_order', Number, whole],
      ['details', 'details', (v) => (Array.isArray(v) ? v.join(BULLET) : text(v)), (v) => v.split('•').map((s) => s.trim()).filter(Boolean)],
      ['group', 'skill_group_id', (v, raw, ctx) => ctx.groups.find((g) => g.id === v)?.group_name ?? '', (v, raw, ctx) => idOf(ctx.groups, 'group_name', v)],
      ['related', 'related_project_id', (v, raw, ctx) => ctx.projects.find((p) => p.id === v)?.title ?? '', (v, raw, ctx) => idOf(ctx.projects, 'title', v)],
    ],
  },
  blog: {
    table: 'blog_posts', order: 'updated_at', descending: true,
    fields: [
      plain('title'), plain('slug'), plain('excerpt'), plain('content'), items('tags'), ['image', 'cover_image_url', text, (v) => v || null],
      ['published', 'status', (v) => v === 'published', (v) => (v ? 'published' : 'draft')], ['publishedAt', 'published_at', (v) => v ?? null],
      ['at', 'updated_at', (v, raw) => v ?? raw.created_at, null],
    ],
  },
  messages: {
    table: 'contact_submissions', order: 'received_at', descending: true,
    fields: [plain('name'), plain('email'), plain('text', 'message'), ['unread', 'is_read', (v) => !v, (v) => !v], ['at', 'received_at', text, null]],
  },
  errors: {
    table: 'client_errors', order: 'created_at', descending: true,
    fields: [['message', 'message', text, null], ['path', 'path', text, null], ['source', 'source', text, null], ['stack', 'stack', text, null], ['agent', 'user_agent', text, null], ['at', 'created_at', text, null]],
  },
  flags: {
    table: 'feature_flags', order: 'id',
    fields: [['label', 'description', (v, raw) => v || raw.id, null], flag('enabled', 'enabled')],
  },
  profile: {
    table: 'profile', single: true,
    fields: [
      plain('name', 'full_name'), items('roles', 'typed_roles'), items('story', 'bio_story'), items('interests'), items('facts', 'fun_facts'),
      plain('resume', 'resume_url'), items('badges', 'footer_badges'),
      ...['github', 'linkedin', 'instagram', 'email'].map((k) => [k, 'social_links', (v) => v?.[k] ?? '', (v, raw) => ({ ...raw?.social_links, [k]: v })]),
    ],
  },
  education: {
    table: 'education', single: true,
    fields: [
      plain('school', 'institution'), plain('degree'), plain('logo', 'logo_url'), ['progress', 'progress_percent', (v) => v ?? 50, whole], items('focus', 'focus_areas'),
      ['active', 'is_active', (v) => v ?? true],
      ['highlights', 'highlights',
        (v) => list(v).map(({ description, ...h }) => ({ ...h, bullets: text(description).split('\n').map((s) => s.trim()).filter(Boolean) })),
        (v) => v.map(({ bullets, icon, ...h }) => ({ icon: icon || 'fas fa-star', ...h, description: bullets.join('\n') }))],
    ],
  },
}

export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export function fromRow(type, raw, ctx = {}) {
  const row = Object.fromEntries(TABLES[type].fields.map(([key, column, read]) => [key, read(raw?.[column], raw ?? {}, ctx)]))
  return { ...row, id: raw?.id }
}

/** The columns to write for what differs from `start`. Without `start`, every column, for a new row. */
export function toPatch(type, item, start, raw, ctx) {
  const patch = {}
  for (const [key, column, , write = (v) => v] of TABLES[type].fields) {
    if (write === null || item[key] === undefined || (start && same(item[key], start[key]))) continue
    /* Several fields can share one column, so each builds on what the others wrote. */
    patch[column] = write(item[key], { ...raw, ...patch }, ctx)
  }
  /* Older databases may not have this column, so it is only sent when there is a picture. */
  if (!start && !patch.image_url) delete patch.image_url
  return patch
}

/** Fields changed both here and in the database since editing began. */
export const clashes = (item, start, latest) =>
  Object.keys(item).filter((k) => k !== 'at' && k in start && k in latest && !same(item[k], start[k]) && !same(latest[k], start[k]) && !same(latest[k], item[k]))
