const { resolve } = require('node:path');
const { author, description, homepage } = require('./package.json');
const { env } = require('node:process');

const README = `
#### Thank you for using File Tools! ✨

## Usage

Select files or folders in Finder, open Alfred's action menu and choose a \`File Tools:\` action.

- **Encrypt Zip** - packs the selection into one AES-256 zip. Type a password, or press \`Generate\` for a strong one.
- **Decrypt Zip** - turns an encrypted zip into a plain \`<name> decrypted.zip\`.
- **Encrypt PDF** - puts a password on a PDF, with AES-128, and writes \`<name> encrypted.pdf\`.
- **Decrypt PDF** - turns a password PDF into a plain \`<name> decrypted.pdf\`.
- **Change Password** - writes a copy of a zip or a PDF with a new password, as \`<name> new password.zip\` or \`.pdf\`. The original keeps the old password.
- **Remove Quarantine** - removes the macOS download warning from files and apps you trust.
- **Copy SHA-256** - copies the checksum of a file, to compare it with the one on a download page.
- **Make Executable** - adds the execute permission to a script or a binary, as \`chmod +x\` does.
- **Show Metadata** - shows the hidden data of a file: the location and camera of a photo, the author of a PDF, and the download address.
- **Remove Metadata** - copies the files into a \`Clean Files\` folder, without the location, the author and the download address.
- **Sign PDF** - signs a PDF with your certificate, and writes \`<name> signed.pdf\`. Earlier signatures stay valid.
- **Check Signatures** - shows who signed a PDF, if the file changed after that, and if macOS trusts the issuer.

Turn on \`Hide file names\` in the workflow settings to hide the names inside an encrypted zip too.

## Signing certificate

**Sign PDF** needs a certificate file, \`.p12\` or \`.pfx\`. Select it in the workflow settings.

- [Actalis](https://www.actalis.com/s-mime-certificates) offers a free certificate for an email address. It proves that you control the address, not your legal name.
- Adobe Acrobat trusts only the issuers on its own lists. With another issuer, the recipient sees that the signer is unknown, but Acrobat still shows if the file changed.
- A free DigiCert server confirms the time of the signature. It receives a hash, never the PDF.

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
