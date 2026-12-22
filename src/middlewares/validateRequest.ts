import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from '../utils/AppError';

function validationErrorsOf(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

export const validateBody =
  <T extends ZodTypeAny>(schema: T): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return next(new AppError(400, 'Validation failed', validationErrorsOf(result.error)));
    }

    req.body = result.data;
    return next();
  };

export const validateQuery =
  <T extends ZodTypeAny>(schema: T): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      return next(new AppError(400, 'Validation failed', validationErrorsOf(result.error)));
    }

    req.validatedQuery = result.data;
    return next();
  };