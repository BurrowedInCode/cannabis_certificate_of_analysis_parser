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
import type {
  AnalysisInput,
  TestSummaryInput,
  Usage,
} from '../src/coa/coa.types.js';
import { db } from '../src/prisma/db.js';
import { NotFoundException } from '@nestjs/common';

function createAnalysis(): AnalysisInput {
  return {
    laboratory: {
      name: 'Integration Test Laboratory',
      address: '123 Test Street',
      phone: '555-0100',
      certification: 'TEST-CERT-001',
    },
    sampleName: 'Integration test flower',
    seedToSaleNumber: `integration_${randomUUID()}`,
    sampleMatrix: 'Flower',
    testDate: '2026-01-01T12:00:00.000Z',
    overallPass: true,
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

  let analysis: AnalysisInput;

  beforeEach(() => {
    analysis = createAnalysis();
  });

  afterEach(async () => {
    await db.orm.public.Analyses.where({
      seedToSaleNumber: analysis.seedToSaleNumber,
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
      sampleName: analysis.sampleName,
      seedToSaleNumber: analysis.seedToSaleNumber,
      sampleMatrix: analysis.sampleMatrix,
      testDate: analysis.testDate === null ? null : new Date(analysis.testDate),
      overallPass: analysis.overallPass,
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

  it('round-trips a stored analysis through getAllCOAAnalyses', async () => {
    analysis.testDate = '2026-01-02T07:00:00-05:00';
    analysis.overallPass = false;

    const id = await service.storeCOAAnalysis(analysis, usage);

    // Include existing test data without assuming this record is on page one.
    const { count } = await db.orm.public.Analyses.aggregate((a) => ({
      count: a.count(),
    }));
    const summaries = await service.getAllCOAAnalyses(count, 0);

    expect(summaries.filter((summary) => summary.id === id)).toEqual([
      {
        id,
        sampleName: analysis.sampleName,
        seedToSaleNumber: analysis.seedToSaleNumber,
        testDate: '2026-01-02T12:00:00.000Z',
        overallPass: false,
      },
    ]);
  });

  it('round-trips a stored analysis through getCOAAnalysis', async () => {
    analysis.testDate = '2026-01-02T07:00:00-05:00';
    analysis.overallPass = false;

    const id = await service.storeCOAAnalysis(analysis, usage);
    const detail = await service.getCOAAnalysis(id);

    expect(detail).toMatchObject({
      laboratory: analysis.laboratory,
      sampleName: analysis.sampleName,
      seedToSaleNumber: analysis.seedToSaleNumber,
      sampleMatrix: analysis.sampleMatrix,
      testDate: '2026-01-02T12:00:00.000Z',
      overallPass: false,
    });

    // Relation order is unspecified; verify every record and the exact counts.
    expect(detail.cannabinoids).toEqual(
      expect.arrayContaining(
        analysis.cannabinoids.map((item) => ({
          ...item,
          value: String(item.value),
        })),
      ),
    );
    expect(detail.cannabinoids).toHaveLength(analysis.cannabinoids.length);
    expect(detail.terpenes).toEqual(
      expect.arrayContaining(
        analysis.terpenes.map((item) => ({
          ...item,
          value: String(item.value),
        })),
      ),
    );
    expect(detail.terpenes).toHaveLength(analysis.terpenes.length);
    expect(detail.summary).toEqual(expect.arrayContaining(analysis.summary));
    expect(detail.summary).toHaveLength(analysis.summary.length);

    expect(() => JSON.stringify(detail)).not.toThrow();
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
    analysis.summary[7]!.status = 'Pass\u0000' as TestSummaryInput['status'];

    await expect(service.storeCOAAnalysis(analysis, usage)).rejects.toThrow();

    expect(await rowCounts()).toEqual(before);
  });

  it('round-trips a stored analysis through updateCOAAnalysis', async () => {
    const id = await service.storeCOAAnalysis(analysis, usage);

    analysis.terpenes[0] = { name: 'updated terp', value: 1, unit: '%' };

    const updated = await service.updateCOAAnalysis(id, analysis);
    const detail = await service.getCOAAnalysis(updated);

    expect(detail.terpenes).toEqual(
      expect.arrayContaining([
        {
          name: 'updated terp',
          value: '1',
          unit: '%',
        },
      ]),
    );
  });

  it('throws NotFoundException when the analysis does not exist', async () => {
    await expect(
      service.updateCOAAnalysis(randomUUID(), analysis),
    ).rejects.toThrow(NotFoundException);
  });

  it('rolls back an update when a terpene insert fails', async () => {
    const id = await service.storeCOAAnalysis(analysis, usage);
    const before = await service.getCOAAnalysis(id);

    analysis.sampleName = 'Should be invalid';
    analysis.cannabinoids[0]!.value = 99;
    analysis.terpenes[1]!.name = 'Invalid\u0000terpene';

    await expect(service.updateCOAAnalysis(id, analysis)).rejects.toThrow();

    const after = await service.getCOAAnalysis(id);

    expect(after.sampleName).toBe(before.sampleName);
    expect(after.cannabinoids).toEqual(
      expect.arrayContaining(before.cannabinoids),
    );

    expect(after.cannabinoids).toHaveLength(before.cannabinoids.length);

    expect(after.terpenes).toEqual(expect.arrayContaining(before.terpenes));
    expect(after.terpenes).toHaveLength(before.terpenes.length);
  });

  it('deletes a stored analysis and its related children', async () => {
    const id = await service.storeCOAAnalysis(analysis, usage);

    await expect(service.deleteCOAAnalysis(id)).resolves.toBe(id);

    const children = await Promise.all([
      db.orm.public.Cannabinoids.where({ analysisId: id }).all(),
      db.orm.public.Terpenes.where({ analysisId: id }).all(),
      db.orm.public.TestSummaries.where({ analysisId: id }).all(),
    ]);

    for (const rows of children) {
      expect(rows).toHaveLength(0);
    }
    await expect(service.getCOAAnalysis(id)).rejects.toThrow(NotFoundException);
  });

  it('deletes analysis without affecting others', async () => {
    const id = await service.storeCOAAnalysis(analysis, usage);

    const second = createAnalysis();
    second.sampleName = 'second analysis';
    const secondId = await service.storeCOAAnalysis(second, usage);

    try {
      const before = await service.getCOAAnalysis(secondId);

      await expect(service.deleteCOAAnalysis(id)).resolves.toBe(id);
      await expect(service.getCOAAnalysis(id)).rejects.toThrow(
        NotFoundException,
      );

      const after = await service.getCOAAnalysis(secondId);

      expect(after).toEqual({
        ...before,
        cannabinoids: expect.arrayContaining(before.cannabinoids),
        terpenes: expect.arrayContaining(before.terpenes),
        summary: expect.arrayContaining(before.summary),
      });

      for (const key of ['cannabinoids', 'terpenes', 'summary'] as const) {
        expect(after[key]).toHaveLength(before[key].length);
      }
    } finally {
      await db.orm.public.Analyses.where({
        id: secondId,
      }).deleteAndCount();
    }
  });
});
