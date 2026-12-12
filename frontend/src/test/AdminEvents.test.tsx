import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { AdminEventsPage } from '../pages/AdminEventsPage';

const futureIso = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();

const adminEvent = {
  id: 'evt-admin-1',
  eventCode: 'EVT-ADMIN-01',
  name: 'Annual Tech Summit',
  venue: 'Grand Hall',
  category: 'Technology',
  dateTime: futureIso,
  ticketPrice: 2500,
  availableSeats: 100,
  createdAt: futureIso,
  updatedAt: futureIso
};

function renderAdminApp(
  role: 'ADMIN' | 'USER' | null = 'ADMIN',
  initialRoute = '/admin/events'
) {
  if (role) {
    localStorage.setItem('auth_token', `${role.toLowerCase()}-jwt`);
    localStorage.setItem(
      'auth_user',
      JSON.stringify({
        id: `${role.toLowerCase()}-1`,
        name: role === 'ADMIN' ? 'Admin User' : 'Regular User',
        email: `${role.toLowerCase()}@example.com`,
        role
      })
    );
  }

  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <Navbar />
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route path="/events" element={<div>Public Events Page</div>} />
          <Route
            path="/admin/events"
            element={
              <ProtectedRoute requiredRole="ADMIN">
                <AdminEventsPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Admin Event Management UI (AdminEventsPage)', () => {
  it('allows ADMIN access and shows Admin Events nav link only to ADMIN', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ events: [adminEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    renderAdminApp('ADMIN');
    expect(screen.getByRole('link', { name: /admin events/i })).toBeInTheDocument();
    expect(await screen.findByText('Annual Tech Summit')).toBeInTheDocument();
  });

  it('hides Admin Events nav link and redirects USER away from /admin/events', () => {
    renderAdminApp('USER');
    expect(screen.queryByRole('link', { name: /admin events/i })).not.toBeInTheDocument();
    expect(screen.getByText('Public Events Page')).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /admin/events to /login', () => {
    renderAdminApp(null);
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('shows loading state, empty state, and API error state', async () => {
    let resolveFetch!: (value: Response) => void;
    const pendingPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingPromise);

    renderAdminApp('ADMIN');
    expect(screen.getByText(/loading events/i)).toBeInTheDocument();

    resolveFetch(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to load admin events' }
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    );
    renderAdminApp('ADMIN');
    expect(await screen.findByRole('alert')).toHaveTextContent(/failed to load admin events/i);
  });

  it('validates create-event form, submits POST /api/events, updates list, and displays backend errors', async () => {
    const user = userEvent.setup();
    const createdEvent = {
      ...adminEvent,
      id: 'evt-created-2',
      eventCode: 'EVT-NEW-02',
      name: 'Cloud Workshop',
      availableSeats: 60
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: createdEvent }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'CONFLICT', message: 'Resource already exists' }
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderAdminApp('ADMIN');
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create event/i }));
    await user.click(screen.getByRole('button', { name: /save event/i }));
    expect(screen.getByText(/event code is required/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText(/event code/i), 'EVT-NEW-02');
    await user.type(screen.getByLabelText(/event name/i), 'Cloud Workshop');
    await user.type(screen.getByLabelText(/venue/i), 'Tech Hub');
    await user.type(screen.getByLabelText(/category/i), 'Technology');
    await user.type(screen.getByLabelText(/date & time/i), '2027-06-15T18:00');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '25');
    await user.clear(screen.getByLabelText(/available seats/i));
    await user.type(screen.getByLabelText(/available seats/i), '60');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByText('Cloud Workshop')).toBeInTheDocument();

    // Test backend error display on duplicate create
    await user.click(screen.getByRole('button', { name: /create event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'EVT-NEW-02');
    await user.type(screen.getByLabelText(/event name/i), 'Duplicate Event');
    await user.type(screen.getByLabelText(/venue/i), 'Tech Hub');
    await user.type(screen.getByLabelText(/category/i), 'Technology');
    await user.type(screen.getByLabelText(/date & time/i), '2027-06-15T18:00');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '25');
    await user.clear(screen.getByLabelText(/available seats/i));
    await user.type(screen.getByLabelText(/available seats/i), '60');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/resource already exists/i);
  });

  it('populates edit form, submits PUT /api/events/:id, refreshes list, and shows conflict errors', async () => {
    const user = userEvent.setup();
    const updatedEvent = { ...adminEvent, name: 'Updated Tech Summit' };

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [adminEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: updatedEvent }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'CONFLICT',
              message: 'Capacity cannot be reduced below already-booked seats'
            }
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderAdminApp('ADMIN');
    expect(await screen.findByText('Annual Tech Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    expect(nameInput).toHaveValue('Annual Tech Summit');

    await user.clear(nameInput);
    await user.type(nameInput, 'Updated Tech Summit');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByText('Updated Tech Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit/i }));
    await user.click(screen.getByRole('button', { name: /save event/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /capacity cannot be reduced below already-booked seats/i
    );
  });

  it('requires delete confirmation, deletes event on confirm, and shows booking-history conflict error', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [adminEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'CONFLICT',
              message: 'Cannot delete an event with existing booking history'
            }
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Event deleted successfully' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );

    renderAdminApp('ADMIN');
    expect(await screen.findByText('Annual Tech Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot delete an event with existing booking history/i
    );

    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));
    await waitFor(() => {
      expect(screen.queryByText('Annual Tech Summit')).not.toBeInTheDocument();
    });
  });

  it('validates add-seats positive integer, updates availability, and displays backend errors', async () => {
    const user = userEvent.setup();
    const expandedEvent = { ...adminEvent, availableSeats: 125 };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [adminEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: expandedEvent }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'VALIDATION_ERROR', message: 'Invalid request payload' }
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderAdminApp('ADMIN');
    expect(await screen.findByText('Annual Tech Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const seatsInput = screen.getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '0');
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));

    expect(screen.getByText(/at least 1/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await user.clear(seatsInput);
    await user.type(seatsInput, '25');
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));

    expect(await screen.findByText(/125/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    await user.clear(screen.getByLabelText(/seats to add/i));
    await user.type(screen.getByLabelText(/seats to add/i), '10');
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid request payload/i);
  });

  it('sends Authorization header & minor-unit payload, prevents duplicate submit, and resets form on reopen', async () => {
    const user = userEvent.setup();
    let resolveCreate!: (value: Response) => void;
    const createPromise = new Promise<Response>((resolve) => {
      resolveCreate = resolve;
    });

    const createdEvent = {
      ...adminEvent,
      id: 'evt-new-99',
      eventCode: 'EVT-99',
      name: 'Design Systems Live',
      ticketPrice: 4550,
      availableSeats: 80
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockReturnValueOnce(createPromise);

    renderAdminApp('ADMIN');
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'EVT-99');
    await user.type(screen.getByLabelText(/event name/i), 'Design Systems Live');
    await user.type(screen.getByLabelText(/venue/i), 'Design Hall');
    await user.type(screen.getByLabelText(/category/i), 'Design');
    await user.type(screen.getByLabelText(/date & time/i), '2027-07-01T19:00');
    await user.type(screen.getByLabelText(/ticket price/i), '45.50');
    await user.type(screen.getByLabelText(/available seats/i), '80');

    const saveBtn = screen.getByRole('button', { name: /save event/i });
    await user.click(saveBtn);
    expect(saveBtn).toBeDisabled();

    resolveCreate(
      new Response(JSON.stringify({ event: createdEvent }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    expect(await screen.findByText('Design Systems Live')).toBeInTheDocument();

    const [, createInit] = fetchSpy.mock.calls[1];
    expect(new Headers(createInit?.headers).get('Authorization')).toBe('Bearer admin-jwt');
    expect(JSON.parse(String(createInit?.body))).toMatchObject({
      eventCode: 'EVT-99',
      name: 'Design Systems Live',
      ticketPrice: 4550,
      availableSeats: 80
    });

    // Reopening Create Event should have a clean/reset form
    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(screen.getByLabelText(/event code/i)).toHaveValue('');
    expect(screen.getByLabelText(/event name/i)).toHaveValue('');
  });

  it('preserves unchanged fields when editing and handles network failure gracefully', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [adminEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    renderAdminApp('ADMIN');
    expect(await screen.findByText('Annual Tech Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit/i }));
    await user.clear(screen.getByLabelText(/venue/i));
    await user.type(screen.getByLabelText(/venue/i), 'New Convention Center');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to connect/i);
    const [, updateInit] = fetchSpy.mock.calls[1];
    expect(JSON.parse(String(updateInit?.body))).toMatchObject({
      eventCode: 'EVT-ADMIN-01',
      name: 'Annual Tech Summit',
      venue: 'New Convention Center',
      category: 'Technology',
      ticketPrice: 2500,
      availableSeats: 100
    });
  });
});
