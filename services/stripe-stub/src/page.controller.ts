import { Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import type { StubSession } from './model';
import { StubService } from './stub.service';
import { StripeError } from './stripe-error';

const escape = (text: string): string =>
  text.replace(/[&<>"']/g, (character) => `&#${String(character.charCodeAt(0))};`);

/** The stand-in for Stripe's hosted Checkout page. */
@ApiExcludeController()
@Controller('demo-pay')
export class PageController {
  constructor(private readonly stub: StubService) {}

  @Get(':id')
  show(
    @Param('id') id: string,
    @Query('declined') declined: string | undefined,
    @Res() res: Response,
  ): void {
    const session = this.find(id);
    res
      .status(session ? 200 : 404)
      .set({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      })
      .send(
        session ? this.page(session, declined === '1') : html('<p>This page does not exist.</p>'),
      );
  }

  @Post(':id/pay')
  pay(@Param('id') id: string, @Res() res: Response): void {
    const session = this.find(id);
    if (session?.status !== 'open') {
      res.redirect(303, `/demo-pay/${encodeURIComponent(id)}`);
      return;
    }
    try {
      this.stub.pay(id);
    } catch (error) {
      if (!(error instanceof StripeError)) throw error;
      // It expired at this moment. The page says so.
      res.redirect(303, `/demo-pay/${session.id}`);
      return;
    }
    res.redirect(303, session.success_url.replace('{CHECKOUT_SESSION_ID}', session.id));
  }

  @Post(':id/decline')
  decline(@Param('id') id: string, @Res() res: Response): void {
    res.redirect(303, `/demo-pay/${encodeURIComponent(id)}?declined=1`);
  }

  private find(id: string): StubSession | null {
    try {
      return this.stub.session(id);
    } catch (error) {
      if (error instanceof StripeError) return null;
      throw error;
    }
  }

  private page(session: StubSession, declined: boolean): string {
    const amount = new Intl.NumberFormat('en-IE', {
      style: 'currency',
      currency: session.currency,
    }).format(session.amount_total / 100);
    const summary = `<p>${escape(this.stub.description(session.id))}</p><p class="amount" data-testid="stub-amount">${escape(amount)}</p>`;
    const back = session.cancel_url
      ? `<a href="${escape(session.cancel_url)}" data-testid="stub-back">Back to the clinic</a>`
      : '';
    if (session.status !== 'open') {
      const text =
        session.status === 'complete' ? 'This payment is complete.' : 'This page has expired.';
      return html(`${summary}<p role="status" data-testid="stub-closed">${text}</p>${back}`);
    }
    const action = `/demo-pay/${session.id}`;
    return html(`${summary}
      ${declined ? '<p role="alert" data-testid="stub-declined">Your card was declined.</p>' : ''}
      <form method="post" action="${action}/pay"><button data-testid="stub-pay">Pay</button></form>
      <form method="post" action="${action}/decline"><button class="plain" data-testid="stub-decline">Decline</button></form>
      ${back}`);
  }
}

function html(content: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Demo payment</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 24rem; margin: 10vh auto; padding: 0 1rem; }
  h1 { font-size: 1.25rem; }
  .amount { font-size: 2rem; font-weight: 600; margin: 0 0 1rem; }
  button { width: 100%; padding: .75rem; margin-bottom: .5rem; font: inherit; border-radius: .5rem;
    border: 1px solid #1f6feb; background: #1f6feb; color: #fff; cursor: pointer; }
  button.plain { background: transparent; color: inherit; border-color: #888; }
  [role=alert] { color: #c4320a; }
</style>
</head>
<body>
<h1>Demo payment. No real money.</h1>
${content}
</body>
</html>`;
}
