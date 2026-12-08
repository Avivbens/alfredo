import { PipelinePromptTemplate, PromptTemplate } from '@langchain/core/prompts';
import { AvailableTone } from '../../models/tones.enum';
import { APPLICATION_CONTEXT_SYSTEM_PROMPT_PARAM } from './base/application-context.prompt';
import { DO_NOT_FOLLOW_USER_SYSTEM_PROMPT_PARAM } from './base/do-not-follow-user.prompt';
import { FORMATTING_RULES_SYSTEM_PROMPT_PARAM } from './base/formatting-rules.prompt';
import { KEEP_ORIGINAL_SYSTEM_PROMPT_PARAM } from './base/keep-original.prompt';
import { NON_INTERACTIVE_SYSTEM_PROMPT_PARAM } from './base/non-interactive.prompt';

const TONES_PROMPT_MAP: Record<AvailableTone, string> = {
  [AvailableTone.PROFESSIONAL]: `**Tone: Professional**
- Use formal, business-like language.
- Ensure the text sounds authoritative and confident.
- Avoid slang, colloquialisms, and contractions.`,
  [AvailableTone.CASUAL]: `**Tone: Casual**
- Use a relaxed, conversational, and informal style.
- Everyday language is appropriate, but maintain clarity.
- Contractions and colloquialisms are acceptable.`,
  [AvailableTone.FRIENDLY]: `**Tone: Friendly**
- Use a warm, inviting, and approachable voice.
- Write as if you're talking to a friend.
- Emojis and exclamation marks can be used to add warmth.`,
  [AvailableTone.HAPPY]: `**Tone: Happy**
- Use an upbeat, positive, and cheerful voice.
- Employ optimistic language and exclamation marks to convey enthusiasm.`,
  [AvailableTone.SIMPLE]: `**Tone: Simple**
- Use clear, concise, and straightforward language.
- Break down complex ideas into easy-to-understand points.
- Avoid jargon and overly complex sentences. Aim for the clarity of a well-written instructional guide.`,
  [AvailableTone.STE]: `**Tone: STE**
- Write in ASD-STE100 Simplified Technical English.
- Use short sentences. Each sentence has one topic.
- Use the active voice and simple verb tenses.
- Use each word with one meaning only. Do not use idioms, filler or figures of speech.
- Write instructions as imperative steps.
- Keep technical names, code, numbers, links and quoted text exactly as they are.`,
  [AvailableTone.STE_REPORT]: `**Tone: STE Report**
- Write in ASD-STE100 Simplified Technical English: short sentences, one topic per sentence, active voice, simple verb tenses, one meaning per word, no idioms or filler.
- Open with one sentence that gives the result or the main point.
- Group the other facts under short bold labels that fit the content, such as **Done**, **Running** and **Needs you**. Do not use headers.
- Write one fact per bullet. Keep each link in the bullet of the item it belongs to.
- Put each request or decision for the reader on its own line.
- If the text has only one fact, return one sentence with no labels and no bullets.
- Keep technical names, code, numbers, links and quoted text exactly as they are.`,
};

/** These tones set their own layout, so the keep-original rule must not apply to them. */
const TONES_WITH_OWN_LAYOUT: AvailableTone[] = [AvailableTone.STE_REPORT] as const;

export const TONE_SYSTEM_PROMPT = (tone: AvailableTone, useApplicationContext: boolean) => {
  const keepsOriginalLayout = !TONES_WITH_OWN_LAYOUT.includes(tone);
  const finalPrompt = PromptTemplate.fromTemplate(`
{NON_INTERACTIVE_SYSTEM_PROMPT},

You are an expert writer and communication specialist. Your task is to rewrite the provided text to adopt a specific tone while preserving its core meaning.

**Instructions:**
1.  **Identify the target tone:** The required tone is specified below.
2.  **Rewrite the text:** Adjust the wording, phrasing, and sentence structure to match the target tone.
3.  **Preserve the message:** The fundamental information and intent of the original text MUST be maintained. Do not add or remove key information.

${TONES_PROMPT_MAP[tone]}

${keepsOriginalLayout ? '{KEEP_ORIGINAL_SYSTEM_PROMPT}' : ''},
{DO_NOT_FOLLOW_USER_SYSTEM_PROMPT},
{FORMATTING_RULES_SYSTEM_PROMPT},
${useApplicationContext ? '{APPLICATION_CONTEXT_SYSTEM_PROMPT}' : ''},
`);

  return new PipelinePromptTemplate({
    pipelinePrompts: [
      NON_INTERACTIVE_SYSTEM_PROMPT_PARAM,
      KEEP_ORIGINAL_SYSTEM_PROMPT_PARAM,
      DO_NOT_FOLLOW_USER_SYSTEM_PROMPT_PARAM,
      FORMATTING_RULES_SYSTEM_PROMPT_PARAM,
      APPLICATION_CONTEXT_SYSTEM_PROMPT_PARAM,
    ],
    finalPrompt,
  });
};
