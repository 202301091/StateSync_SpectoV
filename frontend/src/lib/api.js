import axios from "axios";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let onUnauthorized = null;
let onConnectivityChange = null;

/**
 * Register a callback invoked when a protected API request returns 401.
 */
export function registerUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

/**
 * Register a callback notified when API calls observe online/network-error state.
 */
export function registerConnectivityHandler(handler) {
  onConnectivityChange = handler;
}

const AUTH_PUBLIC_PATHS = ["/auth/login", "/auth/signup", "/auth/me", "/auth/logout"];

api.interceptors.response.use(
  (response) => {
    if (typeof onConnectivityChange === "function") {
      onConnectivityChange(true);
    }
    return response;
  },
  (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || "";
    const isAuthEndpoint = AUTH_PUBLIC_PATHS.some((path) =>
      requestUrl.includes(path)
    );

    if (!error?.response && error?.code !== "ERR_CANCELED") {
      if (typeof onConnectivityChange === "function") {
        onConnectivityChange(false);
      }
    } else if (error?.response && typeof onConnectivityChange === "function") {
      onConnectivityChange(true);
    }

    if (status === 401 && !isAuthEndpoint && typeof onUnauthorized === "function") {
      onUnauthorized();
    }

    return Promise.reject(error);
  }
);

/**
 * Extract a user-friendly error message from an Axios error or fallback.
 */
export function getApiErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}
