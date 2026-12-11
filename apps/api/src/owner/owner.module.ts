import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { OwnerController, OwnerSignupController } from './owner.controller';
import { OwnerService } from './owner.service';

@Module({
  imports: [AuthModule, AdminModule],
  controllers: [OwnerSignupController, OwnerController],
  providers: [OwnerService],
})
export class OwnerModule {}
