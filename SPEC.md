# Tab Focus History Specification

## Overview

Track tab focus history using an LRU list in `chrome.storage.local` and sort tabs in the popup by most recently focused.

## Data Structure

```javascript
// chrome.storage.local
{
  tabFocusHistory: [
    { tabId: 123, windowId: 1, lastFocused: 1736789012345 },
    { tabId: 456, windowId: 1, lastFocused: 1736789000000 },
    // ... ordered by lastFocused descending (most recent first)
  ]
}
```

## background.js Changes

### New Helper Functions

```javascript
// Promise queue to prevent race conditions on storage operations
let storageQueue = Promise.resolve();

function queueStorageOp(fn) {
  storageQueue = storageQueue.then(fn).catch(console.error);
  return storageQueue;
}

async function getTabHistory() {
  const { tabFocusHistory = [] } = await chrome.storage.local.get('tabFocusHistory');
  return tabFocusHistory;
}

function updateTabFocus(tabId, windowId) {
  return queueStorageOp(async () => {
    const history = await getTabHistory();
    const filtered = history.filter(entry => entry.tabId !== tabId);
    filtered.unshift({ tabId, windowId, lastFocused: Date.now() });
    await chrome.storage.local.set({ tabFocusHistory: filtered });
  });
}

function removeTabFromHistory(tabId) {
  return queueStorageOp(async () => {
    const history = await getTabHistory();
    const filtered = history.filter(entry => entry.tabId !== tabId);
    await chrome.storage.local.set({ tabFocusHistory: filtered });
  });
}
```

### Modified Listeners

```javascript
chrome.tabs.onActivated.addListener((activeInfo) => {
  updateTabFocus(activeInfo.tabId, activeInfo.windowId);
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId !== chrome.windows.WINDOW_ID_NONE) {
    const [tab] = await chrome.tabs.query({ active: true, windowId });
    if (tab) updateTabFocus(tab.id, tab.windowId);
  }
});
```

### New Listener

```javascript
chrome.tabs.onRemoved.addListener((tabId) => {
  removeTabFromHistory(tabId);
});
```

## popup.js Changes

### Modified Tab Loading

```javascript
document.addEventListener('DOMContentLoaded', async () => {
  const tabsBody = document.getElementById('tabsBody');
  let highlightedIndex = -1;

  // Fetch tabs and history in parallel
  const [allTabs, { tabFocusHistory = [] }] = await Promise.all([
    chrome.tabs.query({}),
    chrome.storage.local.get('tabFocusHistory')
  ]);

  // Create lookup map: tabId -> lastFocused
  const focusMap = new Map(tabFocusHistory.map(h => [h.tabId, h.lastFocused]));

  // Sort by lastFocused descending, tabs without history go to end
  const tabs = allTabs.sort((a, b) => {
    const aTime = focusMap.get(a.id) ?? 0;
    const bTime = focusMap.get(b.id) ?? 0;
    return bTime - aTime;
  });

  // ... rest of existing rendering logic unchanged
});
```

## Edge Cases

| Case | Behavior |
|------|----------|
| New tab | Appears at bottom of list until focused |
| Closed tab | Removed from history via `onRemoved` listener |
| Browser restart | History persists in `chrome.storage.local` |

## Verification Steps

1. Open popup - tabs shown in default order (no history yet)
2. Focus tabs A, B, C in sequence
3. Open popup - order should be C, B, A, then unfocused tabs
4. Close tab B - verify removed from popup
5. Restart browser - verify order persists
