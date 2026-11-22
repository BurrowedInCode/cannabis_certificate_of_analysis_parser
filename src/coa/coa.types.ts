export interface Laboratory {
  name: string;
  address: string;
  phone: string;
  certification: string;
}

export interface Cannabinoid {
  name: string;
  value: number;
  unit: '%';
}

export interface Terpene {
  name: string;
  value: number;
  unit: '%';
}

export interface TestSummary {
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

export interface Analysis {
  laboratory: Laboratory;
  sample_name: string;
  seed_to_sale_number: string;
  sample_matrix: string;
  test_date: string;
  overall_pass: boolean;
  cannabinoids: Cannabinoid[];
  terpenes: Terpene[];
  summary: TestSummary[];
}

export interface AnalysisSummary {
  id: string;
  sample_name: string;
  seed_to_sale_number: string;
  test_date: string;
  overall_pass: boolean;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  costUSD: number;
}
