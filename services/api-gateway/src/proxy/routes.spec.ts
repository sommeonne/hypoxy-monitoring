import { isPublicPath, resolveRoute } from './routes';

describe('gateway routes', () => {
  it.each(['/api/bookings', '/api/bookings/slots', '/api/schedule', '/api/schedule/hours'])(
    'sends %s to session-service, for signed-in users only',
    (path) => {
      expect(resolveRoute(path)).toBe('SESSION_SERVICE_URL');
      expect(isPublicPath(path)).toBe(false);
    },
  );
});
