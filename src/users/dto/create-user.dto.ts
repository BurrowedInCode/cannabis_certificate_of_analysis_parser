import z from 'zod';

export const createUserSchema = z.strictObject({
  username: z.string().trim().min(3).max(30),
  password: z.string().min(15).max(30),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
