import { isRouteErrorResponse, useRouteError } from 'react-router';
import { BrandMark } from '@/components/layout/brand';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getErrorMessage } from '@/lib/api-client';
import { NotFoundPage } from './not-found-page';

/** Catches render errors in a route, so one broken page never blanks the whole app. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  return (
    <div className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <BrandMark className="mb-2" />
          <CardTitle className="text-lg">Something went wrong</CardTitle>
          <CardDescription>
            The page hit an unexpected error. Reload it, and if it happens again, tell the team what
            you did.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <pre className="bg-muted text-muted-foreground max-h-32 overflow-auto rounded-md p-3 text-[11px] whitespace-pre-wrap">
            {isRouteErrorResponse(error)
              ? `${String(error.status)} ${error.statusText}`
              : getErrorMessage(error)}
          </pre>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                window.location.reload();
              }}
            >
              Reload
            </Button>
            <ButtonLink variant="outline" to="/">
              Home page
            </ButtonLink>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
