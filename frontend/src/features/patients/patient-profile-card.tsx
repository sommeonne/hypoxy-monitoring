import { ageOn, formatVital, hasBaselineVitals, type PatientDto } from '@hypoxy/contracts';
import { InfoList } from '@/components/common/info-list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { bodyMassIndex, formatDate, formatNumber } from '@/lib/format';

export function PatientProfileCard({
  patient,
  title = 'Profile',
  onAddBaseline,
}: {
  patient: PatientDto;
  title?: string;
  /** For the doctor: opens the baseline form. The patient's own view leaves it out. */
  onAddBaseline?: () => void;
}) {
  const bmi = bodyMassIndex(patient.height, patient.weight);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <InfoList
          items={[
            { label: 'Card number', value: patient.cardNumber },
            {
              label: 'Group',
              value: patient.group ? `Group ${String(patient.group.number)}` : 'No group',
            },
            {
              label: 'Date of birth',
              value: `${formatDate(patient.dateOfBirth)} (${String(ageOn(patient.dateOfBirth))} years)`,
            },
            { label: 'Gender', value: patient.gender },
            { label: 'Height', value: `${formatNumber(patient.height)} cm` },
            {
              label: 'Weight',
              value: `${formatNumber(patient.weight, patient.weight % 1 ? 1 : 0)} kg${bmi ? ` · BMI ${formatNumber(bmi, 1)}` : ''}`,
            },
            {
              label: 'Phone',
              value: (
                <a className="text-primary hover:underline" href={`tel:${patient.phone}`}>
                  {patient.phone}
                </a>
              ),
            },
            {
              label: 'Email',
              value: (
                <a className="text-primary hover:underline" href={`mailto:${patient.email}`}>
                  {patient.email}
                </a>
              ),
            },
          ]}
        />
        <InfoList
          items={[{ label: 'Address', value: patient.address }]}
          className="sm:grid-cols-1"
        />
        <div className="space-y-2">
          <p className="font-brand text-xs font-semibold">Baseline vitals</p>
          <InfoList
            className="grid-cols-3 sm:grid-cols-3"
            items={[
              { label: 'Heart rate', value: formatVital('heartRate', patient.baselineHeartRate) },
              {
                label: 'Resp. rate',
                value: formatVital('respiratoryRate', patient.baselineRespiratoryRate),
              },
              {
                label: 'Tidal volume',
                value: formatVital('tidalVolume', patient.baselineTidalVolume),
              },
            ]}
          />
          {hasBaselineVitals(patient) ? null : onAddBaseline ? (
            <div className="bg-warning-container text-warning-container-foreground flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2">
              <p className="text-[11px] leading-4">A session cannot start without them.</p>
              <Button size="sm" variant="outline" onClick={onAddBaseline}>
                Add baseline vitals
              </Button>
            </div>
          ) : (
            <p className="text-muted-foreground text-[11px]">
              Your doctor records them at your first visit, before the first session.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
