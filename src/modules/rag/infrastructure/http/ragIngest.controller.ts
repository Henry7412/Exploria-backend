import { Body, Controller, Post, UseGuards } from '@nestjs/common';

import { RagIngestUseCase } from '@/modules/rag/application/useCases/ragIngest.useCase';
import { UpsertRagDocumentDto } from '@/modules/rag/infrastructure/http/dto/upsertRagDocument.dto';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { Roles } from '@/Shared/Infrastructure/Decorator/Roles.decorator';
import { JwtAuthGuard } from '@/Shared/Infrastructure/Jwt/Guards/JwtAuth.guard';
import { RolesGuard } from '@/Shared/Infrastructure/Jwt/Guards/Roles.guard';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRoleEnum.ADMIN)
@Controller('landing/rag')
export class RagIngestController {
  constructor(private readonly ingest: RagIngestUseCase) {}

  @Post('upsert')
  async upsert(@Body() body: UpsertRagDocumentDto) {
    await this.ingest.upsert(body.id, body.text);
    return { ok: true };
  }
}
