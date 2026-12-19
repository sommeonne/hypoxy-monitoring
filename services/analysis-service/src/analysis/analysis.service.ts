import { Injectable, Logger } from '@nestjs/common';
import {
  CRITICAL_ALERTS_STREAM,
  evaluateVitals,
  type CriticalReading,
  type MeasurementDto,
  type VitalAnomaly,
} from '@hypoxy/contracts';
import { RedisService } from '@hypoxy/nest-common';

/** One alert per session and vital in this window, so a value that stays critical does not flood the doctor. */
export const ALERT_COOLDOWN_SECONDS = 30;
/** The stream keeps about this many entries. */
const STREAM_MAX_LENGTH = 10_000;

export const cooldownKey = (sessionId: string, vital: string): string =>
  `alert:cooldown:${sessionId}:${vital}`;

@Injectable()
export class AnalysisService {
  private readonly logger = new Logger(AnalysisService.name);

  constructor(private readonly redis: RedisService) {}

  /**
   * Checks a live reading. Raises an alert when at least one vital becomes critical that was
   * not already reported in the cooldown window. Returns the reading that was raised, if any.
   */
  async analyze(measurement: MeasurementDto): Promise<CriticalReading | null> {
    const anomalies = evaluateVitals(measurement);
    if (anomalies.length === 0) return null;

    const fresh = await this.claimCooldowns(measurement.sessionId, anomalies);
    if (fresh.length === 0) return null;

    const reading: CriticalReading = {
      patientId: measurement.patientId,
      sessionId: measurement.sessionId,
      measurementId: measurement.id,
      values: {
        spo2: measurement.spo2,
        heartRate: measurement.heartRate,
        respiratoryRate: measurement.respiratoryRate,
        tidalVolume: measurement.tidalVolume,
        o2Percentage: measurement.o2Percentage,
      },
      reasons: anomalies.map((anomaly) => anomaly.message),
    };
    await this.redis.client.xadd(
      CRITICAL_ALERTS_STREAM,
      'MAXLEN',
      '~',
      STREAM_MAX_LENGTH,
      '*',
      'payload',
      JSON.stringify(reading),
    );
    this.logger.warn(
      { sessionId: measurement.sessionId, reasons: reading.reasons },
      'Critical reading',
    );
    return reading;
  }

  private async claimCooldowns(
    sessionId: string,
    anomalies: VitalAnomaly[],
  ): Promise<VitalAnomaly[]> {
    const claimed = await Promise.all(
      anomalies.map((anomaly) =>
        this.redis.client.set(
          cooldownKey(sessionId, anomaly.key),
          '1',
          'EX',
          ALERT_COOLDOWN_SECONDS,
          'NX',
        ),
      ),
    );
    return anomalies.filter((_anomaly, index) => claimed[index] === 'OK');
  }
}
