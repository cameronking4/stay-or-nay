'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef, type PointerEvent, type ReactNode } from 'react';
import { useBackToClose } from '@/lib/use-back-to-close';
import { cn } from '@/lib/utils';
import { IconButton } from './tip';

type Props = {
  title: string;
  onClose: () => void;
  /** Icon buttons to the left of the close button. */
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** A small box in the middle on a laptop, instead of a full-height panel. */
  small?: boolean;
};

/** Slides up on a phone. You can throw it back down by its header. */
export function Sheet({ title, onClose, actions, children, footer, small }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; at: number; dy: number } | null>(null);
  useBackToClose(onClose);

  const down = (event: PointerEvent) => {
    const fromBottom = window.innerWidth < 760;
    if (!fromBottom || event.button || (event.target as HTMLElement).closest('button,a')) return;
    drag.current = { id: event.pointerId, y: event.clientY, at: event.timeStamp, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    const now = drag.current;
    if (!now || now.id !== event.pointerId || !box.current) return;
    now.dy = Math.max(0, event.clientY - now.y);
    box.current.style.transition = 'none';
    box.current.style.transform = `translateY(${now.dy}px)`;
  };
  const up = (event: PointerEvent) => {
    const now = drag.current;
    drag.current = null;
    if (!now || !box.current) return;
    const speed = now.dy / Math.max(1, event.timeStamp - now.at);
    if (event.type === 'pointerup' && (now.dy > 110 || (speed > 0.6 && now.dy > 30))) return onClose();
    box.current.style.transition = 'transform .25s var(--soft)';
    box.current.style.transform = '';
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          ref={box}
          className={cn('sheet', small && 'small')}
          aria-describedby={undefined}
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            box.current?.focus();
          }}
        >
          <header
            className="flex shrink-0 touch-none items-center gap-0.5 pt-3 pr-2.5 pb-1.5 pl-[18px]"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            <Dialog.Title className="min-w-0 flex-1 text-xl text-balance">{title}</Dialog.Title>
            {actions}
            <Dialog.Close asChild>
              <IconButton label="Close">
                <X size={20} />
              </IconButton>
            </Dialog.Close>
          </header>
          <div className="scroller px-[18px] pb-5">{children}</div>
          {footer && (
            <div className="flex shrink-0 items-center justify-center gap-2.5 border-t px-[18px] pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))]">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
