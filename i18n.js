const i18n = {
  // 預設語言
  lang: "en",

  // 字典
  messages: {
    en: {
      app_title: "Tab Manager",
      loading: "Loading...",
      hibernate_all_title: "Hibernate all tabs (except active)",
      copy_all_title: "Copy all URLs to clipboard",
      dedup_title: "Remove duplicate tabs",
      search_placeholder: "Search title or URL...",
      toast_default: "Notification",

      // JS dynamic strings
      domain_other: "Other",
      domain_invalid: "Invalid URL",
      domain_system: "System",
      no_tabs_found: "No matching tabs found 🐢",
      hibernate_group_title: "Hibernate this group",
      copy_group_title: "Copy group links",
      delete_group_title: "Close all tabs in group",
      no_title: "No Title",
      unmute_title: "Unmute tab",
      mute_title: "Mute tab",
      tab_sleeping_title: "Tab is sleeping (Saving memory)",
      hibernate_tab_title: "Hibernate this tab",
      copy_tab_title: "Copy link",
      delete_tab_title: "Close tab",

      // Toasts
      toast_all_sleeping: "😴 All tabs are already sleeping",
      toast_hibernate_count: "🌙 Hibernated {n} tabs",
      toast_no_tabs_to_copy: "⚠️ No tabs to copy",
      toast_copy_count: "📋 Copied {n} links",
      toast_copy_fail: "❌ Copy failed",
      toast_copy_single: "📋 Link copied",
      toast_dedup_count: "🧹 Whoosh! Removed {n} duplicate tabs",
      toast_dedup_clean: "✨ Clean! No duplicates found",
      total_tabs_count: "Total {n} tabs",
      toast_group_sleeping: "😴 This group is already sleeping",
      toast_tab_sleeping: "🌙 Shh... Tab is going to sleep",
      toast_unmuted: "🔊 Unmuted",
      toast_muted: "🔇 Muted",
    },
    zh: {
      app_title: "分頁管理工具",
      loading: "讀取中...",
      hibernate_all_title: "釋放所有分頁記憶體 (不含當前分頁)",
      copy_all_title: "複製所有網址到剪貼簿",
      dedup_title: "一鍵移除重複分頁",
      search_placeholder: "搜尋標題或網址...",
      toast_default: "訊息提示",

      // JS dynamic strings
      domain_other: "其他",
      domain_invalid: "無效網址",
      domain_system: "系統頁面",
      no_tabs_found: "找不到相關分頁 🐢",
      hibernate_group_title: "釋放此群組記憶體 (冬眠)",
      copy_group_title: "複製此群組連結",
      delete_group_title: "關閉此群組所有分頁",
      no_title: "無標題",
      unmute_title: "解除靜音",
      mute_title: "將此分頁靜音",
      tab_sleeping_title: "此分頁已冬眠 (省電中)",
      hibernate_tab_title: "釋放此分頁記憶體 (冬眠)",
      copy_tab_title: "複製連結",
      delete_tab_title: "關閉此分頁",

      // Toasts
      toast_all_sleeping: "😴 所有分頁都已經睡著了",
      toast_hibernate_count: "🌙 已讓 {n} 個分頁進入冬眠",
      toast_no_tabs_to_copy: "⚠️ 沒有可複製的分頁",
      toast_copy_count: "📋 已複製 {n} 個連結",
      toast_copy_fail: "❌ 複製失敗",
      toast_copy_single: "📋 連結已複製",
      toast_dedup_count: "🧹 咻！清理了 {n} 個重複分頁",
      toast_dedup_clean: "✨ 很乾淨！沒有重複分頁",
      total_tabs_count: "目前共 {n} 個分頁",
      toast_group_sleeping: "😴 這個群組已經都在睡覺了",
      toast_tab_sleeping: "🌙 噓... 分頁去睡覺了",
      toast_unmuted: "🔊 已解除靜音",
      toast_muted: "🔇 已靜音",
    },
  },

  init() {
    // 偵測語言：如果包含 zh 就用 zh，否則用 en
    const userLang = navigator.language || navigator.userLanguage;
    this.lang = userLang.toLowerCase().includes("zh") ? "zh" : "en";

    // 替換 HTML文字
    this.updatePageContent();
  },

  t(key, params = {}) {
    const dict = this.messages[this.lang] || this.messages["en"];
    let str = dict[key] || key;

    // 簡單的參數替換 {n}
    Object.keys(params).forEach((param) => {
      str = str.replace(`{${param}}`, params[param]);
    });

    return str;
  },

  updatePageContent() {
    const elements = document.querySelectorAll("[data-i18n]");
    elements.forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const text = this.t(key);

      // 根據元素類型設定內容
      if (el.tagName === "INPUT" && el.getAttribute("placeholder")) {
        el.setAttribute("placeholder", text);
      } else if (el.hasAttribute("title")) {
        el.setAttribute("title", text);
      } else {
        el.innerText = text;
      }
    });
  },
};

// 匯出供全域使用 (讓 popup.js 可以直接呼叫 i18n.t)
window.i18n = i18n;
