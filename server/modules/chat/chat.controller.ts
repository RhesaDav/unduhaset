import type { Request, Response } from 'express';
import { sendSuccess } from '@server/utils/apiResponse';
import type { AdminConversationQueryInput } from './chat.schema';
import * as chatService from './chat.service';

export async function getUserConversation(req: Request, res: Response): Promise<void> {
  const result = await chatService.getUserConversation(req.user!.id);
  sendSuccess(res, result, 'Percakapan berhasil diambil');
}

export async function sendUserMessage(req: Request, res: Response): Promise<void> {
  const message = await chatService.sendUserMessage(req.user!.id, req.body.body);
  sendSuccess(res, message, 'Pesan terkirim', 201);
}

export async function markUserConversationRead(req: Request, res: Response): Promise<void> {
  const result = await chatService.markUserConversationRead(req.user!.id);
  sendSuccess(res, result, 'Percakapan ditandai sudah dibaca');
}

export async function userUnreadCount(req: Request, res: Response): Promise<void> {
  const count = await chatService.userUnreadCount(req.user!.id);
  sendSuccess(res, { count }, 'Jumlah pesan belum dibaca');
}

export async function listAdminConversations(req: Request, res: Response): Promise<void> {
  const query = req.query as unknown as AdminConversationQueryInput;
  const { conversations, meta } = await chatService.listAdminConversations(query);
  sendSuccess(res, conversations, 'Daftar percakapan berhasil diambil', 200, meta);
}

export async function getAdminConversation(req: Request, res: Response): Promise<void> {
  const result = await chatService.getAdminConversation(req.user!.id, req.params.id as string);
  sendSuccess(res, result, 'Detail percakapan berhasil diambil');
}

export async function sendAdminMessage(req: Request, res: Response): Promise<void> {
  const message = await chatService.sendAdminMessage(
    req.user!.id,
    req.params.id as string,
    req.body.body,
  );
  sendSuccess(res, message, 'Pesan terkirim', 201);
}

export async function claimConversation(req: Request, res: Response): Promise<void> {
  const conversation = await chatService.claimConversation(req.user!.id, req.params.id as string);
  sendSuccess(res, conversation, 'Percakapan berhasil diklaim');
}

export async function closeConversation(req: Request, res: Response): Promise<void> {
  const conversation = await chatService.closeConversation(req.user!.id, req.params.id as string);
  sendSuccess(res, conversation, 'Percakapan ditutup');
}

export async function adminUnreadCount(_req: Request, res: Response): Promise<void> {
  const count = await chatService.adminUnreadCount();
  sendSuccess(res, { count }, 'Jumlah pesan belum dibaca');
}
