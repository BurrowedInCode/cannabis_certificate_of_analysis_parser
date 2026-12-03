import {
  BadRequestException,
  FileTypeValidator,
  Injectable,
  PayloadTooLargeException,
  type PipeTransform,
} from '@nestjs/common';

export const MAX_COA_BYTES = 10 * 1024 * 1024;

@Injectable()
export class CoaUploadValidationPipe implements PipeTransform<
  Express.Multer.File | undefined,
  Promise<Express.Multer.File>
> {
  private readonly pdfValidator = new FileTypeValidator({
    fileType: /^application\/pdf$/,
  });

  async transform(
    file: Express.Multer.File | undefined,
  ): Promise<Express.Multer.File> {
    if (!file) {
      throw new BadRequestException('A COA file is required');
    }

    if (file.size > MAX_COA_BYTES) {
      throw new PayloadTooLargeException('COA must not exceed 10 MiB');
    }

    if (!(await this.pdfValidator.isValid(file))) {
      throw new BadRequestException('COA must be a PDF file');
    }

    return file;
  }
}
