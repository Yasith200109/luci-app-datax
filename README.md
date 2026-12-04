# DataX — LuCI Data Usage Monitor

DataX is a lightweight LuCI application for viewing WAN traffic history and LAN device usage on OpenWrt/NoobWRT.

> **Status:** development build. Source validation is configured, but the package has not yet been built or installed on the target router. Do not treat it as a stable release.

## Current design

- WAN totals and history: vnStat 2.x JSON interface.
- Per-device accounting: nlbwmon CLI JSON output.
- Live speed: RX/TX byte-counter deltas sampled by the LuCI page; cumulative counters are shown separately.
- LAN device list: nlbwmon JSON filtered to the router's current `192.168.1.0/24` LAN; zero-MAC and modem-side records are excluded.
- Router WAN device default: `wwan0` (configurable). On the tested router, logical interface `modem` maps to device `wwan0`.
- LuCI menu: **Status → DataX**.
- Read-only data collection; settings are stored in DataX's own UCI config.

WAN totals and nlbwmon device totals are intentionally displayed as separate data sources. Do not add them together: they represent different accounting views and may not reconcile on every router configuration.

## Requirements

- OpenWrt/NoobWRT with LuCI and APK package management.
- `vnstat2`, `nlbwmon`, `luci-base`, `rpcd`, `ucode`.
- A matching SDK/build environment for the exact router firmware is required for a compatible APK.

## Build

The GitHub Actions workflow performs source checks on every push. To build an APK, provide a matching SDK archive URL as the repository Actions variable `DATAX_SDK_URL`, or enter it when manually dispatching the workflow.

The SDK must match the target firmware's OpenWrt revision, target/subtarget, libc and package ABI. A generic SDK may produce an APK that cannot be installed on a custom NoobWRT image.

## Install (after a compatible build)

Transfer the generated APK to the router, then install it with:

```sh
apk add --allow-untrusted /tmp/luci-app-datax_*.apk
/etc/init.d/rpcd restart
/etc/init.d/uhttpd restart
```

Check the package's dependencies and architecture before installing. Back up the router configuration first.

## Safety

DataX does not change WAN, firewall, modem, Wi-Fi, PassWall, FXS or routing configuration. Its backend accepts only fixed read operations and validates the configured interface name before reading counters or invoking vnStat.

## Development

Issues and pull requests are welcome. Please include the router model, firmware revision, target architecture, and relevant command output when reporting a compatibility issue.
