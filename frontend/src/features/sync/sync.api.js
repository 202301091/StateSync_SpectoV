import { api } from "@/lib/api";

export async function syncOperationsRequest(operations) {
  const { data } = await api.post("/sync/operations", { operations });
  return data;
}
