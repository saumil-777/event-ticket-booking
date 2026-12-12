import { FormEvent, useState } from 'react';
import { bookEventApi } from '../api/bookings.api';
import { ApiError } from '../api/client';
import { BookingItem, EventItem } from '../types';
import { formatCurrency } from '../utils/format';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: BookingItem) => void;
}

export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedTickets = Number(ticketsInput);
  const isValidPreview = Number.isInteger(parsedTickets) && parsedTickets >= 1;
  const previewTotal = isValidPreview ? event.ticketPrice * parsedTickets : 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const quantity = Number(ticketsInput);
    if (!ticketsInput.trim() || !Number.isInteger(quantity) || quantity < 1) {
      setValidationError('Ticket quantity must be a positive integer of at least 1');
      setApiError(null);
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsSubmitting(true);

    try {
      const { booking } = await bookEventApi(event.id, quantity);
      onBooked(booking);
    } catch (error) {
      if (error instanceof ApiError) {
        setApiError(error.message);
      } else {
        setApiError('Unable to complete booking. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-dialog-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 max-w-md w-full p-6">
        <h2 id="booking-dialog-title" className="text-xl font-bold text-slate-900">
          Book Tickets — {event.name}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {formatCurrency(event.ticketPrice)} per ticket · {event.availableSeats} seats available
        </p>

        {apiError && (
          <div
            role="alert"
            className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="booking-tickets" className="block text-sm font-medium text-slate-700">
              Ticket Quantity
            </label>
            <input
              id="booking-tickets"
              type="number"
              min={1}
              step={1}
              value={ticketsInput}
              onChange={(e) => setTicketsInput(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {validationError && (
              <p className="mt-1 text-xs text-red-600">{validationError}</p>
            )}
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-slate-600">Estimated Total</span>
            <span className="font-bold text-slate-900">{formatCurrency(previewTotal)}</span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
