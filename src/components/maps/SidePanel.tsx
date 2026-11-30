import { useEffect, useId, useRef, type ReactNode } from 'react';

interface SidePanelProps {
  /** Changes when the panel shows different content; focus moves to the title again. */
  panelKey: string;
  tone: 'recorded' | 'ai' | 'strategy';
  eyebrow: ReactNode;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Detail panel beside the constellation on wide screens; a bottom sheet on phones.
 * It is not modal: the constellation stays visible and usable.
 */
export default function SidePanel({ panelKey, tone, eyebrow, title, subtitle, onClose, children }: SidePanelProps) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const dragStart = useRef<number | null>(null);
  const sheetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, [panelKey]);

  // Swipe down on the handle to close the bottom sheet.
  const onPointerDown = (e: React.PointerEvent) => {
    dragStart.current = e.clientY;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (dragStart.current === null || !sheetRef.current) return;
    const dy = Math.max(0, e.clientY - dragStart.current);
    sheetRef.current.style.transform = `translateY(${dy}px)`;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (dragStart.current === null) return;
    const dy = e.clientY - dragStart.current;
    dragStart.current = null;
    if (sheetRef.current) sheetRef.current.style.transform = '';
    if (dy > 80) onClose();
  };

  return (
    <section
      ref={sheetRef}
      className="bw-panel"
      data-tone={tone}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
    >
      <div
        className="bw-panel__handle"
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
      <div className="bw-panel__top">
        <div className="bw-panel__eyebrow">{eyebrow}</div>
        <button type="button" className="bw-panel__close" onClick={onClose} aria-label="Close panel">×</button>
      </div>
      <h3 id={titleId} ref={titleRef} tabIndex={-1} className="bw-panel__title bw-quicksand">{title}</h3>
      {subtitle && <div className="bw-panel__subtitle">{subtitle}</div>}
      <div className="bw-panel__body">{children}</div>
    </section>
  );
}
