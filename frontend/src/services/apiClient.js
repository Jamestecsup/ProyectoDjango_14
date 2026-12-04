import axios from "axios";
import { clearAuth, getToken } from "./authStorage";

// Single place where the API base URL is configured.
const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

const apiClient = axios.create({
  baseURL,
  headers: { Accept: "application/json" },
});

// Every request carries the token when a session exists. The server decides
// whether the endpoint requires identity.
apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Token ${token}`;
  }
  return config;
});

// An expired or revoked token must not leave the UI pretending to be signed in.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && getToken()) {
      clearAuth();
      window.dispatchEvent(new Event("auth:logout"));
    }
    return Promise.reject(error);
  },
);

export default apiClient;
