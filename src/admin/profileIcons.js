import { createElement as h } from 'react'
import { BookOpen, Bot, Brain, Camera, Code, Cpu, Database, Dumbbell, Gamepad2, Globe, Heart, Laptop, Lightbulb, Mail, Music, Palette, Rocket, Shapes, Trophy, Users } from 'lucide-react'

/* Interests store a Font Awesome class. Each has a matching picture here for the picker and preview. */
export const ICONS = {
  'fas fa-code': [Code, 'Code'], 'fas fa-robot': [Bot, 'Robot'], 'fas fa-brain': [Brain, 'Brain'], 'fas fa-users': [Users, 'People'],
  'fas fa-book': [BookOpen, 'Book'], 'fas fa-gamepad': [Gamepad2, 'Gamepad'], 'fas fa-laptop-code': [Laptop, 'Laptop'], 'fas fa-microchip': [Cpu, 'Chip'],
  'fas fa-database': [Database, 'Database'], 'fas fa-globe': [Globe, 'Globe'], 'fas fa-rocket': [Rocket, 'Rocket'], 'fas fa-lightbulb': [Lightbulb, 'Light bulb'],
  'fas fa-music': [Music, 'Music'], 'fas fa-camera': [Camera, 'Camera'], 'fas fa-palette': [Palette, 'Palette'], 'fas fa-trophy': [Trophy, 'Trophy'],
  'fas fa-heart': [Heart, 'Heart'], 'fas fa-dumbbell': [Dumbbell, 'Dumbbell'],
}

export function FaIcon({ name }) {
  return h((ICONS[name] ?? [Shapes])[0], { 'aria-hidden': true })
}

/* Lucide dropped brand marks; these are its former outlines (ISC licence). */
const brand = (paths) => function Brand() {
  return h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, paths.map((d) => h('path', { key: d, d })))
}

export const LINKS = [
  { key: 'github', label: 'GitHub', Icon: brand(['M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4', 'M9 18c-4.51 2-5-2-7-2']), hint: 'https://github.com/you' },
  { key: 'linkedin', label: 'LinkedIn', Icon: brand(['M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z', 'M2 9h4v12H2z', 'M4 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4']), hint: 'https://linkedin.com/in/you' },
  { key: 'instagram', label: 'Instagram', Icon: brand(['M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z', 'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z', 'M17.5 6.5h.01']), hint: 'https://instagram.com/you' },
  { key: 'email', label: 'Email', Icon: Mail, hint: 'you@example.com' },
]
