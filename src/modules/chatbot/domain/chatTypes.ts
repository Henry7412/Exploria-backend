import { ProfessionalViewEnum } from '@/Shared/Infrastructure/Common/Enum/ProfessionalView.enum';
import { VoiceToneEnum } from '@/Shared/Infrastructure/Common/Enum/VoiceTone.enum';

export type ChatChannel = 'web' | 'whatsapp';

export interface ChatActor {
  id: string;
  names: string;
  lastNames: string;
  picturePath?: string | null;
}

export interface ChatPreferences {
  _id: string;
  medicalConsiderations: string;
  favoriteFoods: string;
  jobTitle: string;
  funFact: string;
  perspectives: string[];
  voiceTones: string[];
  user: boolean;
}

export interface ChatRecord {
  id: string;
  name?: string | null;
  deviceId?: string;
  user: boolean;
  current?: boolean;
  active?: boolean;
  businessPath?: string | null;
  createdById: string | null;
  medicalConsiderations: string;
  favoriteFoods: string;
  jobTitle: string;
  funFact: string;
  perspectives: ProfessionalViewEnum[];
  voiceTones: VoiceToneEnum[];
  createdAt?: Date;
  updatedAt?: Date | null;
}

export interface ChatSummaryRecord {
  _id: string;
  title: string;
  lastMessagePreview: string;
  messageCount: number;
  lastActivityAt: Date;
  createdAt: Date;
}

export interface ChatMessageRecord {
  id: string;
  chatId: string | null;
  role: 'user' | 'model' | 'system';
  value: unknown;
  model?: string;
  deviceId?: string;
  createdAt: Date;
}

export interface PromptRecord {
  name: string;
  promptIntro?: string;
  shortIntro?: string;
  [key: string]: unknown;
}

export interface UserProfileSnapshot {
  name: string;
  jobTitle: string;
  interest: string[];
  hobbies: string;
  languages: string[];
  aboutMe: string;
  age: number | null;
  nationality: string;
  favoriteFoods: string;
  medicalConsiderations: string;
  funFact: string;
  perspectives: ProfessionalViewEnum[];
  voiceTones: VoiceToneEnum[];
}

export interface UploadedChatImage {
  fullUrl: string | null;
  key: string;
  mimeType: string;
  size: number;
}
