import { create } from "zustand";
import {
  getCurrentUserRequest,
  logoutRequest,
} from "@/features/auth/auth.api";
import {
  clearOfflineUserSession,
  getOfflineUserSession,
  saveOfflineUserSession,
} from "@/features/localPersistence/localRepository";

export const useAuthStore = create((set, get) => ({
  user: null,
  isOfflineSession: false,
  hasCheckedAuth: false,
  isCheckingAuth: false,

  setUser: (user) => {
    if (user?.id) {
      saveOfflineUserSession(user);
    }
    set({
      user,
      isOfflineSession: false,
      hasCheckedAuth: true,
      isCheckingAuth: false,
    });
  },

  clearUser: () => {
    clearOfflineUserSession();
    set({
      user: null,
      isOfflineSession: false,
      hasCheckedAuth: true,
      isCheckingAuth: false,
    });
  },

  fetchCurrentUser: async (force = false) => {
    const { hasCheckedAuth, isCheckingAuth } = get();
    if ((hasCheckedAuth && !force) || isCheckingAuth) {
      return get().user;
    }

    set({ isCheckingAuth: true });
    try {
      const response = await getCurrentUserRequest();
      await saveOfflineUserSession(response.user);
      set({
        user: response.user,
        isOfflineSession: false,
        hasCheckedAuth: true,
        isCheckingAuth: false,
      });
      return response.user;
    } catch (error) {
      // Only fall back to cached user profile on network failure (no HTTP response),
      // never when the server explicitly returns 401/403.
      if (!error?.response) {
        const cachedUser = await getOfflineUserSession();
        if (cachedUser) {
          set({
            user: cachedUser,
            isOfflineSession: true,
            hasCheckedAuth: true,
            isCheckingAuth: false,
          });
          return cachedUser;
        }
      } else {
        await clearOfflineUserSession();
      }

      set({
        user: null,
        isOfflineSession: false,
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
      await clearOfflineUserSession();
      set({
        user: null,
        isOfflineSession: false,
        hasCheckedAuth: true,
        isCheckingAuth: false,
      });
    }
  },
}));
