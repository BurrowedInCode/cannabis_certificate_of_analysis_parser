import { readFileSync } from 'node:fs';
import { CoaAnalyzerService } from './coa-analyzer.service.js';

describe('CoaAnalyzerService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('encodes the dry-run PDF as a data URL', async () => {
    const service = new CoaAnalyzerService();
    const result = await service.dryRun();
    const prefix = 'data:application/pdf;base64,';

    expect(result.startsWith(prefix)).toBe(true);
    const decoded = Buffer.from(result.slice(prefix.length), 'base64');
    const expected = readFileSync(
      new URL('../../test/fixtures/sample01.pdf', import.meta.url),
    );

    expect(decoded).toEqual(expected);
    expect(decoded.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('sends the PDF to OpenRouter and returns the parsed response', async () => {
    const response = { id: 'response-1', output: [] };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(response),
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    const service = new CoaAnalyzerService();
    const base64PDF = 'data:application/pdf;base64,JVBERi0=';

    await expect(service.analyzeCOA(base64PDF)).resolves.toEqual(response);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'https://openrouter.ai/api/v1/responses',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-key',
          'Content-Type': 'application/json',
        },
      }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.input[0].content).toContainEqual({
      type: 'input_file',
      filename: 'document.pdf',
      file_data: base64PDF,
    });
  });

  it('rejects an unsuccessful OpenRouter response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const service = new CoaAnalyzerService();

    await expect(
      service.analyzeCOA('data:application/pdf;base64,JVBERi0='),
    ).rejects.toThrow('something went wrong');
  });
});
