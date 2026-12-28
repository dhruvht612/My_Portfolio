import { z } from 'zod'

/* Plain-language messages for every admin form. A message written on a schema still wins. */
z.config({
  customError: (issue) => {
    if (issue.code === 'too_small' && issue.origin === 'string') return 'This field is required.'
    if (issue.code === 'invalid_type' && issue.expected === 'number') return 'Enter a number.'
    if (issue.code === 'invalid_format' && issue.format === 'uuid') return 'Choose an option.'
    if (issue.code === 'invalid_format' && issue.format === 'url') return 'Enter a full link, like https://example.com.'
    return undefined
  },
})

export { z }
