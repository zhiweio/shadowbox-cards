import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface SurfaceDialogProps {
  label: string;
  onDismiss: () => void;
  className?: string;
  children: ReactNode;
}

export function SurfaceDialog({ label, onDismiss, className = '', children }: SurfaceDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef(document.activeElement);
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => {
      node.close();
      queueMicrotask(() => {
        const target = opener.current;
        if (document.activeElement === document.body && target instanceof HTMLElement && target.isConnected) {
          target.focus({ preventScroll: true });
        }
      });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={'surface-dialog ' + className}
      aria-label={label}
      onCancel={event => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) onDismiss();
      }}
    >
      {children}
    </dialog>
  );
}
