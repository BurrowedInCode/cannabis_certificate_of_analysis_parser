import { Readable } from 'node:stream';
import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import {
  CoaUploadValidationPipe,
  MAX_COA_BYTES,
} from './coa-upload-validation.pipe.js';

function uploadedFile(
  overrides: Partial<Express.Multer.File> = {},
): Express.Multer.File {
  const buffer = Buffer.from('%PDF-1.7\n');

  return {
    fieldname: 'file',
    originalname: 'coa.pdf',
    encoding: '7bit',
    mimetype: 'application/pdf',
    size: buffer.length,
    buffer,
    stream: Readable.from(buffer),
    destination: '',
    filename: '',
    path: '',
    ...overrides,
  };
}

describe('CoaUploadValidationPipe', () => {
  const pipe = new CoaUploadValidationPipe();

  it('returns the uploaded PDF unchanged', async () => {
    const file = uploadedFile();

    await expect(pipe.transform(file)).resolves.toBe(file);
  });

  it('rejects a missing file', async () => {
    await expect(pipe.transform(undefined)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects files exceeding 10 MiB', async () => {
    const file = uploadedFile({ size: MAX_COA_BYTES + 1 });

    await expect(pipe.transform(file)).rejects.toThrow(
      PayloadTooLargeException,
    );
  });

  it('accepts a PDF at the pipe size boundary', async () => {
    const buffer = Buffer.alloc(MAX_COA_BYTES);
    buffer.write('%PDF-1.7\n');
    const file = uploadedFile({ buffer, size: buffer.length });

    await expect(pipe.transform(file)).resolves.toBe(file);
  });

  it('rejects non-PDF content despite a PDF filename and MIME type', async () => {
    const buffer = Buffer.from('This is not a PDF document.');
    const file = uploadedFile({ buffer, size: buffer.length });

    await expect(pipe.transform(file)).rejects.toThrow(
      'COA must be a PDF file',
    );
  });

  it('rejects an empty file', async () => {
    const file = uploadedFile({ buffer: Buffer.alloc(0), size: 0 });

    await expect(pipe.transform(file)).rejects.toThrow(BadRequestException);
  });

  it('identifies PDFs by content rather than client metadata', async () => {
    const file = uploadedFile({
      originalname: 'coa.bin',
      mimetype: 'application/octet-stream',
    });

    await expect(pipe.transform(file)).resolves.toBe(file);
  });
});
