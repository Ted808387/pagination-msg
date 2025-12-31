let allTabs = []; 
let currentRenderedTabs = []; 

document.addEventListener('DOMContentLoaded', () => {
  i18n.init(); // Initialize i18n
  refreshTabs();

  const searchInput = document.getElementById('searchInput');
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    if (!query) {
      currentRenderedTabs = allTabs;
      const groups = groupTabsByDomain(allTabs);
      renderAccordion(groups, false);
    } else {
      const filteredTabs = allTabs.filter(tab => {
        const title = (tab.title || "").toLowerCase();
        const url = (tab.url || "").toLowerCase();
        return title.includes(query) || url.includes(query);
      });
      currentRenderedTabs = filteredTabs;
      const groups = groupTabsByDomain(filteredTabs);
      renderAccordion(groups, true);
    }
  });

  const dedupBtn = document.getElementById('dedupBtn');
  dedupBtn.addEventListener('click', removeDuplicateTabs);
  
  const copyAllBtn = document.getElementById('copyAllBtn');
  copyAllBtn.addEventListener('click', () => {
    copyTabsToClipboard(currentRenderedTabs);
  });

  // ★★★ 綁定「全域冬眠」按鈕 ★★★
  const hibernateAllBtn = document.getElementById('hibernateAllBtn');
  hibernateAllBtn.addEventListener('click', () => {
    // 過濾條件：
    // 1. tab.active === false (不是當前頁面，絕對不能關自己)
    // 2. tab.discarded === false (還沒冬眠的才需要處理)
    const tabsToSleep = allTabs.filter(tab => !tab.active && !tab.discarded);
    
    if (tabsToSleep.length === 0) {
      showToast(i18n.t('toast_all_sleeping'));
      return;
    }

    batchHibernateTabs(tabsToSleep);
  });
});

// ★★★ 批量冬眠函數 ★★★
function batchHibernateTabs(tabsToSleep) {
  // 由於 discard 是非同步的，我們用 Promise.all 處理
  const promises = tabsToSleep.map(tab => {
    return new Promise((resolve) => {
      chrome.tabs.discard(tab.id, () => {
        if (chrome.runtime.lastError) {
          console.warn(`Tab ${tab.id} discard failed:`, chrome.runtime.lastError);
        }
        resolve(); // 無論成功失敗都 resolve，繼續下一個
      });
    });
  });

  Promise.all(promises).then(() => {
    refreshTabs();
    showToast(i18n.t('toast_hibernate_count', { n: tabsToSleep.length }));
  });
}

function copyTabsToClipboard(tabsToCopy) {
  if (!tabsToCopy || tabsToCopy.length === 0) {
    showToast(i18n.t('toast_no_tabs_to_copy'));
    return;
  }
  const textToCopy = tabsToCopy.map(tab => {
    const title = tab.title || i18n.t('no_title');
    const url = tab.url || "";
    return `${title}\n${url}`;
  }).join('\n\n');

  navigator.clipboard.writeText(textToCopy).then(() => {
    showToast(i18n.t('toast_copy_count', { n: tabsToCopy.length }));
  }).catch(err => {
    console.error('複製失敗:', err);
    showToast(i18n.t('toast_copy_fail'));
  });
}

function copySingleTab(tab) {
  const title = tab.title || i18n.t('no_title');
  const url = tab.url || "";
  const text = `${title}\n${url}`;
  navigator.clipboard.writeText(text).then(() => {
    showToast(i18n.t('toast_copy_single'));
  });
}

function removeDuplicateTabs() {
  chrome.tabs.query({}, (tabs) => {
    const seenUrls = new Set();
    const tabsToRemove = [];
    tabs.forEach(tab => {
      const url = tab.url;
      if (seenUrls.has(url)) {
        tabsToRemove.push(tab.id);
      } else {
        seenUrls.add(url);
      }
    });
    if (tabsToRemove.length > 0) {
      chrome.tabs.remove(tabsToRemove, () => {
        refreshTabs(); 
        showToast(i18n.t('toast_dedup_count', { n: tabsToRemove.length }));
      });
    } else {
      showToast(i18n.t('toast_dedup_clean'));
    }
  });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.innerText = message;
  toast.className = "show";
  setTimeout(function(){ toast.className = toast.className.replace("show", ""); }, 3000);
}

function refreshTabs() {
  chrome.tabs.query({}, (tabs) => {
    allTabs = tabs; 
    currentRenderedTabs = tabs;
    updateCount(tabs.length);
    try {
      const searchInput = document.getElementById('searchInput');
      const query = searchInput.value.toLowerCase().trim();
      let tabsToRender = tabs;
      let forceExpand = false;
      if (query) {
        tabsToRender = tabs.filter(tab => {
          const title = (tab.title || "").toLowerCase();
          const url = (tab.url || "").toLowerCase();
          return title.includes(query) || url.includes(query);
        });
        forceExpand = true;
      }
      currentRenderedTabs = tabsToRender;
      const groups = groupTabsByDomain(tabsToRender);
      renderAccordion(groups, forceExpand);
    } catch (error) {
      console.error(error);
    }
  });
}

