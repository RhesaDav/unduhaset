import { z } from 'zod';

export const sendChatMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Pesan tidak boleh kosong.')
    .max(2000, 'Pesan maksimal 2000 karakter.'),
});

export const chatConversationIdParamSchema = z.object({
  id: z.string().min(1),
});

export const adminConversationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(['open', 'closed', 'all']).default('open'),
  search: z.string().trim().max(120).optional(),
});

export type SendChatMessageInput = z.infer<typeof sendChatMessageSchema>;
export type AdminConversationQueryInput = z.infer<typeof adminConversationQuerySchema>;
