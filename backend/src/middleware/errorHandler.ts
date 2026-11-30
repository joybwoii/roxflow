import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      message: 'Validation failed',
      errors: err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }

  const anyErr = err as { code?: number; name?: string; message?: string };
  if (anyErr?.code === 11000) {
    res.status(409).json({ message: 'Duplicate record already exists' });
    return;
  }

  if (anyErr?.name === 'CastError') {
    res.status(400).json({ message: 'Invalid identifier format' });
    return;
  }

  console.error('[ROXFLOW ERROR]', err);
  res.status(500).json({ message: anyErr?.message || 'Internal server error' });
}
