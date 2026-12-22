import { Prisma } from '@prisma/client';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
};

interface PrismaErrorMapping {
  statusCode: number;
  message: string;
}

function isHttpErrorWithStatus(error: unknown): error is { status: number; statusCode: number; type?: string; expose?: boolean } {
  return (
    typeof error === 'object' &&
    error !== null &&
    ('status' in error || 'statusCode' in error) &&
    typeof (error as { status?: unknown }).status === 'number'
  );
}

const prismaErrorMap: Record<string, PrismaErrorMapping> = {
  P2000: { statusCode: 400, message: 'Provided value is too long for the target field' },
  P2002: { statusCode: 409, message: 'Resource already exists with the provided unique value' },
  P2003: { statusCode: 409, message: 'Referenced resource could not be found' },
  P2023: { statusCode: 400, message: 'Provided value is not a valid UUID' },
  P2025: { statusCode: 404, message: 'Resource was not found' },
};

export const errorHandler = (
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (error instanceof AppError) {
    const { statusCode, message, errors } = error;
    res.status(statusCode).json({
      success: false,
      message,
      ...(errors !== undefined && { errors }),
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const mapping = prismaErrorMap[error.code];
    const statusCode = mapping?.statusCode ?? 500;
    const message = mapping?.message ?? 'An unexpected database error occurred';
    res.status(statusCode).json({ success: false, message });
    return;
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    res.status(422).json({
      success: false,
      message: 'Request does not conform to the database schema',
    });
    return;
  }

  if (isHttpErrorWithStatus(error)) {
    if (error.type === 'entity.parse.failed') {
      res.status(400).json({
        success: false,
        message: 'Malformed or invalid JSON in request body',
      });
      return;
    }

    const { status } = error;
    res.status(status).json({
      success: false,
      message: 'Request could not be processed',
    });
    return;
  }

  if (env.NODE_ENV !== 'test') {
    console.error('[UnhandledError]', error);
  }

  res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
};