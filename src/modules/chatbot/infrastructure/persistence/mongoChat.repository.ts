import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  ChatActor,
  ChatMessageRecord,
  ChatRecord,
  PromptRecord,
  UserProfileSnapshot,
} from '@/modules/chatbot/domain/chatTypes';
import {
  ChatRepositoryPort,
  SaveChatMessageInput,
  UpdateChatMemoryInput,
} from '@/modules/chatbot/domain/ports/chatRepository.port';
import { ChatDocument } from '@/modules/chatbot/infrastructure/persistence/chat.schema';
import { MessageDocument } from '@/modules/chatbot/infrastructure/persistence/message.schema';
import { PromptHistoryDocument } from '@/modules/chatbot/infrastructure/persistence/promptHistory.schema';
import { UserDocument } from '@/modules/users/infrastructure/persistence/user.schema';

type ChatLean = ChatDocument & { _id: Types.ObjectId; businessPath?: string };
type MessageLean = MessageDocument & { _id: Types.ObjectId };
type PromptLean = PromptHistoryDocument & {
  _id: Types.ObjectId;
  promptIntro?: string;
  shortIntro?: string;
};

const toChatRecord = (doc: ChatLean): ChatRecord => ({
  id: doc._id.toString(),
  name: doc.name ?? null,
  deviceId: doc.deviceId,
  user: Boolean(doc.user),
  current: doc.current,
  businessPath: doc.businessPath ?? null,
  createdById: doc.createdBy?._id ? String(doc.createdBy._id) : null,
  medicalConsiderations: doc.medicalConsiderations ?? '',
  favoriteFoods: doc.favoriteFoods ?? '',
  jobTitle: doc.jobTitle ?? '',
  funFact: doc.funFact ?? '',
  perspectives: doc.perspectives ?? [],
  voiceTones: doc.voiceTones ?? [],
});

const toMessageRecord = (doc: MessageLean): ChatMessageRecord => ({
  id: doc._id.toString(),
  chatId: doc.chatId ? doc.chatId.toString() : null,
  role: doc.role,
  value: doc.value,
  model: doc.model,
  deviceId: doc.deviceId,
  createdAt: doc.createdAt,
});

@Injectable()
export class MongoChatRepository implements ChatRepositoryPort {
  constructor(
    @InjectModel('Chat') private readonly chatModel: Model<ChatDocument>,
    @InjectModel('Messages')
    private readonly messageModel: Model<MessageDocument>,
    @InjectModel('Users') private readonly userModel: Model<UserDocument>,
    @InjectModel('PromptHistory')
    private readonly promptHistoryModel: Model<PromptHistoryDocument>,
  ) {}

  async findLatestChat(params: {
    userId: string | null;
    deviceId: string;
  }): Promise<ChatRecord | null> {
    const filter: Record<string, unknown> = {
      deviceId: params.deviceId,
      'createdBy._id': params.userId ?? null,
    };

    const doc = await this.chatModel
      .findOne(filter)
      .sort({ createdAt: -1 })
      .lean<ChatLean>()
      .exec();

    return doc ? toChatRecord(doc) : null;
  }

  async findCurrentChat(deviceId: string): Promise<ChatRecord | null> {
    const doc = await this.chatModel
      .findOne({ deviceId, current: true })
      .sort({ createdAt: -1 })
      .lean<ChatLean>()
      .exec();

    return doc ? toChatRecord(doc) : null;
  }

  async findChatById(chatId: string): Promise<ChatRecord | null> {
    if (!Types.ObjectId.isValid(chatId)) return null;

    const doc = await this.chatModel.findById(chatId).lean<ChatLean>().exec();

    return doc ? toChatRecord(doc) : null;
  }

  async createChat(
    actor: ChatActor | null,
    deviceId: string,
    current?: boolean,
  ): Promise<ChatRecord> {
    const createdBy = actor
      ? {
          _id: actor.id,
          names: actor.names ?? 'Anonymous',
          lastNames: actor.lastNames ?? '',
          picture: actor.picturePath ?? null,
        }
      : {
          _id: null,
          names: 'Anonymous',
          lastNames: '',
          picture: null,
        };

    const created = await this.chatModel.create({
      createdBy,
      deviceId,
      createdAt: new Date(),
      user: false,
      ...(current !== undefined && { current }),
    });

    return toChatRecord(created.toObject() as ChatLean);
  }

  async setCurrentFalse(chatId: string): Promise<void> {
    await this.chatModel
      .updateOne({ _id: chatId }, { $set: { current: false } })
      .exec();
  }

  async updateChatMemory(
    chatId: string,
    input: UpdateChatMemoryInput,
  ): Promise<void> {
    const set: Record<string, unknown> = { updatedAt: new Date() };

    if (input.user !== undefined) set.user = input.user;
    if (input.funFact !== undefined) set.funFact = input.funFact;
    if (input.jobTitle !== undefined) set.jobTitle = input.jobTitle;
    if (input.favoriteFoods !== undefined)
      set.favoriteFoods = input.favoriteFoods;
    if (input.medicalConsiderations !== undefined)
      set.medicalConsiderations = input.medicalConsiderations;
    if (input.perspectives !== undefined) set.perspectives = input.perspectives;
    if (input.voiceTones !== undefined) set.voiceTones = input.voiceTones;
    if (input.deviceId !== undefined) set.deviceId = input.deviceId;

    await this.chatModel.updateOne({ _id: chatId }, { $set: set }).exec();
  }

