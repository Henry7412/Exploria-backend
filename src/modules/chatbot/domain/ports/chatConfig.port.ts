export const CHAT_CONFIG = Symbol('CHAT_CONFIG');

export interface ChatConfigPort {
  readonly geminiModel: string;
  readonly historyLimit: number;
}
