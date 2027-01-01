import { expect, test } from 'vitest'
import { addAreas, percent, problems, splitAreas, tidy } from './educationData'

test('commas inside brackets do not split an area', () => {
  expect(splitAreas('OOP (C++, Java), SQL')).toEqual(['OOP (C++, Java)', ' SQL'])
  expect(splitAreas('OOP (C++, Ja')).toEqual(['OOP (C++, Ja'])
})

test('an area is added once, whatever its case or spacing', () => {
  expect(addAreas(['Web Development'], [' web  development ', 'SQL', 'sql', ''])).toEqual({ next: ['Web Development', 'SQL'], repeated: 'SQL' })
})

test('blank points and empty groups are not saved, and icons are kept', () => {
  const value = { school: ' A ', degree: 'B', highlights: [{ icon: 'x', title: 'T', bullets: ['one', ' '] }, { title: ' ', bullets: [''] }] }
  expect(tidy(value)).toEqual({ school: 'A', degree: 'B', highlights: [{ icon: 'x', title: 'T', bullets: ['one'] }] })
})

test('progress stays a whole number from 0 to 100, and may not be left empty', () => {
  expect(['', '150', '-3', '42.9'].map(percent)).toEqual(['', 100, 0, 42])
  expect(problems({ school: ' ', degree: 'B', progress: '' })).toEqual({ school: 'Enter your school.', progress: 'Enter a number from 0 to 100.' })
})
