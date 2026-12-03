import { Module } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { UserController } from './users/user.controller.js';
import { UserService } from './users/user.service.js';
import { CoaController } from './coa/coa.controller.js';
import { CoaService } from './coa/coa.service.js';
import { CoaAnalyzerService } from './coa/coa-analyzer.service.js';

@Module({
  controllers: [UserController, CoaController],
  providers: [
    UserService,
    {
      provide: PasswordHasher,
      useFactory: () => new PasswordHasher(),
    },
    CoaService,
    CoaAnalyzerService,
  ],
})
export class AppModule {}
