"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

type Options = { title?: string; confirmLabel?: string; cancelLabel?: string; tone?: "danger" | "primary" };
type Pending = Options & { message: string; resolve: (value: boolean) => void };

const EXIT_MS = 220;

function ConfirmDialog({ pending, onResult }: { pending: Pending; onResult: (value: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const settled = useRef(false);
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const tone = pending.tone ?? "primary";

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal(); // native modal: focus trap, Escape, inert background, top layer
    void dialog.offsetWidth; // commit the closed styles first so the open state transitions
    setOpen(true);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, []);

  function close(value: boolean) {
    if (settled.current) return;
    settled.current = true;
    setOpen(false);
    window.setTimeout(() => { ref.current?.close(); onResult(value); }, EXIT_MS);
  }

  return (
    <dialog
      ref={ref}
      className="modal"
      data-state={open ? "open" : "closed"}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); close(false); }}
      onClick={(event) => { if (event.target === event.currentTarget) close(false); }}
    >
      <div className="modal-body">
        <h2 id={titleId}>{pending.title ?? "Are you sure?"}</h2>
        <p>{pending.message}</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" type="button" autoFocus={tone === "danger"} onClick={() => close(false)}>{pending.cancelLabel ?? "Cancel"}</button>
          <button className={`btn ${tone === "danger" ? "btn-danger" : "btn-primary"}`} type="button" autoFocus={tone !== "danger"} onClick={() => close(true)}>{pending.confirmLabel ?? "Confirm"}</button>
        </div>
      </div>
    </dialog>
  );
}

/** Promise-based replacement for window.confirm(): `if (!(await confirm("…"))) return;` and render `{dialog}` once. */
export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null);
  const confirm = useCallback(
    (message: string, options: Options = {}) => new Promise<boolean>((resolve) => setPending({ message, ...options, resolve })),
    [],
  );
  const dialog = pending ? <ConfirmDialog pending={pending} onResult={(value) => { pending.resolve(value); setPending(null); }} /> : null;
  return { confirm, dialog };
}
