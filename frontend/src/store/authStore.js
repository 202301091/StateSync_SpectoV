import { create } from "zustand";
import {
  getCurrentUserRequest,
  logoutRequest,
} from "@/features/auth/auth.api";

export const useAuthStore = create((set, get) => ({
  user: null,
  hasCheckedAuth: false,
  isCheckingAuth: false,

  setUser: (user) =>
    set({
      user,
      hasCheckedAuth: true,
      isCheckingAuth: false,
    }),

  clearUser: () =>
    set({
      user: null,
      hasCheckedAuth: true,
      isCheckingAuth: false,
    }),

  fetchCurrentUser: async (force = false) => {
    const { hasCheckedAuth, isCheckingAuth } = get();
    if ((hasCheckedAuth && !force) || isCheckingAuth) {
      return get().user;
    }

    set({ isCheckingAuth: true });
    try {
      const response = await getCurrentUserRequest();
      set({
        user: response.user,
        hasCheckedAuth: true,
        isCheckingAuth: false,
      });
      return response.user;
    } catch {
      set({
        user: null,
        hasCheckedAuth: true,
        isCheckingAuth: false,
      });
      return null;
    }
  },

  logout: async () => {
    try {
      await logoutRequest();
    } finally {
      set({
        user: null,
        hasCheckedAuth: true,
        isCheckingAuth: false,
      });
    }
  },
}));
