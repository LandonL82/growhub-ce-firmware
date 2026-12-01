# Proposed Growhub CE 1.2.6C — mobile browser interface

This is the mobile web follow-up to the pending 1.2.5C contribution. It is not
a published upstream firmware release. It does not require an iOS app update.

## Behavior

- App-style device header with the original GrowHub identity, a small name
  pencil, connection indication, and an information button for address,
  firmware, MAC, signal, uptime, time, setup-network state and Command Center.
- Compact temperature, humidity and raw light readings. Invalid temperature
  and humidity show Unavailable instead of zero.
- Grouped outlet rows with shared equipment labels, power switches and an
  independent Auto/Manual selector. A successful command is followed by status
  readback. Network failures show an error instead of optimistic success.
- Controls, Schedules and Settings navigation. Settings groups retain all prior
  fields, including the setup-network preference and its five-minute fallback,
  Wi-Fi scan/forget, MQTT, time sources, equipment assignments, official/manual
  firmware updates, reset/reboot and the separate hardware override page.
- Automatic appearance: light at 07:00–18:59 and dark at 19:00–06:59, using the
  browser clock. The browser checks the time each minute. Always light and
  Always dark are available; the choice is stored in that browser, not NVS.
- CSS, JavaScript and small vector icons are served from the controller's
  firmware flash. No CDN, web framework, external font or network dependency.
- Existing local API endpoints and form fields are preserved. Without
  JavaScript all sections and ordinary form controls remain available.
- Device and settings values used by the new HTML are escaped. Equipment name
  changes send only that label. Controller name edits use the controller's
  existing saved name; iOS controller aliases remain local to the app.

## Validation — December 1, 2026

The host rendering test compiles the actual production C renderer with hardware
substitutes under AddressSanitizer/UBSan. Normal, missing-sensor and maximum-length
escaped-field cases produce complete pages and retain the settings fields and
four isolated outlet command forms. This test is included in PR CI.

Local checks:

- Production firmware compilation and verified OTA/first-flash packaging.
- `python3 scripts/test-web-ui.py`: production renderer, buffer boundaries,
  duplicate form/element protection, retained configuration fields, isolated
  outlet parameters and invalid-sensor display.
- `node tests/web_ui_theme_test.js`: 07:00/19:00 boundaries, minute-driven
  changes and persisted overrides. `node --check firmware/web/ui.js` also passes.
- Existing exact HTTP parameter, native settings snapshot and relay/schedule
  regression tests pass.
- Browser checks against production-rendered HTML with a simulated controller:
  390px controls and Settings; 320px Schedules and equipment forms without page
  overflow; light/dark selection; shared-label rename dialog; one-outlet Manual
  and power requests with readback and the other outlet modes preserved. Rename
  controls remain usable after a save. A refused command keeps the last confirmed
  mode/state, shows an error, and restores usable controls. Browser console reports no errors.

The browser interaction tests above used a local test server and operated no
physical relays. After rediscovering the controller at its changed DHCP address,
the owner authorized the new image's installation. The following additional
physical checks completed on December 1, 2026:

| Check | Observation |
|---|---|
| Exact-image OTA | Uploaded the artifact identified below from 1.2.5C through `/ota_upload`; the controller returned HTTP 200 `OK`. |
| OTA restart | The same controller identity returned online reporting 1.2.6C with a fresh uptime. This was the OTA restart, not an additional standalone reboot test. |
| Saved settings | All 91 exported settings fields matched their pre-upload values exactly. |
| Hardware override and modes | The operation-LED preference and the saved per-outlet manual-ownership mask were unchanged. No reset or hardware-setting change was performed. |
| Relay boot state | All four manual outputs started OFF, as designed. No relay commands were issued by this validation. |
| Live UI and assets | The root page and hardware-override page returned HTTP 200; controller-served CSS and JavaScript bytes matched the built source exactly. |
| Live browser | Controls and Settings rendered on the real controller at phone width; original identity, saved outlet labels, valid sensors and new firmware version were visible. No browser console errors were reported. |

Private before/after snapshots were retained locally and are not included in the
repository. No device addresses, MACs or user network details are published here.
The earlier physical relay acceptance and separate reboot observations remain
scoped to the exact 1.2.5C image in its [validation record](VALIDATION-v1.2.5C.md).
The new checks above do not claim another hands-on physical-relay acceptance run.

![Production-rendered mobile interface using simulated readings and outlets](images/web-ui-1.2.6-light.jpg)

## Built artifact

- Embedded version: `1.2.6C`.
- OTA image: 1185040 bytes; 43760 bytes free in the 1,228,800-byte OTA slot.
- SHA-256: `887a7bc9c8ce58097448068b3eb9c150f2aea9ed7e307c5572789d0444c082ca`.
- Verified first-flash ZIP and matching OTA image are generated locally under
  `dist/growhub-ce-v1.2.6C/`; no public firmware release has been created.
