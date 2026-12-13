const { resolve } = require('node:path');
const { author, description, homepage } = require('./package.json');
const { env } = require('node:process');

const README = `
#### Thank you for using File Tools! ✨

## Features

Pack the files and folders you select into one zip, encrypted with AES-256 behind a password.
Turn an encrypted zip back into a plain zip.
Remove the macOS quarantine flag from downloaded files and apps.

## Usage

Select files or folders in Finder, open Alfred's action menu and choose an action.

### File Tools: Encrypt with Password

Type the password twice, and the zip appears next to the first selected item.
Or press \`Generate\` for a strong password - it is copied to the clipboard without landing in clipboard history.

The names of the files inside the zip stay readable without the password - only their contents are encrypted.
Turn on \`Hide file names\` in the workflow settings to hide them too - recipients then unzip twice.
To open it, use any unzip app with AES support, such as Keka, The Unarchiver or 7-Zip.

### File Tools: Decrypt Zip

Type the password of the selected zip, and a plain \`<name> decrypted.zip\` appears next to it.
The encrypted zip stays as it is.

### File Tools: Remove Quarantine

Removes the macOS quarantine flag from the selected files, apps and folders, with everything inside them.
Use it only on downloads you trust - macOS then opens them without its warning.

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
    name: 'File Tools',
    createdby: author.name,
    webaddress: homepage,
    description,
    readme: README,
  },
  tabSize: 2,
};
