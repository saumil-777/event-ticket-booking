import { BookingItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface BookingCardProps {
  booking: BookingItem;
  onRequestCancel: (booking: BookingItem) => void;
}

export function BookingCard({ booking, onRequestCancel }: BookingCardProps) {
  const isConfirmed = booking.status === 'CONFIRMED';
  const hasEventStarted = booking.event
    ? new Date(booking.event.dateTime).getTime() <= Date.now()
    : false;
  const canCancel = isConfirmed && !hasEventStarted;

  return (
    <article className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {booking.event ? (
            <>
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                {booking.event.category}
              </span>
              <h2 className="mt-2 text-lg font-semibold text-slate-900">
                {booking.event.name}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {booking.event.venue} · {formatDateTime(booking.event.dateTime)}
              </p>
            </>
          ) : (
            <h2 className="text-lg font-semibold text-slate-900">
              Booking {booking.id}
            </h2>
          )}
        </div>

        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
            isConfirmed
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-slate-100 text-slate-600 border border-slate-200'
          }`}
        >
          {booking.status}
        </span>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Tickets</dt>
          <dd className="font-medium text-slate-900">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Unit Price</dt>
          <dd className="font-medium text-slate-900">{formatCurrency(booking.unitPrice)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Total Paid</dt>
          <dd className="font-bold text-slate-900">{formatCurrency(booking.totalPrice)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Booked On</dt>
          <dd className="font-medium text-slate-900">{formatDateTime(booking.bookedAt)}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <p className="text-xs font-mono text-slate-500">Ref: {booking.id}</p>

        {canCancel && (
          <button
            type="button"
            onClick={() => onRequestCancel(booking)}
            className="rounded-lg border border-red-300 px-3.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
          >
            Cancel Booking
          </button>
        )}
      </div>
    </article>
  );
}
