import { File01Icon, Mail01Icon, Pdf01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { reportsApi, type ReportFormat } from '@/api/sessions';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { getErrorMessage } from '@/lib/api-client';
import { saveBlob } from '@/lib/download';

const FILE_EXTENSIONS: Record<ReportFormat, string> = { pdf: 'pdf', excel: 'xlsx' };

export function ReportActions({
  sessionId,
  fileName,
  patientEmail,
  canEmail,
}: {
  sessionId: string;
  fileName: string;
  patientEmail: string | null;
  canEmail: boolean;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const download = useMutation({
    mutationFn: async (format: ReportFormat) => {
      const blob = await reportsApi.download(sessionId, format);
      saveBlob(blob, `${fileName}.${FILE_EXTENSIONS[format]}`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const email = useMutation({
    mutationFn: () => reportsApi.email(sessionId),
    onSuccess: () => {
      setConfirmOpen(false);
      toast.success(patientEmail ? `Report sent to ${patientEmail}` : 'Report sent');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const busy = (format: ReportFormat) => download.isPending && download.variables === format;

  return (
    <>
      <Button
        variant="outline"
        disabled={download.isPending}
        onClick={() => {
          download.mutate('pdf');
        }}
      >
        {busy('pdf') ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <HugeiconsIcon icon={Pdf01Icon} strokeWidth={2} data-icon="inline-start" />
        )}
        PDF
      </Button>
      <Button
        variant="outline"
        disabled={download.isPending}
        onClick={() => {
          download.mutate('excel');
        }}
      >
        {busy('excel') ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <HugeiconsIcon icon={File01Icon} strokeWidth={2} data-icon="inline-start" />
        )}
        Excel
      </Button>
      {canEmail ? (
        <>
          <Button
            variant="tonal"
            onClick={() => {
              setConfirmOpen(true);
            }}
          >
            <HugeiconsIcon icon={Mail01Icon} strokeWidth={2} data-icon="inline-start" />
            Email report
          </Button>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Email the report?"
            description={
              patientEmail
                ? `The PDF report goes to ${patientEmail}.`
                : 'The PDF report goes to the email of the patient.'
            }
            confirmLabel="Send report"
            pending={email.isPending}
            onConfirm={() => {
              email.mutate();
            }}
          />
        </>
      ) : null}
    </>
  );
}
