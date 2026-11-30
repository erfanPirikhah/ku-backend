import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiErrorDetail, ApiErrorResponse } from '../api-response';

const CODE_BY_STATUS: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'UNPROCESSABLE_ENTITY',
  500: 'INTERNAL_ERROR',
  503: 'SERVICE_UNAVAILABLE',
};

interface ExceptionBody {
  message?: string | string[];
  code?: string;
  error?: string;
}

/**
 * Single error shape for the whole API:
 * { success: false, error: { statusCode, code, message, details? }, timestamp, path }
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Unexpected server error';
    let details: ApiErrorDetail[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const shaped = body as ExceptionBody;
        if (Array.isArray(shaped.message)) {
          message = 'Validation failed';
          details = shaped.message.map((item) => ({ message: String(item) }));
        } else if (shaped.message) {
          message = String(shaped.message);
        } else {
          message = exception.message;
        }
        if (shaped.code) code = shaped.code;
      } else {
        message = exception.message;
      }

      if (code === 'INTERNAL_ERROR' && CODE_BY_STATUS[status]) {
        code = CODE_BY_STATUS[status];
      }
      if (status >= 500) {
        this.logger.error(`${request.method} ${request.url} -> ${status}: ${message}`);
      }
    } else {
      this.logger.error(
        `${request.method} ${request.url} -> unhandled error`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const payload: ApiErrorResponse = {
      success: false,
      error: { statusCode: status, code, message, ...(details ? { details } : {}) },
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    response.status(status).json(payload);
  }
}
