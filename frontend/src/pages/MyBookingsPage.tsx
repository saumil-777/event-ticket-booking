import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBookingApi, getMyBookingsApi } from '../api/bookings.api';
import { ApiError } from '../api/client';
import { BookingCard } from '../components/BookingCard';
import { CancelBookingModal } from '../components/CancelBookingModal';
import { BookingItem } from '../types';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await getMyBookingsApi();
      setBookings(data.bookings);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to load bookings.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleConfirmCancel() {
    if (!bookingToCancel || isCancelling) return;

    setIsCancelling(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const { booking: updated } = await cancelBookingApi(bookingToCancel.id);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? { ...item, status: updated.status }
            : item
        )
      );
      setStatusMessage('Booking cancelled successfully.');
      setBookingToCancel(null);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to cancel booking. Please try again.');
      }
      setBookingToCancel(null);
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <section className="py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-600">
          View your ticket reservations and manage upcoming cancellations.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800"
        >
          {statusMessage}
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
        <p className="text-sm text-slate-600 py-8 text-center">Loading bookings...</p>
      ) : bookings.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
          <p className="text-sm text-slate-600">You have no bookings yet.</p>
          <Link
            to="/events"
            className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              onRequestCancel={(target) => {
                setErrorMessage(null);
                setStatusMessage(null);
                setBookingToCancel(target);
              }}
            />
          ))}
        </div>
      )}

      {bookingToCancel && (
        <CancelBookingModal
          booking={bookingToCancel}
          isSubmitting={isCancelling}
          onKeep={() => setBookingToCancel(null)}
          onConfirm={handleConfirmCancel}
        />
      )}
    </section>
  );
}
