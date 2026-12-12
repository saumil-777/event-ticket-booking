import { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const isPast = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.availableSeats <= 0;
  const isUnavailable = isPast || isSoldOut;

  let buttonLabel = 'Book Tickets';
  if (isPast) {
    buttonLabel = 'Event Ended';
  } else if (isSoldOut) {
    buttonLabel = 'Sold Out';
  }

  return (
    <article className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-4 hover:border-indigo-200 transition-colors">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
            {event.category}
          </span>
          <span className="text-xs font-mono text-slate-500">{event.eventCode}</span>
        </div>

        <h2 className="mt-3 text-lg font-semibold text-slate-900">{event.name}</h2>

        <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
          <div>
            <dt className="sr-only">Venue</dt>
            <dd>Venue: {event.venue}</dd>
          </div>
          <div>
            <dt className="sr-only">Date</dt>
            <dd>Date: {formatDateTime(event.dateTime)}</dd>
          </div>
        </dl>
      </div>

      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
        <div>
          <p className="text-lg font-bold text-slate-900">{formatCurrency(event.ticketPrice)}</p>
          <p className="text-xs text-slate-600">
            {isSoldOut ? '0 seats left' : `${event.availableSeats} seats available`}
          </p>
        </div>

        <button
          type="button"
          disabled={isUnavailable}
          onClick={() => onBookClick(event)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
