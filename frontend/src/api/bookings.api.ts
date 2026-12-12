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
