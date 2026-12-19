import { z } from 'zod';

// The page's Content Security Policy blocks `new Function`. Without this, Zod probes it and the
// browser logs a CSP violation on every page load. Imported first in main.tsx, before any schema.
z.config({ jitless: true });
