# Score Timer

Section-by-section timing for a score: bars, time signatures, beat units, steady tempos and
smooth rit./accel. ramps, rehearsal marks with their start times, a tempo map, and the bars
needed to reach a target length.

One page (`www/index.html`) built two ways:

- **Windows:** an Electron app. Pieces are saved as files in `Documents\Score Timer\Pieces`.
- **Android:** a Capacitor app. Pieces are saved in the app's own storage; Export shares a copy.

## Getting a build
Every push to `main` builds both on GitHub Actions and publishes them under **Releases**:

- `Score-Timer-win64-buildN.zip`: unzip anywhere and run `Score Timer.exe`.
- `Score-Timer-buildN.apk`: open the release on the tablet in Chrome, tap the `.apk`, Install.
  Installing a newer build over an older one keeps your pieces.

## Updating
Replace `www/index.html` with the new page and push. On Windows you can also drop a new
`Score Timer.html` next to `Score Timer.exe` (it's used in place of the built-in page) and restart.

## Files
- `www/index.html`: the whole app (fonts inlined so it works offline).
- `electron/`: the Windows wrapper (`main.js` saves files, `preload.js` is the bridge).
- `android/`: the Capacitor Android project.
- `build/`: app icons.
- `android/app/score-sideload.keystore`: a fixed key for personal sideloading only, so each
  build can update the last one. It is not a Play Store key.
