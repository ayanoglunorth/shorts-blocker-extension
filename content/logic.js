(() => {
    const SHORTS_BLOCKED_CLASS = 'shorts-blocked';
    const CARDS_BLOCKED_CLASS = 'cards-blocked';
    const HIDDEN_ATTR = 'data-shorts-blocker-hidden';
    const CLEANUP_DELAY_MS = 80;
    const SEARCH_SWEEP_MS = 1200;
    const SEARCH_SWEEP_LIMIT = 12;

    const SHORTS_URL_RE = /(^|\/|%2F)shorts(\/|%2F|$)/i;
    const SHORTS_TEXT_RE = /\bshorts\b/i;
    const ROOT_SELECTOR = 'ytd-app, ytd-page-manager, ytd-search, ytd-browse, ytd-watch-flexy';
    const CONTENT_NODE_SELECTOR = [
        'ytd-video-renderer',
        'ytd-compact-video-renderer',
        'ytd-grid-video-renderer',
        'ytd-rich-item-renderer',
        'ytd-rich-grid-media',
        'ytd-reel-item-renderer',
        'ytd-reel-video-renderer',
        'yt-lockup-view-model',
        'ytm-shorts-lockup-view-model',
        'grid-video-renderer',
        'video-renderer',
        'reel-item-renderer',
        'a[href*="/shorts/"]'
    ].join(',');
    const SHELF_SELECTOR = [
        'ytd-reel-shelf-renderer',
        'ytd-rich-section-renderer',
        'ytd-rich-shelf-renderer',
        'ytd-shelf-renderer',
        'ytd-horizontal-card-list-renderer',
        'grid-shelf-view-model',
        'yt-horizontal-list-renderer',
        'ytm-reel-shelf-renderer'
    ].join(',');
    const ITEM_SECTION_SELECTOR = 'ytd-item-section-renderer, ytd-section-list-renderer';
    const NAV_SELECTOR = [
        'ytd-guide-entry-renderer',
        'ytd-mini-guide-entry-renderer',
        'ytd-pivot-bar-item-renderer',
        'tp-yt-paper-item'
    ].join(',');

    let observer = null;
    let cleanupTimer = null;
    let searchSweepTimer = null;
    let searchSweepCount = 0;

    function getClassTargets() {
        return [document.documentElement, document.body].filter(Boolean);
    }

    function isBlockingEnabled() {
        return getClassTargets().some((element) => element.classList.contains(SHORTS_BLOCKED_CLASS));
    }

    function init() {
        chrome.storage.local.get(['shortsBlocked', 'hideCards'], (result) => {
            updateBlockingState(result.shortsBlocked !== false);
            updateCardsState(result.hideCards !== false);
        });
    }

    function updateBlockingState(isBlocked) {
        getClassTargets().forEach((element) => element.classList.toggle(SHORTS_BLOCKED_CLASS, isBlocked));

        if (isBlocked) {
            startObserver();
            scheduleCleanup('durum degisti');
            scheduleSearchSweeps();
        } else {
            stopObserver();
            stopSearchSweeps();
            restoreHiddenElements();
        }
    }

    function updateCardsState(isHidden) {
        getClassTargets().forEach((element) => element.classList.toggle(CARDS_BLOCKED_CLASS, isHidden));
    }

    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace !== 'local') return;
        if (changes.shortsBlocked) updateBlockingState(changes.shortsBlocked.newValue);
        if (changes.hideCards) updateCardsState(changes.hideCards.newValue);
    });

    function startObserver() {
        if (observer) return;

        observer = new MutationObserver((mutations) => {
            if (!isBlockingEnabled()) return;

            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    scanNode(node);
                }
            }

            scheduleCleanup('dom mutasyonu');
        });

        observer.observe(document.documentElement, { childList: true, subtree: true });
    }

    function stopObserver() {
        if (!observer) return;
        observer.disconnect();
        observer = null;
    }

    function scheduleCleanup() {
        if (!isBlockingEnabled()) return;
        window.clearTimeout(cleanupTimer);
        cleanupTimer = window.setTimeout(runCleanup, CLEANUP_DELAY_MS);
    }

    function scheduleSearchSweeps() {
        stopSearchSweeps();

        if (!isSearchPage()) return;

        searchSweepCount = 0;
        searchSweepTimer = window.setInterval(() => {
            if (!isBlockingEnabled() || !isSearchPage() || searchSweepCount >= SEARCH_SWEEP_LIMIT) {
                stopSearchSweeps();
                return;
            }

            searchSweepCount += 1;
            runCleanup();
        }, SEARCH_SWEEP_MS);
    }

    function stopSearchSweeps() {
        if (searchSweepTimer) {
            window.clearInterval(searchSweepTimer);
            searchSweepTimer = null;
        }
        searchSweepCount = 0;
    }

    function isSearchPage() {
        return location.pathname === '/results';
    }

    function scanNode(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return;

        inspectElement(node);

        if (!node.querySelectorAll) return;

        node.querySelectorAll(`${SHELF_SELECTOR},${CONTENT_NODE_SELECTOR},${NAV_SELECTOR}`).forEach(inspectElement);
    }

    function runCleanup() {
        if (!isBlockingEnabled()) return;

        const root = document.querySelector(ROOT_SELECTOR) || document.body || document.documentElement;
        if (!root) return;

        root.querySelectorAll(`${SHELF_SELECTOR},${CONTENT_NODE_SELECTOR},${NAV_SELECTOR}`).forEach((element) => {
            inspectElement(element);
        });

        hideShortsItemSections(root);

    }

    function inspectElement(element) {
        if (!element || element.nodeType !== Node.ELEMENT_NODE || element.hasAttribute(HIDDEN_ATTR)) {
            return false;
        }

        if (isNavigationShortsEntry(element)) {
            return hideElement(element, 'navigasyon Shorts baglantisi');
        }

        if (isShortsShelf(element)) {
            return hideElement(getShelfTarget(element), 'Shorts rafi');
        }

        if (isShortsContent(element)) {
            return hideElement(getContentTarget(element), 'Shorts video/kart');
        }

        return false;
    }

    function isNavigationShortsEntry(element) {
        if (!element.matches(NAV_SELECTOR)) return false;

        return Boolean(
            element.querySelector('a[href*="/shorts"]') ||
            SHORTS_TEXT_RE.test(getUsefulText(element)) ||
            SHORTS_TEXT_RE.test(element.getAttribute('aria-label') || '')
        );
    }

    function isShortsShelf(element) {
        if (!element.matches(SHELF_SELECTOR)) return false;

        const tagName = element.localName;

        if (tagName === 'ytd-reel-shelf-renderer' || tagName === 'ytm-reel-shelf-renderer') return true;
        if (element.matches('ytd-rich-shelf-renderer[is-shorts], [is-shorts]')) return true;
        if (element.querySelector('ytd-rich-shelf-renderer[is-shorts], [is-shorts]')) return true;
        if (element.querySelector('yt-icon[icon="ytd-shorts-icon"], a[href*="/shorts/"]')) return true;

        const titleText = getTitleText(element);
        if (SHORTS_TEXT_RE.test(titleText)) return true;

        const ariaText = element.getAttribute('aria-label') || '';
        return SHORTS_TEXT_RE.test(ariaText) && Boolean(element.querySelector('a, ytd-thumbnail, yt-lockup-view-model'));
    }

    function isShortsContent(element) {
        if (!element.matches(CONTENT_NODE_SELECTOR)) return false;

        if (element.matches('a[href*="/shorts/"]')) return true;
        if (element.querySelector('a[href*="/shorts/"]')) return true;
        if (element.querySelector('yt-icon[icon="ytd-shorts-icon"]')) return true;
        if (element.querySelector('ytd-thumbnail-overlay-time-status-renderer[overlay-style="SHORTS"]')) return true;
        if (SHORTS_URL_RE.test(getHrefSignals(element))) return true;

        const endpoint = getEndpointSignal(element);
        if (SHORTS_URL_RE.test(endpoint)) return true;

        const ariaText = element.getAttribute('aria-label') || '';
        return SHORTS_TEXT_RE.test(ariaText) && SHORTS_URL_RE.test(element.innerHTML || '');
    }

    function getShelfTarget(element) {
        return element.closest(SHELF_SELECTOR) || element;
    }

    function getContentTarget(element) {
        if (element.matches('a[href*="/shorts/"]')) {
            return element.closest(CONTENT_NODE_SELECTOR) ||
                element;
        }

        return element.closest(CONTENT_NODE_SELECTOR) || element;
    }

    function hideShortsItemSections(root) {
        root.querySelectorAll(ITEM_SECTION_SELECTOR).forEach((section) => {
            if (section.hasAttribute(HIDDEN_ATTR)) return;

            const header = section.querySelector('#header, #header-container, ytd-shelf-renderer #title-container');
            const headerText = getUsefulText(header);

            if (SHORTS_TEXT_RE.test(headerText) && section.querySelector('a[href*="/shorts/"], yt-icon[icon="ytd-shorts-icon"]')) {
                hideElement(section, 'arama bolumu Shorts basligi');
            }
        });
    }

    function hideElement(element, reason) {
        if (!element || element.hasAttribute(HIDDEN_ATTR)) return false;

        element.setAttribute(HIDDEN_ATTR, reason);
        element.style.setProperty('display', 'none', 'important');
        element.style.setProperty('visibility', 'hidden', 'important');
        return true;
    }

    function restoreHiddenElements() {
        document.querySelectorAll(`[${HIDDEN_ATTR}]`).forEach((element) => {
            element.removeAttribute(HIDDEN_ATTR);
            element.style.removeProperty('display');
            element.style.removeProperty('visibility');
        });
    }

    function getTitleText(element) {
        const title = element.querySelector([
            '#title',
            '#title-container',
            '#header',
            '#header-container',
            'h2',
            'h3',
            '[role="heading"]',
            '.yt-shelf-header-layout__title-row'
        ].join(','));

        return getUsefulText(title);
    }

    function getUsefulText(element) {
        if (!element) return '';
        return (element.innerText || element.textContent || '').trim();
    }

    function getHrefSignals(element) {
        if (!element.querySelectorAll) return '';

        return Array.from(element.querySelectorAll('a[href]'))
            .map((anchor) => anchor.getAttribute('href') || '')
            .join(' ');
    }

    function getEndpointSignal(element) {
        const attrs = [
            'href',
            'url',
            'aria-label',
            'title',
            'data-url',
            'data-endpoint',
            'endpoint'
        ];

        const direct = attrs.map((attr) => element.getAttribute(attr) || '').join(' ');
        const compactHtml = (element.innerHTML || '').slice(0, 12000);

        return `${direct} ${compactHtml}`;
    }

    document.addEventListener('yt-navigate-start', stopSearchSweeps);
    document.addEventListener('yt-navigate-finish', () => {
        scheduleCleanup('youtube spa navigasyonu');
        scheduleSearchSweeps();
    });
    document.addEventListener('yt-page-data-updated', () => scheduleCleanup('youtube veri guncellemesi'));

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
