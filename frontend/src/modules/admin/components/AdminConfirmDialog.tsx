import React from 'react';
import { Button } from '../../../components/ui/Button';

type AdminConfirmDialogProps = {
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export const AdminConfirmDialog: React.FC<AdminConfirmDialogProps> = ({ title, description, confirmLabel, busy = false, onConfirm, onCancel }) => (
  <div className="fixed inset-0 z-50 grid place-items-center bg-carbon/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <section role="alertdialog" aria-modal="true" aria-labelledby="admin-confirm-title" aria-describedby="admin-confirm-description" className="w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-2xl">
      <h2 id="admin-confirm-title" className="text-lg font-bold text-ink">{title}</h2>
      <p id="admin-confirm-description" className="mt-2 text-sm leading-6 text-muted">{description}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" disabled={busy} onClick={onCancel}>Cancelar</Button>
        <Button variant="danger" isLoading={busy} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </section>
  </div>
);
