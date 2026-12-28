import { createContext, useCallback, useContext, useMemo, useState } from 'react'

/* Two contexts so the functions stay stable while the list changes: hooks that
   depend on `toast` (useAdminCrud) would otherwise refetch on every toast, and a
   failing load would loop. */
const ToastContext = createContext(null)
const ToastListContext = createContext([])

function noop() {}
const NO_PROVIDER = { success: noop, error: noop, dismiss: noop }

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id))
  }, [])

  /** @param {{ label: string, onClick: () => void }} [action] button shown in the toast, e.g. Undo */
  const push = useCallback(
    (type, message, action) => {
      const id = crypto.randomUUID()
      setToasts((t) => [...t, { id, type, message, action }])
      window.setTimeout(() => dismiss(id), action ? 10000 : 4500)
    },
    [dismiss],
  )

  const api = useMemo(
    () => ({
      success: (message, action) => push('success', message, action),
      error: (message, action) => push('error', message, action),
      dismiss,
    }),
    [push, dismiss],
  )

  return (
    <ToastContext.Provider value={api}>
      <ToastListContext.Provider value={toasts}>{children}</ToastListContext.Provider>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext) ?? NO_PROVIDER
}

export function useToastList() {
  return useContext(ToastListContext)
}
