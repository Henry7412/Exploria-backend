import { Injectable } from '@nestjs/common';

import { MailSenderPort } from '@/modules/auth/domain/ports/mailSender.port';
import { MailService } from '@/Shared/Infrastructure/Mail/Mail.service';

@Injectable()
export class SmtpMailSenderAdapter implements MailSenderPort {
  constructor(private readonly mailService: MailService) {}

  async sendPasswordReset(email: string, resetLink: string): Promise<void> {
    await this.mailService.sendPasswordReset(email, resetLink);
  }
}
