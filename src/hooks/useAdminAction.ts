import { useState } from 'react'
import { useApp } from '../context/AppContext'

/**
 * Gates a mutating action (save/delete/approve) behind the parent PIN.
 * Opening a form is never gated — only the action queued via `requireAuth`
 * runs (immediately if already unlocked, or after a successful PIN entry).
 */
export function useAdminAction() {
  const { currentMember, parentUnlocked } = useApp()
  const [showPin, setShowPin] = useState(false)
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)

  const isParent = currentMember?.role === 'parent'
  const canManage = isParent && parentUnlocked

  function requireAuth(action: () => void) {
    if (canManage) {
      action()
    } else {
      setPendingAction(() => action)
      setShowPin(true)
    }
  }

  function handlePinSuccess() {
    setShowPin(false)
    pendingAction?.()
    setPendingAction(null)
  }

  function handlePinClose() {
    setShowPin(false)
    setPendingAction(null)
  }

  return { isParent, canManage, showPin, requireAuth, handlePinSuccess, handlePinClose }
}
