# WebTime

A Chrome extension for tracking and managing time spent across websites — inspired by Apple's Screen Time UI.

## Features

- **Weekly analytics** — bar chart showing daily browsing time for the past 7 days with a daily average and avg line
- **Today's activity** — expandable list of every site visited today, sorted by time spent
- **Website limits** — set per-site daily time limits with live progress tracking
- **Automatic tracking** — time is recorded in the background as you browse, flushed every minute via the Alarms API

## Installation

1. Clone or download this repo
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** and select the `webtime` folder

The extension icon will appear in your toolbar. Click it to open the popup.

## Usage

### Viewing activity
- The popup opens to a weekly chart with your daily average
- Click **See All Activity** to expand a breakdown of every site visited today

### Setting limits
- Scroll to the **Limit Usage** section
- Click **+ Add Website Limit**
- Enter a domain (e.g. `youtube.com`) and a time limit
- A progress bar shows how much of the limit you've used today
- The bar turns red when you've hit your limit
- Click **×** next to any limit to remove it

## Project structure

```
webtime/
├── manifest.json
└── src/
    ├── popup.html          # Extension popup
    ├── popup.css           # Styles (dark, Screen Time-inspired)
    ├── blocked.html        # Page shown when a limit is reached
    ├── blocked.css
    ├── scripts/
    │   ├── popup.js        # Popup UI logic
    │   ├── background.js   # Service worker — time tracking
    │   └── blocked.js      # Blocked page logic
    └── icons/
```

## Permissions

| Permission | Reason |
|---|---|
| `activeTab` | Detect the current tab's domain |
| `storage` | Persist usage data and limits locally |
| `alarms` | Flush tracked time every minute from the service worker |
| `scripting` | Inject the blocked page when a limit is reached |
| `host_permissions: <all_urls>` | Track time on any website |

All data is stored locally via `chrome.storage.local` — nothing leaves your browser.
