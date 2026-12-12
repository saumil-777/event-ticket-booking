import { apiRequest } from './client';
import {
  CreateEventPayload,
  EventItem,
  EventSearchFilters,
  UpdateEventPayload
} from '../types';

export function listEventsApi(): Promise<{ events: EventItem[] }> {
  return apiRequest<{ events: EventItem[] }>('/events');
}

export function searchEventsApi(
  filters: EventSearchFilters
): Promise<{ events: EventItem[] }> {
  const params = new URLSearchParams();

  if (filters.name) params.set('name', filters.name);
  if (filters.venue) params.set('venue', filters.venue);
  if (filters.category) params.set('category', filters.category);
  if (filters.startDate) params.set('startDate', filters.startDate);
  if (filters.endDate) params.set('endDate', filters.endDate);
  if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));

  const query = params.toString();
  return apiRequest<{ events: EventItem[] }>(
    query ? `/events/search?${query}` : '/events/search'
  );
}

export function createEventApi(
  payload: CreateEventPayload
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>('/events', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateEventApi(
  id: string,
  payload: UpdateEventPayload
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export function deleteEventApi(id: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/events/${id}`, {
    method: 'DELETE'
  });
}

export function addEventSeatsApi(
  id: string,
  seats: number
): Promise<{ event: EventItem }> {
  return apiRequest<{ event: EventItem }>(`/events/${id}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats })
  });
}
