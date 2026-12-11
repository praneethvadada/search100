import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminInstitutionsController } from './admin-institutions.controller';
import { AdminInstitutionsService } from './admin-institutions.service';
import { AdminMediaController } from './admin-media.controller';
import { AdminMediaService } from './admin-media.service';
import { AdminMetaController } from './admin-meta.controller';
import { AdminMetaService } from './admin-meta.service';
import { AdminTeamController } from './admin-team.controller';
import { AdminTeamService } from './admin-team.service';

@Module({
  imports: [AuthModule],
  controllers: [AdminInstitutionsController, AdminMediaController, AdminMetaController, AdminTeamController],
  providers: [AdminInstitutionsService, AdminMediaService, AdminMetaService, AdminTeamService],
})
export class AdminModule {}
