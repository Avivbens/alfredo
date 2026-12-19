import { describe, expect, it } from 'vitest';
import { toJxaScript } from './jxa-script.util';

function joinArguments(argv: string[]): string {
  const SEPARATOR = '+';

  function join(parts: string[]): string {
    return parts.join(SEPARATOR);
  }

  return join(argv);
}

function runScript(script: string, argv: string[]): unknown {
  return new Function('argv', `${script}\nreturn run(argv);`)(argv);
}

describe('jxa-script.util', () => {
  describe('toJxaScript', () => {
    it('should give a script whose `run` calls the function, with the helpers and constants that it holds', () => {
      const script = toJxaScript(joinArguments);

      expect(runScript(script, ['a', 'b'])).toBe('a+b');
    });
  });
});
