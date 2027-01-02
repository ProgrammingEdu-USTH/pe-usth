import type { User } from 'src/generated/prisma';

export function isGuestUser(
  u: Pick<User, 'password' | 'email' | 'oauthProvider'>,
): boolean {
  return (
    u.password === '' && u.email.endsWith('@guest.local') && !u.oauthProvider
  );
}
