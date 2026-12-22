import { BrandMark } from '@/components/layout/brand';
import { ButtonLink } from '@/components/ui/button-link';
import { useDocumentTitle } from '@/hooks/use-document-title';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="flex min-h-[70svh] flex-col items-center justify-center gap-6 px-4 text-center">
      <BrandMark className="size-12" />
      <div className="space-y-2">
        <p className="text-primary font-brand text-5xl font-bold tabular-nums">404</p>
        <h1 className="text-xl font-semibold">This page flatlined</h1>
        <p className="text-muted-foreground text-sm">The link is wrong, or the page moved.</p>
      </div>
      <ButtonLink to="/">Back to the home page</ButtonLink>
    </div>
  );
}
