import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  onClose: () => void
  ariaLabel?: string
  /** Tailwind max-width class for the dialog card. Defaults to 'max-w-3xl'. */
  widthClass?: string
  children: ReactNode
}

/**
 * Accessible centered modal dialog.
 * - ESC or backdrop click closes
 * - locks body scroll while open, restores on close
 * - moves focus to the dialog on open
 * Glass card themed via index.css variables.
 */
export function Modal({ onClose, ariaLabel, widthClass = 'max-w-3xl', children }: Props) {
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    cardRef.current?.focus()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  // 스크림: 예전엔 slate-950(rgba(2,6,23,…)) + blur(4px)였다. 파란 스크림은 중성
  // 섀시와 어긋났고, blur는 이 언어에서 유일하게 남아 있던 글래스모피즘이었다.
  // 모달은 명도와 그림자로 떠 있지, 흐림으로 뜨지 않는다.
  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto no-print"
      style={{ background: 'var(--scrim)' }}
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={cardRef}
        className={`panel-raised w-full ${widthClass} my-auto max-h-[90vh] overflow-y-auto outline-none`}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}
