import { useEffect, useRef, useState } from "react";
import { InlineLoading } from "./PageStates";

export default function ConfirmDialog({ open, title, description, confirmLabel = "Confirm", error = "", onCancel, onConfirm }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);
  const cancelActionRef = useRef(onCancel);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  cancelActionRef.current = onCancel;

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    setBusy(false);
    cancelRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !busyRef.current) {
        event.preventDefault();
        cancelActionRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;
      const buttons = dialogRef.current?.querySelectorAll("button:not(:disabled)");
      if (!buttons?.length) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
      else document.getElementById("main-content")?.focus();
    };
  }, [open]);

  if (!open) return null;

  const confirm = async () => {
    busyRef.current = true;
    setBusy(true);
    try {
      const result = await onConfirm();
      if (result !== false) onCancel();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="confirm-backdrop">
      <section
        ref={dialogRef}
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        aria-busy={busy}
      >
        <h2 id="confirm-dialog-title">{title}</h2>
        <p id="confirm-dialog-description">{description}</p>
        {error && <p className="dialog-error" role="alert">{error}</p>}
        <div className="confirm-dialog-actions">
          <button ref={cancelRef} className="button button-quiet" type="button" disabled={busy} onClick={onCancel}>Keep it</button>
          <button ref={confirmRef} className="button button-danger" type="button" disabled={busy} onClick={confirm}>
            {busy ? <InlineLoading label="Working..." /> : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}