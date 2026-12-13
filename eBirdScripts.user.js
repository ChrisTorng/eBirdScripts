// ==UserScript==
// @name         eBird Scripts
// @version      2026-12-13_1.4.2
// @description  Enchance eBird pages.
// @match        https://ebird.org/*
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/eBirdScripts/
// @downloadURL  https://github.com/ChrisTorng/eBirdScripts/raw/main/eBirdScripts.user.js
// @updateURL    https://github.com/ChrisTorng/eBirdScripts/raw/main/eBirdScripts.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=ebird.org
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-start
// ==/UserScript==

// BEGIN TM SCRIPT VERSION REGISTRY
;(function register(record) {
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
})({"name":"eBird Scripts","version":"2026-12-13_1.4.2","namespace":"","bundledIn":null});
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    function redirectSubmitToAtlasTaiwan() {
        const { origin, pathname, search, hash } = window.location;
        if (pathname !== '/submit' && pathname !== '/submit/') {
            return false;
        }
        window.location.replace(origin + '/atlastw/submit' + search + hash);
        return true;
    }

    function redirectBrokenMyEbirdUrl() {
        if (window.location.pathname !== '/atlastw/myebird/TW'
            || window.location.search !== '?continue') {
            return false;
        }
        window.location.replace(window.location.origin + window.location.pathname + window.location.hash);
        return true;
    }

    if (redirectSubmitToAtlasTaiwan() || redirectBrokenMyEbirdUrl()) {
        return;
    }

    const monthMap = {
        '一月': '01',
        '二月': '02',
        '三月': '03',
        '四月': '04',
        '五月': '05',
        '六月': '06',
        '七月': '07',
        '八月': '08',
        '九月': '09',
        '十月': '10',
        '十一月': '11',
        '十二月': '12'
    };

    function formatTraditionalChineseDates(value) {
        let text = String(value || '');

        // 格式 1: 周三 9月 02, 2026 -> 2026/9/2 (三)
        text = text.replace(/(?:週|周|星期)([日天一二三四五六])\s*[,，]?\s*(\d{1,2})月\s*(\d{1,2})日?\s*[,，]?\s*(\d{4})年?/g,
            (match, weekday, month, day, year) => {
                return `${year}/${Number(month)}/${Number(day)} (${weekday === '天' ? '日' : weekday})`;
            });

        // 格式 2: 9月 02, 2026 -> 2026/9/2
        text = text.replace(/(\d{1,2})月\s*(\d{1,2})日?\s*[,，]\s*(\d{4})年?/g, (match, month, day, year) => {
            return `${year}/${Number(month)}/${Number(day)}`;
        });

        // 格式 3: 2 十月 2024 -> 2024/10/2
        text = text.replace(/(\d{1,2})\s(一月|二月|三月|四月|五月|六月|七月|八月|九月|十月|十一月|十二月)\s(\d{4})/g, (match, day, month, year) => {
            return `${year}/${Number(monthMap[month])}/${Number(day)}`;
        });

        // 格式 4: 2日 10月 2024年 -> 2024/10/2
        text = text.replace(/(\d{1,2})日\s(\d{1,2})月\s(\d{4})年/g, (match, day, month, year) => {
            return `${year}/${Number(month)}/${Number(day)}`;
        });

        // 格式 5: 20 8月 2026 -> 2026/8/20
        return text.replace(/(\d{1,2})\s+(\d{1,2})月\s+(\d{4})/g, (match, day, month, year) => {
            return `${year}/${Number(month)}/${Number(day)}`;
        });
    }

    function replaceDates() {
        if (!document.body || !isTraditionalChinesePage()) {
            return;
        }
        // 搜尋整個網頁中的文字節點
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
        
        let node;
        while (node = walker.nextNode()) {
            const parentTag = node.parentElement && node.parentElement.tagName;
            if (['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT'].includes(parentTag)) {
                continue;
            }
            const text = formatTraditionalChineseDates(node.nodeValue);

            // 如果文字有變化，則更新節點內容
            if (node.nodeValue !== text) {
                node.nodeValue = text;
            }
        }
    }

    function isTraditionalChinesePage() {
        const language = String(document.documentElement.lang || '').replace('_', '-').toLowerCase();
        if (/^zh-(?:tw|hk|mo|hant)(?:-|$)/.test(language)) {
            return true;
        }
        if (/^zh-(?:cn|sg|hans)(?:-|$)/.test(language) || (language && language !== 'zh')) {
            return false;
        }
        const pageText = document.body ? document.body.textContent : '';
        return /[觀鳥錄臺灣週與聽麼這裡]/.test(pageText);
    }

    function isTraditionalChineseDateForm(month) {
        if (!isTraditionalChinesePage()) {
            return false;
        }
        const selectedMonth = month.options && month.options[month.selectedIndex];
        const monthText = selectedMonth ? selectedMonth.textContent : month.textContent;
        const pageText = document.body ? document.body.textContent : '';
        return /月/.test(monthText) || /觀鳥日期|日期和努力量|提交紀錄/.test(pageText);
    }

    function directChildUnder(ancestor, element) {
        let current = element;
        while (current && current.parentElement !== ancestor) {
            current = current.parentElement;
        }
        return current;
    }

    function reorderDateFields() {
        const month = document.getElementById('p-month');
        const day = document.getElementById('p-day');
        const year = document.getElementById('p-year');
        if (!month || !day || !year || !isTraditionalChineseDateForm(month)) {
            return false;
        }
        let ancestor = month.parentElement;
        while (ancestor && !(ancestor.contains(day) && ancestor.contains(year))) {
            ancestor = ancestor.parentElement;
        }
        if (!ancestor) {
            return false;
        }
        const containers = [year, month, day].map(field => directChildUnder(ancestor, field));
        if (containers.some(container => !container) || new Set(containers).size !== 3) {
            return false;
        }
        const children = Array.from(ancestor.children);
        const indexes = containers.map(container => children.indexOf(container));
        if (indexes[0] < indexes[1] && indexes[1] < indexes[2]) {
            return false;
        }
        const anchor = children[Math.min(...indexes)];
        const marker = document.createTextNode('');
        ancestor.insertBefore(marker, anchor);
        containers.forEach(container => ancestor.insertBefore(container, marker));
        marker.remove();
        return true;
    }

    const defaultOffset = 0.05;

    function getUserSetting() {
        return GM_getValue('locationOffset', defaultOffset);
    }

    function setUserSetting() {
        const currentOffset = getUserSetting();
        const userInput = prompt(`請輸入經緯度增量範圍 (預設值 ${defaultOffset}，目前設定為 ${currentOffset}):`, currentOffset);
        if (userInput !== null) {
            const offset = parseFloat(userInput);
            if (!isNaN(offset)) {
                GM_setValue('locationOffset', offset);
                console.log(`使用者設定經緯度增量範圍為: ${offset}`);
            } else {
                console.log('無效輸入，保持原來的設定。');
            }
        }
    }

    GM_registerMenuCommand('設定經緯度增量範圍', setUserSetting);

    function getHotspotPath(pathname) {
        const match = pathname.match(/^(\/hotspot\/L[^/]+)/);
        return match ? match[1] : pathname;
    }

    function isAtlasTaiwanPath(pathname) {
        return pathname === '/atlastw' || pathname.startsWith('/atlastw/');
    }

    function removeSelectedNavigationState(element) {
        element.querySelectorAll('[aria-current], [id]').forEach(child => {
            child.removeAttribute('aria-current');
            child.removeAttribute('id');
        });
        if (element.matches('[aria-current], [id]')) {
            element.removeAttribute('aria-current');
            element.removeAttribute('id');
        }
        [element, ...element.querySelectorAll('*')].forEach(child => {
            child.classList.remove('active', 'is-active', 'selected', 'is-selected');
        });
    }

    function createNavigationItem(sourceLink, href, label) {
        const sourceItem = sourceLink.closest('li') || sourceLink;
        const item = sourceItem.cloneNode(true);
        const link = item.matches('a') ? item : item.querySelector('a');
        link.href = href;
        link.textContent = label;
        item.dataset.ebirdScriptsExploreLink = href;
        removeSelectedNavigationState(item);
        return item;
    }

    function updateExploreNavigation() {
        const atlasTaiwan = isAtlasTaiwanPath(window.location.pathname);
        const sourcePath = atlasTaiwan ? '/atlastw/explore' : '/explore';
        const navigationLinks = document.querySelectorAll('header a[href], [role="banner"] a[href]');

        navigationLinks.forEach(link => {
            let linkPath;
            try {
                linkPath = new URL(link.href, window.location.origin).pathname.replace(/\/$/, '') || '/';
            } catch {
                return;
            }
            if (linkPath !== sourcePath || link.dataset.ebirdScriptsExploreProcessed) {
                return;
            }

            const sourceItem = link.closest('li') || link;
            if (atlasTaiwan) {
                link.textContent = 'TW 資料探索';
                const item = createNavigationItem(link, '/explore', '資料探索');
                sourceItem.parentElement.insertBefore(item, sourceItem);
            } else {
                const item = createNavigationItem(link, '/atlastw/explore', 'TW 資料探索');
                sourceItem.insertAdjacentElement('afterend', item);
            }
            link.dataset.ebirdScriptsExploreProcessed = 'true';
        });
    }

    function addExtraLinks() {
        if (!window.location.pathname.startsWith('/hotspots')) {
            return; // 只有 /hotspots 頁面會啟用這個功能
        }

        console.log('addExtraLinks called');
        const hotspotLinks = document.querySelectorAll('li > a[href^="/hotspot/L"]');
        console.log(`Found ${hotspotLinks.length} hotspot links.`);

        hotspotLinks.forEach(link => {
            const li = link.parentElement;
            if (li && !li.dataset.extraLinksAdded) { // Prevent adding links multiple times
                const parentUl = li.parentElement;
                const lis = parentUl.querySelectorAll('li');
                const index = Array.from(lis).indexOf(li);

                if (index !== 1) { // Only process the second <li>
                    return;
                }

                console.log('Adding extra links for:', link.href);
                // eBird now points this item at /bird-list, so first reduce it
                // to the hotspot root to avoid generating /bird-list/bird-list.
                const basePath = getHotspotPath(link.pathname);

                // Create "最近鳥種" link
                const birdListLi = document.createElement('li');
                const birdListLink = document.createElement('a');
                birdListLink.href = `${basePath}/bird-list`;
                birdListLink.textContent = '最近鳥種';
                birdListLi.appendChild(birdListLink);

                // Create "最近紀錄" link
                const recentRecordsLi = document.createElement('li');
                const recentRecordsLink = document.createElement('a');
                recentRecordsLink.href = `${basePath}/recent-checklists`;
                recentRecordsLink.textContent = '最近紀錄';
                recentRecordsLi.appendChild(recentRecordsLink);

                // Insert the new <li> elements after the original <li>
                li.insertAdjacentElement('afterend', birdListLi);
                birdListLi.insertAdjacentElement('afterend', recentRecordsLi);
                console.log('Inserted new links after:', link.href);

                // Mark this <li> as processed
                li.dataset.extraLinksAdded = 'true';
            }
        });
    }

    function updateHotspotsUrl() {
        if (window.location.pathname === '/hotspots' && !window.location.search) {
            console.log('Updating URL with user location coordinates');
            navigator.geolocation.getCurrentPosition(position => {
                const offset = getUserSetting(); // Get user-defined offset value
                const { latitude, longitude } = position.coords;
                const minX = longitude - offset;
                const maxX = longitude + offset;
                const minY = latitude;
                const maxY = latitude;
                const month = ""; // "" means all month, 1-12 means specific month
                const year = "cur"; // "all"
                const newSearchParams = `?env.minX=${minX}&env.minY=${minY}&env.maxX=${maxX}&env.maxY=${maxY}&m=${month}&yr=${year}`;
                window.location.replace(window.location.origin + window.location.pathname + newSearchParams);
            }, error => {
                console.error('Error getting user location:', error);
            });
        }
    }

    window.addEventListener('load', () => {
        console.log('Page loaded, running addExtraLinks and updateHotspotsUrl');
        replaceDates();
        reorderDateFields();
        updateExploreNavigation();

        // 只在 /hotspots 頁面啟用這些功能
        if (window.location.pathname.startsWith('/hotspots')) {
            updateHotspotsUrl();
            addExtraLinks();
        }

        // Set up a MutationObserver to watch for DOM changes
        const observer = new MutationObserver(() => {
            replaceDates();
            reorderDateFields();
            updateExploreNavigation();
            if (window.location.pathname.startsWith('/hotspots')) {
                console.log('DOM mutation detected, running addExtraLinks');
                addExtraLinks();
            }
        });

        observer.observe(document.body, { childList: true, subtree: true });
        console.log('MutationObserver set up to watch for DOM changes');
    });

    globalThis.__eBirdScripts = {
        redirectBrokenMyEbirdUrl,
        formatTraditionalChineseDates,
        isTraditionalChinesePage,
        replaceDates,
        reorderDateFields,
        getHotspotPath,
        isAtlasTaiwanPath,
        updateExploreNavigation
    };
})();
