import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import './confirmDialog.css';

export interface ConfirmationOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

function ConfirmationView({ options, finish }: { options: ConfirmationOptions; finish: (approved: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); finish(false); }
      if (event.key === 'Tab') {
        const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.ta-confirm-modal button:not(:disabled)'));
        if (!buttons.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previouslyFocused?.focus(); };
  }, [finish]);
  return <div className="ta-confirm-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) finish(false); }}>
    <section className="ta-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="ta-confirm-title" aria-describedby="ta-confirm-description">
      <div className="ta-confirm-heading">
        <span className={`ta-confirm-symbol ${options.destructive ? 'ta-confirm-symbol-danger' : ''}`}><AlertTriangle size={21}/></span>
        <h2 id="ta-confirm-title">{options.title}</h2>
        <button type="button" className="ta-confirm-close" onClick={() => finish(false)} aria-label="Close dialog"><X size={18}/></button>
      </div>
      <p id="ta-confirm-description" className="ta-confirm-message">{options.message}</p>
      <div className="ta-confirm-actions">
        <button ref={cancelRef} type="button" className="ta-confirm-button ta-confirm-cancel" onClick={() => finish(false)}>{options.cancelText || 'Cancel'}</button>
        <button type="button" className={`ta-confirm-button ${options.destructive ? 'ta-confirm-danger' : 'ta-confirm-accept'}`} onClick={() => finish(true)}><CheckCircle2 size={16}/>{options.confirmText || 'Confirm'}</button>
      </div>
    </section>
  </div>;
}

/** Async reusable confirmation. Use `if (!(await confirmDialog(...))) return;` in async handlers.
 * Never call window.confirm: synchronous browser dialogs cannot be styled. */
export function confirmDialog(options: ConfirmationOptions): Promise<boolean> {
  return new Promise<boolean>(resolve => {
    const mount = document.createElement('div');
    mount.dataset.taConfirmRoot = 'true';
    document.body.appendChild(mount);
    const root = createRoot(mount);
    let settled = false;
    const finish = (approved: boolean) => {
      if (settled) return;
      settled = true;
      root.unmount();
      mount.remove();
      resolve(approved);
    };
    root.render(<ConfirmationView options={options} finish={finish}/>);
  });
}
