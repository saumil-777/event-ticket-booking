import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { EventsPage } from '../pages/EventsPage';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents = [
  {
    id: 'evt-1',
    eventCode: 'EVT-ROCK-01',
    name: 'Indie Rock Night',
    venue: 'Mumbai Amphitheater',
    category: 'Music',
    dateTime: futureIso,
    ticketPrice: 1500,
    availableSeats: 50,
    createdAt: futureIso,
    updatedAt: futureIso
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-TECH-02',
    name: 'TypeScript Conf',
    venue: 'Bengaluru Tech Park',
    category: 'Technology',
    dateTime: futureIso,
    ticketPrice: 3000,
    availableSeats: 0,
    createdAt: futureIso,
    updatedAt: futureIso
  }
];

function renderEventsPage(options?: { authenticated?: boolean }) {
  if (options?.authenticated) {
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
  }

  return render(
    <MemoryRouter initialEntries={['/events']}>
      <AuthProvider>
        <Routes>
          <Route path="/events" element={<EventsPage />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Event Discovery & Ticket Booking (EventsPage)', () => {
  it('shows loading state and then renders upcoming events with name, venue, category, date, price, and seats', async () => {
    let resolveFetch!: (value: Response) => void;
    const pendingPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });

    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingPromise);

    renderEventsPage();

    expect(screen.getByText(/loading events/i)).toBeInTheDocument();

    resolveFetch(
      new Response(JSON.stringify({ events: sampleEvents }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByText(/Mumbai Amphitheater/i)).toBeInTheDocument();
    expect(screen.getByText('Music')).toBeInTheDocument();
    expect(screen.getByText('$15.00')).toBeInTheDocument();
    expect(screen.getByText(/50/)).toBeInTheDocument();
    expect(screen.getByText('TypeScript Conf')).toBeInTheDocument();
    expect(screen.getByText(/sold out/i)).toBeInTheDocument();
  });

  it('displays an API error message when loading events fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to load events' }
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    );

    renderEventsPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(/failed to load events/i);
  });

  it('searches by name, venue, category, date range, and price range and handles empty results', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: sampleEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );

    renderEventsPage();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search by name/i), 'Rock');
    await user.type(screen.getByLabelText(/venue/i), 'Mumbai');
    await user.type(screen.getByLabelText(/category/i), 'Music');
    await user.type(screen.getByLabelText(/from date/i), '2027-01-01');
    await user.type(screen.getByLabelText(/to date/i), '2027-12-31');
    await user.type(screen.getByLabelText(/min price/i), '10');
    await user.type(screen.getByLabelText(/max price/i), '20');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
    const searchUrl = String(fetchSpy.mock.calls[1][0]);
    expect(searchUrl).toContain('/events/search');
    expect(searchUrl).toContain('name=Rock');
    expect(searchUrl).toContain('venue=Mumbai');
    expect(searchUrl).toContain('category=Music');
    expect(searchUrl).toContain('minPrice=1000');
    expect(searchUrl).toContain('maxPrice=2000');

    expect(screen.queryByText('TypeScript Conf')).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText(/search by name/i));
    await user.type(screen.getByLabelText(/search by name/i), 'Nonexistent');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login when attempting to book', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    renderEventsPage({ authenticated: false });
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('validates positive integer ticket quantity, prevents duplicate submit, and confirms booking', async () => {
    const user = userEvent.setup();
    let resolveBook!: (value: Response) => void;
    const bookPromise = new Promise<Response>((resolve) => {
      resolveBook = resolve;
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockReturnValueOnce(bookPromise);

    renderEventsPage({ authenticated: true });
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    const qtyInput = screen.getByLabelText(/ticket quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '0');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(screen.getByText(/at least 1/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    const confirmBtn = screen.getByRole('button', { name: /confirm booking/i });
    await user.click(confirmBtn);

    expect(confirmBtn).toBeDisabled();

    resolveBook(
      new Response(
        JSON.stringify({
          booking: {
            id: 'bkg-1',
            userId: 'user-1',
            eventId: 'evt-1',
            tickets: 2,
            unitPrice: 1500,
            totalPrice: 3000,
            bookedAt: futureIso,
            status: 'CONFIRMED'
          }
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      )
    );

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/48/)).toBeInTheDocument();
  });

  it('displays insufficient-seat error clearly on 409 CONFLICT', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'CONFLICT', message: 'Insufficient available seats' }
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderEventsPage({ authenticated: true });
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    const qtyInput = screen.getByLabelText(/ticket quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '99');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/insufficient available seats/i);
  });

  it('disables booking for sold-out and past events', async () => {
    const pastEvent = {
      ...sampleEvents[0],
      id: 'evt-past',
      name: 'Past Event',
      dateTime: pastIso,
      availableSeats: 20
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ events: [sampleEvents[1], pastEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    renderEventsPage({ authenticated: true });
    expect(await screen.findByText('TypeScript Conf')).toBeInTheDocument();
    expect(screen.getByText('Past Event')).toBeInTheDocument();

    const buttons = screen.getAllByRole('button', { name: /sold out|event ended|book tickets/i });
    expect(buttons.length).toBe(2);
    for (const btn of buttons) {
      expect(btn).toBeDisabled();
    }
  });

  it('resets filters and reloads upcoming events when Clear Filters is clicked', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: sampleEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: sampleEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );

    renderEventsPage();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/search by name/i);
    await user.type(nameInput, 'Rock');
    await user.click(screen.getByRole('button', { name: /search/i }));
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    expect(nameInput).toHaveValue('');
    expect(await screen.findByText('TypeScript Conf')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it('sends Authorization header on booking and displays network error when booking fails', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    renderEventsPage({ authenticated: true });
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to connect/i);
    const [, init] = fetchSpy.mock.calls[1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer valid-user-jwt');
  });
});
