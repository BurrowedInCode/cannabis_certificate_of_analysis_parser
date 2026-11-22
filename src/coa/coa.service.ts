import { Injectable } from '@nestjs/common';
import { Analysis, Usage } from './coa.types.js';
import { db } from '../prisma/db.js';

@Injectable()
export class CoaService {
  async storeCOAAnalysis(analysis: Analysis, usage: Usage): Promise<string> {
    return db.transaction(async (tx) => {
      const created = await tx.orm.public.Analyses.create({
        sampleName: analysis.sample_name,
        seedToSaleNumber: analysis.seed_to_sale_number,
        sampleMatrix: analysis.sample_matrix,
        testDate: new Date(analysis.test_date),
        overallPass: analysis.overall_pass,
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
}
