export type NormalizedKycStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'PENDING_REVIEW'
  | 'ACTION_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'REVERIFICATION_REQUIRED';

export type NormalizedLivenessStatus =
  | 'NOT_STARTED'
  | 'PENDING_REVIEW'
  | 'PASSED'
  | 'FAILED';

export interface StartKycInput {
  userId: string;
  country: string;
  method: string; // 'BVN' | 'NIN' | international document type
  identifier: string;
  firstName: string;
  lastName: string;
}

export interface KycProviderResult {
  provider: string;
  providerReference: string;
  status: NormalizedKycStatus;
  livenessStatus: NormalizedLivenessStatus;
  nextStep: string;
  rejectionReason?: string;
}

export interface VerificationProvider {
  readonly providerName: string;
  startKyc(input: StartKycInput): Promise<KycProviderResult>;
  verifyCode?(providerReference: string, code: string): Promise<KycProviderResult>;
  submitLiveness(providerReference: string, selfieBase64OrToken: string): Promise<KycProviderResult>;
  getStatus(providerReference: string): Promise<KycProviderResult>;
  handleWebhook(rawBody: string, signature?: string): Promise<KycProviderResult>;
}