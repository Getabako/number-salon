import { getAccessToken } from './liff';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const getHeaders = (): HeadersInit => {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  const token = getAccessToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
};

const handleResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  return response.json();
};

export const api = {
  get: async <T>(endpoint: string): Promise<T> => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse<T>(response);
  },

  post: async <T>(endpoint: string, data?: unknown): Promise<T> => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: getHeaders(),
      body: data ? JSON.stringify(data) : undefined,
    });
    return handleResponse<T>(response);
  },

  delete: async <T>(endpoint: string): Promise<T> => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse<T>(response);
  },
};

// Types
export interface User {
  id: string;
  lineUserId: string;
  displayName: string;
  pictureUrl?: string;
}

export interface Menu {
  id: string;
  category: string;
  name: string;
  price: number;
  duration: number;
  description?: string;
  imageUrl?: string;
  isPopular: boolean;
  sortOrder: number;
}

export interface Staff {
  id: string;
  name: string;
  role: string;
  bio?: string;
  imageUrl?: string;
}

export interface TimeSlot {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  available: boolean;
  maxCapacity: number;
  currentBookings: number;
}

export interface Booking {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  status: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
  menuName?: string;
  menuPrice?: number;
  staffName?: string;
  notes?: string;
  createdAt: string;
}

// API functions
export const userApi = {
  getMe: () => api.get<User>('/users/me'),
};

export const menuApi = {
  getAll: () => api.get<Menu[]>('/menus'),
};

export const staffApi = {
  getAll: () => api.get<Staff[]>('/staff'),
};

export const slotApi = {
  getByDate: (date: string, duration?: number) => {
    const params = new URLSearchParams({ date });
    if (duration) params.append('duration', String(duration));
    return api.get<TimeSlot[]>(`/slots?${params}`);
  },
};

export const bookingApi = {
  getAll: () => api.get<Booking[]>('/bookings'),
  create: (data: { timeSlotId: string; date: string; menuId?: string; staffId?: string; notes?: string }) =>
    api.post<Booking>('/bookings', data),
  cancel: (id: string) => api.delete<void>(`/bookings/${id}`),
};

// Admin types
export interface AdminBooking {
  id: string;
  userId: string;
  date: string;
  startTime: string;
  endTime: string;
  menuName: string | null;
  menuPrice: number | null;
  staffName: string | null;
  userDisplayName: string | null;
  status: string;
  notes: string | null;
  calendarEventId: string | null;
  createdAt: string;
}

export interface CalendarStatus {
  calendarId: boolean;
  serviceAccount: boolean;
  connected: boolean;
  calendarName?: string;
  error?: string;
}

// Admin API (PIN認証ヘッダーを外部から渡す)
export const adminApi = {
  getBookings: async (
    params: { from?: string; to?: string; status?: string },
    headers: Record<string, string>,
  ): Promise<AdminBooking[]> => {
    const qs = new URLSearchParams();
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    if (params.status) qs.set('status', params.status);

    const response = await fetch(`${API_BASE_URL}/admin/bookings?${qs}`, {
      headers: { 'Content-Type': 'application/json', ...headers },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  },

  getCalendarStatus: async (headers: Record<string, string>): Promise<CalendarStatus> => {
    const response = await fetch(`${API_BASE_URL}/admin/calendar-check`, {
      headers: { 'Content-Type': 'application/json', ...headers },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  },
};
