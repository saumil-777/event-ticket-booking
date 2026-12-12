import { FormEvent, useState } from 'react';
import { ApiError } from '../api/client';
import { createEventApi, updateEventApi } from '../api/events.api';
import { EventItem } from '../types';

interface EventFormModalProps {
  initialEvent?: EventItem | null;
  onClose: () => void;
  onSaved: (event: EventItem, isEdit: boolean) => void;
}

function toDatetimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EventFormModal({
  initialEvent,
  onClose,
  onSaved
}: EventFormModalProps) {
  const isEdit = Boolean(initialEvent);

  const [eventCode, setEventCode] = useState(initialEvent?.eventCode ?? '');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? '');
  const [dateTime, setDateTime] = useState(
    initialEvent ? toDatetimeLocalValue(initialEvent.dateTime) : ''
  );
  const [ticketPrice, setTicketPrice] = useState(
    initialEvent ? (initialEvent.ticketPrice / 100).toString() : ''
  );
  const [availableSeats, setAvailableSeats] = useState(
    initialEvent ? String(initialEvent.availableSeats) : ''
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const errors: Record<string, string> = {};
    if (!eventCode.trim()) errors.eventCode = 'Event code is required';
    if (!name.trim()) errors.name = 'Event name is required';
    if (!venue.trim()) errors.venue = 'Venue is required';
    if (!category.trim()) errors.category = 'Category is required';

    const parsedDate = new Date(dateTime);
    if (!dateTime || Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
      errors.dateTime = 'Please enter a valid future date & time';
    }

    const parsedPrice = Number(ticketPrice);
    if (ticketPrice.trim() === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      errors.ticketPrice = 'Ticket price must be a valid non-negative amount';
    }

    const parsedSeats = Number(availableSeats);
    if (
      availableSeats.trim() === '' ||
      !Number.isInteger(parsedSeats) ||
      parsedSeats < 1
    ) {
      errors.availableSeats = 'Available seats must be an integer of at least 1';
    }

    setFieldErrors(errors);
    setApiError(null);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      eventCode: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category: category.trim(),
      dateTime: parsedDate.toISOString(),
      ticketPrice: Math.round(parsedPrice * 100),
      availableSeats: parsedSeats
    };

    setIsSubmitting(true);
    try {
      const response = isEdit && initialEvent
        ? await updateEventApi(initialEvent.id, payload)
        : await createEventApi(payload);
      onSaved(response.event, isEdit);
    } catch (error) {
      if (error instanceof ApiError) {
        setApiError(error.message);
      } else {
        setApiError('Unable to save event. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 max-w-lg w-full p-6 my-8">
        <h2 id="event-form-title" className="text-xl font-bold text-slate-900">
          {isEdit ? 'Edit Event' : 'Create Event'}
        </h2>

        {apiError && (
          <div
            role="alert"
            className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-code" className="block text-sm font-medium text-slate-700">
                Event Code
              </label>
              <input
                id="event-code"
                type="text"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              {fieldErrors.eventCode && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.eventCode}</p>
              )}
            </div>

            <div>
              <label htmlFor="event-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <input
                id="event-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.category}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="event-name" className="block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="event-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label htmlFor="event-venue" className="block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="event-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {fieldErrors.venue && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.venue}</p>
            )}
          </div>

          <div>
            <label htmlFor="event-datetime" className="block text-sm font-medium text-slate-700">
              Date &amp; Time
            </label>
            <input
              id="event-datetime"
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {fieldErrors.dateTime && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.dateTime}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-price" className="block text-sm font-medium text-slate-700">
                Ticket Price ($)
              </label>
              <input
                id="event-price"
                type="number"
                min={0}
                step="0.01"
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              {fieldErrors.ticketPrice && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.ticketPrice}</p>
              )}
            </div>

            <div>
              <label htmlFor="event-seats" className="block text-sm font-medium text-slate-700">
                Available Seats
              </label>
              <input
                id="event-seats"
                type="number"
                min={1}
                step={1}
                value={availableSeats}
                onChange={(e) => setAvailableSeats(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              {fieldErrors.availableSeats && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.availableSeats}</p>
              )}
            </div>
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
              {isSubmitting ? 'Saving...' : 'Save Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
