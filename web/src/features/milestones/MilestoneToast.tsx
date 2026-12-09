import { useEffect } from 'react'
import { X } from 'lucide-react'
import { useMilestoneStore } from './useMilestoneStore'
import { MilestoneIcon } from './MilestoneIcon'
import './MilestoneToast.css'

export function MilestoneToast() {
  const toast = useMilestoneStore((s) => s.toastQueue[0])
  const dismiss = useMilestoneStore((s) => s.dismissToast)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(dismiss, 5000)
    return () => clearTimeout(timer)
  }, [toast, dismiss])

  if (!toast) return null

  return (
    <div className="milestone-toast" role="status">
      <div className="milestone-toast-icon">
        <MilestoneIcon name={toast.icon} size={24} />
      </div>
      <div className="milestone-toast-body">
        <div className="milestone-toast-title">Milestone: {toast.name}</div>
        <div className="milestone-toast-desc">{toast.description}</div>
      </div>
      <button className="milestone-toast-close" onClick={dismiss} aria-label="Dismiss milestone">
        <X size={18} />
      </button>
    </div>
  )
}
