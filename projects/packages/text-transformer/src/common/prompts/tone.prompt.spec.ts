import { describe, expect, it } from 'vitest';
import { AvailableTone } from '../../models/tones.enum';
import { TONE_SYSTEM_PROMPT } from './tone.prompt';

const KEEP_ORIGINAL_LAYOUT_RULE = 'Preserve Original Structure';

async function formatTonePrompt(tone: AvailableTone): Promise<string> {
  const prompt = TONE_SYSTEM_PROMPT(tone, false);

  return await prompt.format({});
}

describe('tone.prompt', () => {
  describe('TONE_SYSTEM_PROMPT', () => {
    it('should keep the original layout for the ste tone', async () => {
      const system = await formatTonePrompt(AvailableTone.STE);

      expect(system).toContain('**Tone: STE**');
      expect(system).toContain(KEEP_ORIGINAL_LAYOUT_RULE);
    });

    it('should drop the keep-original rule for the ste-report tone, because it changes the layout', async () => {
      const system = await formatTonePrompt(AvailableTone.STE_REPORT);

      expect(system).toContain('**Tone: STE Report**');
      expect(system).not.toContain(KEEP_ORIGINAL_LAYOUT_RULE);
    });

    it('should keep the original layout for the tones that existed before', async () => {
      const system = await formatTonePrompt(AvailableTone.SIMPLE);

      expect(system).toContain(KEEP_ORIGINAL_LAYOUT_RULE);
    });
  });
});
