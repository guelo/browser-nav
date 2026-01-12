# Browser Nav Extension

A cross-browser extension built with Manifest V3.

## Project Structure

```
browser_nav/
├── manifest.json          # Extension configuration
├── background.js          # Background service worker
├── content.js            # Content script (runs on web pages)
├── popup.html            # Popup UI
├── popup.js              # Popup logic
├── popup.css             # Popup styles
├── package.json          # Development dependencies
└── icons/                # Extension icons (to be added)
```

## Setup

1. Install dependencies (optional, for development tools):
   ```bash
   npm install
   ```

## Testing in Chrome/Edge

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top-right corner)
3. Click "Load unpacked"
4. Select the `browser_nav` directory
5. The extension should now appear in your extensions list

## Testing in Firefox

1. Open Firefox and navigate to `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on"
3. Select any file in the `browser_nav` directory (e.g., `manifest.json`)
4. The extension will be loaded temporarily

Alternatively, use Mozilla's web-ext tool:
```bash
npx web-ext run
```

## Testing in Safari

1. Enable Safari extension development:
   - Open Safari → Preferences → Advanced
   - Check "Show Develop menu in menu bar"
2. Convert to Safari Web Extension format (requires additional setup)
3. Use Xcode to build and run

## Development

- Edit the files and reload the extension in your browser
- Chrome/Edge: Click the refresh icon on the extension card
- Firefox: Click "Reload" in about:debugging

## Permissions

Currently configured permissions:
- `activeTab`: Access to the currently active tab
- `storage`: Use Chrome storage API

## Next Steps

- Add icon files to the `icons/` directory
- Customize the extension name and description in `manifest.json`
- Implement your specific functionality
- Add any required permissions to `manifest.json`
