import { z } from 'zod';

export const IVec2 = (x?: number, y?: number) =>
  z.object({
    x: z.number().default(x ?? 0),
    y: z.number().default(y ?? 0),
  });
