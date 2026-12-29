(function () {
  'use strict';

  var I18n = window.RocketI18n;
  var TabBar = window.RocketTabBar;

  var ACCENT_PRESETS = ['#F99131', '#ea4f5e', '#8134af', '#2f69b7', '#2dd4bf'];
  var ACTION_TOGGLES = ['like', 'comment', 'share', 'repost', 'save'];
  var SECTIONS = [
    { id: 'general', i18n: 'settings.general', icon: 'sliders' },
    { id: 'appearance', i18n: 'settings.appearance', icon: 'palette' },
    { id: 'tabbar', i18n: 'settings.tabbar', icon: 'tabs' },
    { id: 'feed', i18n: 'settings.feed', icon: 'feed' },
    { id: 'privacy', i18n: 'settings.privacy', icon: 'shield' },
    { id: 'profile-tools', i18n: 'settings.profile_tools', icon: 'user' },
    { id: 'downloads', i18n: 'settings.downloads', icon: 'download' },
    { id: 'backup', i18n: 'settings.backup', icon: 'archive' },
  ];

  var LABELS = {
    en: {
      subtitle: 'Account {n} · Profile: {profile}',
      saving: 'Saving...',
      saveError: 'Save failed',
      generalTitle: 'General & Profiles',
      generalDesc: 'Language, reusable setting profiles, per-account mapping, and shortcuts.',
      langDesc: 'Switch Rocket interface language immediately across windows.',
      profilesLabel: 'Profiles',
      activeProfile: 'Editing profile',
      activeProfileDesc: 'Changes in Appearance, Tab Bar, Feed, Privacy, Profile Tools, and Downloads apply to this profile.',
      defaultProfile: 'Default profile',
      defaultProfileDesc: 'Used for accounts without an explicit profile assignment.',
      profileName: 'Profile name',
      createProfile: 'New profile',
      renameProfile: 'Rename',
      duplicateProfile: 'Duplicate',
      deleteProfile: 'Delete',
      cannotDeleteDefault: 'Cannot delete the default or active fallback profile.',
      profilePromptNew: 'New profile name',
      profilePromptRename: 'Rename profile',
      profileCreated: 'Profile created',
      profileDuplicated: 'Profile duplicated',
      profileDeleted: 'Profile deleted',
      profileRenamed: 'Profile renamed',
      accountMapLabel: 'Account to Profile Mapping',
      colAccount: 'Account',
      colProfile: 'Assigned Profile',
      shortcutsLabel: 'Keyboard Shortcuts',
      discreetHint: 'Discreet mode',
      discreetHintDesc: 'Quickly blur media and hide previews in the active account window.',
      appearanceDesc: 'Theme, accent color, font family, and readable UI scale.',
      themeDesc: 'Follow OS theme or force Light, Dark, or pure-black OLED.',
      accentDesc: 'Choose a preset swatch or any custom hex color.',
      fontFamilyDesc: 'Bundled Inter and JetBrains Mono load offline with zero network calls.',
      fontSystem: 'System',
      fontCustom: 'Custom',
      fontCustomPlaceholder: 'e.g. Georgia, Segoe UI',
      fontScaleDesc: 'Scales Rocket utility chrome from 90% to 125%.',
      tabbarDesc: 'Customize which tabs appear in the navigation bar and in what order.',
      tabbarPreview: 'Live preview',
      tabbarPinnedNote: 'Pinned',
      tabbarVisible: 'Visible tabs',
      tabbarHiddenEmpty: 'No hidden tabs. Drag a tab here to hide it.',
      tabbarVisibleEmpty: 'No visible editable tabs. Drag a tab here to show it.',
      tabbarMoveUp: 'Move up',
      tabbarMoveDown: 'Move down',
      tabbarHide: 'Hide tab',
      tabbarShow: 'Show tab',
      tabbarRestored: 'Tab bar restored to defaults',
      feedTitle: 'Feed, Reels & Stories',
      feedDesc: 'Filter clutter, tune playback, confirm actions, and format timestamps.',
      feedGroup: 'Feed',
      defaultFeed: 'Default feed',
      defaultFeedDesc: 'Feed tab opened automatically when visiting Home.',
      hideAds: 'Hide sponsored posts',
      hideAdsDesc: 'Remove promoted and sponsored feed entries.',
      hideSuggestions: 'Hide suggested posts',
      hideSuggestionsDesc: 'Suppress recommended accounts and suggested carousels.',
      hiddenActionsGroup: 'Hide Post Action Buttons',
      action_like: 'Hide Like button',
      action_comment: 'Hide Comment button',
      action_share: 'Hide Share button',
      action_repost: 'Hide Repost button',
      action_save: 'Hide Save button',
      playbackGroup: 'Playback & Safety',
      disableAutoplay: 'Disable video autoplay',
      likeConfirm: 'Confirm before liking posts',
      preventGroupShare: 'Prevent accidental group shares',
      reelsGroup: 'Reels',
      disableDoomscroll: 'Disable Reels doomscroll',
      disableDoomscrollDesc: 'Pause continuous vertical scrolling after reaching your limit.',
      doomscrollLimit: 'Reels scroll limit',
      reelsHideSuggestions: 'Hide Reels suggestions',
      storiesGroup: 'Stories',
      preventAutoAdvance: 'Prevent story auto-advance',
      storiesHideSuggestions: 'Hide story suggestions',
      searchViewers: 'Enable story viewer search',
      dateFormatsGroup: 'Date Formats',
      postDateFormat: 'Posts date format',
      storyDateFormat: 'Stories date format',
      dateFormatDesc: 'Choose a preset or enter a custom pattern (e.g. YYYY-MM-DD HH:mm).',
      dateRelative: 'Relative (2h ago)',
      dateShort: 'Short (Dec 29)',
      dateIso: 'ISO (2026-12-29)',
      dateCustom: 'Custom',
      privacyTitle: 'Privacy & Stealth',
      privacyDesc: 'Control read receipts, typing indicators, exclusions, and tracking links.',
      storiesStealth: 'Stories Stealth',
      storiesHideSeen: 'Hide story seen status',
      storiesHideSeenDesc: 'Do not send viewed receipts when watching stories.',
      storiesLocalAutoSeen: 'Local auto-mark seen',
      storiesLocalAutoSeenDesc: 'Track viewed stories locally inside Rocket without notifying Instagram.',
      storiesExclude: 'Exclude usernames from story stealth',
      dmStealth: 'Direct Messages Stealth',
      dmHideSeen: 'Hide DM read receipts',
      dmHideTyping: 'Hide typing indicator',
      dmRetainDeleted: 'Retain deleted messages (opt-in)',
      dmRetainDeletedDesc: 'Stores unsent DM text/media locally (capped at 1,000 msgs/account and 500 MB media). Off by default.',
      dmExclude: 'Exclude usernames from DM stealth',
      linksGroup: 'Links',
      stripTracking: 'Strip link tracking parameters',
      stripTrackingDesc: 'Remove igsh, utm_*, and fbclid query parameters when copying or opening links.',
      usernamePlaceholder: 'username',
      addBtn: 'Add',
      invalidUsername: 'Enter a valid Instagram username (1–30 chars: letters, digits, _, .).',
      noExclusions: 'No excluded usernames.',
      profileToolsDesc: 'Helpful profile actions and optional local stat display overrides.',
      viewImage: 'View image action',
      viewImageDesc: 'Open full-resolution avatars and media directly.',
      copyMenu: 'Copy to clipboard menu',
      copyMenuDesc: 'Quick copy for username, bio, profile URL, and captions.',
      showStats: 'Show profile stats bar',
      followBackBadge: 'Show follow-back badge',
      spoofGroup: 'Local Stat Spoofing',
      spoofFootnote: 'Applies only locally in your Rocket window. Never modifies Instagram data.',
      spoofEmpty: 'No spoofed profiles configured.',
      spoofPosts: 'Posts',
      spoofFollowers: 'Followers',
      spoofFollowing: 'Following',
      removeBtn: 'Remove',
      downloadsTitle: 'Downloads & Storage',
      downloadsDesc: 'Choose where media is saved, inspect app cache, and manage WebView data.',
      downloadsGroup: 'Download Preferences',
      systemDefaultDir: 'System Downloads folder (default)',
      clearDir: 'Reset',
      quality: 'Default quality',
      qualityAsk: 'Ask every time',
      qualityHighest: 'Highest available',
      qualityBalanced: 'Balanced',
      filenameTemplate: 'Filename template',
      filenameTemplateDesc: 'Tokens: {author}, {id}, {index}',
      openDownloadsMgr: 'Open Downloads Manager',
      openDownloadsMgrDesc: 'View download queue, completed files, and retained DMs.',
      openBtn: 'Open',
      cacheGroup: 'App-Managed Cache',
      cachePartial: 'Partial downloads',
      cacheThumbs: 'Thumbnails',
      cacheRetained: 'Retained DM media',
      cacheTotal: 'Total cache',
      refreshBtn: 'Refresh',
      includeRetained: 'Include retained DM media when cleaning',
      cacheCleanDone: 'Freed {bytes}',
      dangerZone: 'WebView Data',
      wipeDesc: 'Clears cookies, cache, and login sessions from account WebView(s). This cannot be undone.',
      wipeScopeLabel: 'Scope',
      wipeCurrentAccount: 'Current account (#{n})',
      wipeAllAccounts: 'All accounts (1–9)',
      wipeConfirmTitle: 'Sign out & wipe WebView data?',
      wipeConfirmBody: 'All selected Instagram sessions, cookies, and browsing storage will be permanently cleared.',
      wipeDone: 'WebView data wiped',
      backupDesc: 'Import, export, diagnose, or reset all Rocket settings.',
      backupGroup: 'Settings Backup',
      importDesc: 'Load a previously exported rocket-settings.json file.',
      exportDesc: 'Save all profiles and account mappings to a JSON file.',
      diagnosticsDesc: 'Export platform, store counts, and cache summary without cookies or passwords.',
      resetDesc: 'Restore all Rocket settings and profiles to factory defaults.',
      resetConfirmTitle: 'Reset all settings?',
      resetConfirmBody: 'All profiles, tab bar layouts, stealth exclusions, and preferences will be reset to defaults.',
      resetDone: 'Settings reset to defaults',
      cancel: 'Cancel',
      confirm: 'Confirm',
      save: 'Save',
      loadFailed: 'Could not load settings from desktop backend.',
    },
    vi: {
      subtitle: 'Tài khoản {n} · Hồ sơ: {profile}',
      saving: 'Đang lưu...',
      saveError: 'Lỗi khi lưu',
      generalTitle: 'Chung & Hồ sơ',
      generalDesc: 'Ngôn ngữ, hồ sơ cấu hình dùng lại, ánh xạ tài khoản và phím tắt.',
      langDesc: 'Chuyển đổi ngôn ngữ giao diện Rocket ngay lập tức trên các cửa sổ.',
      profilesLabel: 'Hồ sơ cài đặt',
      activeProfile: 'Hồ sơ đang chỉnh',
      activeProfileDesc: 'Các thay đổi ở Giao diện, Thanh tab, Bảng tin, Quyền riêng tư, Công cụ hồ sơ và Tải xuống áp dụng cho hồ sơ này.',
      defaultProfile: 'Hồ sơ mặc định',
      defaultProfileDesc: 'Dùng cho tài khoản chưa được gán hồ sơ riêng.',
      profileName: 'Tên hồ sơ',
      createProfile: 'Tạo hồ sơ',
      renameProfile: 'Đổi tên',
      duplicateProfile: 'Nhân bản',
      deleteProfile: 'Xóa',
      cannotDeleteDefault: 'Không thể xóa hồ sơ mặc định.',
      profilePromptNew: 'Tên hồ sơ mới',
      profilePromptRename: 'Đổi tên hồ sơ',
      profileCreated: 'Đã tạo hồ sơ mới',
      profileDuplicated: 'Đã nhân bản hồ sơ',
      profileDeleted: 'Đã xóa hồ sơ',
      profileRenamed: 'Đã đổi tên hồ sơ',
      accountMapLabel: 'Ánh xạ Tài khoản → Hồ sơ',
      colAccount: 'Tài khoản',
      colProfile: 'Hồ sơ được gán',
      shortcutsLabel: 'Phím tắt',
      discreetHint: 'Chế độ kín đáo',
      discreetHintDesc: 'Làm mờ nhanh ảnh/video và ẩn xem trước trong cửa sổ tài khoản đang mở.',
      appearanceDesc: 'Giao diện, màu nhấn, phông chữ và tỉ lệ hiển thị.',
      themeDesc: 'Theo giao diện hệ thống hoặc ép Sáng, Tối, OLED đen tuyền.',
      accentDesc: 'Chọn màu có sẵn hoặc nhập mã hex tùy chỉnh.',
      fontFamilyDesc: 'Inter và JetBrains Mono được tích hợp sẵn, hoạt động ngoại tuyến.',
      fontSystem: 'Hệ thống',
      fontCustom: 'Tùy chỉnh',
      fontCustomPlaceholder: 'VD: Georgia, Segoe UI',
      fontScaleDesc: 'Điều chỉnh tỉ lệ chữ từ 90% đến 125%.',
      tabbarDesc: 'Tùy chỉnh các tab hiển thị trên thanh điều hướng và thứ tự sắp xếp.',
      tabbarPreview: 'Xem trước trực tiếp',
      tabbarPinnedNote: 'Đã ghim',
      tabbarVisible: 'Tab đang hiển thị',
      tabbarHiddenEmpty: 'Không có tab nào bị ẩn. Kéo tab vào đây để ẩn.',
      tabbarVisibleEmpty: 'Không còn tab nào hiển thị. Kéo tab vào đây để hiện lại.',
      tabbarMoveUp: 'Di chuyển lên',
      tabbarMoveDown: 'Di chuyển xuống',
      tabbarHide: 'Ẩn tab',
      tabbarShow: 'Hiện tab',
      tabbarRestored: 'Đã khôi phục thanh tab mặc định',
      feedTitle: 'Bảng tin, Reels & Tin',
      feedDesc: 'Lọc nội dung rác, tinh chỉnh phát video, xác nhận thao tác và định dạng ngày giờ.',
      feedGroup: 'Bảng tin',
      defaultFeed: 'Bảng tin mặc định',
      defaultFeedDesc: 'Tab bảng tin mở tự động khi vào Trang chủ.',
      hideAds: 'Ẩn bài viết được tài trợ',
      hideAdsDesc: 'Loại bỏ các bài quảng cáo khỏi bảng tin.',
      hideSuggestions: 'Ẩn bài viết gợi ý',
      hideSuggestionsDesc: 'Ẩn tài khoản đề xuất và thẻ gợi ý.',
      hiddenActionsGroup: 'Ẩn nút thao tác bài viết',
      action_like: 'Ẩn nút Thích',
      action_comment: 'Ẩn nút Bình luận',
      action_share: 'Ẩn nút Chia sẻ',
      action_repost: 'Ẩn nút Đăng lại',
      action_save: 'Ẩn nút Lưu',
      playbackGroup: 'Phát video & An toàn',
      disableAutoplay: 'Tắt tự động phát video',
      likeConfirm: 'Xác nhận trước khi thích bài viết',
      preventGroupShare: 'Chặn chia sẻ nhầm vào nhóm',
      reelsGroup: 'Reels',
      disableDoomscroll: 'Chặn cuộn Reels vô tận',
      disableDoomscrollDesc: 'Tạm dừng cuộn dọc khi đạt đến giới hạn đã đặt.',
      doomscrollLimit: 'Giới hạn cuộn Reels',
      reelsHideSuggestions: 'Ẩn gợi ý trong Reels',
      storiesGroup: 'Tin (Stories)',
      preventAutoAdvance: 'Chặn tự động chuyển tin',
      storiesHideSuggestions: 'Ẩn gợi ý trong tin',
      searchViewers: 'Bật tìm kiếm người xem tin',
      dateFormatsGroup: 'Định dạng ngày giờ',
      postDateFormat: 'Định dạng ngày bài viết',
      storyDateFormat: 'Định dạng ngày tin (Stories)',
      dateFormatDesc: 'Chọn mẫu có sẵn hoặc nhập mẫu tùy chỉnh (VD: YYYY-MM-DD HH:mm).',
      dateRelative: 'Tương đối (2h trước)',
      dateShort: 'Ngắn (29/12)',
      dateIso: 'ISO (2026-12-29)',
      dateCustom: 'Tùy chỉnh',
      privacyTitle: 'Quyền riêng tư & Ẩn danh',
      privacyDesc: 'Kiểm soát trạng thái đã xem, đang nhập, ngoại lệ và liên kết theo dõi.',
      storiesStealth: 'Ẩn danh Tin (Stories)',
      storiesHideSeen: 'Ẩn trạng thái đã xem tin',
      storiesHideSeenDesc: 'Không gửi xác nhận đã xem khi mở tin.',
      storiesLocalAutoSeen: 'Đánh dấu đã xem cục bộ',
      storiesLocalAutoSeenDesc: 'Chỉ lưu trạng thái đã xem trên máy, không gửi tới Instagram.',
      storiesExclude: 'Loại trừ tài khoản khỏi ẩn danh tin',
      dmStealth: 'Ẩn danh Tin nhắn (DM)',
      dmHideSeen: 'Ẩn trạng thái đã đọc tin nhắn',
      dmHideTyping: 'Ẩn trạng thái đang nhập',
      dmRetainDeleted: 'Lưu tin nhắn đã thu hồi (tùy chọn)',
      dmRetainDeletedDesc: 'Lưu cục bộ tin nhắn/media đã thu hồi (giới hạn 1.000 tin/tài khoản, 500 MB media). Mặc định tắt.',
      dmExclude: 'Loại trừ tài khoản khỏi ẩn danh DM',
      linksGroup: 'Liên kết',
      stripTracking: 'Xóa tham số theo dõi khỏi liên kết',
      stripTrackingDesc: 'Tự động loại bỏ igsh, utm_*, fbclid khi sao chép hoặc mở liên kết.',
      usernamePlaceholder: 'ten_nguoi_dung',
      addBtn: 'Thêm',
      invalidUsername: 'Nhập tên người dùng hợp lệ (1–30 ký tự: chữ, số, _, .).',
      noExclusions: 'Chưa có tài khoản ngoại lệ.',
      profileToolsDesc: 'Các tiện ích hồ sơ và tùy chọn hiển thị số liệu cục bộ.',
      viewImage: 'Nút xem ảnh gốc',
      viewImageDesc: 'Mở ảnh đại diện và media độ phân giải đầy đủ.',
      copyMenu: 'Menu sao chép nhanh',
      copyMenuDesc: 'Sao chép nhanh tên người dùng, tiểu sử, liên kết hồ sơ và chú thích.',
      showStats: 'Hiện thanh thống kê hồ sơ',
      followBackBadge: 'Hiện huy hiệu Theo dõi bạn',
      spoofGroup: 'Giả lập số liệu cục bộ',
      spoofFootnote: 'Chỉ hiển thị cục bộ trong cửa sổ Rocket. Không thay đổi dữ liệu Instagram.',
      spoofEmpty: 'Chưa có cấu hình giả lập nào.',
      spoofPosts: 'Bài viết',
      spoofFollowers: 'Người theo dõi',
      spoofFollowing: 'Đang theo dõi',
      removeBtn: 'Xóa',
      downloadsTitle: 'Tải xuống & Bộ nhớ',
      downloadsDesc: 'Chọn thư mục lưu, kiểm tra bộ nhớ đệm và quản lý dữ liệu WebView.',
      downloadsGroup: 'Tùy chọn tải xuống',
      systemDefaultDir: 'Thư mục Tải xuống hệ thống (mặc định)',
      clearDir: 'Đặt lại',
      quality: 'Chất lượng mặc định',
      qualityAsk: 'Hỏi mỗi lần tải',
      qualityHighest: 'Cao nhất có sẵn',
      qualityBalanced: 'Cân bằng',
      filenameTemplate: 'Mẫu tên tệp',
      filenameTemplateDesc: 'Biến hỗ trợ: {author}, {id}, {index}',
      openDownloadsMgr: 'Mở Trình quản lý Tải xuống',
      openDownloadsMgrDesc: 'Xem hàng đợi tải xuống, tệp đã lưu và tin nhắn đã thu hồi.',
      openBtn: 'Mở',
      cacheGroup: 'Bộ nhớ đệm do Rocket quản lý',
      cachePartial: 'Tệp tải dở',
      cacheThumbs: 'Ảnh thu nhỏ',
      cacheRetained: 'Media DM đã lưu',
      cacheTotal: 'Tổng dung lượng đệm',
      refreshBtn: 'Làm mới',
      includeRetained: 'Xóa cả media DM đã lưu khi dọn đệm',
      cacheCleanDone: 'Đã giải phóng {bytes}',
      dangerZone: 'Dữ liệu WebView',
      wipeDesc: 'Xóa cookie, bộ nhớ đệm và phiên đăng nhập của WebView tài khoản. Không thể hoàn tác.',
      wipeScopeLabel: 'Phạm vi',
      wipeCurrentAccount: 'Tài khoản hiện tại (#{n})',
      wipeAllAccounts: 'Tất cả tài khoản (1–9)',
      wipeConfirmTitle: 'Đăng xuất & xóa dữ liệu WebView?',
      wipeConfirmBody: 'Mọi phiên đăng nhập Instagram, cookie và dữ liệu duyệt web đã chọn sẽ bị xóa vĩnh viễn.',
      wipeDone: 'Đã xóa dữ liệu WebView',
      backupDesc: 'Nhập, xuất, chẩn đoán hoặc đặt lại toàn bộ cài đặt Rocket.',
      backupGroup: 'Sao lưu cài đặt',
      importDesc: 'Tải tệp rocket-settings.json đã xuất trước đó.',
      exportDesc: 'Lưu mọi hồ sơ và ánh xạ tài khoản ra tệp JSON.',
      diagnosticsDesc: 'Xuất thông tin nền tảng, số lượng bản ghi và bộ nhớ đệm (không gồm cookie/mật khẩu).',
      resetDesc: 'Khôi phục mọi cài đặt và hồ sơ Rocket về mặc định ban đầu.',
      resetConfirmTitle: 'Đặt lại toàn bộ cài đặt?',
      resetConfirmBody: 'Mọi hồ sơ, bố cục thanh tab, danh sách ngoại lệ và tùy chọn sẽ quay về mặc định.',
      resetDone: 'Đã đặt lại cài đặt về mặc định',
      cancel: 'Hủy',
      confirm: 'Xác nhận',
      save: 'Lưu',
      loadFailed: 'Không thể tải cài đặt từ ứng dụng desktop.',
    },
  };

  var state = {
    openerAccountId: 1,
    activeSection: 'appearance',
    editingProfileId: 'default',
    store: null,
    platform: { os: 'unknown', arch: '', modKey: 'Ctrl+', altKey: 'Alt+', appVersion: '0.3.0' },
    cacheStats: null,
    ffmpegStatus: null,
    ffmpegChecking: false,
    includeRetainedInClean: false,
    wipeScope: 'current',
    saveTimer: null,
    saveStatus: 'saved',
    selfSaveCount: 0,
    drag: null,
    fontCustomMode: false,
  };

  function getTauriCore() {
    if (window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function') {
      return window.__TAURI__.core.invoke.bind(window.__TAURI__.core);
    }
    if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
      return window.__TAURI_INTERNALS__.invoke.bind(window.__TAURI_INTERNALS__);
    }
    return null;
  }

  function getTauriListen() {
    if (window.__TAURI__ && window.__TAURI__.event && typeof window.__TAURI__.event.listen === 'function') {
      return window.__TAURI__.event.listen.bind(window.__TAURI__.event);
    }
    return null;
  }

  function invoke(cmd, args) {
    var fn = getTauriCore();
    if (!fn) {
      return Promise.reject(new Error('Tauri IPC unavailable'));
    }
    return fn(cmd, args || {});
  }

  function lang() {
    return (state.store && state.store.language === 'vi') ? 'vi' : 'en';
  }

  function tr(key, vars) {
    return I18n ? I18n.t(lang(), key, vars) : key;
  }

  function lb(key, vars) {
    var table = LABELS[lang()] || LABELS.en;
    var val = Object.prototype.hasOwnProperty.call(table, key)
      ? table[key]
      : (Object.prototype.hasOwnProperty.call(LABELS.en, key) ? LABELS.en[key] : key);
    if (vars && typeof vars === 'object') {
      val = String(val).replace(/\{(\w+)\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m;
      });
    }
    return val;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === undefined || v === null || v === false) return;
        if (k === 'className') {
          node.className = v;
        } else if (k === 'text') {
          node.textContent = String(v);
        } else if (k === 'dataset' && typeof v === 'object') {
          Object.keys(v).forEach(function (dk) {
            node.dataset[dk] = String(v[dk]);
          });
        } else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') {
          node[k] = Boolean(v);
        } else if (k === 'value') {
          node.value = String(v);
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined || child === false) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function svgIcon(name, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size || 18));
    svg.setAttribute('height', String(size || 18));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    var shapes = {
      sliders: [['line', { x1: 4, y1: 6, x2: 20, y2: 6 }], ['line', { x1: 4, y1: 12, x2: 20, y2: 12 }], ['line', { x1: 4, y1: 18, x2: 20, y2: 18 }], ['circle', { cx: 8, cy: 6, r: 2, fill: 'currentColor' }], ['circle', { cx: 16, cy: 12, r: 2, fill: 'currentColor' }], ['circle', { cx: 10, cy: 18, r: 2, fill: 'currentColor' }]],
      palette: [['circle', { cx: 12, cy: 12, r: 9 }], ['circle', { cx: 8.5, cy: 10, r: 1.2, fill: 'currentColor' }], ['circle', { cx: 12, cy: 7.5, r: 1.2, fill: 'currentColor' }], ['circle', { cx: 15.5, cy: 10, r: 1.2, fill: 'currentColor' }], ['path', { d: 'M14 15.5a2 2 0 0 1 2 2c0 1.4-1.8 2.5-4 2.5' }]],
      tabs: [['rect', { x: 3, y: 5, width: 18, height: 14, rx: 3 }], ['line', { x1: 3, y1: 14, x2: 21, y2: 14 }], ['line', { x1: 9, y1: 14, x2: 9, y2: 19 }], ['line', { x1: 15, y1: 14, x2: 15, y2: 19 }]],
      feed: [['rect', { x: 4, y: 4, width: 16, height: 7, rx: 2 }], ['rect', { x: 4, y: 14, width: 16, height: 6, rx: 2 }]],
      shield: [['path', { d: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z' }], ['path', { d: 'M9 12l2 2 4-4' }]],
      user: [['circle', { cx: 12, cy: 8, r: 4 }], ['path', { d: 'M4 20c1.6-4 5-6 8-6s6.4 2 8 6' }]],
      download: [['path', { d: 'M12 4v11' }], ['path', { d: 'M7 10l5 5 5-5' }], ['path', { d: 'M4 19h16' }]],
      archive: [['rect', { x: 3, y: 4, width: 18, height: 4, rx: 1.5 }], ['path', { d: 'M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8' }], ['line', { x1: 10, y1: 13, x2: 14, y2: 13 }]],
      // Tab icons
      home: [['path', { d: 'M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' }]],
      explore: [['circle', { cx: 11, cy: 11, r: 7 }], ['line', { x1: 16.5, y1: 16.5, x2: 21, y2: 21 }]],
      reels: [['rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }], ['line', { x1: 3, y1: 9, x2: 21, y2: 9 }], ['path', { d: 'M10 12.5l4.5 2.5-4.5 2.5z' }]],
      messages: [['path', { d: 'M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 1 1 18 0z' }]],
      notifications: [['path', { d: 'M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8' }], ['path', { d: 'M13.73 21a2 2 0 0 1-3.46 0' }]],
      saved: [['path', { d: 'M6 4h12v17l-6-4-6 4z' }]],
      places: [['path', { d: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z' }], ['circle', { cx: 12, cy: 10, r: 2.5 }]],
      profile: [['circle', { cx: 12, cy: 8, r: 3.6 }], ['path', { d: 'M5 20c1.4-3.6 4.2-5.4 7-5.4s5.6 1.8 7 5.4' }]],
      accounts: [['circle', { cx: 9, cy: 9, r: 3 }], ['path', { d: 'M3 19c1-2.8 3.2-4.2 6-4.2s5 1.4 6 4.2' }], ['circle', { cx: 17, cy: 8, r: 2.2 }], ['path', { d: 'M17.5 13c2 .3 3.4 1.5 4 3.5' }]],
      create: [['rect', { x: 4, y: 4, width: 16, height: 16, rx: 4 }], ['line', { x1: 12, y1: 8, x2: 12, y2: 16 }], ['line', { x1: 8, y1: 12, x2: 16, y2: 12 }]],
      up: [['path', { d: 'M6 15l6-6 6 6' }]],
      down: [['path', { d: 'M6 9l6 6 6-6' }]],
      eye: [['path', { d: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z' }], ['circle', { cx: 12, cy: 12, r: 2.5 }]],
      eyeOff: [['path', { d: 'M3 3l18 18' }], ['path', { d: 'M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5' }], ['path', { d: 'M6.4 6.7C3.9 8.4 2 12 2 12s3.5 6 10 6a9.7 9.7 0 0 0 4-.8' }], ['path', { d: 'M9.9 6.2A9.9 9.9 0 0 1 12 6c6.5 0 10 6 10 6a16.4 16.4 0 0 1-2.8 3.6' }]],
    };

    (shapes[name] || shapes.sliders).forEach(function (entry) {
      var child = document.createElementNS(ns, entry[0]);
      Object.keys(entry[1]).forEach(function (attr) {
        child.setAttribute(attr, String(entry[1][attr]));
      });
      svg.appendChild(child);
    });
    return svg;
  }

  function normalizeSection(raw) {
    var s = String(raw || '').toLowerCase().trim();
    if (s === 'tab-bar' || s === 'tabbar') return 'tabbar';
    if (s === 'profile' || s === 'profile-tools' || s === 'profile_tools') return 'profile-tools';
    if (s === 'reels' || s === 'stories' || s === 'feed') return 'feed';
    if (s === 'stealth' || s === 'privacy') return 'privacy';
    if (s === 'storage' || s === 'downloads') return 'downloads';
    if (s === 'diagnostics' || s === 'backup') return 'backup';
    if (s === 'profiles' || s === 'general') return 'general';
    if (s === 'appearance' || s === 'theme') return 'appearance';
    return 'appearance';
  }

  function readQueryContext() {
    var params = new URLSearchParams(window.location.search);
    var rawAcct = params.get('account') || window.__ROCKET_ACCOUNT_ID || '1';
    var acct = parseInt(rawAcct, 10);
    if (isNaN(acct) || acct < 1 || acct > 9) acct = 1;
    var rawSec = params.get('section') || window.__ROCKET_UTILITY_SECTION || 'appearance';
    return {
      accountId: acct,
      section: normalizeSection(rawSec),
    };
  }

  function validUsername(raw) {
    var name = String(raw || '').trim().replace(/^@+/, '');
    if (!name || name.length > 30) return null;
    return /^[A-Za-z0-9_.]+$/.test(name) ? name : null;
  }

  var RESERVED_KEYS = ['__proto__', 'constructor', 'prototype'];

  function validSpoofUsername(raw) {
    var name = validUsername(raw);
    if (!name || RESERVED_KEYS.indexOf(name.toLowerCase()) !== -1) return null;
    return name;
  }

  function isValidHex(value) {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
  }

  function formatBytes(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function activeProfile() {
    if (!state.store || !state.store.profiles) return null;
    var p = state.store.profiles[state.editingProfileId];
    if (p) return p;
    var fallback = state.store.defaultProfileId || 'default';
    state.editingProfileId = state.store.profiles[fallback] ? fallback : Object.keys(state.store.profiles)[0];
    return state.store.profiles[state.editingProfileId] || null;
  }

  function applyTheme(appearance) {
    if (!appearance) return;
    var root = document.documentElement;
    var theme = appearance.theme || 'oled';
    if (theme === 'system') {
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    } else if (theme === 'light' || theme === 'dark' || theme === 'oled') {
      root.setAttribute('data-theme', theme);
    } else {
      root.setAttribute('data-theme', 'oled');
    }

    if (isValidHex(appearance.accent)) {
      root.style.setProperty('--rk-accent', appearance.accent);
      root.style.setProperty('--rk-accent-hover', appearance.accent);
      root.style.setProperty('--rk-accent-soft', hexToSoftRgba(appearance.accent, 0.2));
    }

    var scale = Math.max(90, Math.min(125, Number(appearance.fontScale) || 100));
    root.style.setProperty('--rk-scale', String(scale / 100));

    var fam = String(appearance.fontFamily || 'system').trim();
    if (!fam || fam.toLowerCase() === 'system') {
      root.style.removeProperty('--rk-active-font');
    } else if (fam === 'Inter') {
      root.style.setProperty('--rk-active-font', '"Inter", var(--rk-font-sans)');
    } else if (fam === 'JetBrains Mono') {
      root.style.setProperty('--rk-active-font', '"JetBrains Mono", var(--rk-font-mono)');
    } else {
      var safeFam = fam.replace(/["'\\;{}]/g, '');
      root.style.setProperty('--rk-active-font', '"' + safeFam + '", var(--rk-font-sans)');
    }
  }

  function hexToSoftRgba(hex, alpha) {
    var clean = hex.replace('#', '');
    var r = parseInt(clean.slice(0, 2), 16);
    var g = parseInt(clean.slice(2, 4), 16);
    var b = parseInt(clean.slice(4, 6), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  function showToast(msg, isError) {
    var host = document.getElementById('toast-host');
    if (!host) return;
    var node = el('div', { className: 'rk-toast' + (isError ? ' is-error' : ''), text: msg });
    host.appendChild(node);
    window.setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 2800);
  }

  function setSaveStatus(mode, textOverride) {
    state.saveStatus = mode;
    var text = textOverride;
    if (!text) {
      if (mode === 'saving') text = lb('saving');
      else if (mode === 'error') text = lb('saveError');
      else text = tr('settings.saved_indicator');
    }
    ['save-status', 'save-status-inline'].forEach(function (id) {
      var wrap = document.getElementById(id);
      if (!wrap) return;
      wrap.classList.toggle('is-saving', mode === 'saving');
      wrap.classList.toggle('is-error', mode === 'error');
    });
    ['save-status-text', 'save-status-inline-text'].forEach(function (id) {
      var span = document.getElementById(id);
      if (span) span.textContent = text;
    });
  }

  function saveNow() {
    if (!state.store) return Promise.resolve();
    if (state.saveTimer) {
      window.clearTimeout(state.saveTimer);
      state.saveTimer = null;
    }
    setSaveStatus('saving');
    state.selfSaveCount += 1;
    var payload = JSON.parse(JSON.stringify(state.store));
    return invoke('save_settings_state', { state: payload })
      .then(function () {
        setSaveStatus('saved');
      })
      .catch(function (err) {
        setSaveStatus('error');
        showToast(String(err || lb('saveError')), true);
      })
      .finally(function () {
        window.setTimeout(function () {
          state.selfSaveCount = Math.max(0, state.selfSaveCount - 1);
        }, 350);
      });
  }

  function scheduleSave(immediate) {
    if (immediate) {
      return saveNow();
    }
    setSaveStatus('saving');
    if (state.saveTimer) window.clearTimeout(state.saveTimer);
    state.saveTimer = window.setTimeout(function () {
      state.saveTimer = null;
      saveNow();
    }, 220);
    return Promise.resolve();
  }

  function closeModal() {
    var backdrop = document.getElementById('modal-backdrop');
    if (backdrop) backdrop.hidden = true;
  }

  function openConfirmModal(opts) {
    var backdrop = document.getElementById('modal-backdrop');
    var titleEl = document.getElementById('modal-title');
    var bodyEl = document.getElementById('modal-body');
    var extraEl = document.getElementById('modal-extra');
    var actionsEl = document.getElementById('modal-actions');

    titleEl.textContent = opts.title || '';
    bodyEl.textContent = opts.body || '';
    extraEl.textContent = '';
    actionsEl.textContent = '';

    if (opts.extra) extraEl.appendChild(opts.extra);

    var cancelBtn = el('button', {
      type: 'button',
      className: 'rk-btn',
      text: opts.cancelText || lb('cancel'),
      onClick: closeModal,
    });
    var okBtn = el('button', {
      type: 'button',
      className: 'rk-btn ' + (opts.destructive ? 'rk-btn-danger' : 'rk-btn-primary'),
      text: opts.confirmText || lb('confirm'),
      onClick: function () {
        if (opts.onConfirm) {
          var res = opts.onConfirm();
          if (res === false) return;
        }
        closeModal();
      },
    });
    actionsEl.appendChild(cancelBtn);
    actionsEl.appendChild(okBtn);
    backdrop.hidden = false;
    cancelBtn.focus();
  }

  function openPromptModal(opts) {
    var input = el('input', {
      type: 'text',
      className: 'rk-input rk-input-wide',
      value: opts.initialValue || '',
      placeholder: opts.placeholder || '',
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (opts.onSubmit && opts.onSubmit(input.value) !== false) closeModal();
      } else if (e.key === 'Escape') {
        closeModal();
      }
    });
    openConfirmModal({
      title: opts.title,
      body: opts.body || '',
      extra: input,
      confirmText: lb('save'),
      onConfirm: function () {
        if (!opts.onSubmit) return true;
        return opts.onSubmit(input.value);
      },
    });
    window.setTimeout(function () { input.focus(); input.select(); }, 20);
  }

  function makeToggleRow(title, desc, checked, onChange) {
    var input = el('input', {
      type: 'checkbox',
      checked: Boolean(checked),
      onChange: function () {
        onChange(input.checked);
      },
    });
    var sw = el('label', { className: 'rk-switch' }, [
      input,
      el('span', { className: 'rk-switch-track' }),
    ]);
    return el('div', { className: 'rk-row' }, [
      el('div', { className: 'rk-row-info' }, [
        el('span', { className: 'rk-row-title', text: title }),
        desc ? el('span', { className: 'rk-row-desc', text: desc }) : null,
      ]),
      el('div', { className: 'rk-row-control' }, sw),
    ]);
  }

  function makeSegmented(options, current, onChange) {
    return el(
      'div',
      { className: 'rk-seg', role: 'group' },
      options.map(function (opt) {
        var btn = el('button', {
          type: 'button',
          className: 'rk-seg-btn' + (opt.value === current ? ' is-active' : ''),
          text: opt.label,
          onClick: function () {
            onChange(opt.value);
          },
        });
        btn.setAttribute('aria-pressed', opt.value === current ? 'true' : 'false');
        return btn;
      }),
    );
  }

  function makeChipEditor(title, list, onChange) {
    var input = el('input', {
      type: 'text',
      className: 'rk-input',
      placeholder: '@' + lb('usernamePlaceholder'),
    });

    function addEntry() {
      var valid = validUsername(input.value);
      if (!valid) {
        showToast(lb('invalidUsername'), true);
        return;
      }
      var lower = valid.toLowerCase();
      if (list.some(function (u) { return u.toLowerCase() === lower; })) {
        input.value = '';
        return;
      }
      var next = list.concat([valid]);
      input.value = '';
      onChange(next);
    }

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        addEntry();
      }
    });

    var chips = list.length
      ? el(
          'div',
          { className: 'rk-chips' },
          list.map(function (name) {
            return el('span', { className: 'rk-chip' }, [
              el('span', { text: '@' + name }),
              el('button', {
                type: 'button',
                className: 'rk-chip-remove',
                'aria-label': lb('removeBtn') + ' @' + name,
                text: '×',
                onClick: function () {
                  onChange(list.filter(function (u) { return u !== name; }));
                },
              }),
            ]);
          }),
        )
      : el('div', { className: 'rk-row-desc', text: lb('noExclusions') });

    return el('div', { className: 'rk-row rk-row-stack' }, [
      el('div', { className: 'rk-row-info' }, [
        el('span', { className: 'rk-row-title', text: title }),
      ]),
      el('div', { className: 'rk-inline-form' }, [
        input,
        el('button', { type: 'button', className: 'rk-btn rk-btn-sm', text: lb('addBtn'), onClick: addEntry }),
      ]),
      chips,
    ]);
  }

  function renderChrome() {
    var profile = activeProfile();
    var brandTitle = document.getElementById('brand-title');
    var brandSub = document.getElementById('brand-sub');
    if (brandTitle) brandTitle.textContent = tr('app.name');
    if (brandSub) {
      brandSub.textContent = lb('subtitle', {
        n: state.openerAccountId,
        profile: profile ? profile.name : 'Default',
      });
    }
    document.title = tr('menu.settings') + ' — ' + tr('app.name');
    setSaveStatus(state.saveStatus);

    var nav = document.getElementById('settings-nav');
    nav.textContent = '';
    SECTIONS.forEach(function (sec) {
      var btn = el('button', {
        type: 'button',
        className: 'rk-nav-item' + (state.activeSection === sec.id ? ' is-active' : ''),
        onClick: function () {
          state.activeSection = sec.id;
          render();
          if (sec.id === 'downloads') {
            refreshCacheStats();
            refreshFfmpegStatus();
          }
        },
      }, [
        svgIcon(sec.icon, 16),
        el('span', { text: tr(sec.i18n) }),
      ]);
      btn.setAttribute('aria-current', state.activeSection === sec.id ? 'page' : 'false');
      nav.appendChild(btn);
    });
  }

  function makePageHeader(title, desc) {
    return el('header', { className: 'rk-page-header' }, [
      el('h1', { className: 'rk-page-title', text: title }),
      desc ? el('p', { className: 'rk-page-desc', text: desc }) : null,
    ]);
  }

  function makeProfileId(name) {
    var slug = String(name || 'profile')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'profile';
    var candidate = slug;
    var n = 2;
    while (state.store.profiles[candidate]) {
      candidate = slug + '-' + n;
      n += 1;
    }
    return candidate;
  }

  // ── Section 1: General & Profiles ──
  function renderGeneral(main) {
    var store = state.store;
    var profileIds = Object.keys(store.profiles);
    var current = activeProfile();

    main.appendChild(makePageHeader(lb('generalTitle'), lb('generalDesc')));

    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.language') }),
          el('span', { className: 'rk-row-desc', text: lb('langDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          makeSegmented(
            [
              { value: 'en', label: 'English' },
              { value: 'vi', label: 'Tiếng Việt' },
            ],
            lang(),
            function (val) {
              store.language = val;
              document.documentElement.lang = val;
              scheduleSave(true);
              render();
            },
          ),
        ]),
      ]),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('profilesLabel') }));

    var editSelect = el(
      'select',
      {
        className: 'rk-select',
        onChange: function (e) {
          state.editingProfileId = e.target.value;
          state.fontCustomMode = false;
          applyTheme(activeProfile().appearance);
          render();
        },
      },
      profileIds.map(function (id) {
        return el('option', {
          value: id,
          selected: id === state.editingProfileId,
          text: store.profiles[id].name + (id === store.defaultProfileId ? ' ★' : ''),
        });
      }),
    );

    var defSelect = el(
      'select',
      {
        className: 'rk-select',
        onChange: function (e) {
          store.defaultProfileId = e.target.value;
          scheduleSave(true);
          render();
        },
      },
      profileIds.map(function (id) {
        return el('option', {
          value: id,
          selected: id === store.defaultProfileId,
          text: store.profiles[id].name,
        });
      }),
    );

    var canDelete = current && current.id !== 'default' && profileIds.length > 1;

    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: lb('activeProfile') }),
          el('span', { className: 'rk-row-desc', text: lb('activeProfileDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, editSelect),
      ]),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: lb('defaultProfile') }),
          el('span', { className: 'rk-row-desc', text: lb('defaultProfileDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, defSelect),
      ]),
      el('div', { className: 'rk-row rk-row-stack' }, [
        el('div', { className: 'rk-inline-form' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-primary rk-btn-sm',
            text: lb('createProfile'),
            onClick: function () {
              openPromptModal({
                title: lb('createProfile'),
                placeholder: lb('profilePromptNew'),
                onSubmit: function (val) {
                  var name = String(val || '').trim();
                  if (!name) return false;
                  var id = makeProfileId(name);
                  var template = JSON.parse(JSON.stringify(activeProfile()));
                  template.id = id;
                  template.name = name;
                  store.profiles[id] = template;
                  state.editingProfileId = id;
                  scheduleSave(true);
                  showToast(lb('profileCreated'));
                  render();
                  return true;
                },
              });
            },
          }),
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: lb('renameProfile'),
            onClick: function () {
              openPromptModal({
                title: lb('profilePromptRename'),
                initialValue: current.name,
                onSubmit: function (val) {
                  var name = String(val || '').trim();
                  if (!name) return false;
                  current.name = name;
                  scheduleSave(true);
                  showToast(lb('profileRenamed'));
                  render();
                  return true;
                },
              });
            },
          }),
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: lb('duplicateProfile'),
            onClick: function () {
              var newName = current.name + ' Copy';
              var id = makeProfileId(newName);
              var copy = JSON.parse(JSON.stringify(current));
              copy.id = id;
              copy.name = newName;
              store.profiles[id] = copy;
              state.editingProfileId = id;
              scheduleSave(true);
              showToast(lb('profileDuplicated'));
              render();
            },
          }),
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-danger rk-btn-sm',
            text: lb('deleteProfile'),
            disabled: !canDelete,
            title: canDelete ? '' : lb('cannotDeleteDefault'),
            onClick: function () {
              if (!canDelete) return;
              var delId = current.id;
              delete store.profiles[delId];
              if (store.defaultProfileId === delId) {
                store.defaultProfileId = store.profiles.default ? 'default' : Object.keys(store.profiles)[0];
              }
              Object.keys(store.accountProfiles).forEach(function (k) {
                if (store.accountProfiles[k] === delId) {
                  store.accountProfiles[k] = store.defaultProfileId;
                }
              });
              state.editingProfileId = store.defaultProfileId;
              scheduleSave(true);
              showToast(lb('profileDeleted'));
              applyTheme(activeProfile().appearance);
              render();
            },
          }),
        ]),
      ]),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('accountMapLabel') }));
    var tbody = el('tbody');
    for (var n = 1; n <= 9; n += 1) {
      (function (acctNum) {
        var key = String(acctNum);
        var assigned = store.accountProfiles[key] || store.defaultProfileId;
        if (!store.profiles[assigned]) assigned = store.defaultProfileId;
        var select = el(
          'select',
          {
            className: 'rk-select',
            onChange: function (e) {
              store.accountProfiles[key] = e.target.value;
              scheduleSave(true);
            },
          },
          profileIds.map(function (id) {
            return el('option', {
              value: id,
              selected: id === assigned,
              text: store.profiles[id].name,
            });
          }),
        );
        tbody.appendChild(el('tr', null, [
          el('td', null, [
            el('span', { text: tr('app.account_n', { n: acctNum }) }),
            acctNum === state.openerAccountId
              ? el('span', { className: 'rk-badge rk-badge-accent', text: ' •', style: 'margin-left:6px' })
              : null,
          ]),
          el('td', null, select),
        ]));
      })(n);
    }

    main.appendChild(el('div', { className: 'rk-group rk-table-wrap' }, [
      el('table', { className: 'rk-table' }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: lb('colAccount') }),
            el('th', { text: lb('colProfile') }),
          ]),
        ]),
        tbody,
      ]),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('shortcutsLabel') }));
    var shortcutText = I18n ? I18n.formatShortcut('{mod}Shift+D', state.platform) : 'Ctrl+Shift+D';
    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: lb('discreetHint') }),
          el('span', { className: 'rk-row-desc', text: lb('discreetHintDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('kbd', { className: 'rk-kbd', text: shortcutText }),
        ]),
      ]),
    ]));
  }

  // ── Section 2: Appearance ──
  function renderAppearance(main) {
    var profile = activeProfile();
    var app = profile.appearance;

    main.appendChild(makePageHeader(tr('settings.appearance'), lb('appearanceDesc')));

    var colorPicker = el('input', {
      type: 'color',
      className: 'rk-color-picker',
      value: isValidHex(app.accent) ? app.accent : '#F99131',
      'aria-label': tr('settings.accent'),
      onInput: function (e) {
        app.accent = e.target.value;
        hexInput.value = app.accent;
        applyTheme(app);
        scheduleSave(false);
      },
      onChange: function () {
        render();
      },
    });

    var hexInput = el('input', {
      type: 'text',
      className: 'rk-input rk-input-sm rk-input-mono',
      value: app.accent,
      maxlength: '7',
      onInput: function (e) {
        var val = e.target.value.trim();
        if (val && val[0] !== '#') val = '#' + val;
        if (isValidHex(val)) {
          app.accent = val;
          colorPicker.value = val;
          applyTheme(app);
          scheduleSave(false);
        }
      },
    });

    var isPresetFont = app.fontFamily === 'system' || app.fontFamily === 'Inter' || app.fontFamily === 'JetBrains Mono';
    var fontMode = 'custom';
    if (!state.fontCustomMode && isPresetFont) {
      fontMode = app.fontFamily;
    }

    var customFontInput = el('input', {
      type: 'text',
      className: 'rk-input rk-input-wide',
      value: fontMode === 'custom' && !isPresetFont ? app.fontFamily : '',
      placeholder: lb('fontCustomPlaceholder'),
      onInput: function (e) {
        var v = e.target.value.trim();
        if (v) {
          app.fontFamily = v;
          applyTheme(app);
          scheduleSave(false);
        }
      },
    });

    var scaleVal = el('span', { className: 'rk-mono', text: (app.fontScale || 100) + '%' });
    var scaleRange = el('input', {
      type: 'range',
      className: 'rk-range',
      min: '90',
      max: '125',
      step: '1',
      value: String(app.fontScale || 100),
      onInput: function (e) {
        var n = parseInt(e.target.value, 10) || 100;
        app.fontScale = Math.max(90, Math.min(125, n));
        scaleVal.textContent = app.fontScale + '%';
        applyTheme(app);
        scheduleSave(false);
      },
    });

    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.theme') }),
          el('span', { className: 'rk-row-desc', text: lb('themeDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          makeSegmented(
            [
              { value: 'system', label: tr('settings.theme_system') },
              { value: 'light', label: tr('settings.theme_light') },
              { value: 'dark', label: tr('settings.theme_dark') },
              { value: 'oled', label: tr('settings.theme_oled') },
            ],
            app.theme,
            function (val) {
              app.theme = val;
              applyTheme(app);
              scheduleSave(true);
              render();
            },
          ),
        ]),
      ]),
      el('div', { className: 'rk-row rk-row-stack' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.accent') }),
          el('span', { className: 'rk-row-desc', text: lb('accentDesc') }),
        ]),
        el('div', { className: 'rk-inline-form' }, [
          el(
            'div',
            { className: 'rk-swatches' },
            ACCENT_PRESETS.map(function (hex) {
              var active = String(app.accent).toLowerCase() === hex.toLowerCase();
              var btn = el('button', {
                type: 'button',
                className: 'rk-swatch' + (active ? ' is-active' : ''),
                'aria-label': hex,
                title: hex,
                onClick: function () {
                  app.accent = hex;
                  applyTheme(app);
                  scheduleSave(true);
                  render();
                },
              });
              btn.style.background = hex;
              return btn;
            }),
          ),
          colorPicker,
          hexInput,
        ]),
      ]),
      el('div', { className: 'rk-row rk-row-stack' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.font_family') }),
          el('span', { className: 'rk-row-desc', text: lb('fontFamilyDesc') }),
        ]),
        el('div', { className: 'rk-row-control is-wrap' }, [
          makeSegmented(
            [
              { value: 'system', label: lb('fontSystem') },
              { value: 'Inter', label: 'Inter' },
              { value: 'JetBrains Mono', label: 'JetBrains Mono' },
              { value: 'custom', label: lb('fontCustom') },
            ],
            fontMode,
            function (val) {
              if (val === 'custom') {
                // Transient UI mode only: keep the current family until the user types a name.
                state.fontCustomMode = true;
                render();
                return;
              }
              state.fontCustomMode = false;
              app.fontFamily = val;
              applyTheme(app);
              scheduleSave(true);
              render();
            },
          ),
        ]),
        fontMode === 'custom' ? customFontInput : null,
      ]),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.font_scale') }),
          el('span', { className: 'rk-row-desc', text: lb('fontScaleDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('div', { className: 'rk-range-wrap' }, [scaleRange, scaleVal]),
        ]),
      ]),
    ]));
  }

  // ── Section 3: Tab Bar Editor (Rocket Screenshot 06 style) ──
  function applyTabMove(tabId, targetList, targetIndex) {
    var profile = activeProfile();
    profile.tabBar = TabBar.moveTab(profile.tabBar, tabId, targetList, targetIndex);
    scheduleSave(true);
    render();
  }

  function clearDragIndicators() {
    document.querySelectorAll('.is-drop-before, .is-drop-after, .is-drop-zone, .is-dragging').forEach(function (n) {
      n.classList.remove('is-drop-before', 'is-drop-after', 'is-drop-zone', 'is-dragging');
    });
  }

  function computeDropTarget(clientX, clientY) {
    var lists = document.querySelectorAll('.rk-tab-list[data-list]');
    var i;
    for (i = 0; i < lists.length; i += 1) {
      var listEl = lists[i];
      var rect = listEl.getBoundingClientRect();
      if (clientY >= rect.top - 14 && clientY <= rect.bottom + 14 && clientX >= rect.left - 24 && clientX <= rect.right + 24) {
        var listName = listEl.dataset.list;
        var rows = Array.prototype.slice.call(listEl.querySelectorAll('.rk-tab-row[data-tab]'));
        var j;
        for (j = 0; j < rows.length; j += 1) {
          var rRect = rows[j].getBoundingClientRect();
          if (clientY < rRect.top + rRect.height / 2) {
            return { list: listName, index: j, rowEl: rows[j], position: 'before', listEl: listEl };
          }
        }
        return {
          list: listName,
          index: rows.length,
          rowEl: rows.length ? rows[rows.length - 1] : null,
          position: 'after',
          listEl: listEl,
        };
      }
    }
    return null;
  }

  function startPointerDrag(tabId, rowEl, e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();

    var ghost = el('div', { className: 'rk-drag-ghost' }, [
      svgIcon(tabId, 16),
      el('span', { text: tr('tab.' + tabId) }),
    ]);
    ghost.style.left = e.clientX + 'px';
    ghost.style.top = e.clientY + 'px';
    document.body.appendChild(ghost);
    rowEl.classList.add('is-dragging');

    var latestTarget = null;
    // Disable native HTML5 drag on the row while the pointer drag owns the gesture.
    rowEl.draggable = false;

    function onMove(ev) {
      ghost.style.left = ev.clientX + 'px';
      ghost.style.top = ev.clientY + 'px';
      clearDragIndicators();
      rowEl.classList.add('is-dragging');
      latestTarget = computeDropTarget(ev.clientX, ev.clientY);
      if (latestTarget) {
        latestTarget.listEl.classList.add('is-drop-zone');
        if (latestTarget.rowEl) {
          latestTarget.rowEl.classList.add(latestTarget.position === 'before' ? 'is-drop-before' : 'is-drop-after');
        }
      }
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      clearDragIndicators();
      rowEl.draggable = true;
      if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
      if (latestTarget) {
        var idx = latestTarget.index;
        var profile = activeProfile();
        var currentList = profile.tabBar.visible.indexOf(tabId) !== -1 ? 'visible' : 'hidden';
        var currentIdx = profile.tabBar[currentList].indexOf(tabId);
        if (currentList === latestTarget.list && currentIdx < idx) {
          idx -= 1;
        }
        applyTabMove(tabId, latestTarget.list, idx);
      }
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function buildTabListCard(listName, tabs) {
    var listEl = el('div', { className: 'rk-group rk-tab-list', dataset: { list: listName } });

    listEl.addEventListener('dragover', function (e) {
      if (!state.drag) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      clearDragIndicators();
      listEl.classList.add('is-drop-zone');
      var target = computeDropTarget(e.clientX, e.clientY);
      if (target && target.rowEl) {
        target.rowEl.classList.add(target.position === 'before' ? 'is-drop-before' : 'is-drop-after');
      }
    });

    listEl.addEventListener('drop', function (e) {
      if (!state.drag) return;
      e.preventDefault();
      var tabId = state.drag.tabId;
      var target = computeDropTarget(e.clientX, e.clientY) || { list: listName, index: tabs.length };
      clearDragIndicators();
      var profile = activeProfile();
      var currentList = profile.tabBar.visible.indexOf(tabId) !== -1 ? 'visible' : 'hidden';
      var currentIdx = profile.tabBar[currentList].indexOf(tabId);
      var idx = target.index;
      if (currentList === target.list && currentIdx < idx) {
        idx -= 1;
      }
      state.drag = null;
      applyTabMove(tabId, target.list, idx);
    });

    if (!tabs.length) {
      listEl.appendChild(el('div', {
        className: 'rk-tab-empty',
        text: listName === 'hidden' ? lb('tabbarHiddenEmpty') : lb('tabbarVisibleEmpty'),
      }));
      return listEl;
    }

    tabs.forEach(function (tabId, idx) {
      var handle = el('span', {
        className: 'rk-drag-handle',
        text: '≡',
        title: tr('settings.tabbar_help'),
        'aria-hidden': 'true',
      });

      var row = el('div', {
        className: 'rk-tab-row',
        draggable: 'true',
        dataset: { tab: tabId, list: listName },
      }, [
        el('span', { className: 'rk-tab-row-icon' }, svgIcon(tabId, 16)),
        el('span', { className: 'rk-tab-row-title', text: tr('tab.' + tabId) }),
        el('div', { className: 'rk-tab-row-actions' }, [
          el('button', {
            type: 'button',
            className: 'rk-tab-action-btn',
            title: lb('tabbarMoveUp'),
            'aria-label': lb('tabbarMoveUp') + ' ' + tr('tab.' + tabId),
            disabled: idx === 0,
            onClick: function () { applyTabMove(tabId, listName, idx - 1); },
          }, svgIcon('up', 14)),
          el('button', {
            type: 'button',
            className: 'rk-tab-action-btn',
            title: lb('tabbarMoveDown'),
            'aria-label': lb('tabbarMoveDown') + ' ' + tr('tab.' + tabId),
            disabled: idx === tabs.length - 1,
            onClick: function () { applyTabMove(tabId, listName, idx + 1); },
          }, svgIcon('down', 14)),
          el('button', {
            type: 'button',
            className: 'rk-tab-action-btn',
            title: listName === 'visible' ? lb('tabbarHide') : lb('tabbarShow'),
            'aria-label': (listName === 'visible' ? lb('tabbarHide') : lb('tabbarShow')) + ' ' + tr('tab.' + tabId),
            onClick: function () {
              applyTabMove(tabId, listName === 'visible' ? 'hidden' : 'visible', listName === 'visible' ? 0 : 99);
            },
          }, svgIcon(listName === 'visible' ? 'eyeOff' : 'eye', 14)),
        ]),
        handle,
      ]);

      handle.addEventListener('pointerdown', function (e) {
        startPointerDrag(tabId, row, e);
      });

      row.addEventListener('dragstart', function (e) {
        state.drag = { tabId: tabId, fromList: listName };
        row.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', tabId);
        }
      });

      row.addEventListener('dragend', function () {
        state.drag = null;
        clearDragIndicators();
      });

      listEl.appendChild(row);
    });

    return listEl;
  }

  function renderTabBar(main) {
    var profile = activeProfile();
    profile.tabBar = TabBar.sanitizeTabBar(profile.tabBar);
    var tb = profile.tabBar;

    main.appendChild(makePageHeader(tr('settings.tabbar'), tr('settings.tabbar_help')));

    // Live interactive tab bar preview strip right below header
    var previewItems = [];
    // Pinned 'accounts' badge on the left
    previewItems.push(el('div', { className: 'rk-tab-preview-item is-pinned', title: tr('tab.accounts') + ' (' + lb('tabbarPinnedNote') + ')' }, [
      svgIcon('accounts', 19),
      el('span', { text: tr('tab.accounts') }),
    ]));
    tb.visible.forEach(function (tabId) {
      previewItems.push(el('div', {
        className: 'rk-tab-preview-item',
        title: tr('tab.' + tabId) + ' — ' + lb('tabbarHide'),
        onClick: function () { applyTabMove(tabId, 'hidden', 0); },
      }, [
        svgIcon(tabId, 19),
        el('span', { text: tr('tab.' + tabId) }),
      ]));
    });
    // Pinned 'create' badge on the right
    previewItems.push(el('div', { className: 'rk-tab-preview-item is-pinned', title: tr('tab.create') + ' (' + lb('tabbarPinnedNote') + ')' }, [
      svgIcon('create', 19),
      el('span', { text: tr('tab.create') }),
    ]));

    main.appendChild(el('div', { className: 'rk-tab-preview-card' }, [
      el('div', { className: 'rk-tab-preview-label' }, [
        el('span', { text: lb('tabbarPreview') }),
        el('span', { className: 'rk-badge rk-badge-accent', text: lb('tabbarPinnedNote') + ': ' + tr('tab.accounts') + ', ' + tr('tab.create') }),
      ]),
      el('div', { className: 'rk-tab-preview' }, previewItems),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('tabbarVisible') }));
    main.appendChild(buildTabListCard('visible', tb.visible));

    main.appendChild(el('div', { className: 'rk-section-label', text: tr('settings.tabbar_hidden') }));
    main.appendChild(buildTabListCard('hidden', tb.hidden));

    main.appendChild(el('button', {
      type: 'button',
      className: 'rk-btn-destructive-card',
      text: tr('settings.tabbar_restore_defaults'),
      onClick: function () {
        profile.tabBar = TabBar.restoreDefaultTabs();
        scheduleSave(true);
        showToast(lb('tabbarRestored'));
        render();
      },
    }));
  }

  // ── Section 4: Feed, Reels & Stories ──
  function makeDateFormatControl(label, currentVal, onChange) {
    var presets = ['relative', 'short', 'iso'];
    var mode = presets.indexOf(currentVal) !== -1 ? currentVal : 'custom';
    var customInput = el('input', {
      type: 'text',
      className: 'rk-input rk-input-wide rk-input-mono',
      value: mode === 'custom' ? currentVal : 'YYYY-MM-DD HH:mm',
      placeholder: 'YYYY-MM-DD HH:mm',
      onInput: function (e) {
        onChange(e.target.value || 'relative');
      },
    });
    return el('div', { className: 'rk-row rk-row-stack' }, [
      el('div', { className: 'rk-row-info' }, [
        el('span', { className: 'rk-row-title', text: label }),
        el('span', { className: 'rk-row-desc', text: lb('dateFormatDesc') }),
      ]),
      el('div', { className: 'rk-row-control is-wrap' }, [
        makeSegmented(
          [
            { value: 'relative', label: lb('dateRelative') },
            { value: 'short', label: lb('dateShort') },
            { value: 'iso', label: lb('dateIso') },
            { value: 'custom', label: lb('dateCustom') },
          ],
          mode,
          function (val) {
            onChange(val === 'custom' ? (customInput.value.trim() || 'YYYY-MM-DD HH:mm') : val);
            render();
          },
        ),
      ]),
      mode === 'custom' ? customInput : null,
    ]);
  }

  function renderFeed(main) {
    var profile = activeProfile();
    var feed = profile.feed;
    var reels = profile.reels;
    var stories = profile.stories;

    main.appendChild(makePageHeader(lb('feedTitle'), lb('feedDesc')));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('feedGroup') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: lb('defaultFeed') }),
          el('span', { className: 'rk-row-desc', text: lb('defaultFeedDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          makeSegmented(
            [
              { value: 'for_you', label: tr('feed.for_you') },
              { value: 'following', label: tr('feed.following') },
              { value: 'favorites', label: tr('feed.favorites') },
            ],
            feed.defaultFeed,
            function (val) {
              feed.defaultFeed = val;
              scheduleSave(true);
              render();
            },
          ),
        ]),
      ]),
      makeToggleRow(lb('hideAds'), lb('hideAdsDesc'), feed.hideAds, function (v) {
        feed.hideAds = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('hideSuggestions'), lb('hideSuggestionsDesc'), feed.hideSuggestions, function (v) {
        feed.hideSuggestions = v;
        scheduleSave(true);
      }),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('hiddenActionsGroup') }));
    main.appendChild(el(
      'div',
      { className: 'rk-group' },
      ACTION_TOGGLES.map(function (action) {
        var hidden = Array.isArray(feed.hiddenActions) && feed.hiddenActions.indexOf(action) !== -1;
        return makeToggleRow(lb('action_' + action), null, hidden, function (checked) {
          var next = Array.isArray(feed.hiddenActions) ? feed.hiddenActions.slice() : [];
          if (checked && next.indexOf(action) === -1) next.push(action);
          if (!checked) next = next.filter(function (a) { return a !== action; });
          feed.hiddenActions = next;
          scheduleSave(true);
        });
      }),
    ));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('playbackGroup') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      makeToggleRow(lb('disableAutoplay'), null, feed.disableAutoplay, function (v) {
        feed.disableAutoplay = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('likeConfirm'), null, feed.likeConfirm, function (v) {
        feed.likeConfirm = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('preventGroupShare'), null, feed.preventGroupShare, function (v) {
        feed.preventGroupShare = v;
        scheduleSave(true);
      }),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('reelsGroup') }));
    var limitInput = el('input', {
      type: 'number',
      className: 'rk-input rk-input-sm',
      min: '1',
      max: '500',
      value: String(reels.doomscrollLimit || 10),
      onInput: function (e) {
        var n = parseInt(e.target.value, 10);
        if (!isNaN(n) && n >= 1) {
          reels.doomscrollLimit = n;
          scheduleSave(false);
        }
      },
    });
    main.appendChild(el('div', { className: 'rk-group' }, [
      makeToggleRow(lb('disableDoomscroll'), lb('disableDoomscrollDesc'), reels.disableDoomscroll, function (v) {
        reels.disableDoomscroll = v;
        scheduleSave(true);
      }),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: lb('doomscrollLimit') }),
        ]),
        el('div', { className: 'rk-row-control' }, limitInput),
      ]),
      makeToggleRow(lb('reelsHideSuggestions'), null, reels.hideSuggestions, function (v) {
        reels.hideSuggestions = v;
        scheduleSave(true);
      }),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('storiesGroup') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      makeToggleRow(lb('preventAutoAdvance'), null, stories.preventAutoAdvance, function (v) {
        stories.preventAutoAdvance = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('storiesHideSuggestions'), null, stories.hideSuggestions, function (v) {
        stories.hideSuggestions = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('searchViewers'), null, stories.searchViewers, function (v) {
        stories.searchViewers = v;
        scheduleSave(true);
      }),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('dateFormatsGroup') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      makeDateFormatControl(lb('postDateFormat'), feed.dateFormat, function (v) {
        feed.dateFormat = v;
        scheduleSave(false);
      }),
      makeDateFormatControl(lb('storyDateFormat'), stories.dateFormat, function (v) {
        stories.dateFormat = v;
        scheduleSave(false);
      }),
    ]));
  }

  // ── Section 5: Privacy & Stealth ──
  function renderPrivacy(main) {
    var stealth = activeProfile().stealth;
    if (!Array.isArray(stealth.storiesExclude)) stealth.storiesExclude = [];
    if (!Array.isArray(stealth.dmExclude)) stealth.dmExclude = [];

    main.appendChild(makePageHeader(lb('privacyTitle'), lb('privacyDesc')));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('storiesStealth') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      makeToggleRow(lb('storiesHideSeen'), lb('storiesHideSeenDesc'), stealth.storiesHideSeen, function (v) {
        stealth.storiesHideSeen = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('storiesLocalAutoSeen'), lb('storiesLocalAutoSeenDesc'), stealth.storiesLocalAutoSeen, function (v) {
        stealth.storiesLocalAutoSeen = v;
        scheduleSave(true);
      }),
      makeChipEditor(lb('storiesExclude'), stealth.storiesExclude, function (next) {
        stealth.storiesExclude = next;
        scheduleSave(true);
        render();
      }),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('dmStealth') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      makeToggleRow(lb('dmHideSeen'), null, stealth.dmHideSeen, function (v) {
        stealth.dmHideSeen = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('dmHideTyping'), null, stealth.dmHideTyping, function (v) {
        stealth.dmHideTyping = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('dmRetainDeleted'), lb('dmRetainDeletedDesc'), stealth.dmRetainDeleted, function (v) {
        stealth.dmRetainDeleted = v;
        scheduleSave(true);
      }),
      makeChipEditor(lb('dmExclude'), stealth.dmExclude, function (next) {
        stealth.dmExclude = next;
        scheduleSave(true);
        render();
      }),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('linksGroup') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      makeToggleRow(lb('stripTracking'), lb('stripTrackingDesc'), stealth.stripLinkTracking, function (v) {
        stealth.stripLinkTracking = v;
        scheduleSave(true);
      }),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: tr('recordings.title') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('recordings.manage') }),
          el('span', { className: 'rk-row-desc', text: tr('recordings.manage_desc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: lb('openBtn'),
            onClick: function () {
              invoke('open_utility_window', {
                kind: 'downloads',
                section: 'call-recordings',
                accountId: state.openerAccountId,
              }).catch(function (err) { showToast(String(err), true); });
            },
          }),
        ]),
      ]),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-desc', text: tr('recordings.consent_notice') }),
        ]),
      ]),
    ]));
  }

  // ── Section 6: Profile Tools ──
  function renderProfileTools(main) {
    var pt = activeProfile().profileTools;
    if (!pt.statSpoofs || typeof pt.statSpoofs !== 'object') pt.statSpoofs = {};

    main.appendChild(makePageHeader(tr('settings.profile_tools'), lb('profileToolsDesc')));

    main.appendChild(el('div', { className: 'rk-group' }, [
      makeToggleRow(lb('viewImage'), lb('viewImageDesc'), pt.viewImage, function (v) {
        pt.viewImage = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('copyMenu'), lb('copyMenuDesc'), pt.copyMenu, function (v) {
        pt.copyMenu = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('showStats'), null, pt.showStats, function (v) {
        pt.showStats = v;
        scheduleSave(true);
      }),
      makeToggleRow(lb('followBackBadge'), null, pt.followBackBadge, function (v) {
        pt.followBackBadge = v;
        scheduleSave(true);
      }),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('spoofGroup') }));

    var addUser = el('input', { type: 'text', className: 'rk-input', placeholder: '@' + lb('usernamePlaceholder') });
    var addPosts = el('input', { type: 'text', className: 'rk-input rk-input-sm', placeholder: lb('spoofPosts') });
    var addFollowers = el('input', { type: 'text', className: 'rk-input rk-input-sm', placeholder: lb('spoofFollowers') });
    var addFollowing = el('input', { type: 'text', className: 'rk-input rk-input-sm', placeholder: lb('spoofFollowing') });

    var spoofRows = [
      el('div', { className: 'rk-row rk-row-stack' }, [
        el('div', { className: 'rk-inline-form' }, [
          addUser,
          addPosts,
          addFollowers,
          addFollowing,
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-primary rk-btn-sm',
            text: lb('addBtn'),
            onClick: function () {
              var u = validSpoofUsername(addUser.value);
              if (!u) {
                showToast(lb('invalidUsername'), true);
                return;
              }
              pt.statSpoofs[u] = {
                posts: addPosts.value.trim() || null,
                followers: addFollowers.value.trim() || null,
                following: addFollowing.value.trim() || null,
              };
              scheduleSave(true);
              render();
            },
          }),
        ]),
      ]),
    ];

    var keys = Object.keys(pt.statSpoofs).sort();
    if (!keys.length) {
      spoofRows.push(el('div', { className: 'rk-row' }, [
        el('span', { className: 'rk-row-desc', text: lb('spoofEmpty') }),
      ]));
    } else {
      keys.forEach(function (user) {
        var s = Object.prototype.hasOwnProperty.call(pt.statSpoofs, user) ? (pt.statSpoofs[user] || {}) : {};
        var postsIn = el('input', {
          type: 'text',
          className: 'rk-input rk-input-sm',
          placeholder: lb('spoofPosts'),
          value: s.posts || '',
          onInput: function (e) { s.posts = e.target.value.trim() || null; pt.statSpoofs[user] = s; scheduleSave(false); },
        });
        var followersIn = el('input', {
          type: 'text',
          className: 'rk-input rk-input-sm',
          placeholder: lb('spoofFollowers'),
          value: s.followers || '',
          onInput: function (e) { s.followers = e.target.value.trim() || null; pt.statSpoofs[user] = s; scheduleSave(false); },
        });
        var followingIn = el('input', {
          type: 'text',
          className: 'rk-input rk-input-sm',
          placeholder: lb('spoofFollowing'),
          value: s.following || '',
          onInput: function (e) { s.following = e.target.value.trim() || null; pt.statSpoofs[user] = s; scheduleSave(false); },
        });
        spoofRows.push(el('div', { className: 'rk-row rk-row-stack' }, [
          el('div', { className: 'rk-inline-form' }, [
            el('span', { className: 'rk-badge', text: '@' + user }),
            postsIn,
            followersIn,
            followingIn,
            el('button', {
              type: 'button',
              className: 'rk-btn rk-btn-danger rk-btn-sm',
              text: lb('removeBtn'),
              onClick: function () {
                delete pt.statSpoofs[user];
                scheduleSave(true);
                render();
              },
            }),
          ]),
        ]));
      });
    }

    main.appendChild(el('div', { className: 'rk-group' }, spoofRows));
    main.appendChild(el('p', { className: 'rk-footnote', text: lb('spoofFootnote') }));
  }

  // ── Section 7: Downloads & Storage ──
  function copyText(text) {
    var str = String(text || '');
    if (!str) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(str)
        .then(function () { showToast(tr('toast.copied')); })
        .catch(function () { fallbackCopyText(str); });
      return;
    }
    fallbackCopyText(str);
  }

  function fallbackCopyText(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(tr('toast.copied'));
    } catch (_err) {
      // ignore clipboard errors
    }
    document.body.removeChild(ta);
  }

  function refreshCacheStats() {
    return invoke('get_cache_stats')
      .then(function (stats) {
        state.cacheStats = stats;
        if (state.activeSection === 'downloads') render();
      })
      .catch(function () {});
  }

  function refreshFfmpegStatus() {
    if (state.ffmpegChecking) return Promise.resolve();
    state.ffmpegChecking = true;
    if (state.activeSection === 'downloads') render();
    return invoke('check_ffmpeg')
      .then(function (status) {
        state.ffmpegStatus = status || null;
      })
      .catch(function (err) {
        state.ffmpegStatus = null;
        showToast(tr('ffmpeg.check_failed') + (err ? ': ' + String(err) : ''), true);
      })
      .finally(function () {
        state.ffmpegChecking = false;
        if (state.activeSection === 'downloads') render();
      });
  }

  function buildFfmpegCard() {
    var status = state.ffmpegStatus;
    var badgeClass = 'rk-badge';
    var badgeText = tr('ffmpeg.checking');
    if (!state.ffmpegChecking && status) {
      if (status.available) {
        badgeClass = 'rk-badge rk-badge-ok';
        badgeText = tr('ffmpeg.available');
      } else {
        badgeClass = 'rk-badge';
        badgeText = tr('ffmpeg.not_found');
      }
    } else if (!state.ffmpegChecking && !status) {
      badgeClass = 'rk-badge';
      badgeText = tr('ffmpeg.not_found');
    }

    var badge = el('span', { className: badgeClass, text: badgeText });
    if (status && status.available && !state.ffmpegChecking) {
      badge.style.background = 'rgba(52, 199, 89, 0.14)';
      badge.style.color = '#34c759';
      badge.style.borderColor = 'rgba(52, 199, 89, 0.35)';
    }

    var rows = [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('div', { className: 'rk-inline-form' }, [
            el('span', { className: 'rk-row-title', text: tr('ffmpeg.title') }),
            badge,
          ]),
          el('span', { className: 'rk-row-desc', text: tr('ffmpeg.desc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: state.ffmpegChecking ? tr('ffmpeg.checking') : tr('ffmpeg.recheck'),
            disabled: state.ffmpegChecking,
            onClick: refreshFfmpegStatus,
          }),
        ]),
      ]),
    ];

    if (status && status.available) {
      if (status.version) {
        rows.push(el('div', { className: 'rk-row' }, [
          el('span', { className: 'rk-row-desc', text: tr('ffmpeg.version') }),
          el('span', { className: 'rk-mono', text: String(status.version) }),
        ]));
      }
      if (status.path) {
        rows.push(el('div', { className: 'rk-row rk-row-stack' }, [
          el('span', { className: 'rk-row-desc', text: tr('ffmpeg.path') }),
          el('span', { className: 'rk-path-text', text: String(status.path) }),
        ]));
      }
    } else if (status && status.installHint) {
      rows.push(el('div', { className: 'rk-row rk-row-stack' }, [
        el('span', { className: 'rk-row-desc', text: tr('ffmpeg.install_hint') }),
        el('div', { className: 'rk-inline-form' }, [
          el('span', { className: 'rk-path-text', text: String(status.installHint) }),
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: tr('ffmpeg.copy_hint'),
            onClick: function () {
              copyText(status.installHint);
            },
          }),
        ]),
      ]));
    }

    return el('div', { className: 'rk-group' }, rows);
  }

  function renderDownloads(main) {
    var dl = activeProfile().downloads;

    main.appendChild(makePageHeader(lb('downloadsTitle'), lb('downloadsDesc')));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('downloadsGroup') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row rk-row-stack' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.download_dir') }),
          el('span', {
            className: 'rk-path-text',
            text: dl.dir && dl.dir.trim() ? dl.dir : lb('systemDefaultDir'),
          }),
        ]),
        el('div', { className: 'rk-inline-form' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-primary rk-btn-sm',
            text: tr('settings.choose_folder'),
            onClick: function () {
              invoke('pick_download_dir')
                .then(function (dir) {
                  if (dir) {
                    dl.dir = dir;
                    scheduleSave(true);
                    render();
                  }
                })
                .catch(function (err) { showToast(String(err), true); });
            },
          }),
          dl.dir
            ? el('button', {
                type: 'button',
                className: 'rk-btn rk-btn-sm',
                text: lb('clearDir'),
                onClick: function () {
                  dl.dir = null;
                  scheduleSave(true);
                  render();
                },
              })
            : null,
        ]),
      ]),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: lb('quality') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          makeSegmented(
            [
              { value: 'ask', label: lb('qualityAsk') },
              { value: 'highest', label: lb('qualityHighest') },
              { value: 'balanced', label: lb('qualityBalanced') },
            ],
            dl.quality || 'ask',
            function (val) {
              dl.quality = val;
              scheduleSave(true);
              render();
            },
          ),
        ]),
      ]),
      el('div', { className: 'rk-row rk-row-stack' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: lb('filenameTemplate') }),
          el('span', { className: 'rk-row-desc', text: lb('filenameTemplateDesc') }),
        ]),
        el('input', {
          type: 'text',
          className: 'rk-input rk-input-wide rk-input-mono',
          value: dl.filenameTemplate || 'rocket-{author}-{id}-{index}',
          onInput: function (e) {
            dl.filenameTemplate = e.target.value;
            scheduleSave(false);
          },
        }),
      ]),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: lb('openDownloadsMgr') }),
          el('span', { className: 'rk-row-desc', text: lb('openDownloadsMgrDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: lb('openBtn'),
            onClick: function () {
              invoke('open_utility_window', {
                kind: 'downloads',
                section: 'downloads',
                accountId: state.openerAccountId,
              }).catch(function (err) { showToast(String(err), true); });
            },
          }),
        ]),
      ]),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('watch.manage') }),
          el('span', { className: 'rk-row-desc', text: tr('watch.manage_desc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: lb('openBtn'),
            onClick: function () {
              invoke('open_utility_window', {
                kind: 'downloads',
                section: 'watch-profiles',
                accountId: state.openerAccountId,
              }).catch(function (err) { showToast(String(err), true); });
            },
          }),
        ]),
      ]),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: tr('ffmpeg.title') }));
    main.appendChild(buildFfmpegCard());

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('cacheGroup') }));
    var cs = state.cacheStats || { partialBytes: 0, thumbnailBytes: 0, retainedMediaBytes: 0, totalBytes: 0 };
    var includeChk = el('input', {
      type: 'checkbox',
      checked: state.includeRetainedInClean,
      onChange: function (e) { state.includeRetainedInClean = e.target.checked; },
    });

    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row rk-row-stack' }, [
        el('div', { className: 'rk-stats-grid' }, [
          el('div', { className: 'rk-stat-tile' }, [
            el('div', { className: 'rk-stat-label', text: lb('cachePartial') }),
            el('div', { className: 'rk-stat-val', text: formatBytes(cs.partialBytes) }),
          ]),
          el('div', { className: 'rk-stat-tile' }, [
            el('div', { className: 'rk-stat-label', text: lb('cacheThumbs') }),
            el('div', { className: 'rk-stat-val', text: formatBytes(cs.thumbnailBytes) }),
          ]),
          el('div', { className: 'rk-stat-tile' }, [
            el('div', { className: 'rk-stat-label', text: lb('cacheRetained') }),
            el('div', { className: 'rk-stat-val', text: formatBytes(cs.retainedMediaBytes) }),
          ]),
          el('div', { className: 'rk-stat-tile' }, [
            el('div', { className: 'rk-stat-label', text: lb('cacheTotal') }),
            el('div', { className: 'rk-stat-val', text: formatBytes(cs.totalBytes) }),
          ]),
        ]),
        el('label', { className: 'rk-check-row' }, [
          includeChk,
          el('span', { text: lb('includeRetained') }),
        ]),
        el('div', { className: 'rk-inline-form' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-primary rk-btn-sm',
            text: tr('settings.clean_cache'),
            onClick: function () {
              invoke('clean_cache', { includeRetainedMedia: state.includeRetainedInClean })
                .then(function (freed) {
                  showToast(tr('toast.cache_cleaned') + ' — ' + lb('cacheCleanDone', { bytes: formatBytes(freed) }));
                  return refreshCacheStats();
                })
                .catch(function (err) { showToast(String(err), true); });
            },
          }),
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: lb('refreshBtn'),
            onClick: refreshCacheStats,
          }),
        ]),
      ]),
    ]));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('dangerZone') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.wipe_webview_data') }),
          el('span', { className: 'rk-row-desc', text: lb('wipeDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-danger rk-btn-sm',
            text: tr('settings.wipe_webview_data'),
            onClick: function () {
              var scopeWrap = el('div', { className: 'rk-seg', role: 'group' });
              ['current', 'all'].forEach(function (val) {
                var b = el('button', {
                  type: 'button',
                  className: 'rk-seg-btn' + (state.wipeScope === val ? ' is-active' : ''),
                  text: val === 'current'
                    ? lb('wipeCurrentAccount', { n: state.openerAccountId })
                    : lb('wipeAllAccounts'),
                  onClick: function () {
                    state.wipeScope = val;
                    Array.prototype.forEach.call(scopeWrap.children, function (c, idx) {
                      c.classList.toggle('is-active', (idx === 0 && val === 'current') || (idx === 1 && val === 'all'));
                    });
                  },
                });
                scopeWrap.appendChild(b);
              });
              openConfirmModal({
                title: lb('wipeConfirmTitle'),
                body: lb('wipeConfirmBody'),
                extra: scopeWrap,
                destructive: true,
                confirmText: tr('settings.wipe_webview_data'),
                onConfirm: function () {
                  var target = state.wipeScope === 'all' ? null : state.openerAccountId;
                  invoke('wipe_webview_data', { accountId: target })
                    .then(function () { showToast(lb('wipeDone')); })
                    .catch(function (err) { showToast(String(err), true); });
                },
              });
            },
          }),
        ]),
      ]),
    ]));
  }

  // ── Section 8: Backup & Diagnostics ──
  function makeDefaultStore(language) {
    return {
      version: 1,
      language: language === 'vi' ? 'vi' : 'en',
      defaultProfileId: 'default',
      accountProfiles: { '1': 'default' },
      accountState: { '1': { discreetMode: false, autoScroll: false, layout: 'square', tileSize: 260 } },
      profiles: {
        default: {
          id: 'default',
          name: 'Default',
          appearance: { theme: 'oled', accent: '#F99131', fontFamily: 'system', fontScale: 100 },
          tabBar: TabBar.restoreDefaultTabs(),
          feed: {
            defaultFeed: 'following',
            hideAds: true,
            hideSuggestions: true,
            hiddenActions: [],
            disableAutoplay: false,
            likeConfirm: false,
            preventGroupShare: true,
            dateFormat: 'relative',
          },
          reels: { disableDoomscroll: false, doomscrollLimit: 10, hideSuggestions: true },
          stories: { preventAutoAdvance: false, hideSuggestions: true, searchViewers: true, dateFormat: 'relative' },
          stealth: {
            storiesHideSeen: false,
            storiesLocalAutoSeen: false,
            storiesExclude: [],
            dmHideSeen: false,
            dmHideTyping: false,
            dmRetainDeleted: false,
            dmExclude: [],
            stripLinkTracking: true,
          },
          profileTools: { viewImage: true, copyMenu: true, showStats: true, followBackBadge: true, statSpoofs: {} },
          downloads: { dir: null, quality: 'ask', filenameTemplate: 'rocket-{author}-{id}-{index}' },
        },
      },
    };
  }

  function renderBackup(main) {
    main.appendChild(makePageHeader(tr('settings.backup'), lb('backupDesc')));

    main.appendChild(el('div', { className: 'rk-section-label', text: lb('backupGroup') }));
    main.appendChild(el('div', { className: 'rk-group' }, [
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.import_settings') }),
          el('span', { className: 'rk-row-desc', text: lb('importDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: tr('settings.import_settings'),
            onClick: function () {
              invoke('import_settings')
                .then(function (imported) {
                  if (!imported) return;
                  state.store = imported;
                  state.editingProfileId = imported.defaultProfileId || 'default';
                  applyTheme(activeProfile().appearance);
                  document.documentElement.lang = lang();
                  showToast(tr('toast.settings_imported'));
                  render();
                })
                .catch(function (err) { showToast(String(err), true); });
            },
          }),
        ]),
      ]),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.export_settings') }),
          el('span', { className: 'rk-row-desc', text: lb('exportDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: tr('settings.export_settings'),
            onClick: function () {
              invoke('export_settings')
                .then(function (savedPath) {
                  if (savedPath) showToast(tr('toast.settings_exported'));
                })
                .catch(function (err) { showToast(String(err), true); });
            },
          }),
        ]),
      ]),
      el('div', { className: 'rk-row' }, [
        el('div', { className: 'rk-row-info' }, [
          el('span', { className: 'rk-row-title', text: tr('settings.export_diagnostics') }),
          el('span', { className: 'rk-row-desc', text: lb('diagnosticsDesc') }),
        ]),
        el('div', { className: 'rk-row-control' }, [
          el('button', {
            type: 'button',
            className: 'rk-btn rk-btn-sm',
            text: tr('settings.export_diagnostics'),
            onClick: function () {
              var payload = {
                openerAccountId: state.openerAccountId,
                activeSection: state.activeSection,
                editingProfileId: state.editingProfileId,
                userAgent: navigator.userAgent,
                viewport: { width: window.innerWidth, height: window.innerHeight },
                language: lang(),
                theme: document.documentElement.getAttribute('data-theme'),
              };
              invoke('export_diagnostics', { payload: payload })
                .then(function (savedPath) {
                  if (savedPath) showToast(tr('toast.diagnostics_exported'));
                })
                .catch(function (err) { showToast(String(err), true); });
            },
          }),
        ]),
      ]),
    ]));

    main.appendChild(el('button', {
      type: 'button',
      className: 'rk-btn-destructive-card',
      text: tr('settings.reset_defaults'),
      onClick: function () {
        openConfirmModal({
          title: lb('resetConfirmTitle'),
          body: lb('resetConfirmBody'),
          destructive: true,
          confirmText: tr('settings.reset_defaults'),
          onConfirm: function () {
            state.store = makeDefaultStore(lang());
            state.editingProfileId = 'default';
            applyTheme(activeProfile().appearance);
            scheduleSave(true);
            showToast(lb('resetDone'));
            render();
          },
        });
      },
    }));
  }

  function render() {
    if (!state.store) return;
    renderChrome();

    var main = document.getElementById('settings-main');
    main.textContent = '';

    switch (state.activeSection) {
      case 'general':
        renderGeneral(main);
        break;
      case 'appearance':
        renderAppearance(main);
        break;
      case 'tabbar':
        renderTabBar(main);
        break;
      case 'feed':
        renderFeed(main);
        break;
      case 'privacy':
        renderPrivacy(main);
        break;
      case 'profile-tools':
        renderProfileTools(main);
        break;
      case 'downloads':
        renderDownloads(main);
        break;
      case 'backup':
        renderBackup(main);
        break;
      default:
        renderAppearance(main);
    }
  }

  function flushPendingSave() {
    if (state.saveTimer) {
      saveNow();
    }
  }

  function bindEvents() {
    window.addEventListener('beforeunload', flushPendingSave);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushPendingSave();
    });

    var backdrop = document.getElementById('modal-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && backdrop && !backdrop.hidden) {
        closeModal();
      }
    });

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq && typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', function () {
          var p = activeProfile();
          if (p && p.appearance && p.appearance.theme === 'system') applyTheme(p.appearance);
        });
      }
    }

    var listen = getTauriListen();
    if (!listen) return;

    listen('rocket://navigate-utility', function (event) {
      var payload = event && event.payload ? event.payload : {};
      if (payload.accountId) {
        state.openerAccountId = Math.max(1, Math.min(9, parseInt(payload.accountId, 10) || 1));
      }
      if (payload.section) {
        state.activeSection = normalizeSection(payload.section);
      }
      invoke('get_settings', { accountId: state.openerAccountId })
        .then(function (eff) {
          if (eff && eff.profileId && state.store && state.store.profiles[eff.profileId]) {
            state.editingProfileId = eff.profileId;
          }
          if (eff && eff.profile && eff.profile.appearance) {
            applyTheme(eff.profile.appearance);
          }
        })
        .catch(function () {})
        .finally(function () {
          render();
          if (state.activeSection === 'downloads') {
            refreshCacheStats();
            refreshFfmpegStatus();
          }
        });
    }).catch(function () {});

    listen('rocket://settings-updated', function () {
      if (state.selfSaveCount > 0) return;
      invoke('get_settings_store')
        .then(function (store) {
          state.store = store;
          var p = activeProfile();
          if (p && p.appearance) applyTheme(p.appearance);
          document.documentElement.lang = lang();
          render();
        })
        .catch(function () {});
    }).catch(function () {});
  }

  function bootstrap() {
    var ctx = readQueryContext();
    state.openerAccountId = ctx.accountId;
    state.activeSection = ctx.section;

    bindEvents();

    Promise.all([
      invoke('get_settings_store'),
      invoke('get_settings', { accountId: state.openerAccountId }),
      invoke('get_platform_info').catch(function () { return state.platform; }),
    ])
      .then(function (results) {
        state.store = results[0];
        var eff = results[1];
        if (results[2]) state.platform = results[2];

        state.editingProfileId = (eff && eff.profileId && state.store.profiles[eff.profileId])
          ? eff.profileId
          : (state.store.defaultProfileId || 'default');

        document.documentElement.lang = lang();
        if (eff && eff.profile && eff.profile.appearance) {
          applyTheme(eff.profile.appearance);
        } else if (activeProfile()) {
          applyTheme(activeProfile().appearance);
        }

        render();
        if (state.activeSection === 'downloads') {
          refreshCacheStats();
          refreshFfmpegStatus();
        }
      })
      .catch(function (err) {
        var main = document.getElementById('settings-main');
        if (main) {
          main.textContent = '';
          main.appendChild(el('div', { className: 'rk-group' }, [
            el('div', { className: 'rk-empty-state', text: lb('loadFailed') + ' (' + String(err) + ')' }),
          ]));
        }
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
