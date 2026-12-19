const { resolve } = require('node:path');
const { author, description, homepage } = require('./package.json');
const { env } = require('node:process');

const README = `
#### Thank you for using Quick Triggers! ✨

## Features

Run a macOS action with one key. The first trigger is Show Desktop.

## Usage

Alfred removes hotkeys on import, so set your key once: double-click the \`Hotkey\` trigger and press a key that you never type, such as F13 or \`§\`.

### Show Desktop

Press your key to move all windows aside and show the desktop. Press it again to bring the windows back.

## More triggers (TBD)

App Exposé, Mission Control, and full screen for the front app.

To view the workflow codebase, click here:
${homepage}
`.trim();

/**
 * @type {import('fast-alfred').FastAlfredConfig}
 */
module.exports = {
  bundlerOptions: {
    targetDir: resolve(__dirname, '../../../', 'dist', env.NX_TASK_TARGET_PROJECT, 'esbuild'),
  },
  workflowMetadata: {
    name: 'Quick Triggers',
    createdby: author.name,
    webaddress: homepage,
    description,
    readme: README,
  },
  tabSize: 2,
};
