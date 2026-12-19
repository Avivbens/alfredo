const { resolve } = require('node:path');
const { author, description, homepage } = require('./package.json');
const { env } = require('node:process');

const README = `
#### Thank you for using Quick Triggers! ✨

## Features

Show the desktop with one key.

## Usage

Alfred removes hotkeys on import, so set your key once: double-click the \`Hotkey\` trigger and press a key that you never type, such as F13 or \`§\`.

### Show Desktop

Press your key to move all windows aside and show the desktop. Press it again to bring the windows back.

From a full-screen app, the key first moves you to your desktop Space, then shows the desktop. The app stays full screen in its own Space.
Press the key again to bring the windows back and go back to that app. If you pick another app first, the next press only shows the desktop.

### Permissions

The first time, macOS can ask you to let Alfred control Finder. Allow it, because the workflow brings Finder to the front to leave a full-screen Space.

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
