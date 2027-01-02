import { ChatActor, ChatRecord } from '@/modules/chatbot/domain/chatTypes';
import { ChatForbiddenError } from '@/modules/chatbot/domain/errors/chatbot.errors';

/**
 * Regla estricta de aislamiento de conversaciones:
 * - Si el chat pertenece a un usuario registrado (`createdById`), solo ese usuario puede acceder.
 * - Si el chat es de un invitado (`createdById === null`), ningún usuario autenticado puede acceder
 *   y un invitado solo puede acceder si su `deviceId` coincide exactamente.
 */
export function assertChatAccess(
  chat: Pick<ChatRecord, 'createdById' | 'deviceId'>,
  actor: ChatActor | null,
  deviceId?: string | null,
): void {
  if (chat.createdById) {
    if (!actor?.id || chat.createdById !== actor.id) {
      throw new ChatForbiddenError();
    }
    return;
  }

  if (actor?.id) {
    throw new ChatForbiddenError();
  }

  const normalizedDeviceId = (deviceId ?? '').trim();
  if (!normalizedDeviceId || chat.deviceId !== normalizedDeviceId) {
    throw new ChatForbiddenError();
  }
}
