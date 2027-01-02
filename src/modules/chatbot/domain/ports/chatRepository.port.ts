import {
  ChatActor,
  ChatMessageRecord,
  ChatRecord,
  ChatSummaryRecord,
  PromptRecord,
  UserProfileSnapshot,
} from '@/modules/chatbot/domain/chatTypes';
import { ProfessionalViewEnum } from '@/Shared/Infrastructure/Common/Enum/ProfessionalView.enum';
import { VoiceToneEnum } from '@/Shared/Infrastructure/Common/Enum/VoiceTone.enum';

export const CHAT_REPOSITORY = Symbol('CHAT_REPOSITORY');

export interface SaveChatMessageInput {
  chatId: string | null;
  role: 'user' | 'model' | 'system';
  value: unknown;
  model?: string;
  toxicity?: number;
  createdBy?: {
    id: string | null;
    names: string;
    lastNames: string;
    picture: string | null;
  };
  deviceId?: string;
  createdAt?: Date;
}

export interface UpdateChatMemoryInput {
  user?: boolean;
  funFact?: string;
  jobTitle?: string;
  favoriteFoods?: string;
  medicalConsiderations?: string;
  perspectives?: ProfessionalViewEnum[];
  voiceTones?: VoiceToneEnum[];
  deviceId?: string;
}

export interface ChatRepositoryPort {
  findLatestChat(params: {
    userId: string | null;
    deviceId: string;
  }): Promise<ChatRecord | null>;
  findCurrentChat(
    deviceId: string,
    userId?: string | null,
  ): Promise<ChatRecord | null>;
  findChatById(chatId: string): Promise<ChatRecord | null>;
  createChat(
    actor: ChatActor | null,
    deviceId: string,
    current?: boolean,
  ): Promise<ChatRecord>;
  setCurrentFalse(chatId: string): Promise<void>;
  updateChatMemory(chatId: string, input: UpdateChatMemoryInput): Promise<void>;
  updateChatNameIfEmpty(chatId: string, name: string): Promise<void>;
  saveMessage(input: SaveChatMessageInput): Promise<ChatMessageRecord>;
  countUserMessages(chatId: string): Promise<number>;
  countGuestUserMessagesByDevice?(deviceId: string): Promise<number>;
  listUserChats?(userId: string, limit?: number): Promise<ChatSummaryRecord[]>;
  softDeleteChat?(chatId: string): Promise<void>;
  getRecentMessages(
    chatId: string,
    limit: number,
  ): Promise<ChatMessageRecord[]>;
  findMessagesPaginated(
    chatId: string,
    page: number,
    pageSize: number,
  ): Promise<{ messages: ChatMessageRecord[]; total: number }>;
  getAllActivePrompts(): Promise<PromptRecord[]>;
  findUserProfileById(userId: string): Promise<UserProfileSnapshot | null>;
}
