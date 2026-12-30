# Incense Timer

Live site: [https://peterkuo.github.io/incense-timer/](https://peterkuo.github.io/incense-timer/)
App directory: [https://peterkuo.github.io/webApps/](https://peterkuo.github.io/webApps/)

A quiet, minimalist incense stick timer designed for phones, tablets, and desktops. Choose **5, 15, 25, 30, or 45 minutes**, slide to light the tip, and let the breathing ember and drifting wisps of smoke mark time without clock anxiety.

## Highlights

- **Slide to light**: Drag the switch right (or swipe gently across the incense tip) to spark the ember.
- **Lightweight smoke & falling ash**: Offscreen-cached canvas particles paired with a fine laminar ribbon render smooth curling smoke without heavy fluid simulations or battery drain.
- **Tilt & touch steering**: Tilt your phone gently (optional permission on iOS) or drag across the canvas on any device to sway the smoke.
- **No countdown anxiety**: Remaining time stays hidden by default; tap the screen to glimpse an approximate estimate or toggle faint display in **? → Preferences**.
- **Natural ash & singing bowl chime**: Ash lengthens and drops softly into the censer mound. When the stick burns down, a synthesized Web Audio bronze singing bowl chimes gently. No silent audio keep-alive is used.
- **Real-world desk backdrop & framing**: Import, drag-and-drop, or paste a photo of your own desk under **? → Background**, align the censer onto your tabletop with soft depth-of-field blur, and lock the framing locally on your device.
- **18 languages & offline ready**: Automatic browser language detection with full translations across 18 locales, plus a standalone downloadable offline HTML copy.

## Platforms & limitations

- Works on modern iOS/iPadOS Safari, Android Chrome, and desktop browsers.
- **Audio notice**: Lock screen, background tabs, or a hardware silent switch can mute browser audio. Use **? → Preview bowl** to check volume before starting.
- **Wake Lock**: Optional screen wake lock is requested only while burning (when supported by the browser). No silent audio loop is used.
- **Device tilt**: Requires browser motion permission on iOS 13+; touch/mouse smoke steering always works as a fallback.

## Privacy & page views

All preferences, active burn timestamps, and daily counts stay strictly in local device storage (`localStorage`). Zero external CDNs or runtime assets are loaded.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/incense-timer/` using a random cache buster. URL parameters, fragments, user preferences, and actions are excluded. Local previews, offline launches, and downloaded HTML files skip counting.

## Install & offline use

- **iPhone / iPad**: Open in Safari → **Share** → **Add to Home Screen** → **Add**.
- **Android**: Open in Chrome → **⋮** → **Install** or **Add to Home screen**.
- **Offline HTML**: Press `Ctrl+S` / `⌘S` or open **? → Download offline HTML** to save a self-contained copy.

Browser tabs check for updates when opened online. Installed home screen apps only update when you choose **? → Check for updates and install**.

## Development

Requires Node.js 22.15+ (or 24+) and Git:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
