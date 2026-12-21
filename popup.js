// Popup script

document.addEventListener('DOMContentLoaded', async () => {
  const tabsTable = document.getElementById('tabsTable');
  const tabsBody = document.getElementById('tabsBody');
  const searchInput = document.getElementById('searchInput');
  let highlightedIndex = -1;
  let filteredTabs = [];
  let allTabs = [];

  // Fetch tabs and focus history in parallel
  const [fetchedTabs, { tabFocusHistory = [] }] = await Promise.all([
    chrome.tabs.query({}),
    chrome.storage.local.get('tabFocusHistory')
  ]);

  // Create lookup map: tabId -> lastFocused
  const focusMap = new Map(tabFocusHistory.map(h => [h.tabId, h.lastFocused]));

  // For tabs without focus history, get lastVisitTime from History API
  const tabsWithoutHistory = fetchedTabs.filter(t => !focusMap.has(t.id));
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
  allTabs = fetchedTabs.sort((a, b) => {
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

  function renderTabs(tabs) {
    tabsBody.innerHTML = '';
    filteredTabs = tabs;

    // Only show the audio column when some tab is playing sound
    const hasAudio = allTabs.some(t => t.audible);
    tabsTable.classList.toggle('no-audio', !hasAudio);

    let dividerInserted = false;
    for (const tab of tabs) {
      // Insert divider before first tab without history (only if not filtering)
      if (!searchInput.value && !dividerInserted && !focusMap.has(tab.id)) {
        const divider = document.createElement('tr');
        divider.className = 'divider';
        divider.innerHTML = `<td colspan="${hasAudio ? 5 : 4}"><hr></td>`;
        tabsBody.appendChild(divider);
        dividerInserted = true;
      }

      const row = document.createElement('tr');
      row.dataset.tabId = tab.id;
      row.innerHTML = `
        <td><img src="${tab.favIconUrl || ''}" width="16" height="16" alt=""></td>
        <td>${escapeHtml(tab.title || '')}</td>
        <td>${tab.windowId}</td>
        <td class="audio-cell">${audioButton(tab)}</td>
        <td class="close-cell"><button class="close-btn" title="Close tab"><img src="icons/closetab.png" width="16" height="16" alt="Close"></button></td>
      `;
      tabsBody.appendChild(row);
    }

    // Re-bind click handlers
    const rows = tabsBody.querySelectorAll('tr:not(.divider)');
    rows.forEach((row, i) => {
      row.addEventListener('click', () => selectRow(filteredTabs[i]));
      const audioBtn = row.querySelector('.audio-btn');
      if (audioBtn) {
        audioBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleMute(filteredTabs[i], audioBtn);
        });
      }
      const closeBtn = row.querySelector('.close-btn');
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeTab(filteredTabs[i]);
        });
      }
    });

    // Reset highlight
    highlightedIndex = -1;
    if (rows.length > 0) {
      // If filtering, highlight first result; otherwise highlight second (or first if only one)
      const defaultIndex = searchInput.value ? 0 : Math.min(1, rows.length - 1);
      updateHighlight(defaultIndex);
    }
  }

  // Mute/unmute button for tabs currently producing sound (crossed out if muted)
  function audioButton(tab) {
    if (!tab.audible) return '';
    const muted = tab.mutedInfo?.muted;
    return `<button class="audio-btn" title="${muted ? 'Unmute tab' : 'Mute tab'}">${audioSvg(muted)}</button>`;
  }

  function audioSvg(muted) {
    const waves = muted
      ? '<path d="M16 9l5 6M21 9l-5 6"/>'
      : '<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>';
    return `<svg class="audio-icon" viewBox="0 0 24 24" width="14" height="14" aria-label="${muted ? 'Muted' : 'Playing audio'}" role="img">` +
      '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" stroke="none"/>' +
      waves + '</svg>';
  }

  async function toggleMute(tab, btn) {
    const muted = !tab.mutedInfo?.muted;
    await chrome.tabs.update(tab.id, { muted });
    tab.mutedInfo = { ...tab.mutedInfo, muted };
    // Swap the icon in place so the highlight and scroll position stay put
    btn.title = muted ? 'Unmute tab' : 'Mute tab';
    btn.innerHTML = audioSvg(muted);
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function filterTabs(query) {
    if (!query) {
      renderTabs(allTabs);
      return;
    }

    const lowerQuery = query.toLowerCase();
    const matched = allTabs.filter(tab => {
      const title = (tab.title || '').toLowerCase();
      const url = (tab.url || '').toLowerCase();
      return title.includes(lowerQuery) || url.includes(lowerQuery);
    });

    renderTabs(matched);
  }

  function getRows() {
    return tabsBody.querySelectorAll('tr:not(.divider)');
  }

  function updateHighlight(newIndex) {
    const rows = getRows();
    if (rows[highlightedIndex]) {
      rows[highlightedIndex].classList.remove('highlighted');
    }
    highlightedIndex = newIndex;
    if (rows[highlightedIndex]) {
      rows[highlightedIndex].classList.add('highlighted');
      rows[highlightedIndex].scrollIntoView({ block: 'nearest' });
    }
  }

  async function selectRow(tab) {
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
    window.close();
  }

  async function closeTab(tab) {
    await chrome.tabs.remove(tab.id);
    // Remove from allTabs array
    allTabs = allTabs.filter(t => t.id !== tab.id);
    // Re-render with current filter
    filterTabs(searchInput.value);
  }

  // Initial render
  renderTabs(allTabs);

  // Auto-focus search input so typing immediately works
  searchInput.focus();

  // Filter as user types
  searchInput.addEventListener('input', () => {
    filterTabs(searchInput.value);
  });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    const rows = getRows();

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (highlightedIndex < rows.length - 1) {
        updateHighlight(highlightedIndex + 1);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (highlightedIndex > 0) {
        updateHighlight(highlightedIndex - 1);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredTabs[highlightedIndex]) {
        selectRow(filteredTabs[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      // Clear search and reset
      searchInput.value = '';
      filterTabs('');
      searchInput.focus();
    }
  });

  // Redirect typing to search input if not already focused
  document.addEventListener('keydown', (e) => {
    if (document.activeElement !== searchInput &&
        e.key.length === 1 &&
        !e.ctrlKey && !e.metaKey && !e.altKey) {
      searchInput.focus();
    }
  });
});

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Popup received message:', message);
  sendResponse({ received: true });
  return true;
});