  async updateChatNameIfEmpty(chatId: string, name: string): Promise<void> {
    if (!Types.ObjectId.isValid(chatId) || !name) return;

    const chat = await this.chatModel
      .findById(chatId)
      .select('name')
      .lean<ChatLean>()
      .exec();

    if (chat && (!chat.name || chat.name.trim() === '')) {
      await this.chatModel
        .updateOne({ _id: chatId }, { $set: { name } })
        .exec();
    }
  }

  async saveMessage(input: SaveChatMessageInput): Promise<ChatMessageRecord> {
    const created = await this.messageModel.create({
      chatId:
        input.chatId && Types.ObjectId.isValid(input.chatId)
          ? new Types.ObjectId(input.chatId)
          : null,
      role: input.role,
      value: input.value,
      ...(input.model !== undefined && { model: input.model }),
      ...(input.toxicity !== undefined && { toxicity: input.toxicity }),
      ...(input.deviceId !== undefined && { deviceId: input.deviceId }),
      ...(input.createdBy && {
        createdBy: {
          _id:
            input.createdBy.id && Types.ObjectId.isValid(input.createdBy.id)
              ? new Types.ObjectId(input.createdBy.id)
              : null,
          names: input.createdBy.names,
          lastNames: input.createdBy.lastNames,
          picture: input.createdBy.picture,
        },
      }),
      createdAt: input.createdAt ?? new Date(),
    });

    return toMessageRecord(created.toObject() as MessageLean);
  }

  async countUserMessages(chatId: string): Promise<number> {
    if (!Types.ObjectId.isValid(chatId)) return 0;
    return this.messageModel
      .countDocuments({ chatId: new Types.ObjectId(chatId), role: 'user' })
      .exec();
  }

  async getRecentMessages(
    chatId: string,
    limit: number,
  ): Promise<ChatMessageRecord[]> {
    const items = await this.messageModel
      .find({ chatId: new Types.ObjectId(chatId) })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean<MessageLean[]>()
      .exec();

    return items.reverse().map(toMessageRecord);
  }

  async findMessagesPaginated(
    chatId: string,
    page: number,
    pageSize: number,
  ): Promise<{ messages: ChatMessageRecord[]; total: number }> {
    const objectId = new Types.ObjectId(chatId);
    const skip = (page - 1) * pageSize;

    const [docs, total] = await Promise.all([
      this.messageModel
        .find({ chatId: objectId })
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(pageSize)
        .lean<MessageLean[]>()
        .exec(),
      this.messageModel.countDocuments({ chatId: objectId }).exec(),
    ]);

    return { messages: docs.map(toMessageRecord), total };
  }

  async getAllActivePrompts(): Promise<PromptRecord[]> {
    const docs = await this.promptHistoryModel
      .find({ active: true })
      .lean<PromptLean[]>()
      .exec();

    return docs.map((d) => ({
      ...d,
      name: String(d.name),
    }));
  }

  async findUserProfileById(
    userId: string,
  ): Promise<UserProfileSnapshot | null> {
    if (!Types.ObjectId.isValid(userId)) return null;

    const user = await this.userModel
      .findById(userId)
      .populate('nationality', 'name')
      .lean()
      .exec();

    if (!user) return null;

    const age =
      user.dateOfBirth && typeof user.dateOfBirth === 'string'
        ? this.calculateAge(user.dateOfBirth)
        : null;

    const nationalityName =
      typeof user.nationality === 'object' &&
      user.nationality !== null &&
      'name' in user.nationality
        ? String((user.nationality as { name: string }).name)
        : 'Perú';

    return {
      name: `${user.names ?? ''}`.trim(),
      jobTitle: user.jobTitle ?? '',
      interest: Array.isArray(user.interest) ? user.interest : [],
      hobbies: user.hobbies ?? '',
      languages:
        Array.isArray(user.languages) && user.languages.length > 0
          ? user.languages
          : ['ES'],
      aboutMe: user.aboutMe ?? '',
      age,
      nationality: nationalityName,
      favoriteFoods: user.favoriteFoods ?? '',
      medicalConsiderations: user.medicalConsiderations ?? '',
      funFact: user.funFact ?? '',
      perspectives: user.perspectives ?? [],
      voiceTones: user.voiceTones ?? [],
    };
  }

  private calculateAge(dateOfBirth: string): number | null {
    const [day, month, year] = dateOfBirth.split('-').map(Number);
    if (!day || !month || !year) return null;
    const today = new Date();
    const birthDate = new Date(year, month - 1, day);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
    return age;
  }
}
