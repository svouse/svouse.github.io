# svouse.github.io

## Editing the site with the portal

1. Open Terminal and run:

   ```
   cd ~/svouse.github.io
   npm run portal
   ```

2. It opens in your browser. If it doesn't, go to <http://localhost:4567>.
3. Make your changes, then click **save draft** or **publish**.
4. When you're done, press `Ctrl+C` in Terminal to stop it.

The portal only works on this computer. It isn't part of the public site.

### What the buttons do

- **save draft** writes your changes to this computer only.
- **publish** saves, commits and pushes to the live site, which usually updates within a few minutes. The note it asks for goes in the public git history. It also pushes any earlier commits that haven't been pushed yet, and lists them first.

### Good to know

- The inanity with the latest date is the one visitors see first.
- On the studio notes tab, drag the note and scan boxes in the preview to move them.
- Images can be JPG, PNG or HEIC. They are shrunk to 2400px at most and their location data is removed.
- Audio can be MP3, M4A or WAV. It is uploaded as is.
- Deleting an entry doesn't delete its image or audio file from `assets/`.

### If something goes wrong

- **"Port 4567 is busy"**: the portal is probably already open. Try <http://localhost:4567>.
- **"The portal has stopped"**: run `npm run portal` again, and leave the browser page open so you keep your text.
- **"The files changed since this page loaded"**: copy anything unsaved, then reload the page.
- **The push to GitHub failed**: your work is still committed on this computer. If GitHub has newer changes, run `git pull`, then publish again.

### Where things live

| What | Where |
| --- | --- |
| Inanities | `_data/inanities.json` |
| Notes, scans and sounds | `_data/up_to.json` |
| Uploaded images | `assets/images/inanities/` |
| Uploaded audio | `assets/audio/` |
| The portal itself | `_portal/` |

## Previewing the whole site

`npm run dev` builds the site and serves it at <http://localhost:4000>.
