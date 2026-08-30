import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import FormField from './FormField.jsx';

export default function ReasonModal({
  open,
  onClose,
  title,
  description,
  label = 'Reason',
  placeholder = 'Explain the reason...',
  confirmLabel = 'Confirm',
  required = true,
  danger = false,
  loading = false,
  onConfirm
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const submit = (event) => {
    event.preventDefault();
    if (required && !reason.trim()) {
      setError(`${label} is required.`);
      return;
    }
    onConfirm(reason.trim());
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <form onSubmit={submit}>
        {description && <p className="mb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>}
        <FormField label={label} htmlFor="reason-input" error={error} required={required}>
          <textarea
            id="reason-input"
            rows="3"
            maxLength={500}
            className="form-control"
            placeholder={placeholder}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
