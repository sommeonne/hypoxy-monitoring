import { useState, type ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from './confirm-dialog';

interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When true, closing asks before the changes are thrown away. */
  isDirty: boolean;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function FormDialog({
  open,
  onOpenChange,
  isDirty,
  title,
  description,
  children,
  className,
}: FormDialogProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && isDirty) {
            setConfirmOpen(true);
            return;
          }
          onOpenChange(next);
        }}
      >
        <DialogContent className={cn('gap-5 sm:max-w-lg', className)}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Discard changes?"
        description="You have changes that are not saved. They will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          setConfirmOpen(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
