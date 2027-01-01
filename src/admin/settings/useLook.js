import { useSyncExternalStore } from 'react'
import { look } from '../store'

/** The browser preferences with what is being tried, and the actions on them. */
export function useLook() {
  return { ...useSyncExternalStore(look.subscribe, look.get), ...look }
}
