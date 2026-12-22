import { IsEnum, IsUUID } from 'class-validator';
import { PaymentStatus, type PaymentStateInput } from '@hypoxy/contracts';

export class PaymentStateDto implements PaymentStateInput {
  @IsUUID()
  paymentId!: string;

  @IsEnum(PaymentStatus)
  status!: PaymentStatus;
}
