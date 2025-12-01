let allTabs = []; // 用來儲存所有分頁的快取

document.addEventListener('DOMContentLoaded', () => {
  refreshTabs();

  // ★★★ 綁定搜尋事件 ★★★
  const searchInput = document.getElementById('searchInput');
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    
    if (!query) {
      // 如果搜尋框清空了，就顯示全部 (並且不要強制展開)
      const groups = groupTabsByDomain(allTabs);
      renderAccordion(groups, false);
    } else {
      // 過濾分頁 (比對標題 或 網址)
      const filteredTabs = allTabs.filter(tab => {
        const title = (tab.title || "").toLowerCase();
        const url = (tab.url || "").toLowerCase();
        return title.includes(query) || url.includes(query);
      });
      
      // 顯示過濾後的結果 (並且強制展開所有百葉窗，方便查看)
      const groups = groupTabsByDomain(filteredTabs);
      renderAccordion(groups, true);
    }
  });
});

function refreshTabs() {
  chrome.tabs.query({}, (tabs) => {
    allTabs = tabs; // 把抓到的分頁存起來
    
    updateCount(tabs.length);
    try {
      const groups = groupTabsByDomain(tabs);
      renderAccordion(groups, false); // 預設不展開
    } catch (error) {
      console.error(error);
    }
  });
}

function updateCount(count) {
  const countElement = document.getElementById('total-count');
  if (countElement) {
    countElement.innerText = `目前共 ${count} 個分頁`;
  }
}

function groupTabsByDomain(tabs) {
  const groups = {};
  
  tabs.forEach(tab => {
    const tabUrl = tab.url || "";
    let domain = "其他";

    if (tabUrl.startsWith("http")) {
      try {
        const urlObj = new URL(tabUrl);
        domain = urlObj.hostname.replace('www.', '');
      } catch (e) {
        domain = "無效網址";
      }
    } else if (tabUrl.startsWith("chrome://")) {
      domain = "系統頁面";
    }

    if (!groups[domain]) {
      groups[domain] = [];
    }
    groups[domain].push(tab);
  });
  
  return groups;
}

// ★★★ 這裡多加了一個參數 forceExpand ★★★
function renderAccordion(groups, forceExpand = false) {
  const container = document.getElementById('accordion-container');
  if (!container) return;
  container.innerHTML = ''; 
  
  // 如果搜尋結果是空的，顯示提示
  if (Object.keys(groups).length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:20px; color:#999;">找不到相關分頁 🐢</div>`;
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
    if (domain === "系統頁面" || domain === "其他") {
      iconSrc = `https://www.google.com/s2/favicons?domain=example.com`; 
    }

    // A. 建立分類按鈕
    const btn = document.createElement('div');
    btn.className = 'accordion-btn';
    
    // 如果強制展開 (搜尋時)，就直接加上 active class
    if (forceExpand) {
      btn.classList.add('active');
    }

    btn.innerHTML = `
      <div class="btn-left">
        <img src="${iconSrc}" class="site-icon" onerror="this.style.display='none'">
        <span>${domain}</span>
      </div>
      <div class="btn-right">
        <span class="count-badge">(${tabsInGroup.length})</span>
        <button class="delete-btn" title="關閉此群組所有分頁">
          <svg viewBox="0 0 24 24">
            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
          </svg>
        </button>
      </div>
    `;
    
    // B. 建立列表容器
    const panel = document.createElement('div');
    panel.className = 'panel';
    
    // 如果強制展開，就直接設定高度
    if (forceExpand) {
       // 設定一個足夠大的 max-height 讓它展開，或者動態計算
       // 這裡簡單設為 auto 或大數值在初始化時較麻煩，
       // 我們用 setTimeout 確保 DOM 渲染後展開，或者直接 inline style
       panel.style.maxHeight = "10000px"; // 搜尋時簡單粗暴展開
    }

    tabsInGroup.forEach(tab => {
      const item = document.createElement('div');
      item.className = 'tab-item';
      
      let titleText = tab.title || "無標題"; 
      titleText = String(titleText);

      if (titleText.length > 38) {
        titleText = titleText.substring(0, 38) + '...';
      }
      
      item.innerText = titleText;
      item.title = tab.title || "";

      item.onclick = () => {
        if (tab.id) {
          chrome.tabs.update(tab.id, { active: true });
          chrome.windows.update(tab.windowId, { focused: true });
        }
      };

      panel.appendChild(item);
    });

    // D. 點擊互動
    btn.addEventListener('click', function() {
      const allPanels = document.querySelectorAll('.panel');
      const allBtns = document.querySelectorAll('.accordion-btn');
      
      const isOpen = this.classList.contains('active');

      // 搜尋模式下，我們不一定要「關閉其他」，看個人喜好
      // 這裡維持原本邏輯：點擊時只有一個打開 (手風琴效果)
      // 但如果是搜尋剛結束，可能會想手動收合
      
      if (!forceExpand) {
         allPanels.forEach(p => p.style.maxHeight = null);
         allBtns.forEach(b => b.classList.remove('active'));
      }

      if (!isOpen) {
        this.classList.add('active');
        panel.style.maxHeight = panel.scrollHeight + "px";
      } else {
        // 如果原本是開的，點擊就是關閉
        this.classList.remove('active');
        panel.style.maxHeight = null;
      }
    });

    // E. 垃圾桶按鈕
    const deleteBtn = btn.querySelector('.delete-btn');
    deleteBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      const tabIdsToDelete = tabsInGroup.map(tab => tab.id);
      chrome.tabs.remove(tabIdsToDelete, () => {
        // 刪除後，重新讀取一次分頁狀態，以確保搜尋過濾器也能更新
        // 這裡不能只刪除 DOM，因為 allTabs 資料也需要更新
        refreshTabs(); 
      });
    });

    container.appendChild(btn);
    container.appendChild(panel);
  });
}