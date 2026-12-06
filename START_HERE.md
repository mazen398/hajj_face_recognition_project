# AMAN (أمان): start here

AMAN is a web platform for the Hajj use case. Its core feature is facial
recognition: give it a photo and it finds the closest enrolled person,
shows their reference photo and gives a confidence score. It also has a
control center, reports with PDF export and a scripted assistant (these are
proof-of-concept pages with simulated data). It works in English and Arabic.

Everything runs on your own laptop. No internet service is involved.

## Easiest way: let Claude set it up

1. Get the folder: clone it from GitHub (`git clone <repository link>`) or
   unzip the copy you were given, for example onto your Desktop.
2. Open the folder in **Claude Code** (the Claude desktop app's Code tab, or
   `claude` in a terminal inside the folder).
3. Say: **"Set up and run this project. Read START_HERE.md first."**

Claude will install what is missing and start the platform.

## Or do it yourself (about 5 minutes)

1. Install **Python 3.10 or newer** from https://www.python.org/downloads/
   (on Windows tick "Add python.exe to PATH" in the installer).
2. Install **Bun**. In PowerShell: `winget install Oven-sh.Bun`
   (macOS or Linux: `curl -fsSL https://bun.sh/install | bash`).
   Close and reopen the terminal afterwards.
3. Open a terminal in this folder and run, once:

   ```
   bun run setup
   ```

4. Then, every time you want to use it:

   ```
   bun run dev
   ```

5. Open **http://localhost:5173** in your browser. Keep the terminal open while
   you use it; Ctrl+C stops it.

The first start trains the models: about a minute for the first photo set,
a few more minutes for the second. After that it starts quickly.

## Notes for Claude (setting this up for a colleague)

- `bun run setup` (setup.ts) creates `.venv`, installs `requirements.txt` into
  it, installs `web/` packages, and checks that `datasets/dataset1` and
  `datasets/dataset2` contain one folder per person.
- `bun run dev` (dev.ts) starts the Python API on port 8000 and the Vite web
  app on port 5173. If either port is already in use, it says so and exits.
- Python needs `opencv-contrib-python` (LBPH lives in `cv2.face`); do not also
  install plain `opencv-python`.
- README.md explains the architecture and what is real versus simulated.

## Please keep in mind

- The `datasets` folder contains photos of real people (research volunteers
  and public figures). Keep it inside the team and do not post it publicly.
- This is a prototype. The recognition works well on photos taken like the
  reference photos (same pose and framing) and poorly on ordinary phone
  photos from other angles. People who are not enrolled still get the
  closest enrolled name, with a low confidence score.
