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

## Settings

| Setting         | Default | What it does                                                             |
| --------------- | ------- | ------------------------------------------------------------------------ |
| Hide file names | off     | Hides the names inside an encrypted zip too. Recipients then unzip twice |
