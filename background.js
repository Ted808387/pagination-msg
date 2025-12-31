// 初始化：安裝或啟動時先算一次
chrome.runtime.onInstalled.addListener(() => {
  updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  updateBadge();
});

// 監聽：當分頁被建立時
chrome.tabs.onCreated.addListener(() => {
  updateBadge();
});

// 監聽：當分頁被關閉時
chrome.tabs.onRemoved.addListener(() => {
  updateBadge();
});

// 核心函數：計算並更新數字
function updateBadge() {
  chrome.tabs.query({}, (tabs) => {
    const count = tabs.length;
    const text = count > 0 ? count.toString() : "";

    // 設定文字
    chrome.action.setBadgeText({ text: text });

    // 設定背景顏色 (配合你的莫蘭迪風格：霧霾藍)
    chrome.action.setBadgeBackgroundColor({ color: '#7A8B99' });
    
    // 設定文字顏色 (白色)
    chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
  });
}