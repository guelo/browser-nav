// Background service worker for the extension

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

// Listen for extension installation or update
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Extension installed:', details.reason);

  if (details.reason === 'install') {
    // First time installation
    console.log('First time installation');
  } else if (details.reason === 'update') {
    // Extension was updated
    console.log('Extension updated');
  }
});

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Message received:', message);

  // Handle different message types
  if (message.type === 'EXAMPLE') {
    // Process message
    sendResponse({ success: true });
  }

  return true; // Keep message channel open for async response
});

// Example: Listen for tab updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    console.log('Tab loaded:', tab.url);
  }
});


chrome.tabs.onActivated.addListener((activeInfo) => {
  updateTabFocus(activeInfo.tabId, activeInfo.windowId);
});

// Catch focus changes from the OS level
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId !== chrome.windows.WINDOW_ID_NONE) {
    const [tab] = await chrome.tabs.query({ active: true, windowId });
    if (tab) updateTabFocus(tab.id, tab.windowId);
  }
});

// Remove closed tabs from history
chrome.tabs.onRemoved.addListener((tabId) => {
  removeTabFromHistory(tabId);
});