function updateCount(count) {
  const countElement = document.getElementById('total-count');
  if (countElement) { countElement.innerText = i18n.t('total_tabs_count', { n: count }); }
}

function groupTabsByDomain(tabs) {
  const groups = {};
  tabs.forEach(tab => {
    const tabUrl = tab.url || "";
    let domain = i18n.t('domain_other');
    if (tabUrl.startsWith("http")) {
      try {
        const urlObj = new URL(tabUrl);
        domain = urlObj.hostname.replace('www.', '');
      } catch (e) { domain = i18n.t('domain_invalid'); }
    } else if (tabUrl.startsWith("chrome://")) { domain = i18n.t('domain_system'); }
    if (!groups[domain]) { groups[domain] = []; }
    groups[domain].push(tab);
  });
  return groups;
}

function renderAccordion(groups, forceExpand = false) {
  const container = document.getElementById('accordion-container');
  if (!container) return;
  container.innerHTML = ''; 
  
  if (Object.keys(groups).length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:20px; color:#999;">${i18n.t('no_tabs_found')}</div>`;
    return;
  }

  const domains = Object.keys(groups).sort((a, b) => {
    const lenA = groups[a] ? groups[a].length : 0;
    const lenB = groups[b] ? groups[b].length : 0;
    return lenB - lenA;
  });

  domains.forEach(domain => {
    const tabsInGroup = groups[domain];
    if (!tabsInGroup) return;

    let iconSrc = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
    if (domain === i18n.t('domain_system') || domain === i18n.t('domain_other')) {
      iconSrc = `https://www.google.com/s2/favicons?domain=example.com`; 
    }

    const btn = document.createElement('div');
    btn.className = 'accordion-btn';
    if (forceExpand) { btn.classList.add('active'); }

    // ★★★ 在這裡加入群組的冬眠按鈕 (黃色月亮) ★★★
    btn.innerHTML = `
      <div class="btn-left">
        <img src="${iconSrc}" class="site-icon" onerror="this.style.display='none'">
        <span>${domain}</span>
      </div>
      <div class="btn-right">
        <span class="count-badge">(${tabsInGroup.length})</span>
        <div class="action-btn-group">
          <button class="group-action-btn hibernate hibernate-group-btn" title="${i18n.t('hibernate_group_title')}">
            <svg viewBox="0 0 24 24"><path d="M22 11h-4.17l3.24-3.24-1.41-1.41L15 11h-2V9l4.66-4.66-1.41-1.41L13 7.83V3h-2v4.83L7.76 3.17 6.34 4.59 11 9.24V11H9L4.34 6.34 2.93 7.76 7.59 12.41H3v2h4.59l-4.66 4.66 1.41 1.41L9 15.83V21h2v-4.83l4.66 4.66 1.41-1.41L13 14.76V13h2l4.66 4.66 1.41-1.41L16.41 13H21v-2z"/></svg>
          </button>
          
          <button class="group-action-btn copy-group-btn" title="${i18n.t('copy_group_title')}">
            <svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
          </button>
          
          <button class="group-action-btn delete delete-btn" title="${i18n.t('delete_group_title')}">
            <svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          </button>
        </div>
      </div>
    `;
    
    const panel = document.createElement('div');
    panel.className = 'panel';
    if (forceExpand) { panel.style.maxHeight = "10000px"; }

    tabsInGroup.forEach(tab => {
      const item = document.createElement('div');
      item.className = 'tab-item';
      
      const isDiscarded = tab.discarded;
      if (isDiscarded) {
        item.classList.add('discarded'); 
      }

      let titleText = tab.title || i18n.t('no_title'); 
      titleText = String(titleText);
      if (titleText.length > 25) { 
        titleText = titleText.substring(0, 25) + '...';
      }
      
      const isAudible = tab.audible;
      const isMuted = tab.mutedInfo && tab.mutedInfo.muted;
      let muteBtnHtml = '';

      if (isAudible || isMuted) {
        const btnClass = isMuted ? 'tab-action-btn muted' : 'tab-action-btn audible';
        const btnTitle = isMuted ? i18n.t('unmute_title') : i18n.t('mute_title');
        const iconPath = isMuted 
          ? 'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4L9.91 6.09 12 8.18V4z'
          : 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z';
        muteBtnHtml = `<button class="${btnClass} single-mute-btn" title="${btnTitle}" data-tab-id="${tab.id}" data-muted="${isMuted}"><svg viewBox="0 0 24 24"><path d="${iconPath}"/></svg></button>`;
      }

      let hibernateBtnHtml = '';
      if (!tab.active) {
          const sleepClass = isDiscarded ? 'tab-action-btn is-sleeping' : 'tab-action-btn hibernate';
          const sleepTitle = isDiscarded ? i18n.t('tab_sleeping_title') : i18n.t('hibernate_tab_title');
          hibernateBtnHtml = `
            <button class="${sleepClass} single-hibernate-btn" title="${sleepTitle}" data-tab-id="${tab.id}" ${isDiscarded ? 'disabled' : ''}>
              <svg viewBox="0 0 24 24"><path d="M22 11h-4.17l3.24-3.24-1.41-1.41L15 11h-2V9l4.66-4.66-1.41-1.41L13 7.83V3h-2v4.83L7.76 3.17 6.34 4.59 11 9.24V11H9L4.34 6.34 2.93 7.76 7.59 12.41H3v2h4.59l-4.66 4.66 1.41 1.41L9 15.83V21h2v-4.83l4.66 4.66 1.41-1.41L13 14.76V13h2l4.66 4.66 1.41-1.41L16.41 13H21v-2z"/></svg>
            </button>
          `;
      }

      item.innerHTML = `
        <span class="tab-text" title="${tab.title}">${titleText}</span>
        <div class="tab-actions">
          <button class="tab-action-btn single-copy-btn" title="${i18n.t('copy_tab_title')}">
            <svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
          </button>
          ${hibernateBtnHtml}
          ${muteBtnHtml}
          <button class="tab-action-btn delete single-delete-btn" title="${i18n.t('delete_tab_title')}">
            <svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          </button>
        </div>
      `;

      item.onclick = (e) => {
        if (e.target.closest('.tab-action-btn')) return;
        if (tab.id) {
          chrome.tabs.update(tab.id, { active: true });
          chrome.windows.update(tab.windowId, { focused: true });
        }
      };

      const copyBtn = item.querySelector('.single-copy-btn');
      copyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        copySingleTab(tab);
      });

      const hibernateBtn = item.querySelector('.single-hibernate-btn');
      if (hibernateBtn && !isDiscarded) {
        hibernateBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          chrome.tabs.discard(tab.id, () => {
             if (!chrome.runtime.lastError) {
               refreshTabs();
               showToast(i18n.t('toast_tab_sleeping'));
             }
          });
        });
      }

      const muteBtn = item.querySelector('.single-mute-btn');
      if (muteBtn) {
        muteBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const tabId = parseInt(muteBtn.getAttribute('data-tab-id'));
          const isMuted = muteBtn.getAttribute('data-muted') === 'true';
          chrome.tabs.update(tabId, { muted: !isMuted }, () => {
            refreshTabs();
            showToast(isMuted ? i18n.t('toast_unmuted') : i18n.t('toast_muted'));
          });
        });
      }

      const deleteSingleBtn = item.querySelector('.single-delete-btn');
      deleteSingleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        chrome.tabs.remove(tab.id, () => {
          refreshTabs();
        });
      });

      panel.appendChild(item);
    });

    btn.addEventListener('click', function(e) {
      if (e.target.closest('.group-action-btn')) return; 
      const allPanels = document.querySelectorAll('.panel');
      const allBtns = document.querySelectorAll('.accordion-btn');
      const isOpen = this.classList.contains('active');
      if (!forceExpand) {
         allPanels.forEach(p => p.style.maxHeight = null);
         allBtns.forEach(b => b.classList.remove('active'));
      }
      if (!isOpen) {
        this.classList.add('active');
        panel.style.maxHeight = panel.scrollHeight + "px";
      } else {
        this.classList.remove('active');
        panel.style.maxHeight = null;
      }
    });

    // ★★★ 綁定「群組冬眠」按鈕 ★★★
    const hibernateGroupBtn = btn.querySelector('.hibernate-group-btn');
    hibernateGroupBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tabsToSleep = tabsInGroup.filter(tab => !tab.active && !tab.discarded);
      if (tabsToSleep.length === 0) {
        showToast(i18n.t('toast_group_sleeping'));
        return;
      }
      batchHibernateTabs(tabsToSleep);
    });

    const copyGroupBtn = btn.querySelector('.copy-group-btn');
    copyGroupBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      copyTabsToClipboard(tabsInGroup);
    });

    const deleteBtn = btn.querySelector('.delete-btn');
    deleteBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      const tabIdsToDelete = tabsInGroup.map(tab => tab.id);
      chrome.tabs.remove(tabIdsToDelete, () => { refreshTabs(); });
    });

    container.appendChild(btn);
    container.appendChild(panel);
  });
}