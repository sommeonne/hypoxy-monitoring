import type { z } from 'zod';

/**
 * Ties a zod schema to a DTO from `@hypoxy/contracts`: the file stops compiling when the
 * schema and the contract type differ in either direction. The contract stays the single
 * source of the types; the schema only checks at run time that the server keeps to it.
 *
 *   export const groupSchema = contract<GroupDto>()(z.strictObject({ ... }));
 */
export function contract<Dto>() {
  return <Schema extends z.ZodType<Dto>>(
    schema: Dto extends z.infer<Schema> ? Schema : never,
  ): z.ZodType<Dto> => schema;
}
