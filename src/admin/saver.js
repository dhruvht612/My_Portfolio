/** Saves the newest value: rapid changes are joined, only one write runs at a time, and a value that
    could not be written is kept for retry(). onState gets 'saving', 'saved' or 'failed', and the reason. */
export function createSaver(write, onState, wait = 250) {
  let value
  let pending = false
  let busy = false
  let timer = 0
  const run = async () => {
    clearTimeout(timer)
    if (busy || !pending) return
    busy = true
    pending = false
    try {
      await write(value)
      busy = false
      if (!pending) onState('saved')
    } catch (e) {
      busy = false
      if (!pending) { pending = true; onState('failed', e?.message); return }
    }
    /* A newer value arrived during the write. */
    if (pending) run()
  }
  return {
    push(next) {
      value = next
      pending = true
      onState('saving')
      clearTimeout(timer)
      timer = setTimeout(run, wait)
    },
    /** Now, without waiting. For a page about to close. */
    flush: run,
    retry() { if (pending) { onState('saving'); run() } },
  }
}
