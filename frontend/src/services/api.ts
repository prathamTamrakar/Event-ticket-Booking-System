import axios from 'axios';
import type { AuthResponse, Booking, BookingWithEvent, EventItem } from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4001/api';
export const TOKEN_STORAGE_KEY = 'eventora_token';
export const USER_STORAGE_KEY = 'eventora_user';
export const UNAUTHORIZED_EVENT = 'eventora:unauthorized';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !error.config?.url?.startsWith('/auth/')
    ) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  },
);

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data;
  },
};

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface EventFormPayload {
  eventCode: string;
  name: string;
  description?: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export const eventsApi = {
  async list(includePast = false): Promise<EventItem[]> {
    const { data } = await apiClient.get<{ events: EventItem[] }>('/events', {
      params: includePast ? { includePast: 'true' } : undefined,
    });
    return data.events;
  },

  async search(params: EventSearchParams): Promise<EventItem[]> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
    );
    const { data } = await apiClient.get<{ events: EventItem[] }>('/events/search', {
      params: cleanParams,
    });
    return data.events;
  },

  async create(payload: EventFormPayload): Promise<EventItem> {
    const { data } = await apiClient.post<{ event: EventItem }>('/events', payload);
    return data.event;
  },

  async update(id: string, payload: EventFormPayload): Promise<EventItem> {
    const { data } = await apiClient.put<{ event: EventItem }>(`/events/${id}`, payload);
    return data.event;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/events/${id}`);
  },

  async addSeats(id: string, seats: number): Promise<EventItem> {
    const { data } = await apiClient.post<{ event: EventItem }>(`/events/${id}/add-seats`, {
      seats,
    });
    return data.event;
  },
};

export const bookingsApi = {
  async book(eventId: string, tickets: number): Promise<Booking> {
    const { data } = await apiClient.post<{ booking: Booking }>(`/events/${eventId}/book`, {
      tickets,
    });
    return data.booking;
  },

  async getMyBookings(): Promise<BookingWithEvent[]> {
    const { data } = await apiClient.get<{ bookings: BookingWithEvent[] }>('/bookings/me');
    return data.bookings;
  },

  async cancel(bookingId: string): Promise<Booking> {
    const { data } = await apiClient.post<{ booking: Booking }>(`/bookings/${bookingId}/cancel`);
    return data.booking;
  },
};
