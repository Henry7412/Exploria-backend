import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

import { AppConfigService } from '@/Shared/Infrastructure/Config/Env/AppConfig.service';

@Injectable()
export class MailService {
  private readonly transporter: nodemailer.Transporter;

  constructor(private readonly config: AppConfigService) {
    const smtp = this.config.smtp;
    this.transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: false,
      auth: { user: smtp.user, pass: smtp.pass },
    });
  }

  async sendPasswordReset(email: string, link: string) {
    await this.transporter.sendMail({
      from: this.config.smtp.from,
      to: email,
      subject: 'Recuperación de contraseña',
      html: `
        <p>Solicitaste restablecer tu contraseña.</p>
        <p>Haz clic aquí (válido por 15 minutos):</p>
        <p><a href="${link}">${link}</a></p>
        <p>Si no fuiste tú, ignora este correo.</p>
      `,
    });
  }
}
