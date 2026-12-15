import { describe, expect, it } from 'vitest';
import { withPassword } from './script-password.util';

function readPassword(script: string): unknown {
  return new Function(`${script}\nreturn PASSWORD;`)();
}

describe('script-password.util', () => {
  describe('withPassword', () => {
    it.each(['correct-horse', 'quote " and \\ slash', "it's `${here}`", 'line\nbreak', 'סיסמה 🔑'])(
      'should give the script the exact password %j, never a piece of script',
      (password) => {
        const script = withPassword('const after = 1;', password);

        expect(readPassword(script)).toBe(password);
      },
    );

    it('should keep the script after the password line', () => {
      const script = withPassword('run();', 'pw');

      expect(script).toBe('const PASSWORD = "pw";\nrun();');
    });
  });
});
