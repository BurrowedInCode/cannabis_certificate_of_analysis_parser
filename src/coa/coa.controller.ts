import {
  Controller,
  Inject,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  CoaUploadValidationPipe,
  MAX_COA_BYTES,
} from './coa-upload-validation.pipe.js';
import { CoaAnalyzerService } from './coa-analyzer.service.js';

@Controller('coa')
export class CoaController {
  constructor(
    @Inject(CoaAnalyzerService)
    private readonly analyzer: CoaAnalyzerService,
  ) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_COA_BYTES,
        files: 1,
      },
    }),
  )
  uploadCOA(
    @UploadedFile(new CoaUploadValidationPipe()) file: Express.Multer.File,
  ) {
    const pdf = `data:application/pdf;base64,${file.buffer.toString('base64')}`;

    return this.analyzer.analyzeCOA(pdf);
  }
}
