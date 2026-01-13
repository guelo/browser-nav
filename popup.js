// Popup script

document.addEventListener('DOMContentLoaded', async () => {
  const tabsBody = document.getElementById('tabsBody');
  let highlightedIndex = -1;

  const tabs = await chrome.tabs.query({});

  for (const tab of tabs) {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td><img src="${tab.favIconUrl || ''}" width="16" height="16" alt=""></td>
      <td>${tab.title || ''}</td>
      <td>${tab.url || ''}</td>
      <td>${tab.windowId}</td>
    `;
    tabsBody.appendChild(row);
  }

  const rows = tabsBody.querySelectorAll('tr');

  function updateHighlight(newIndex) {
    if (rows[highlightedIndex]) {
      rows[highlightedIndex].classList.remove('highlighted');
    }
    highlightedIndex = newIndex;
    rows[highlightedIndex].classList.add('highlighted');
  }

  async function selectRow(tab) {
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
    window.close();
  }

  // Initialize highlight to second row (or first if only one exists)
  if (rows.length > 0) {
    updateHighlight(Math.min(1, rows.length - 1));
  }

  // Mouse clicks
  rows.forEach((row, i) => {
    row.addEventListener('click', () => selectRow(tabs[i]));
  });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && highlightedIndex < rows.length - 1) {
      updateHighlight(highlightedIndex + 1);
    } else if (e.key === 'ArrowUp' && highlightedIndex > 0) {
      updateHighlight(highlightedIndex - 1);
    } else if (e.key === 'Enter') {
      selectRow(tabs[highlightedIndex]);
    }
  });
});

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Popup received message:', message);
  sendResponse({ received: true });
  return true;
});
