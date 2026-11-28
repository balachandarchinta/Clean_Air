import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

interface BodyParserError {
  type: 'entity.too.large' | 'entity.parse.failed';
}

function isBodyParserError(err: unknown): err is BodyParserError {
  if (typeof err !== 'object' || err === null || !('type' in err)) {
    return false;
  }
  const errType = (err as Record<string, unknown>).type;
  return errType === 'entity.too.large' || errType === 'entity.parse.failed';
}

/**
 * Centralized Express error handler — returns predictable JSON errors
 * without leaking stack traces or internal secrets to clients.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed for request payload.',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (isBodyParserError(err)) {
    if (err.type === 'entity.too.large') {
      res.status(413).json({
        error: 'Request payload exceeds the 16 KB security limit.',
      });
      return;
    }
    res.status(400).json({
      error: 'Malformed JSON body.',
    });
    return;
  }

  if (err instanceof Error && err.message.includes('CORS')) {
    res.status(403).json({
      error: 'Cross-origin request blocked by CORS policy.',
    });
    return;
  }

  res.status(500).json({
    error: 'Internal server error. Please try again shortly.',
  });
}
