import { randomUUID } from 'node:crypto';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { CoaService } from '../src/coa/coa.service.js';
import type { Analysis, TestSummary, Usage } from '../src/coa/coa.types.js';
import { db } from '../src/prisma/db.js';

function createAnalysis(): Analysis {
  return {
    laboratory: {
      name: 'Integration Test Laboratory',
      address: '123 Test Street',
      phone: '555-0100',
      certification: 'TEST-CERT-001',
    },
    sample_name: 'Integration test flower',
    seed_to_sale_number: `integration_${randomUUID()}`,
    sample_matrix: 'Flower',
    test_date: '2026-01-01T12:00:00.000Z',
    overall_pass: true,
    cannabinoids: [
      { name: 'THCA', value: 23.75, unit: '%' },
      { name: 'CBD', value: 0, unit: '%' },
    ],
    terpenes: [
      { name: 'Limonene', value: 1.25, unit: '%' },
      { name: 'Pinene', value: 0.5, unit: '%' },
    ],
    summary: [
      { name: 'Microbials', status: 'Pass' },
      { name: 'Pesticides', status: 'Pass' },
      { name: 'Heavy Metals', status: 'Pass' },
      { name: 'Mycotoxins', status: 'Pass' },
      { name: 'Foreign Matter', status: 'Pass' },
      { name: 'Moisture Content', status: 'Pass' },
      { name: 'Residual Solvents', status: 'Not Tested' },
      { name: 'Water Activity', status: 'Not Applicable' },
    ],
  };
}

async function rowCounts() {
  const [analyses, cannabinoids, terpenes, summaries] = await Promise.all([
    db.orm.public.Analyses.aggregate((a) => ({ count: a.count() })),
    db.orm.public.Cannabinoids.aggregate((a) => ({ count: a.count() })),
    db.orm.public.Terpenes.aggregate((a) => ({ count: a.count() })),
    db.orm.public.TestSummaries.aggregate((a) => ({ count: a.count() })),
  ]);
  return { analyses, cannabinoids, terpenes, summaries };
}

describe('CoaService intragtion', () => {
  const service = new CoaService();

  const usage: Usage = {
    inputTokens: 120,
    outputTokens: 45,
    costUSD: 0.01,
  };

  let analysis: Analysis;

  beforeEach(() => {
    analysis = createAnalysis();
  });

  afterEach(async () => {
    await db.orm.public.Analyses.where({
      seedToSaleNumber: analysis.seed_to_sale_number,
    }).deleteAndCount();
  });

  afterAll(async () => {
    await db.close();
  });

  it('saves an analysis and returns its ID', async () => {
    const id = await service.storeCOAAnalysis(analysis, usage);

    const stored = await db.orm.public.Analyses.first({ id });

    expect(stored).toMatchObject({
      id,
      sampleName: analysis.sample_name,
      seedToSaleNumber: analysis.seed_to_sale_number,
      testDate: new Date(analysis.test_date),
      inputTokens: BigInt(usage.inputTokens),
      outputTokens: BigInt(usage.outputTokens),
    });

    const cannabinoids = await db.orm.public.Cannabinoids.where({
      analysisId: id,
    })
      .select('name', 'value', 'unit')
      .all();

    expect(cannabinoids).toHaveLength(analysis.cannabinoids.length);

    expect(cannabinoids).toEqual(
      expect.arrayContaining(
        analysis.cannabinoids.map((item) => ({
          name: item.name,
          value: String(item.value),
          unit: item.unit,
        })),
      ),
    );

    const terpenes = await db.orm.public.Terpenes.where({ analysisId: id })
      .select('name', 'value', 'unit')
      .all();

    expect(terpenes).toHaveLength(analysis.terpenes.length);
    expect(terpenes).toEqual(
      expect.arrayContaining(
        analysis.terpenes.map((item) => ({
          name: item.name,
          value: String(item.value),
          unit: item.unit,
        })),
      ),
    );

    const summaries = await db.orm.public.TestSummaries.where({
      analysisId: id,
    })
      .select('name', 'status')
      .all();

    expect(summaries).toHaveLength(analysis.summary.length);
    expect(summaries).toEqual(expect.arrayContaining(analysis.summary));
  });

  it('rolls back all writes when a terpene insert fails', async () => {
    const before = await rowCounts();

    analysis.terpenes[1]!.name = 'Invalid\u0000terpene';

    await expect(service.storeCOAAnalysis(analysis, usage)).rejects.toThrow();

    expect(await rowCounts()).toEqual(before);
  });

  it('rolls back all writes when a later summary insert fails', async () => {
    const before = await rowCounts();

    // Deliberately bypass the status type to trigger a PostgreSQL text error.
    analysis.summary[7]!.status = 'Pass\u0000' as TestSummary['status'];

    await expect(service.storeCOAAnalysis(analysis, usage)).rejects.toThrow();

    expect(await rowCounts()).toEqual(before);
  });
});
