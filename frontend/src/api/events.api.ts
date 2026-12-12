import { apiRequest } from './client';
import { EventItem, EventSearchFilters } from '../types';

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
