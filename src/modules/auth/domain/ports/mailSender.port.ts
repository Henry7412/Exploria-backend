export const MAIL_SENDER = Symbol('MAIL_SENDER');

export interface MailSenderPort {
  sendPasswordReset(email: string, resetLink: string): Promise<void>;
}
