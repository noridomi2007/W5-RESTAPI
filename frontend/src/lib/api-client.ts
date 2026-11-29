import axios, {
  AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

import {
  clearStoredTokens,
  getAccessToken,
  getRefreshToken,
  setStoredTokens,
} from "@/lib/auth-tokens";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface RefreshTokenPayload {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

interface ApiErrorBody {
  detail?: unknown;
  code?: string;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

const AUTH_SKIP_REFRESH_PATHS = [
  "/api/v1/auth/login",
  "/api/v1/auth/register",
  "/api/v1/auth/refresh",
];

let refreshPromise: Promise<string> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

function redirectToLogin(): void {
  clearStoredTokens();
  if (unauthorizedHandler) {
    unauthorizedHandler();
  }
  if (typeof window !== "undefined") {
    const currentPath = window.location.pathname;
    if (currentPath !== "/login" && currentPath !== "/register") {
      window.location.replace("/login");
    }
  }
}

async function refreshAccessToken(): Promise<string> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error("Missing refresh token");
  }

  const response = await axios.post<RefreshTokenPayload>(
    `${API_BASE_URL ?? ""}/api/v1/auth/refresh`,
    { refresh_token: refreshToken },
    { headers: { "Content-Type": "application/json" } },
  );

  const { access_token, refresh_token } = response.data;
  setStoredTokens({
    accessToken: access_token,
    refreshToken: refresh_token,
  });
  return access_token;
}

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url ?? "";

    const isAuthEndpoint = AUTH_SKIP_REFRESH_PATHS.some((path) =>
      requestUrl.includes(path),
    );

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = refreshAccessToken().finally(() => {
            refreshPromise = null;
          });
        }
        const nextAccessToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        redirectToLogin();
        return Promise.reject(refreshError);
      }
    }

    if (status === 401 && !isAuthEndpoint) {
      redirectToLogin();
    }

    return Promise.reject(error);
  },
);

export const customInstance = async <T>(
  config: AxiosRequestConfig,
  options?: AxiosRequestConfig,
): Promise<T> => {
  const response = await apiClient.request<T>({
    ...config,
    ...options,
  });
  return response.data;
};

const ERROR_CODE_VI_MAP: Record<string, string> = {
  EMAIL_ALREADY_EXISTS: "Email này đã được đăng ký.",
  INVALID_CREDENTIALS: "Email hoặc mật khẩu không chính xác.",
  UNAUTHORIZED: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  TOKEN_EXPIRED: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  INVALID_TOKEN: "Phiên đăng nhập không hợp lệ.",
  WALLET_ALREADY_EXISTS: "Tên ví này đã tồn tại.",
  WALLET_HAS_TRANSACTIONS: "Không thể xóa ví đang có giao dịch.",
  WALLET_NOT_FOUND: "Không tìm thấy ví tiền.",
  CATEGORY_ALREADY_EXISTS: "Danh mục này đã tồn tại.",
  CATEGORY_IN_USE: "Không thể xóa danh mục đang được sử dụng.",
  CATEGORY_TYPE_IN_USE: "Không thể đổi loại danh mục đang có dữ liệu.",
  SYSTEM_CATEGORY_IMMUTABLE: "Không thể sửa hoặc xóa danh mục mặc định.",
  CATEGORY_NOT_FOUND: "Không tìm thấy danh mục.",
  CATEGORY_TYPE_MISMATCH: "Loại danh mục không khớp với loại giao dịch.",
  BUDGET_CATEGORY_MUST_BE_EXPENSE: "Ngân sách chỉ áp dụng cho danh mục chi tiêu.",
  BUDGET_ALREADY_EXISTS: "Ngân sách cho danh mục và tháng này đã tồn tại.",
  BUDGET_NOT_FOUND: "Không tìm thấy ngân sách.",
  TRANSACTION_NOT_FOUND: "Không tìm thấy giao dịch.",
  INVALID_DATE_RANGE: "Ngày bắt đầu không được lớn hơn ngày kết thúc.",
  INVALID_AMOUNT_RANGE: "Số tiền tối thiểu không được lớn hơn số tiền tối đa.",
};

export function getApiErrorMessage(
  error: unknown,
  fallback = "Đã xảy ra lỗi. Vui lòng thử lại.",
): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const code = error.response?.data?.code;
    if (code && ERROR_CODE_VI_MAP[code]) {
      return ERROR_CODE_VI_MAP[code];
    }
    const detail = error.response?.data?.detail;
    if (typeof detail === "string" && detail.trim().length > 0) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return "Dữ liệu nhập vào chưa hợp lệ. Vui lòng kiểm tra lại.";
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export async function downloadCsvReport(params: {
  date_from?: string;
  date_to?: string;
  type?: "income" | "expense";
  wallet_id?: number;
  category_id?: number;
}): Promise<Blob> {
  const response = await apiClient.get<Blob>("/api/v1/reports/export.csv", {
    params,
    responseType: "blob",
  });
  return response.data;
}
