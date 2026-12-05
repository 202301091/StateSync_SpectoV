import { api } from "@/lib/api";

export async function sendOtpRequest(payload) {
  const { data } = await api.post("/auth/otp/send", payload);
  return data;
}

export async function verifyOtpRequest(payload) {
  const { data } = await api.post("/auth/otp/verify", payload);
  return data;
}

export async function loginWithOtpRequest(payload) {
  const { data } = await api.post("/auth/otp/login", payload);
  return data;
}

export async function signupRequest(payload) {
  const { data } = await api.post("/auth/signup", payload);
  return data;
}

export async function loginRequest(payload) {
  const { data } = await api.post("/auth/login", payload);
  return data;
}

export async function logoutRequest() {
  const { data } = await api.post("/auth/logout");
  return data;
}

export async function getCurrentUserRequest() {
  const { data } = await api.get("/auth/me");
  return data;
}
