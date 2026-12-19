const { resolve } = require('node:path');
const { author, description, homepage } = require('./package.json');
const { env } = require('node:process');

const README = `
#### Thank you for using Quick Triggers! ✨

## Features

Run a macOS action with one key. The first trigger is Show Desktop.

## Usage

### Set your key

Alfred removes hotkeys when you import a workflow, so set your key once:

1. Open this workflow in Alfred Preferences
2. Double-click the \`Hotkey\` trigger
3. Press the one key that you want, then save

Use a key that you never type, such as F13 to F19 or \`§\`. A plain letter key stops that letter from typing in every app.

### Show Desktop

Press your key to move all windows aside and show the desktop. Press it again to bring the windows back.

## More triggers (TBD)

* App Exposé - the windows of the front app
* Mission Control
* Toggle full screen for the front app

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
