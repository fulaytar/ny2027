import { useEffect, useRef } from 'react';
/** Віконце: фокус усередину, закриття клавішею Esc або дотиком поза ним */
export function usePop(onClose: () => void) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null; box.current?.querySelector<HTMLElement>('[aria-current],[aria-pressed=true],button,input')?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { onClose(); was?.focus(); } }, out = (e: PointerEvent) => { const el = e.target as HTMLElement; if (!box.current?.contains(el) && !el.closest('[data-pop]')) onClose(); };
    addEventListener('keydown', key); addEventListener('pointerdown', out); return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', out); };
  }, [onClose]);
  return box;
}
