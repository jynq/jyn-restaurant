import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";

interface Props {
  labelledBy: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({ labelledBy, className = "", onClose, children }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current!;
    if (!dialog.open) dialog.showModal();
  }, []);

  const isOutside = (event: PointerEvent) => {
    const bounds = dialogRef.current!.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
  };
  return (
    <dialog
      ref={dialogRef}
      className={`sheet ${className}`}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onPointerDown={(event) => (pressedOutside.current = isOutside(event))}
      onPointerUp={(event) => pressedOutside.current && isOutside(event) && dialogRef.current!.close()}
    >
      {children}
    </dialog>
  );
}
