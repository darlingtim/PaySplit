import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { Request, Response } from 'express';
import { AppLogger } from '../logger/app-logger.service';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: AppLogger) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) {
      Sentry.captureException(exception);
      this.logger.error(
        { path: req.url, method: req.method, status },
        exception instanceof Error ? exception.stack : String(exception),
        'AllExceptionsFilter',
      );
    }

    if (exception instanceof NotFoundException) {
      const response = exception.getResponse();
      const rawMessage =
        typeof response === 'object' && response !== null && 'message' in response
          ? String((response as { message: unknown }).message)
          : '';

      if (rawMessage.startsWith('Cannot ')) {
        res.status(HttpStatus.NOT_FOUND).json({
          statusCode: HttpStatus.NOT_FOUND,
          error: 'RouteNotFound',
          message: `Route ${req.method} ${req.originalUrl} does not exist. Visit / for documentation or /docs for the interactive API.`,
          path: req.originalUrl,
        });
        return;
      }
    }

    const message = isHttp ? exception.getResponse() : 'Internal server error';
    res.status(status).json(
      typeof message === 'object'
        ? { statusCode: status, ...message }
        : { statusCode: status, message },
    );
  }
}