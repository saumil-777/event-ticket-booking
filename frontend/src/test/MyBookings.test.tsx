import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { MyBookingsPage } from '../pages/MyBookingsPage';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
const bookedAtIso = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString();

const confirmedBooking = {
  id: 'bkg-101',
  userId: 'user-1',
  eventId: 'evt-1',
  tickets: 2,
  unitPrice: 1500,
  totalPrice: 3000,
  bookedAt: bookedAtIso,
  status: 'CONFIRMED',
  event: {
    id: 'evt-1',
    eventCode: 'EVT-ROCK-01',
    name: 'Indie Rock Night',
    venue: 'Mumbai Amphitheater',
    category: 'Music',
    dateTime: futureIso,
    ticketPrice: 1500,
    availableSeats: 48
  }
};

const cancelledBooking = {
  id: 'bkg-102',
  userId: 'user-1',
  eventId: 'evt-2',
  tickets: 1,
  unitPrice: 2500,
  totalPrice: 2500,
  bookedAt: bookedAtIso,
  status: 'CANCELLED',
  event: {
    id: 'evt-2',
    eventCode: 'EVT-TECH-02',
    name: 'TypeScript Conf',
    venue: 'Bengaluru Tech Park',
    category: 'Technology',
    dateTime: futureIso,
    ticketPrice: 2500,
    availableSeats: 100
  }
};

function renderMyBookingsPage() {
  localStorage.setItem('auth_token', 'valid-user-jwt');
  localStorage.setItem(
    'auth_user',
    JSON.stringify({
      id: 'user-1',
      name: 'Alice Booker',
      email: 'alice@example.com',
      role: 'USER'
    })
  );

  return render(
    <MemoryRouter>
      <AuthProvider>
        <MyBookingsPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('My Bookings & Cancellation (MyBookingsPage)', () => {
  it('shows loading state and renders bookings with event details, ticket quantity, total, reference, and statuses', async () => {
    let resolveFetch!: (value: Response) => void;
    const pendingPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingPromise);

    renderMyBookingsPage();
    expect(screen.getByText(/loading bookings/i)).toBeInTheDocument();

    resolveFetch(
      new Response(JSON.stringify({ bookings: [confirmedBooking, cancelledBooking] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByText(/Mumbai Amphitheater/i)).toBeInTheDocument();
    expect(screen.getByText('Music')).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText('$30.00')).toBeInTheDocument();
    expect(screen.getByText(/bkg-101/i)).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();

    expect(screen.getByText('TypeScript Conf')).toBeInTheDocument();
    expect(screen.getByText('CANCELLED')).toBeInTheDocument();

    // Only the confirmed future booking should have a Cancel Booking action
    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    const [, init] = fetchSpy.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer valid-user-jwt');
  });

  it('renders an empty state when the user has no bookings', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ bookings: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    renderMyBookingsPage();

    expect(await screen.findByText(/no bookings/i)).toBeInTheDocument();
  });

  it('displays an API error message when loading bookings fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to load bookings' }
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    );

    renderMyBookingsPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(/failed to load bookings/i);
  });

  it('requires confirmation, prevents duplicate cancel requests, and updates status to CANCELLED on success', async () => {
    const user = userEvent.setup();
    let resolveCancel!: (value: Response) => void;
    const cancelPromise = new Promise<Response>((resolve) => {
      resolveCancel = resolve;
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockReturnValueOnce(cancelPromise);

    renderMyBookingsPage();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    // Open confirmation and then dismiss with Keep Booking
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /keep booking/i }));
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Open confirmation again and confirm cancellation
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    const confirmBtn = screen.getByRole('button', { name: /confirm cancellation/i });
    await user.click(confirmBtn);

    expect(confirmBtn).toBeDisabled();

    resolveCancel(
      new Response(
        JSON.stringify({
          booking: {
            id: 'bkg-101',
            userId: 'user-1',
            eventId: 'evt-1',
            tickets: 2,
            unitPrice: 1500,
            totalPrice: 3000,
            bookedAt: bookedAtIso,
            status: 'CANCELLED'
          }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await waitFor(() => {
      expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('displays conflict errors for already-cancelled or event-started cancellations', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'CONFLICT',
              message: 'Cannot cancel booking after the event has started'
            }
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderMyBookingsPage();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot cancel booking after the event has started/i
    );
  });

  it('does not allow cancelling a confirmed booking for a past event', async () => {
    const pastConfirmedBooking = {
      ...confirmedBooking,
      id: 'bkg-past',
      event: {
        ...confirmedBooking.event,
        dateTime: pastIso
      }
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ bookings: [pastConfirmedBooking] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    renderMyBookingsPage();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('sends Authorization header on cancellation and displays 403 and 404 errors clearly', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'FORBIDDEN', message: 'You can only cancel your own bookings' }
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'NOT_FOUND', message: 'Booking not found' }
          }),
          { status: 404, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderMyBookingsPage();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /you can only cancel your own bookings/i
    );
    const [, cancelInit] = fetchSpy.mock.calls[1];
    expect(new Headers(cancelInit?.headers).get('Authorization')).toBe('Bearer valid-user-jwt');

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/booking not found/i);
  });
});
