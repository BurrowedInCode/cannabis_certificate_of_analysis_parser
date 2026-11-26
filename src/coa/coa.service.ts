import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  AnalysisInput,
  AnalysisResponse,
  AnalysisSummary,
  Usage,
} from './coa.types.js';
import { db } from '../prisma/db.js';

@Injectable()
export class CoaService {
  async storeCOAAnalysis(
    analysis: AnalysisInput,
    usage: Usage,
  ): Promise<string> {
    return db.transaction(async (tx) => {
      const created = await tx.orm.public.Analyses.create({
        sampleName: analysis.sampleName,
        seedToSaleNumber: analysis.seedToSaleNumber,
        sampleMatrix: analysis.sampleMatrix,
        testDate:
          analysis.testDate === null ? null : new Date(analysis.testDate),
        overallPass: analysis.overallPass,
        laboratoryName: analysis.laboratory.name,
        laboratoryAddress: analysis.laboratory.address,
        laboratoryPhone: analysis.laboratory.phone,
        laboratoryCertification: analysis.laboratory.certification,
        inputTokens: BigInt(usage.inputTokens),
        outputTokens: BigInt(usage.outputTokens),
      });

      for (const cannabinoid of analysis.cannabinoids) {
        await tx.orm.public.Cannabinoids.create({
          analysisId: created.id,
          name: cannabinoid.name,
          value: String(cannabinoid.value),
          unit: cannabinoid.unit,
        });
      }

      for (const terpene of analysis.terpenes) {
        await tx.orm.public.Terpenes.create({
          analysisId: created.id,
          name: terpene.name,
          value: String(terpene.value),
          unit: terpene.unit,
        });
      }

      for (const summary of analysis.summary) {
        await tx.orm.public.TestSummaries.create({
          analysisId: created.id,
          name: summary.name,
          status: summary.status,
        });
      }
      return created.id;
    });
  }
  async updateCOAAnalysis(
    id: string,
    analysis: AnalysisInput,
  ): Promise<string> {
    return db.transaction(async (tx) => {
      const updated = await tx.orm.public.Analyses.where({ id }).update({
        sampleName: analysis.sampleName,
        seedToSaleNumber: analysis.seedToSaleNumber,
        sampleMatrix: analysis.sampleMatrix,
        testDate:
          analysis.testDate === null ? null : new Date(analysis.testDate),
        overallPass: analysis.overallPass,
        laboratoryName: analysis.laboratory.name,
        laboratoryAddress: analysis.laboratory.address,
        laboratoryPhone: analysis.laboratory.phone,
        laboratoryCertification: analysis.laboratory.certification,
      });

      if (updated === null) {
        throw new NotFoundException(`Analysis ${id} does not exist`);
      }

      await tx.orm.public.Cannabinoids.where({
        analysisId: id,
      }).deleteAndCount();

      for (const cannabinoid of analysis.cannabinoids) {
        await tx.orm.public.Cannabinoids.create({
          analysisId: updated.id,
          name: cannabinoid.name,
          value: String(cannabinoid.value),
          unit: cannabinoid.unit,
        });
      }

      await tx.orm.public.Terpenes.where({
        analysisId: id,
      }).deleteAndCount();

      for (const terpene of analysis.terpenes) {
        await tx.orm.public.Terpenes.create({
          analysisId: updated.id,
          name: terpene.name,
          value: String(terpene.value),
          unit: terpene.unit,
        });
      }
      await tx.orm.public.TestSummaries.where({
        analysisId: id,
      }).deleteAndCount();

      for (const summary of analysis.summary) {
        await tx.orm.public.TestSummaries.create({
          analysisId: updated.id,
          name: summary.name,
          status: summary.status,
        });
      }

      return updated.id;
    });
  }

  async getAllCOAAnalyses(
    limit: number,
    offset: number,
  ): Promise<AnalysisSummary[]> {
    const rows = await db.orm.public.Analyses.select(
      'id',
      'sampleName',
      'seedToSaleNumber',
      'testDate',
      'overallPass',
    )
      .orderBy([(p) => p.testDate.desc(), (p) => p.id.desc()])
      .limit(limit)
      .offset(offset)
      .all();

    const summaries: AnalysisSummary[] = [];

    for (const row of rows) {
      const summary: AnalysisSummary = {
        ...row,
        testDate: row.testDate?.toISOString() ?? null,
      };

      summaries.push(summary);
    }
    return summaries;
  }

  async getCOAAnalysis(id: string): Promise<AnalysisResponse> {
    const row = await db.orm.public.Analyses.include('cannabinoids', (c) =>
      c.select('name', 'value', 'unit'),
    )
      .include('terpenes', (t) => t.select('name', 'value', 'unit'))
      .include('testSummaries', (s) => s.select('name', 'status'))
      .first({ id });

    if (row == null) {
      throw new NotFoundException(`Analysis ${id} does not exist`);
    }

    const analysis: AnalysisResponse = {
      sampleName: row.sampleName,
      seedToSaleNumber: row.seedToSaleNumber,
      sampleMatrix: row.sampleMatrix,
      overallPass: row.overallPass,
      testDate: row.testDate?.toISOString() ?? null,
      laboratory: {
        name: row.laboratoryName,
        address: row.laboratoryAddress,
        phone: row.laboratoryPhone,
        certification: row.laboratoryCertification,
      },
      cannabinoids: row.cannabinoids,
      terpenes: row.terpenes,
      summary: row.testSummaries,
    };

    return analysis;
  }

  async deleteCOAAnalysis(id: string): Promise<string> {
    const row = await db.orm.public.Analyses.where({ id }).delete();

    if (row == null) {
      throw new NotFoundException(`Analysis ${id} does not exist`);
    }

    return row.id;
  }
}
