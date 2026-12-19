import { UserWarning01Icon } from '@hugeicons/core-free-icons';
import { EmptyState } from '@/components/common/states';

export function UnlinkedAccount() {
  return (
    <EmptyState
      icon={UserWarning01Icon}
      title="Your account is not linked to a patient card"
      description="Ask your clinic to check the email on your patient card. It must match the Google account you sign in with."
    />
  );
}
