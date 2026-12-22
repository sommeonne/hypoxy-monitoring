import { Page, PageHeader } from '@/components/common/page';
import { ErrorState } from '@/components/common/states';
import { Skeleton } from '@/components/ui/skeleton';
import { PatientProfileCard } from '@/features/patients/patient-profile-card';
import { DoctorCard } from './doctor-card';
import { UnlinkedAccount } from './unlinked-account';
import { useMyCare } from './use-my-patient';

export function ProfilePage() {
  const { patientId, patient, doctor } = useMyCare();

  return (
    <Page>
      <PageHeader
        title="Profile and doctor"
        description="Your card at the clinic. Ask your doctor to correct anything that is wrong."
      />
      {!patientId ? (
        <UnlinkedAccount />
      ) : patient.isPending ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-32" />
        </div>
      ) : patient.isError ? (
        <ErrorState
          error={patient.error}
          title="Could not load your card"
          onRetry={() => void patient.refetch()}
        />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <PatientProfileCard patient={patient.data} title="Your card" />
          </div>
          <DoctorCard
            doctor={doctor.data}
            loading={doctor.isPending && doctor.fetchStatus !== 'idle'}
            error={doctor.isError}
          />
        </div>
      )}
    </Page>
  );
}
