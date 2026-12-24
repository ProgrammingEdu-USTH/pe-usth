import { WerkzeugScryptHasher } from './werkzeug-scrypt-hasher';
import { WerkzeugPBKDF2Hasher } from './werkzeug-pbkdf2-hasher';

export async function checkPassword(
  stored: string,
  raw: string,
): Promise<boolean> {
  if (stored.startsWith('scrypt:')) {
    return WerkzeugScryptHasher.verify(raw, stored);
  }
  if (stored.startsWith('pbkdf2:')) {
    return WerkzeugPBKDF2Hasher.verify(raw, stored);
  }
  return false;
}
