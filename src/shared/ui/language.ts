/**
 * data-lang-support 付き見出しに JA/EN バッジを挿入する
 */
function initLangSupportBadges() {
    document.querySelectorAll<HTMLElement>('[data-lang-support]').forEach(el => {
        if (el.querySelector<HTMLElement>('.lang-support')) return;
        const langs = el.getAttribute('data-lang-support').trim().split(/\s+/).filter(Boolean);
        if (!langs.length) return;

        const wrap = document.createElement('span');
        wrap.className = 'lang-support';
        const hasJa = langs.includes('ja');
        const hasEn = langs.includes('en');
        if (hasJa && hasEn) {
            wrap.title = 'クリックで言語切替（明るい方が現在の言語）';
        } else if (hasJa) {
            wrap.title = '日本語のみ対応';
        } else if (hasEn) {
            wrap.title = '英語のみ対応';
        }

        langs.forEach(lang => {
            const badge = document.createElement('span');
            badge.className = 'lang-badge';
            badge.dataset.lang = lang;
            badge.textContent = lang.toUpperCase();
            if (langs.length === 1) {
                badge.classList.add('is-disabled', 'is-active');
                badge.title = lang === 'ja' ? '日本語のみ対応' : '英語のみ対応';
            } else {
                badge.title = lang === 'ja' ? '日本語に切替' : 'Switch to English';
            }
            wrap.appendChild(badge);
        });
        el.appendChild(wrap);
    });
}

/**
 * バッジクリックで言語切替（右上・見出しの両方）
 */
function bindLangBadgeClicks() {
    document.querySelectorAll<HTMLElement>('.lang-badge[data-lang]').forEach(badge => {
        if (badge.dataset.langClickBound === '1') return;
        badge.dataset.langClickBound = '1';
        badge.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (badge.classList.contains('is-disabled')) return;
            const lang = badge.dataset.lang;
            if (lang === 'ja' || lang === 'en') {
                setLanguage(lang);
            }
        });
    });
}

/**
 * 言語切り替えボタンと対応バッジのアクティブ表示を更新
 */
function updateLanguageUI() {
    document.querySelectorAll<HTMLElement>('.lang-badge[data-lang]').forEach(badge => {
        const toggle = badge.closest<HTMLElement>('#globalLangToggle');
        const support = badge.closest<HTMLElement>('.lang-support');
        if (!toggle && !support) return;

        // 右上トグル: 現在言語のみアクティブ
        if (toggle) {
            badge.classList.toggle('is-active', badge.dataset.lang === currentLanguage);
            return;
        }

        // 見出しバッジ: 単一言語対応なら常に明るく（対応言語が分かるように）
        const siblings = support.querySelectorAll<HTMLElement>('.lang-badge[data-lang]');
        if (siblings.length === 1) {
            badge.classList.add('is-active');
            return;
        }

        badge.classList.toggle('is-active', badge.dataset.lang === currentLanguage);
    });
}

