import { useEffect, useRef, type ReactNode } from "react";
export default function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDialogElement>(null),
    closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const d = root.current!;
    d.showModal();
    const cancel = (e: Event) => {
      e.preventDefault();
      closeRef.current();
    };
    d.addEventListener("cancel", cancel);
    return () => {
      d.removeEventListener("cancel", cancel);
      d.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog ref={root} className="modal" aria-labelledby="dialog-title">
      <div className="section-head">
        <h2 id="dialog-title">{title}</h2>
        <button onClick={close} type="button" aria-label="Fechar janela">
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
