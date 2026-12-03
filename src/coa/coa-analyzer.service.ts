import * as fs from 'fs';
import { readFileSync } from 'node:fs';
import { Injectable } from '@nestjs/common';

@Injectable()
export class CoaAnalyzerService {
  readonly prompt = readFileSync(
    new URL('./prompts/extract_coa_v5.md', import.meta.url),
    'utf8',
  );

  // Temporary dry run; call from the project root. No API request is made.
  async dryRun(): Promise<string> {
    const pdfPath = 'test/fixtures/sample01.pdf';
    const base64PDF = await this.encodePDFToBase64(pdfPath);
    return base64PDF;
  }

  public async analyzeCOA(base64PDF: string) {
    const response = await fetch('https://openrouter.ai/api/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-6-luna',
        input: [
          {
            role: 'user' as const,
            content: [
              {
                type: 'input_text',
                text: this.prompt,
              },
              {
                type: 'input_file',
                filename: 'document.pdf',
                file_data: base64PDF,
              },
            ],
          },
        ],
        plugins: [
          {
            id: 'file-parser',
            pdf: {
              engine: 'cloudflare-ai',
            },
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error('something went wrong');
    }

    const data = await response.json();

    const message = data.output.find(
      (item: { type: string }) => item.type === 'message',
    );

    const text = message?.content?.[0]?.text;

    if (typeof text !== 'string' || !text.trim()) {
      throw new Error('No analysis text returned');
    }

    return JSON.parse(this.extractJSON(text));
  }

  private async encodePDFToBase64(pdfPath: string): Promise<string> {
    const pdfBuffer = await fs.promises.readFile(pdfPath);
    const base64PDF = pdfBuffer.toString('base64');
    return `data:application/pdf;base64,${base64PDF}`;
  }

  // Strips surrounding Markdown JSON code fences and whitespace
  private extractJSON(text: string): string {
    text = text.trim();

    const prefix = '```json';
    const suffix = '```';

    if (text.startsWith(prefix)) {
      text = text.slice(prefix.length);
    }

    if (text.endsWith(suffix)) {
      text = text.slice(0, -suffix.length);
    }

    return text.trim();
  }
}
