// Content script - runs in the context of web pages

console.log('Browser Nav Extension content script loaded');

// Listen for messages from background script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Content script received message:', message);

  if (message.type === 'EXAMPLE') {
    // Perform actions on the page
    sendResponse({ success: true, data: 'Example response' });
  }

  return true; // Keep message channel open for async response
});

// Example: Send message to background script
function sendToBackground(data) {
  chrome.runtime.sendMessage(
    { type: 'FROM_CONTENT', data },
    (response) => {
      console.log('Response from background:', response);
    }
  );
}

// Example: Access page content
function getPageInfo() {
  return {
    title: document.title,
    url: window.location.href,
    domain: window.location.hostname
  };
}
