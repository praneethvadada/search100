import { z } from 'zod';

const roles = z.array(z.string().trim().min(1).max(60)).min(1).max(5);

export const createUserBody = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(160),
    roles,
  })
  .strict();

export const updateUserBody = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    roles: roles.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export type CreateUser = z.infer<typeof createUserBody>;
export type UpdateUser = z.infer<typeof updateUserBody>;
