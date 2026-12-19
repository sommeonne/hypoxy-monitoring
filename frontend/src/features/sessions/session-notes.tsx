import { SESSION_NOTES_MAX_LENGTH, type SessionDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { sessionsApi } from '@/api/sessions';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';

function ReadOnlyNotes({ notes }: { notes: string | null }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Doctor’s notes</CardTitle>
      </CardHeader>
      <CardContent>
        {notes ? (
          <p className="text-xs leading-6 whitespace-pre-wrap">{notes}</p>
        ) : (
          <p className="text-muted-foreground text-xs">
            Your doctor left no notes for this session.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function EditableNotes({ session }: { session: SessionDto }) {
  const queryClient = useQueryClient();
  const saved = session.notes ?? '';
  const [draft, setDraft] = useState(saved);
  const [lastSaved, setLastSaved] = useState(saved);
  const isDirty = draft !== lastSaved;
  const blocker = useUnsavedChangesGuard(isDirty);

  // Take notes that changed on the server (another tab) while there is no local edit.
  const [serverNotes, setServerNotes] = useState(saved);
  if (saved !== serverNotes) {
    setServerNotes(saved);
    if (!isDirty) {
      setDraft(saved);
      setLastSaved(saved);
    }
  }

  const save = useMutation({
    mutationFn: (notes: string) =>
      sessionsApi.updateNotes(session.id, { notes: notes.trim() ? notes : null }),
    onSuccess: (updated, notes) => {
      queryClient.setQueryData(queryKeys.session(updated.id), updated);
      setLastSaved(notes);
      toast.success('Notes saved');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const tooLong = draft.length > SESSION_NOTES_MAX_LENGTH;
  const submit = () => {
    if (!isDirty || tooLong || save.isPending) return;
    save.mutate(draft);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes</CardTitle>
        <CardDescription>
          The patient sees these notes in their cabinet and in the report.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Textarea
            aria-label="Session notes"
            placeholder="How did the patient feel? Any symptoms, changes to the plan?"
            className="min-h-28"
            value={draft}
            error={
              tooLong ? `Use at most ${String(SESSION_NOTES_MAX_LENGTH)} characters` : undefined
            }
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={cn(
                'text-muted-foreground text-[11px] tabular-nums',
                tooLong && 'text-destructive',
              )}
            >
              {draft.length} / {SESSION_NOTES_MAX_LENGTH}
              {isDirty ? ' · not saved' : ''}
            </span>
            <div className="flex gap-2">
              {isDirty ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDraft(lastSaved);
                  }}
                >
                  Discard
                </Button>
              ) : null}
              <Button type="submit" size="sm" disabled={!isDirty || tooLong || save.isPending}>
                {save.isPending ? <Spinner data-icon="inline-start" /> : null}
                Save notes
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => {
          if (!open && blocker.state === 'blocked') blocker.reset();
        }}
        title="Leave without saving?"
        description="Your notes for this session are not saved."
        confirmLabel="Leave"
        cancelLabel="Stay"
        destructive
        onConfirm={() => {
          if (blocker.state === 'blocked') blocker.proceed();
        }}
      />
    </Card>
  );
}

export function SessionNotes({ session, editable }: { session: SessionDto; editable: boolean }) {
  return editable ? (
    <EditableNotes key={session.id} session={session} />
  ) : (
    <ReadOnlyNotes notes={session.notes} />
  );
}
