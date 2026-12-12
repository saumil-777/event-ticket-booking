import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { listEventsApi, searchEventsApi } from '../api/events.api';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { useAuth } from '../context/AuthContext';
import { BookingItem, EventItem, EventSearchFilters } from '../types';
import { formatCurrency } from '../utils/format';

export function EventsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [bookingConfirmation, setBookingConfirmation] = useState<string | null>(null);

  const loadUpcomingEvents = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await listEventsApi();
      setEvents(data.events);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load events.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcomingEvents();
  }, [loadUpcomingEvents]);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setBookingConfirmation(null);

    const filters: EventSearchFilters = {};
    if (name.trim()) filters.name = name.trim();
    if (venue.trim()) filters.venue = venue.trim();
    if (category.trim()) filters.category = category.trim();
    if (startDate) filters.startDate = new Date(`${startDate}T00:00:00.000Z`).toISOString();
    if (endDate) filters.endDate = new Date(`${endDate}T23:59:59.999Z`).toISOString();
    if (minPrice.trim() !== '') filters.minPrice = Math.round(Number(minPrice) * 100);
    if (maxPrice.trim() !== '') filters.maxPrice = Math.round(Number(maxPrice) * 100);

    setIsLoading(true);
    try {
      const hasFilters = Object.keys(filters).length > 0;
      const data = hasFilters ? await searchEventsApi(filters) : await listEventsApi();
      setEvents(data.events);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to search events.');
      }
    } finally {
      setIsLoading(false);
    }
  }

  function handleClearFilters() {
    setName('');
    setVenue('');
    setCategory('');
    setStartDate('');
    setEndDate('');
    setMinPrice('');
    setMaxPrice('');
    setBookingConfirmation(null);
    void loadUpcomingEvents();
  }

  function handleBookClick(event: EventItem) {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setBookingConfirmation(null);
    setSelectedEvent(event);
  }

  function handleBookingSuccess(booking: BookingItem) {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === booking.eventId
          ? { ...ev, availableSeats: Math.max(0, ev.availableSeats - booking.tickets) }
          : ev
      )
    );
    setSelectedEvent(null);
    setBookingConfirmation(
      `Booking confirmed! Reserved ${booking.tickets} ticket(s) for ${formatCurrency(booking.totalPrice)}.`
    );
  }

  return (
    <section className="py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Upcoming Events</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse and search upcoming events, then reserve your seats instantly.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="search-name" className="block text-xs font-medium text-slate-700">
              Search by name
            </label>
            <input
              id="search-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Event name..."
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="search-venue" className="block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="search-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="City or venue..."
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="search-category" className="block text-xs font-medium text-slate-700">
              Category
            </label>
            <input
              id="search-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Music, Tech..."
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="search-min-price" className="block text-xs font-medium text-slate-700">
                Min price ($)
              </label>
              <input
                id="search-min-price"
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="search-max-price" className="block text-xs font-medium text-slate-700">
                Max price ($)
              </label>
              <input
                id="search-max-price"
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="search-start-date" className="block text-xs font-medium text-slate-700">
              From date
            </label>
            <input
              id="search-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="search-end-date" className="block text-xs font-medium text-slate-700">
              To date
            </label>
            <input
              id="search-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            Search
          </button>
          <button
            type="button"
            onClick={handleClearFilters}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      </form>

      {bookingConfirmation && (
        <div
          role="status"
          className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800"
        >
          {bookingConfirmation}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-slate-600 py-8 text-center">Loading events...</p>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
          No events found matching your criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBookClick={handleBookClick} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBookingSuccess}
        />
      )}
    </section>
  );
}
