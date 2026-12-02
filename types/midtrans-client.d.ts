declare module "midtrans-client" {
  export interface MidtransApiConfig {
    isProduction?: boolean;
    serverKey?: string;
    clientKey?: string;
  }

  export interface SnapTransactionParameter {
    transaction_details: {
      order_id: string;
      gross_amount: number;
    };
    item_details?: {
      id: string;
      name: string;
      price: number;
      quantity: number;
      brand?: string;
      category?: string;
    }[];
    customer_details?: {
      first_name?: string;
      last_name?: string;
      email?: string;
      phone?: string;
    };
    expiry?: {
      duration: number;
      unit: "second" | "minute" | "hour" | "day";
    };
    [key: string]: unknown;
  }

  export interface SnapTransactionResult {
    token: string;
    redirect_url: string;
  }

  export interface MidtransTransactionStatus {
    order_id?: string;
    transaction_status?: string;
    fraud_status?: string;
    payment_type?: string;
    gross_amount?: string;
    status_code?: string;
    signature_key?: string;
    transaction_id?: string;
    paid_at?: string;
    [key: string]: unknown;
  }

  export class Snap {
    constructor(config?: MidtransApiConfig);
    apiConfig: MidtransApiConfig;
    createTransaction(
      parameter: SnapTransactionParameter | string,
    ): Promise<SnapTransactionResult>;
    createTransactionToken(
      parameter: SnapTransactionParameter | string,
    ): Promise<string>;
    createTransactionRedirectUrl(
      parameter: SnapTransactionParameter | string,
    ): Promise<string>;
    transaction: {
      status(orderId: string): Promise<MidtransTransactionStatus>;
      notification(
        notificationJson: string | Record<string, unknown>,
      ): Promise<MidtransTransactionStatus>;
      cancel(orderId: string): Promise<MidtransTransactionStatus>;
      deny(orderId: string): Promise<MidtransTransactionStatus>;
      expire(orderId: string): Promise<MidtransTransactionStatus>;
    };
  }

  export class CoreApi {
    constructor(config?: MidtransApiConfig);
    apiConfig: MidtransApiConfig;
    transaction: {
      status(orderId: string): Promise<MidtransTransactionStatus>;
      notification(
        notificationJson: string | Record<string, unknown>,
      ): Promise<MidtransTransactionStatus>;
      cancel(orderId: string): Promise<MidtransTransactionStatus>;
      deny(orderId: string): Promise<MidtransTransactionStatus>;
      expire(orderId: string): Promise<MidtransTransactionStatus>;
    };
  }
}
