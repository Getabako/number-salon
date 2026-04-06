import { create } from 'zustand';
import { bookingApi, menuApi, type Booking, type Menu } from '../lib/api';

interface BookingState {
  bookings: Booking[];
  menus: Menu[];
  isLoading: boolean;
  error: string | null;

  // 予約フォームの状態
  selectedMenuId: string | null;
  selectedDate: string | null;
  selectedSlotId: string | null;

  fetchBookings: () => Promise<void>;
  fetchMenus: () => Promise<void>;
  cancelBooking: (id: string) => Promise<void>;

  setSelectedMenu: (id: string | null) => void;
  setSelectedDate: (date: string | null) => void;
  setSelectedSlot: (id: string | null) => void;
  resetSelection: () => void;
}

export const useBookingStore = create<BookingState>((set) => ({
  bookings: [],
  menus: [],
  isLoading: false,
  error: null,

  selectedMenuId: null,
  selectedDate: null,
  selectedSlotId: null,

  fetchBookings: async () => {
    set({ isLoading: true, error: null });
    try {
      const bookings = await bookingApi.getAll();
      set({ bookings, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch bookings',
        isLoading: false,
      });
    }
  },

  fetchMenus: async () => {
    try {
      const menus = await menuApi.getAll();
      set({ menus });
    } catch (error) {
      console.error('Failed to fetch menus:', error);
    }
  },

  cancelBooking: async (id) => {
    await bookingApi.cancel(id);
    set((state) => ({
      bookings: state.bookings.map((b) =>
        b.id === id ? { ...b, status: 'CANCELLED' as const } : b
      ),
    }));
  },

  setSelectedMenu: (id) => set({ selectedMenuId: id, selectedDate: null, selectedSlotId: null }),
  setSelectedDate: (date) => set({ selectedDate: date, selectedSlotId: null }),
  setSelectedSlot: (id) => set({ selectedSlotId: id }),

  resetSelection: () => set({
    selectedMenuId: null,
    selectedDate: null,
    selectedSlotId: null,
  }),
}));
