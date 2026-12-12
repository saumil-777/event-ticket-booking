import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { deleteEventApi, listEventsApi } from '../api/events.api';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { DeleteEventModal } from '../components/DeleteEventModal';
import { EventFormModal } from '../components/EventFormModal';
import { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

export function AdminEventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [addSeatsEvent, setAddSeatsEvent] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await listEventsApi();
      setEvents(Array.isArray(data?.events) ? data.events : []);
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
    void loadEvents();
  }, [loadEvents]);

  function handleSaved(saved: EventItem, isEdit: boolean) {
    if (isEdit) {
      setEvents((prev) => prev.map((ev) => (ev.id === saved.id ? saved : ev)));
      setStatusMessage(`Updated "${saved.name}".`);
    } else {
      setEvents((prev) => [...prev, saved]);
      setStatusMessage(`Created "${saved.name}".`);
    }
    setIsFormOpen(false);
    setEditingEvent(null);
  }

  async function handleConfirmDelete() {
    if (!deletingEvent || isDeleting) return;

    setIsDeleting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      await deleteEventApi(deletingEvent.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== deletingEvent.id));
      setStatusMessage(`Deleted "${deletingEvent.name}".`);
      setDeletingEvent(null);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Failed to delete event. Please try again.');
      }
      setDeletingEvent(null);
    } finally {
      setIsDeleting(false);
    }
  }

  function handleSeatsAdded(updated: EventItem) {
    setEvents((prev) => prev.map((ev) => (ev.id === updated.id ? updated : ev)));
    setStatusMessage(`Updated seats for "${updated.name}".`);
    setAddSeatsEvent(null);
  }

  return (
    <section className="py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Admin Event Management</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, expand capacity, or remove upcoming events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMessage(null);
            setStatusMessage(null);
            setEditingEvent(null);
            setIsFormOpen(true);
          }}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          Create Event
        </button>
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
        <p className="text-sm text-slate-600 py-8 text-center">Loading events...</p>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
          No upcoming events found. Click Create Event to add one.
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((event) => (
            <article
              key={event.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    {event.category}
                  </span>
                  <span className="text-xs font-mono text-slate-500">{event.eventCode}</span>
                </div>
                <h2 className="text-lg font-semibold text-slate-900">{event.name}</h2>
                <p className="text-sm text-slate-600">
                  {event.venue} · {formatDateTime(event.dateTime)}
                </p>
                <p className="text-sm text-slate-700 font-medium">
                  {formatCurrency(event.ticketPrice)} · {event.availableSeats} seats available
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setStatusMessage(null);
                    setAddSeatsEvent(event);
                  }}
                  className="rounded-lg border border-indigo-300 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                >
                  Add Seats
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setStatusMessage(null);
                    setEditingEvent(event);
                    setIsFormOpen(true);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setStatusMessage(null);
                    setDeletingEvent(event);
                  }}
                  className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {isFormOpen && (
        <EventFormModal
          initialEvent={editingEvent}
          onClose={() => {
            setIsFormOpen(false);
            setEditingEvent(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {deletingEvent && (
        <DeleteEventModal
          event={deletingEvent}
          isSubmitting={isDeleting}
          onCancel={() => setDeletingEvent(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      {addSeatsEvent && (
        <AddSeatsModal
          event={addSeatsEvent}
          onClose={() => setAddSeatsEvent(null)}
          onUpdated={handleSeatsAdded}
        />
      )}
    </section>
  );
}
