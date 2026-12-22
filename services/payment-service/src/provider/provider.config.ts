import type { ConfigService } from '@nestjs/config';
import { isDemoMode, PaymentProvider } from '@hypoxy/contracts';

export type ProviderConfig =
  | { kind: 'none' }
  | { kind: typeof PaymentProvider.Stripe; secretKey: string; webhookSecret: string }
  | { kind: typeof PaymentProvider.Stub; url: URL; webhookSecret: string };

const TEST_KEY = /^(sk|rk)_test_\w+$/;

/** Stripe with a test key, the stub on a demo server, or no online payment. Never real money. */
export function readProviderConfig(config: ConfigService): ProviderConfig {
  if (config.get<string>('PAYMENTS_ENABLED') === 'false') return { kind: 'none' };
  const secretKey = config.get<string>('STRIPE_SECRET_KEY')?.trim();
  if (secretKey) {
    if (!TEST_KEY.test(secretKey)) {
      // Do not put the key in the message: it goes to the log.
      throw new Error('STRIPE_SECRET_KEY must be a Stripe test key: sk_test_... or rk_test_...');
    }
    const webhookSecret = config.get<string>('STRIPE_WEBHOOK_SECRET')?.trim();
    if (!webhookSecret) throw new Error('STRIPE_WEBHOOK_SECRET must be set with STRIPE_SECRET_KEY');
    return { kind: PaymentProvider.Stripe, secretKey, webhookSecret };
  }
  if (isDemoMode({ DEMO_MODE: config.get<string>('DEMO_MODE') })) {
    return {
      kind: PaymentProvider.Stub,
      url: new URL(config.get<string>('STRIPE_STUB_URL', 'http://stripe-stub:12111')),
      webhookSecret: config.getOrThrow<string>('STUB_WEBHOOK_SECRET'),
    };
  }
  return { kind: 'none' };
}
