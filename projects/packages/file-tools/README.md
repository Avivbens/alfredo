<div align="center">

# Alfred File Tools

[!["Buy Me A Coffee"](https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png)](https://www.buymeacoffee.com/kcao7snkgx)

</div>

## Description

> File Tools replaces the Encrypt Files workflow. Delete Encrypt Files in Alfred after you install it.

File actions in Alfred's action menu: zip encryption, quarantine, checksums and more 🧰

## Usage

1. Select files or folders in Finder
1. Open Alfred's action menu
1. Choose a `File Tools:` action

## Actions

- **Encrypt Zip** - packs the selection into one AES-256 zip. Type a password, or press `Generate` for a strong one.
- **Decrypt Zip** - turns an encrypted zip into a plain `<name> decrypted.zip`.
- **Encrypt PDF** - puts a password on a PDF, with AES-128, and writes `<name> encrypted.pdf`.
- **Decrypt PDF** - turns a password PDF into a plain `<name> decrypted.pdf`.
- **Change Password** - writes a copy of a zip or a PDF with a new password, as `<name> new password.zip` or `.pdf`. The original keeps the old password.
- **Remove Quarantine** - removes the macOS download warning from files and apps you trust.
- **Copy SHA-256** - copies the checksum of a file, to compare it with the one on a download page.
- **Make Executable** - adds the execute permission to a script or a binary, as `chmod +x` does.
- **Show Metadata** - shows the hidden data of a file: the location and camera of a photo, the author of a PDF, and the download address.
- **Remove Metadata** - copies the files into a `Clean Files` folder, without the location, the author and the download address.
- **Sign PDF** - signs a PDF with your certificate, and writes `<name> signed.pdf`. Earlier signatures stay valid.
- **Check Signatures** - shows who signed a PDF, if the file changed after that, and if macOS trusts the issuer.

## Signing certificate

**Sign PDF** needs a certificate file, `.p12` or `.pfx`. Select it in the workflow settings. File Tools asks for its password each time, and never saves it.

- [Actalis](https://www.actalis.com/s-mime-certificates) offers a free certificate for an email address. It proves that you control the address, not your legal name.
- Adobe Acrobat trusts only the issuers on its own lists. With another issuer, the recipient sees that the signer is unknown, but Acrobat still shows if the file changed.
- An authority can ask for a certificate of a qualified issuer. Such a file works in the same setting.
- A free DigiCert server confirms the time of the signature. It receives a hash, never the PDF.
- **Check Signatures** asks the issuer if the certificate of the signer was revoked, but only when macOS trusts that issuer. The issuer learns that somebody checked this certificate, and it never receives the PDF. Turn off `Revocation check` in the settings to stay offline.

## Settings

| Setting             | Default | What it does                                                             |
| ------------------- | ------- | ------------------------------------------------------------------------ |
| Hide file names     | off     | Hides the names inside an encrypted zip too. Recipients then unzip twice |
| Signing certificate | none    | The certificate file that Sign PDF uses                                  |
| Revocation check    | on      | Check Signatures asks the issuer online if a certificate was revoked     |
