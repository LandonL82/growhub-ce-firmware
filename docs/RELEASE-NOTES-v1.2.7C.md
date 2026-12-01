# Proposed Growhub CE 1.2.7C — shared names and Run Now guidance

This is a follow-up to the pending 1.2.6C browser redesign, not a published
upstream release. The included iOS companion is version 1.0.0, build 7.

## Behavior

- Growhub Remote renames write only the controller's existing `dev_name` field,
  through the native settings API or the earlier standard CE form adapter.
  Readback confirms the saved name. No firmware update is required for that
  shared-name write on supported earlier CE releases.
- The original GrowHub ID remains below the chosen name. The phone caches the
  controller name and picks up browser changes on its next status refresh.
- Old phone-only names migrate when that controller is opened and still uses
  its original default name. Existing custom controller names take precedence.
  Names follow the firmware's 32-byte limit and reject control characters.
  Clearing the app's name field restores the original GrowHub ID as its name.
- The browser heading, page title and rename prefill follow names from status
  polling. A focused or modified Device and time name field is preserved.
- A disabled pump Run Now action explains Manual mode, a disabled schedule,
  or saved clock/allowed-hours requirements. Enabling a schedule does not
  switch an outlet to Auto. Pump execution and relay semantics are unchanged.

## Validation — December 1, 2026

- Production firmware compile and verified OTA/first-flash packaging passed.
- Production C renderer under ASan/UBSan passes normal, unavailable-sensor,
  maximum escaped-name and Manual pump cases; disabled Manual pumps have
  explanatory text and no Run Now command link.
- JavaScript checks cover name polling, rename prefill, literal text rendering,
  preserved unsaved/focused edits, controller identity, and appearance changes.
- Existing HTTP parameter, settings snapshot and outlet/schedule checks pass.
- Swift protocol tests cover native/legacy name writes, identity protection,
  old-alias migration rules, UTF-8 limits, concurrent edits and exact name
  readback (including numeric-looking names).
- iPhone simulator journeys pass name editing, shared Device and time names
  in both directions, stable original IDs and the compact header. An iPad
  simulator also passes the shared-name journey.
- All 27 Swift tests pass with the optional read-only integration enabled
  against the installed 1.2.6C controller (native settings API, 91 fields).
  That integration reads settings; it does not rename or operate hardware.

This image has not been installed on physical hardware. The recorded physical
OTA, settings preservation and live-browser checks in the 1.2.6C notes apply to
that earlier image. Simulator and host tests do not establish a new physical
relay or pump acceptance run. GitHub checks may require maintainer approval.
