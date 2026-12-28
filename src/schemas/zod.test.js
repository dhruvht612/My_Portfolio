import { expect, it } from 'vitest'
import { projectSchema } from './project.schema'
import { skillSchema } from './skill.schema'

const messages = (schema, v) => Object.fromEntries(schema.safeParse(v).error.issues.map((i) => [i.path[0], i.message]))

it('explains form errors in plain words', () => {
  expect(messages(projectSchema, { title: '', description: 'x', live_url: 'nope', display_order: NaN })).toEqual({
    title: 'This field is required.',
    live_url: 'Enter a full link, like https://example.com.',
    display_order: 'Enter a number.',
  })
  expect(messages(skillSchema, { skill_group_id: '', name: 'x', proficiency: 5 })).toEqual({ skill_group_id: 'Choose an option.' })
})
