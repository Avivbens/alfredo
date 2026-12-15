import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readExtendedAttributes } from './extended-attributes.service';

/** Mocked because CI runs on Linux, which has no `xattr` and no `plutil` */
const { execFileAsync, stdinEnd } = vi.hoisted(() => ({ execFileAsync: vi.fn(), stdinEnd: vi.fn() }));

/** The real `execFile` carries a custom promisified form whose promise holds the child, so the mock does too. */
vi.mock('node:child_process', () => ({
  execFile: Object.assign(vi.fn(), { [Symbol.for('nodejs.util.promisify.custom')]: execFileAsync }),
}));

const FILE = '/t/installer.dmg';
/** `xattr -px` prints the bytes as spaced hex on several lines */
const HEX_DUMP = '62 70 6C 69 73 74 30 30 \nA2 01 02\n';

function toExecution(stdout: string): Promise<unknown> {
  const result = Promise.resolve({ stdout, stderr: '' });

  return Object.assign(result, { child: { stdin: { end: stdinEnd } } });
}

/** Answers as the tools do: xattr lists names, prints one value, or dumps hex, and plutil answers the last dump */
function answerWith(names: string[], lists: Record<string, string[]>): void {
  let lastAttribute = '';
  execFileAsync.mockImplementation((bin: string, args: string[]) => {
    if (bin === '/usr/bin/plutil') {
      return toExecution(JSON.stringify(lists[lastAttribute]));
    }

    if (args[0] === '-px') {
      lastAttribute = args[1] ?? '';
      return toExecution(HEX_DUMP);
    }

    if (args[0] === '-p') {
      return toExecution('0081;65a1b2c3;Safari;F1E2D3C4\n');
    }

    return toExecution(`${names.join('\n')}\n`);
  });
}

describe('extended-attributes.service', () => {
  beforeEach(() => {
    execFileAsync.mockReset();
    stdinEnd.mockReset();
  });

  describe('readExtendedAttributes', () => {
    it('should name the app that downloaded a quarantined file', async () => {
      answerWith(['com.apple.quarantine'], {});

      const section = await readExtendedAttributes(FILE);

      expect(section).toEqual({ title: 'Extended attributes', fields: [{ label: 'Quarantine', value: 'Safari' }] });
    });

    it('should decode the download addresses from their binary property list', async () => {
      answerWith(['com.apple.metadata:kMDItemWhereFroms'], {
        'com.apple.metadata:kMDItemWhereFroms': ['https://example.com/a.dmg', 'https://example.com/'],
      });

      const section = await readExtendedAttributes(FILE);

      expect(section.fields).toEqual([
        { label: 'Where from', value: 'https://example.com/a.dmg, https://example.com/' },
      ]);
      expect(execFileAsync).toHaveBeenCalledWith('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '-']);
      expect(stdinEnd).toHaveBeenCalledWith(Buffer.from('62706c6973743030a20102', 'hex'));
    });

    it('should show Finder tags by name, without the color index', async () => {
      answerWith(['com.apple.metadata:_kMDItemUserTags'], {
        'com.apple.metadata:_kMDItemUserTags': ['Red\n6', 'Work'],
      });

      const section = await readExtendedAttributes(FILE);

      expect(section.fields).toEqual([{ label: 'Tags', value: 'Red, Work' }]);
    });

    it('should list the attributes it cannot decode by name', async () => {
      answerWith(['com.apple.provenance', 'com.apple.quarantine', 'com.apple.lastuseddate#PS'], {});

      const section = await readExtendedAttributes(FILE);

      expect(section.fields).toEqual([
        { label: 'Quarantine', value: 'Safari' },
        { label: 'Other', value: 'com.apple.provenance, com.apple.lastuseddate#PS' },
      ]);
    });

    it('should give no fields for a file without attributes', async () => {
      answerWith([], {});

      const section = await readExtendedAttributes(FILE);

      expect(section.fields).toEqual([]);
    });
  });
});
