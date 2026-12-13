<div align="center">

# Alfred File Tools

[!["Buy Me A Coffee"](https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png)](https://www.buymeacoffee.com/kcao7snkgx)

</div>

## Description

> File Tools replaces the Encrypt Files workflow. Delete Encrypt Files in Alfred after you install it.

File actions in Alfred's action menu: encrypt files into a password-protected zip, decrypt it back, and remove the quarantine flag 🧰

## Features 🥷

- Pack any selection of files and folders into one encrypted zip
- AES-256 encryption, opened by Mac, iPhone, Windows and Linux unzip apps
- A strong generated password, copied without leaving it in clipboard history 🔑
- Turn an encrypted zip back into a plain zip with its password 🔓
- Remove the macOS quarantine flag from downloaded files and apps 🧹

## Usage

Select files or folders in Finder, open Alfred's action menu and choose an action.

### File Tools: Encrypt with Password

Type the password twice, and the zip appears next to the first selected item.
Or press `Generate` for a strong password - it is copied to the clipboard without landing in clipboard history.

The names of the files inside the zip stay readable without the password - only their contents are encrypted.
Turn on `Hide file names` in the workflow settings to hide them too - recipients then unzip twice.
To open it, use any unzip app with AES support, such as Keka, The Unarchiver or 7-Zip.

### File Tools: Decrypt Zip

Type the password of the selected zip, and a plain `<name> decrypted.zip` appears next to it.
The encrypted zip stays as it is.

### File Tools: Remove Quarantine

Removes the macOS quarantine flag from the selected files, apps and folders, with everything inside them.
Use it only on downloads you trust - macOS then opens them without its warning.
