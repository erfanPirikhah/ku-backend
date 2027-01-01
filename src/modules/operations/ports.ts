export interface Device<T> {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  read(signal: AbortSignal): Promise<T>;
}
export type QuantometerAdapter = Device<{
  sample: string;
  values: Record<string, string>;
  measured: string;
}>;
export type WeighingAdapter = Device<{ reading: string; kg: string; measured: string }>;
export interface Warehouse {
  available(batchId: string): Promise<string>;
}
export interface ProductionOrder {
  exists(reference: string): Promise<boolean>;
}
export interface QualityControl {
  certificate(batchId: string): Promise<string>;
}
export interface Signature {
  verify(document: string, signature: string): Promise<boolean>;
}
export interface ApprovalProvider {
  approved(instructionId: string, level: string): Promise<boolean>;
}
