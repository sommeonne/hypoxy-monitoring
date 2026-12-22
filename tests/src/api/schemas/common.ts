import { z } from 'zod';

export const isoDateTime = z.iso.datetime();
export const uuid = z.uuid();

/** The body of every error the gateway or a service answers with. */
export const errorSchema = z.looseObject({
  statusCode: z.number().int(),
  message: z.union([z.string(), z.array(z.string())]),
});

/** The error text of a response, whatever shape `message` has. Empty when there is none. */
export function errorMessage(json: unknown): string {
  const parsed = errorSchema.safeParse(json);
  if (!parsed.success) return '';
  const { message } = parsed.data;
  return typeof message === 'string' ? message : message.join('; ');
}
