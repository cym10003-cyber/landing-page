/*
 * 최가네부동산 공통 글자 크기 조절 (작게 / 보통 / 크게 / 아주크게)
 * - 모든 페이지 공통. 선택값은 localStorage에 저장되어 다른 페이지에도 그대로 적용된다.
 * - Tailwind 글자 클래스(text-xs, text-sm, text-[11px] 등)의 글자 크기만 키우고 레이아웃 간격은 건드리지 않는다.
 * - 관리자용 페이지(admin, cardnews 등)는 '보통'부터 한 단계 크게(1.1배, 최소 13px) 보이도록 기본값을 올렸다.
 * - Tailwind를 쓰지 않는 페이지는 CSS 변수 --uf(배율), --ufloor(최소 크기)를 직접 사용한다.
 */
(function () {
    if (window.__uiScaleLoaded) return;
    window.__uiScaleLoaded = true;

    var KEY = 'choi_ui_font_level_v1';
    var LEVELS = [
        { id: 'sm', label: '작게', f: 0.9 },
        { id: 'md', label: '보통', f: 1 },
        { id: 'lg', label: '크게', f: 1.15 },
        { id: 'xl', label: '아주크게', f: 1.3 }
    ];
    var script = document.currentScript;
    var path = (location.pathname || '').toLowerCase();
    var BOOST_PAGES = /(admin|cardnews|news-write|skills-admin|building-finder)/;
    var boost = (script && script.getAttribute('data-boost') === '1') || BOOST_PAGES.test(path);
    var BOOST = 1.1;
    var FLOOR = 13;
    var root = document.documentElement;

    function getLevelId() {
        try { return localStorage.getItem(KEY) || 'md'; } catch (e) { return 'md'; }
    }
    function findLevel(id) {
        for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
        return LEVELS[1];
    }

    // ---------- CSS 생성 ----------
    function esc(cls) { return cls.replace(/([\[\]\.\:])/g, '\\$1'); }
    var NAMED = {
        'xs': [12, 16], 'sm': [14, 20], 'base': [16, 24], 'lg': [18, 28], 'xl': [20, 28],
        '2xl': [24, 32], '3xl': [30, 36], '4xl': [36, 40], '5xl': [48, 0], '6xl': [60, 0],
        // tailwind-config 커스텀 토큰
        'display-hero': [58, 0], 'display-hero-mobile': [36, 0], 'section-h2': [40, 0],
        'subsection-h3': [32, 0], 'nav': [15, 0], 'body': [15, 0], 'label-sm': [12, 0], 'button': [14, 0]
    };
    function sizeRule(sel, px, lh) {
        var r = sel + '{font-size:max(calc(' + px + 'px * var(--uf,1)),var(--ufloor,0px))!important}';
        if (lh) r += sel + ':not([class*="leading-"]){line-height:calc(' + lh + 'px * var(--uf,1))}';
        return r;
    }
    function rulesFor(prefix) {
        var out = '';
        var p = prefix ? prefix + ':' : '';
        Object.keys(NAMED).forEach(function (k) {
            out += sizeRule('.' + esc(p + 'text-' + k), NAMED[k][0], NAMED[k][1]);
        });
        for (var v = 8; v <= 40; v += 0.5) {
            out += sizeRule('.' + esc(p + 'text-[' + v + 'px]'), v, 0);
        }
        return out;
    }
    var css = ':root{--uf:1;--ufloor:0px}@media screen{body{font-size:calc(16px * var(--uf,1))}' + rulesFor('') + '}';
    [['sm', 640], ['md', 768], ['lg', 1024], ['xl', 1280]].forEach(function (bp) {
        css += '@media screen and (min-width:' + bp[1] + 'px){' + rulesFor(bp[0]) + '}';
    });
    css += '@media print{:root{--uf:1!important;--ufloor:0px!important}}';
    css += '[data-ui-fs-skip]{--uf:1!important;--ufloor:0px!important}';
    css += 'html[data-ui-boost] body{word-break:keep-all;overflow-wrap:break-word}';
    if (boost) root.setAttribute('data-ui-boost', '');

    // ---------- 위젯 스타일 (배율 영향 없음: 고정 px · 모달/드로어 z-50+ 아래인 z-45 유지) ----------
    css += [
        '#ui-fs-widget{position:fixed;left:14px;bottom:var(--ui-fs-bottom,16px);z-index:45;font-family:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:-0.02em}',
        '#ui-fs-toggle{display:inline-flex;align-items:center;gap:6px;height:44px;padding:0 14px 0 12px;border-radius:999px;border:1.5px solid #C7D3E6;background:#FFFFFF;color:#002661;font-size:15px;font-weight:800;box-shadow:0 6px 18px rgba(0,27,71,.18);cursor:pointer}',
        '#ui-fs-toggle .ga{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:#002661;color:#FFFFFF;font-size:15px;font-weight:900}',
        '#ui-fs-panel{position:absolute;left:0;bottom:52px;width:248px;padding:12px;border-radius:16px;background:#FFFFFF;border:1.5px solid #C7D3E6;box-shadow:0 14px 34px rgba(0,27,71,.24)}',
        '#ui-fs-panel[hidden]{display:none}',
        '#ui-fs-panel .t{font-size:14px;font-weight:800;color:#0F172A;margin:0 2px 8px}',
        '#ui-fs-panel .g{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
        '#ui-fs-panel button{height:44px;border-radius:11px;border:1.5px solid #D5DEEC;background:#F4F7FB;color:#1E293B;font-weight:800;cursor:pointer}',
        '#ui-fs-panel button[data-lv="sm"]{font-size:13px}#ui-fs-panel button[data-lv="md"]{font-size:15px}',
        '#ui-fs-panel button[data-lv="lg"]{font-size:17px}#ui-fs-panel button[data-lv="xl"]{font-size:19px}',
        '#ui-fs-panel button.on{background:#002661;border-color:#002661;color:#FFFFFF}',
        '@media (max-width:767px){#ui-fs-toggle .lbl{display:none}#ui-fs-toggle{padding:0 9px;height:42px}}',
        '@media print{#ui-fs-widget{display:none!important}}'
    ].join('');

    var styleEl = document.createElement('style');
    styleEl.id = 'ui-fs-style';
    styleEl.textContent = css;
    (document.head || root).appendChild(styleEl);

    // ---------- 적용 ----------
    function apply(id, fireResize) {
        var lv = findLevel(id);
        var f = lv.f * (boost ? BOOST : 1);
        root.style.setProperty('--uf', String(Math.round(f * 1000) / 1000));
        root.style.setProperty('--ufloor', boost ? (Math.round(FLOOR * lv.f * 10) / 10) + 'px' : '0px');
        root.setAttribute('data-ui-fs', lv.id);
        var panel = document.getElementById('ui-fs-panel');
        if (panel) {
            Array.prototype.forEach.call(panel.querySelectorAll('button[data-lv]'), function (b) {
                b.classList.toggle('on', b.getAttribute('data-lv') === lv.id);
                b.setAttribute('aria-pressed', b.getAttribute('data-lv') === lv.id ? 'true' : 'false');
            });
        }
        if (fireResize) {
            try { window.dispatchEvent(new Event('resize')); } catch (e) {}
            try { window.dispatchEvent(new CustomEvent('ui-scale-change', { detail: { level: lv.id, factor: f } })); } catch (e) {}
        }
    }
    apply(getLevelId(), false);

    window.getUiFontLevel = getLevelId;
    window.setUiFontLevel = function (id) {
        try { localStorage.setItem(KEY, id); } catch (e) {}
        apply(id, true);
    };

    // 하단 고정 메뉴(모바일 내비게이션, map.html의 flex 하단 바 포함)를 피해서 버튼 위치 잡기
    // + 상단 고정 헤더/하단 고정 메뉴는 원래 크기 유지(아주크게에서도 줄바꿈·잘림 방지)
    function updateBottomOffset() {
        var w = document.getElementById('ui-fs-widget');
        if (!w) return;
        var vh = window.innerHeight, vw = window.innerWidth, offset = 0;
        var cands = document.querySelectorAll('nav, header, footer, [class*="fixed"], [class*="bottom-0"], [class*="sticky"], [data-ui-fs-bottom-bar], #mobile-bottom-bar');
        for (var i = 0; i < cands.length; i++) {
            var el = cands[i];
            if (el.id === 'ui-fs-widget' || w.contains(el) || el.tagName === 'THEAD') continue;
            var cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            var isExplicitBottomBar = el.hasAttribute('data-ui-fs-bottom-bar') || el.id === 'mobile-bottom-bar';
            if (!isExplicitBottomBar && cs.position !== 'fixed' && cs.position !== 'sticky') continue;
            var r = el.getBoundingClientRect();
            if (r.width < vw * 0.6 || r.height <= 0 || r.height > vh * 0.4) continue;
            if (!isExplicitBottomBar && r.top <= 2 && r.top >= -2) {
                el.setAttribute('data-ui-fs-skip', '');
            } else if ((isExplicitBottomBar || cs.position === 'fixed') && r.bottom >= vh - 3) {
                el.setAttribute('data-ui-fs-skip', '');
                offset = Math.max(offset, vh - r.top);
            }
        }
        root.style.setProperty('--ui-fs-bottom', (Math.round(offset) + 14) + 'px');
    }

    function mountWidget() {
        if (/\/briefing(\.html)?$/i.test(path)) return;
        if (document.getElementById('ui-fs-widget') || !document.body) return;
        var wrap = document.createElement('div');
        wrap.id = 'ui-fs-widget';
        var html = '<div id="ui-fs-panel" hidden role="dialog" aria-label="글자 크기"><div class="t">글자 크기</div><div class="g">';
        LEVELS.forEach(function (lv) {
            html += '<button type="button" data-lv="' + lv.id + '">' + lv.label + '</button>';
        });
        html += '</div></div><button type="button" id="ui-fs-toggle" aria-label="글자 크기 조절" title="글자 크기 조절"><span class="ga">가</span><span class="lbl">글자 크기</span></button>';
        wrap.innerHTML = html;
        document.body.appendChild(wrap);
        var panel = document.getElementById('ui-fs-panel');
        document.getElementById('ui-fs-toggle').addEventListener('click', function (e) {
            e.stopPropagation();
            panel.hidden = !panel.hidden;
        });
        panel.addEventListener('click', function (e) {
            var b = e.target.closest('button[data-lv]');
            if (!b) return;
            e.stopPropagation();
            window.setUiFontLevel(b.getAttribute('data-lv'));
        });
        document.addEventListener('click', function (e) {
            if (!panel.hidden && !wrap.contains(e.target)) panel.hidden = true;
        });
        apply(getLevelId(), false);
        updateBottomOffset();
        setTimeout(updateBottomOffset, 800);
        window.addEventListener('resize', updateBottomOffset);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountWidget);
    else mountWidget();
})();
