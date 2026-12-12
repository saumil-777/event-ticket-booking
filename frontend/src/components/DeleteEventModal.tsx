import { EventItem } from '../types';

interface DeleteEventModalProps {
  event: EventItem;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteEventModal({
  event,
  isSubmitting,
  onCancel,
  onConfirm
}: DeleteEventModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-event-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 max-w-md w-full p-6">
        <h2 id="delete-event-title" className="text-xl font-bold text-slate-900">
          Delete Event
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-slate-900">{event.name}</span> ({event.eventCode})?
          This action cannot be undone.
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSubmitting ? 'Deleting...' : 'Confirm Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
