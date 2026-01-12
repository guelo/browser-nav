// Popup script

document.addEventListener('DOMContentLoaded', () => {
  const actionButton = document.getElementById('actionButton');
  const statusDiv = document.getElementById('status');

  // Button click handler
  actionButton.addEventListener('click', async () => {
    statusDiv.textContent = 'Processing...';

    try {
      // Get current tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // Send message to content script
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'EXAMPLE'
      });

      statusDiv.textContent = 'Success! ' + JSON.stringify(response);
    } catch (error) {
      statusDiv.textContent = 'Error: ' + error.message;
      console.error('Error:', error);
    }
  });

  // Load initial state
  chrome.storage.local.get(['exampleData'], (result) => {
    console.log('Loaded data:', result.exampleData);
  });
});

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Popup received message:', message);
  sendResponse({ received: true });
  return true;
});
