const { resolve } = require('node:path');
const { author, description, homepage } = require('./package.json');
const { env } = require('node:process');

const README = `
#### Thank you for using Chrome Profile! ✨

This workflow has been created using Fast Alfred, a user-friendly workflow builder that simplifies the process of creating Alfred workflows.

## Features

- Finds every Chrome profile by itself - no list to keep up to date
- Fuzzy search by profile name, Google account name, email or organization
- Shows each profile with its Google picture, most recently used first

## Usage

1. Open Alfred and type \`cp\`
2. Type part of a profile name, account name, email or organization
3. Press Enter to open Chrome in that profile, or Command + Enter to open it in incognito
4. Type \`chromeclear\` to clear the cached profiles, so the next search reads Chrome again

## Configuration

- **Keyword**: the keyword that lists your profiles (default: \`cp\`)
- **Number of results**: the most profiles to show (default: 10)
- **Fuzzy search accuracy**: 0-10, a higher number matches more loosely (default: 4)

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
  updates: {
    bundleHelpers: true,
    userConfiguration: {
      checkUpdatesCheckbox: true,
    },
  },
  workflowMetadata: {
    name: 'Chrome Profile',
    category: 'Internet',
    createdby: author.name,
    webaddress: homepage,
    description,
    readme: README,
  },
  tabSize: 2,
};
