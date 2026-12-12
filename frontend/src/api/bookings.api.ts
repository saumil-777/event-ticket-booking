import { apiRequest } from './client';
import { BookingItem } from '../types';

export function bookEventApi(
  eventId: string,
  tickets: number
): Promise<{ booking: BookingItem }> {
  return apiRequest<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets })
  });
}

export function getMyBookingsApi(): Promise<{ bookings: BookingItem[] }> {
  return apiRequest<{ bookings: BookingItem[] }>('/bookings/me');
}

export function cancelBookingApi(
  bookingId: string
): Promise<{ booking: BookingItem }> {
  return apiRequest<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
    method: 'POST'
  });
}
