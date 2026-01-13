// Popup script

document.addEventListener('DOMContentLoaded', async () => {
  const tabsBody = document.getElementById('tabsBody');
  let highlightedIndex = -1;

  // Fetch tabs and focus history in parallel
  const [allTabs, { tabFocusHistory = [] }] = await Promise.all([
    chrome.tabs.query({}),
    chrome.storage.local.get('tabFocusHistory')
  ]);

  // Create lookup map: tabId -> lastFocused
  const focusMap = new Map(tabFocusHistory.map(h => [h.tabId, h.lastFocused]));

  // For tabs without focus history, get lastVisitTime from History API
  const tabsWithoutHistory = allTabs.filter(t => !focusMap.has(t.id));
  const historyResults = await Promise.all(
    tabsWithoutHistory.map(t => chrome.history.getVisits({ url: t.url }))
  );
  const visitTimeMap = new Map();
  tabsWithoutHistory.forEach((tab, i) => {
    const visits = historyResults[i];
    if (visits.length > 0) {
      visitTimeMap.set(tab.id, visits[visits.length - 1].visitTime);
    }
  });

  // Sort: tabs with focus history first (by lastFocused), then tabs without (by lastVisitTime)
  const tabs = allTabs.sort((a, b) => {
    const aHasFocus = focusMap.has(a.id);
    const bHasFocus = focusMap.has(b.id);

    // Tabs with focus history come first
    if (aHasFocus && !bHasFocus) return -1;
    if (!aHasFocus && bHasFocus) return 1;

    // Both have focus history: sort by lastFocused
    if (aHasFocus && bHasFocus) {
      return focusMap.get(b.id) - focusMap.get(a.id);
    }

    // Neither has focus history: sort by lastVisitTime
    const aTime = visitTimeMap.get(a.id) ?? 0;
    const bTime = visitTimeMap.get(b.id) ?? 0;
    return bTime - aTime;
  });

  let dividerInserted = false;
  for (const tab of tabs) {
    // Insert divider before first tab without history
    if (!dividerInserted && !focusMap.has(tab.id)) {
      const divider = document.createElement('tr');
      divider.className = 'divider';
      divider.innerHTML = '<td colspan="4"><hr></td>';
      tabsBody.appendChild(divider);
      dividerInserted = true;
    }

    const row = document.createElement('tr');
    row.innerHTML = `
      <td><img src="${tab.favIconUrl || ''}" width="16" height="16" alt=""></td>
      <td>${tab.title || ''}</td>
      <td>${tab.url || ''}</td>
      <td>${tab.windowId}</td>
    `;
    tabsBody.appendChild(row);
  }

  const rows = tabsBody.querySelectorAll('tr:not(.divider)');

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
