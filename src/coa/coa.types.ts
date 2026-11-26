export interface Laboratory {
  name: string | null;
  address: string | null;
  phone: string | null;
  certification: string | null;
}

export interface AnalyteInput {
  name: string;
  value: number;
  unit: '%';
}

export interface TestSummaryInput {
  name:
    | 'Microbials'
    | 'Pesticides'
    | 'Heavy Metals'
    | 'Mycotoxins'
    | 'Foreign Matter'
    | 'Moisture Content'
    | 'Residual Solvents'
    | 'Water Activity';
  status: 'Pass' | 'Fail' | 'Not Tested' | 'Not Applicable';
}

export interface AnalyteResponse {
  name: string | null;
  // Preserve database decimal precision instead of converting to a JS number.
  value: string | null;
  unit: string | null;
}

export interface TestSummaryResponse {
  name: string | null;
  status: string | null;
}

export interface AnalysisInput {
  laboratory: Laboratory;
  sampleName: string | null;
  seedToSaleNumber: string | null;
  sampleMatrix: string | null;
  testDate: string | null;
  overallPass: boolean | null;
  cannabinoids: AnalyteInput[];
  terpenes: AnalyteInput[];
  summary: TestSummaryInput[];
}

export interface AnalysisResponse {
  laboratory: Laboratory;
  sampleName: string | null;
  seedToSaleNumber: string | null;
  sampleMatrix: string | null;
  testDate: string | null;
  overallPass: boolean | null;
  cannabinoids: AnalyteResponse[];
  terpenes: AnalyteResponse[];
  summary: TestSummaryResponse[];
}

export interface AnalysisSummary {
  id: string;
  sampleName: string | null;
  seedToSaleNumber: string | null;
  testDate: string | null;
  overallPass: boolean | null;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  costUSD: number;
}
