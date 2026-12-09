import type { NextFunction, Request, Response } from 'express';
import type { AnyZodObject } from 'zod';

interface ValidationSchemas {
  body?: AnyZodObject;
  query?: AnyZodObject;
  params?: AnyZodObject;
}

export function validate(schemas: ValidationSchemas) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (schemas.body) {
      req.body = await schemas.body.parseAsync(req.body);
    }
    if (schemas.query) {
      const parsedQuery = await schemas.query.parseAsync(req.query);
      // Express 5 exposes req.query through a getter that returns a fresh object.
      // Mutating it with Object.assign loses Zod coercions before the handler reads it.
      Object.defineProperty(req, 'query', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: parsedQuery,
      });
    }
    if (schemas.params) {
      const parsedParams = await schemas.params.parseAsync(req.params);
      Object.assign(req.params, parsedParams);
    }
    next();
  };
}
