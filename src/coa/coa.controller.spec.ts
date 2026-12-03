import { Test, TestingModule } from '@nestjs/testing';
import { CoaController } from './coa.controller.js';
import { CoaAnalyzerService } from './coa-analyzer.service.js';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { readFile } from 'node:fs/promises';

describe('CoaController', () => {
  let controller: CoaController;
  let analyzeCOA: ReturnType<typeof vi.fn>;
  let app: INestApplication;

  beforeEach(async () => {
    analyzeCOA = vi.fn();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CoaController],
      providers: [
        {
          provide: CoaAnalyzerService,
          useValue: { analyzeCOA },
        },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();

    controller = module.get<CoaController>(CoaController);
  });

  afterEach(async () => {
    await app.close();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('successfully sends a PDF to be analyzed', async () => {
    const pdfPath = 'test/fixtures/sample01.pdf';
    const bytes = await readFile(pdfPath);
    const expectedPDF = `data:application/pdf;base64,${bytes.toString('base64')}`;

    const result = { sample_name: 'Test sample' };
    analyzeCOA.mockResolvedValue(result);

    const response = await request(app.getHttpServer())
      .post('/coa/upload')
      .attach('file', 'test/fixtures/sample01.pdf')
      .expect(201);

    expect(analyzeCOA).toHaveBeenCalledOnce();
    expect(analyzeCOA).toHaveBeenCalledWith(expectedPDF);
    expect(response.body).toEqual(result);
  });

  it('rejects a missing file without calling the analyzer', async () => {
    await request(app.getHttpServer()).post('/coa/upload').expect(400);
    expect(analyzeCOA).not.toHaveBeenCalled();
  });

  it('rejects a non-PDF file without calling the analyzer', async () => {
    const fakePDF = Buffer.from('plain text');

    await request(app.getHttpServer())
      .post('/coa/upload')
      .attach('file', fakePDF, {
        filename: 'coa.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);

    expect(analyzeCOA).not.toHaveBeenCalled();
  });

  it('rejects a file over 10 MiB without calling the analyzer', async () => {
    const tenMiB = 10 * 1024 * 1024;
    const oversizedPDF = Buffer.alloc(tenMiB + 1);
    oversizedPDF.write('%PDF-1.7\n');

    await request(app.getHttpServer())
      .post('/coa/upload')
      .attach('file', oversizedPDF, {
        filename: 'oversized.pdf',
        contentType: 'application/pdf',
      })
      .expect(413);

    expect(analyzeCOA).not.toHaveBeenCalled();
  });
});
