export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    statusCode: number;
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
  timestamp: string;
  path: string;
}
