# Growhub CE Firmware

Community Edition firmware for NIWA Growhub and Growhub+ ESP32 grow
controllers.

Growhub CE keeps Growhub hardware usable after Niwa's cloud shutdown. Once installed, the controller runs locally over WiFi with a built-in web UI. MQTT is optional.

## Proposed independent outlet control

This branch adds a saved AUTO/MANUAL mode for each outlet. On the Controls page,
choose each outlet's mode and switch manual outlets ON/OFF while the others
follow schedules. All Auto and All Manual remain under Control all outlets.
See [ADR 0005](docs/adr/0005-per-outlet-control-modes.md) for compatibility and
verification status. CE-to-CE OTA, native reboot, settings preservation and
independent outlet modes have been checked on physical hardware; the controller
owner has confirmed hardware validation complete. See the
[validation record](docs/VALIDATION-v1.2.5C.md) for the evidence.

## Mobile browser interface — proposed 1.2.6C

The browser interface now follows the Growhub Remote app: a compact device
header, temperature/humidity/light readings, grouped outlet controls, small
rename pencils, and Wi-Fi/device information. Schedules and Settings have their
own pages. Wi-Fi and setup-network advertising, device/time, MQTT, equipment,
firmware updates, and hardware overrides remain available.

Appearance defaults to light from 7 AM to 7 PM and dark overnight, using the
browser's local time. Always light / Always dark overrides are stored only in
that browser. The interface and its icons are served by the controller without
external fonts, scripts, or services. Existing API and form field contracts remain.

See [1.2.6C notes and validation scope](docs/RELEASE-NOTES-v1.2.6C.md).

## Install CE Firmware

Start here if you just want to put CE firmware on your Growhub:

1. Read the [install guide](docs/INSTALL.md).
2. Download `growhub-ce-first-flash-<version>.zip` from the latest GitHub Release.
3. Follow the wiring guide and run the included `flash-growhub-ce.sh` script.

First install from stock firmware requires UART. There is no stock-to-CE over-the-air install path. After CE is installed once, later CE updates can be done from the web UI.

Growhub CE is provided as-is, without warranty. Opening the controller and flashing third-party firmware can render the device unusable if wiring, power, or flashing steps are wrong. You are responsible for deciding whether to install it and for any damage, data loss, or device failure that may result.

## What You Need

- NIWA Growhub controller
- 3.3 V USB-to-TTL adapter, typically CP2102
- jumper wires
- macOS or Linux computer with `python3`
- internet access the first time the flash script installs `esptool`

Important: do not connect the adapter's `3.3V` or `VCC` pin to the Growhub. Power the Growhub from its own power supply.

## Current Status

Verified on bench:

- 3 physical controllers: 2 Growhub+ units and 1 original Growhub
- relay, sensor, front-button, operation-LED, malfunction-LED, WiFi, and OTA
  behavior on both product variants
- sensor board marking `SH_NP01_S_134368b_V1.1` +
  `SA-24-B 01.01.0644` on the two Growhub+ units

Current CE firmware supports:

- local WiFi setup through the built-in web UI
- 4 relay-controlled outlets
- local schedules and manual outlet control
- CE-to-CE OTA updates
- optional MQTT integration

The current release firmware and initial Command Center compatibility baseline
is `1.1.0C`.

The proposed development candidate is `1.2.7C`: shared controller names and clearer
Run Now guidance, following the mobile web redesign plus independent outlet modes, an
additive [local settings API](docs/HTTP-API.md), and the native
[Growhub Remote iOS companion](ios/GrowhubRemote/README.md). It preserves the
existing web/MQTT interfaces and earlier CE app compatibility. It is not a
published firmware release. The earlier 1.2.5C firmware passed the recorded
physical checks. The exact 1.2.6C UI image has now completed CE-to-CE OTA and
its restart on hardware, with all 91 saved settings preserved and the live
browser page and embedded assets verified.
See [1.2.7C candidate notes](docs/RELEASE-NOTES-v1.2.7C.md).
The new 1.2.7C image has local build and renderer checks; physical OTA evidence
above applies to 1.2.6C.

Known limitations:

- first install requires UART
- verified units do not have working CO2 hardware in CE
- the web UI is intended for trusted LAN use and has no authentication
- MQTT is intended for trusted local networks; TLS and username/password auth are not implemented in v1
- first-boot setup AP is open so WiFi can be configured

## After Install

On first boot, CE firmware creates a WiFi access point named:

```text
growhub_<last4mac>
```

Connect to that WiFi network, then open:

```text
http://192.168.4.1
```

From the web UI you can save WiFi credentials, name the device, configure outlets, create schedules, and later update firmware.

## Status LEDs

The blue/green operation LED reports connectivity; the red malfunction LED
reports a blocking automation warning:

| LED | Pattern | Meaning |
|---|---|---|
| Operation | 3 fast pulses + pause | Setup AP available through automatic fallback or the physical-button override |
| Operation | Fast blink | WiFi disconnected; waiting for the setup AP fallback timeout |
| Operation | Slow blink | WiFi connected; configured/enabled MQTT broker is disconnected |
| Operation | Solid ON | WiFi connected; MQTT is connected or intentionally not enabled |
| Red malfunction | 2 fast pulses + pause | A schedule needs valid time, but time is not set yet |
| Red malfunction | OFF | No blocking wall-time warning |

The time-needed pattern appears only when an active AUTO schedule uses a wall-clock condition, such as a light/fan time window or pump allowed window. Sensor-based conditions and pump intervals without an allowed window can still run without valid time.
Sensor-data warnings are shown in the web UI/status payloads, not as a separate LED pattern in v1.

## Updating Later

Use `firmware.bin` for CE-to-CE updates. Do not use `merged-firmware.bin` or the first-flash ZIP for normal OTA updates.

Supported update paths:

- web UI: firmware URL
- web UI: local `firmware.bin` upload
- MQTT: publish a firmware URL to `growhub/<MAC>/ota`

See [docs/OTA.md](docs/OTA.md) for details.

## Documentation

- [Install guide](docs/INSTALL.md): first-flash walkthrough for normal users
- [Hardware reference](docs/HARDWARE.md): UART pads, GPIO map, sensor notes, partition table
- [OTA reference](docs/OTA.md): update behavior and release artifacts
- [MQTT reference](docs/MQTT.md): topics and payloads
- [Command Center integration](docs/COMMAND-CENTER.md): companion-app firmware contract
- [Release process](docs/RELEASES.md): maintainer packaging and GitHub Releases
- [v1.1.0C release notes](docs/RELEASE-NOTES-v1.1.0C.md): release scope, verification, and compatibility notes
- [Development guide](docs/DEVELOPMENT.md): building from source
- [Security policy](SECURITY.md): trusted-LAN threat model
- [Why UART is required](docs/adr/0003-uart-required-first-flash.md): stock-to-CE install rationale
