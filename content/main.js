/*
 * yt-detoxifier — navigation script.
 *
 * YouTube is a SPA: internal navigations happen without a page reload.
 * Intercepting the initial URL is not enough — every internal navigation
 * must be caught and bounced back if it lands on a restricted page.
 *
 * Policy:
 *   - "/"          -> /feed/subscriptions
 *   - /shorts/<id> -> /watch?v=<id>
 *   - Playlists, live chat and comments are left untouched.
 */

(() => {
  "use strict";

  // music.youtube.com has a different DOM and its own logic.
  if (/\.?music\.youtube\.com$/.test(location.hostname)) return;

  const HOME_PATH = "/";

  const isHome = () =>
    location.pathname === HOME_PATH && !location.search;

  const shortsVideoId = () => {
    const m = location.pathname.match(/^\/shorts\/([\w-]{5,})\/?$/);
    return m ? m[1] : null;
  };

  let bouncing = false;

  const bounce = () => {
    if (bouncing) return;

    if (isHome()) {
      bouncing = true;
      // replace() keeps the home page out of the browser history
      location.replace("/feed/subscriptions");
      return;
    }

    const shortsId = shortsVideoId();
    if (shortsId) {
      bouncing = true;
      location.replace(`/watch?v=${shortsId}`);
    }
  };

  // --- Dynamic watch-page layout -------------------------------------
  // The secondary column (#secondary) is hidden only when there is
  // nothing to show: no playlist, no stream chat, no open panels
  // (chapters/transcript). If any of them appear, the column is
  // restored. A resize event makes YouTube re-measure the new layout.
  const SIDEBAR_CONTENT_SELECTOR =
    "ytd-playlist-panel-renderer, ytd-live-chat-frame, " +
    "ytd-engagement-panel-section-list-renderer";

  // Panel attributes are unreliable: engagement panels carry
  // visibility="..._HIDDEN" while hidden is absent, and the actual
  // hiding is done via CSS. The only honest signal is the effective
  // display value after the cascade.
  const hasVisibleSidebarContent = (flexy) => {
    for (const panel of flexy.querySelectorAll(SIDEBAR_CONTENT_SELECTOR)) {
      if (getComputedStyle(panel).display !== "none") return true;
    }
    return false;
  };

  let layoutUpdateTimer = null;
  let lastCollapsed = null;

  const updateWatchLayout = () => {
    const flexy = document.querySelector("ytd-watch-flexy");
    if (!flexy) return;

    // YouTube holds the flexy width in an inline !important style, which
    // beats any stylesheet rule. An inline !important set from JS wins
    // over everything, so set the width directly. In theater mode the
    // layout is managed by YouTube itself — leave it alone.
    if (!flexy.hasAttribute("theater")) {
      flexy.style.setProperty("width", "100%", "important");
      flexy.querySelector("#columns")?.style.setProperty(
        "width",
        "100%",
        "important"
      );
    }

    const shouldCollapse = !hasVisibleSidebarContent(flexy);

    // React only to actual state changes. Otherwise every DOM mutation
    // triggers a resize, YouTube updates attributes in response, and the
    // layout enters an endless recompute loop with a stale click-trap
    // eating clicks on the player.
    if (shouldCollapse === lastCollapsed) return;
    lastCollapsed = shouldCollapse;

    flexy.classList.toggle("yt-detoxifier-collapse", shouldCollapse);

    // Fire twice: immediately, and after YouTube applies its own styles
    // for the new layout.
    window.dispatchEvent(new Event("resize"));
    setTimeout(() => window.dispatchEvent(new Event("resize")), 250);
  };

  const scheduleLayoutUpdate = () => {
    // Debounce: collapse a burst of mutations into one recalculation.
    if (layoutUpdateTimer !== null) return;
    layoutUpdateTimer = setTimeout(() => {
      layoutUpdateTimer = null;
      updateWatchLayout();
    }, 150);
  };

  bounce();
  scheduleLayoutUpdate();

  // Internal SPA navigations
  document.addEventListener("yt-navigate-start", () => {
    bounce();
    // Fresh page: recompute the column state from scratch.
    lastCollapsed = null;
  });
  document.addEventListener("yt-navigate-finish", () => {
    bounce();
    scheduleLayoutUpdate();
  });

  // Fallback: yt-navigate-* events do not always fire on the earliest
  // transitions. Watch the URL as well.
  let lastUrl = location.pathname + location.search;
  const urlChanged = () => {
    const url = location.pathname + location.search;
    if (url !== lastUrl) {
      lastUrl = url;
      bounce();
    }
  };

  const startObserver = (root) => {
    new MutationObserver(() => {
      urlChanged();
      // Panels open and close without a navigation — track attribute
      // changes (hidden/visibility) too.
      scheduleLayoutUpdate();
    }).observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "visibility"],
    });
  };

  if (document.body) {
    startObserver(document.body);
  } else {
    document.addEventListener("DOMContentLoaded", () =>
      startObserver(document.body)
    );
  }
})();
