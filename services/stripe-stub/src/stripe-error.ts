/** An error with the status and the body that Stripe answers. */
export class StripeError extends Error {
  constructor(
    readonly status: number,
    readonly type: 'invalid_request_error' | 'idempotency_error' | 'api_error',
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }

  toBody(): { error: { type: string; message: string; code?: string } } {
    return {
      error: { type: this.type, message: this.message, ...(this.code ? { code: this.code } : {}) },
    };
  }
}

export const invalid = (message: string, code?: string): StripeError =>
  new StripeError(400, 'invalid_request_error', message, code);

export const missing = (what: string, id: string): StripeError =>
  new StripeError(404, 'invalid_request_error', `No such ${what}: '${id}'`, 'resource_missing');
