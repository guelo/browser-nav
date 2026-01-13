// Background service worker for the extension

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
  logFocus(activeInfo.tabId, "Internal Tab Switch");
});

// Catch focus changes from the OS level
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    logFocus(null, "Browser Blurred/Hidden");
  } else {
    const [tab] = await chrome.tabs.query({ active: true, windowId });
    if (tab) logFocus(tab.id, "App Regained Focus");
  }
});

function logFocus(tabId, reason) {
  console.log(`Focus moved to: ${tabId} | Reason: ${reason} | Time: ${new Date().toLocaleTimeString()}`);
}