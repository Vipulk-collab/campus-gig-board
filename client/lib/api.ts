import { getToken, removeToken } from "./auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export type ApiResponse<T> = {
  success: boolean;
  data: T;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = getToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && token) {
    removeToken();
    window.dispatchEvent(new Event("campus-gig-auth-invalid"));
  }

  const responseText = await response.text();
  let body: { success?: boolean; data?: T; error?: string };

  try {
    body = responseText ? JSON.parse(responseText) as typeof body : {};
  } catch {
    throw new ApiError("The server returned an invalid response", response.status);
  }

  if (!response.ok) {
    throw new ApiError(body.error || "Something went wrong", response.status);
  }

  if (!body.success || body.data === undefined) {
    throw new ApiError("The server response was incomplete", response.status);
  }

  return body as ApiResponse<T>;
}
