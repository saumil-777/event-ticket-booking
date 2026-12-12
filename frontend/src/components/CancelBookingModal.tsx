import { BookingItem } from '../types';
import { formatCurrency } from '../utils/format';

interface CancelBookingModalProps {
  booking: BookingItem;
  isSubmitting: boolean;
  onKeep: () => void;
  onConfirm: () => void;
}

export function CancelBookingModal({
  booking,
  isSubmitting,
  onKeep,
  onConfirm
}: CancelBookingModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-booking-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 max-w-md w-full p-6">
        <h2 id="cancel-booking-title" className="text-xl font-bold text-slate-900">
          Cancel Booking
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Are you sure you want to cancel your reservation for{' '}
          <span className="font-semibold text-slate-900">
            {booking.event?.name ?? booking.id}
          </span>{' '}
          ({booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'},{' '}
          {formatCurrency(booking.totalPrice)})?
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onKeep}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Keep Booking
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
}
