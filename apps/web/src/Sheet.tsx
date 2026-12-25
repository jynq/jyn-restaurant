import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";

interface Props {
  labelledBy: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}

/** Panel wysuwany z dołu. Natywny <dialog> sam pilnuje fokusu, Esc i gestu „wstecz”. */
export function Sheet({ labelledBy, className = "", onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);

  // Safari nie zna `closedby="any"`, więc dotknięcie tła obsługujemy sami.
  const outside = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  return (
    <dialog
      ref={ref}
      className={`sheet ${className}`}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onPointerDown={(e) => (pressedOutside.current = outside(e))}
      onPointerUp={(e) => pressedOutside.current && outside(e) && ref.current!.close()}
    >
      {children}
    </dialog>
  );
}
