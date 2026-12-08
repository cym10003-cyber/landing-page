/* ============================================================================
 * 최가네부동산 AI 실무 자동화 모듈 (broker-automation.js)
 * 1) 실시간 한국어 음성 받아쓰기 (🎤 Web Speech API — 0원)
 * 2) 음성·녹취·통화요약 상담 분석 → DB 매물 자동 매칭 → 브리핑/답장 연결
 * 3) 상황별 원클릭 카톡·문자 답장 생성기 (6대 실무 시나리오 + 톤 조절 + SMS 연동)
 * ============================================================================ */
(function () {
    'use strict';

    function baEsc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function baToast(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
        } else {
            alert(msg);
        }
    }

    function baFormatManwon(v) {
        const n = Number(v) || 0;
        if (n <= 0) return '-';
        if (n >= 10000) {
            const eok = Math.floor(n / 10000);
            const rem = Math.round(n % 10000);
            return rem > 0 ? `${eok}억 ${rem.toLocaleString()}만원` : `${eok}억원`;
        }
        return `${Math.round(n).toLocaleString()}만원`;
    }

    function baCopyText(text, successMsg) {
        const str = String(text || '').trim();
        if (!str) {
            baToast('복사할 내용이 없습니다.');
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(str)
                .then(() => baToast(successMsg || '클립보드에 복사되었습니다! 카톡에 바로 붙여넣으세요.'))
                .catch(() => {
                    fallbackCopy(str, successMsg);
                });
        } else {
            fallbackCopy(str, successMsg);
        }
    }

    function fallbackCopy(str, successMsg) {
        try {
            const ta = document.createElement('textarea');
            ta.value = str;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            baToast(successMsg || '클립보드에 복사되었습니다!');
        } catch (e) {
            baToast('복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
        }
    }

    // =========================================================================
    // 1. UNIVERSAL KOREAN VOICE DICTATION ENGINE (Web Speech API + AI Recorder)
    // =========================================================================
    let _activeRecognition = null;
    let _activeVoiceBtn = null;
    let _activeVoiceOrigHtml = '';
    let _activeVoiceOrigClass = '';

    let _activeMediaRecorder = null;
    let _activeMediaStream = null;
    let _activeRecorderTimer = null;
    let _activeRecorderBtn = null;
    let _activeRecorderOrigHtml = '';
    let _activeRecorderOrigClass = '';
    let _abortActiveRecorder = false;

    function normSpeechKey(s) {
        return String(s || '').replace(/\s+/g, '').toLowerCase();
    }

    function commonPrefixLen(a, b) {
        const lim = Math.min(a.length, b.length);
        let k = 0;
        while (k < lim && a[k] === b[k]) k++;
        return k;
    }

    // Collapses Android Chrome / Samsung Browser progressive speech stutters such as:
    // "내일 내일 내일 월요일에 내일 월요일에 10시 내일 월요일에 10시 미팅" -> "내일 월요일에 10시 미팅"
    function collapseSpeechStutter(text) {
        let tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
        if (tokens.length <= 1) return tokens.join(' ');

        let changed = true;
        let guard = 0;
        while (changed && guard < 12) {
            changed = false;
            guard++;

            // Pass 1: remove immediately repeated identical n-grams (n = 1..6)
            for (let n = 6; n >= 1; n--) {
                const out = [];
                let i = 0;
                while (i < tokens.length) {
                    if (i + 2 * n <= tokens.length) {
                        let same = true;
                        for (let k = 0; k < n; k++) {
                            if (tokens[i + k] !== tokens[i + n + k]) { same = false; break; }
                        }
                        if (same) {
                            changed = true;
                            i += n; // skip redundant copy, keep the following one
                            continue;
                        }
                    }
                    out.push(tokens[i]);
                    i++;
                }
                tokens = out;
            }

            // Pass 2: remove progressive cumulative restarts (e.g. "내일 월요 내일 월요일에 10시")
            const out2 = [];
            let i = 0;
            while (i < tokens.length) {
                let dropped = false;
                const maxSpan = Math.min(6, tokens.length - i - 1);
                for (let span = 1; span <= maxSpan; span++) {
                    const j = i + span;
                    if (j + span > tokens.length) continue;
                    let prefixMatch = true;
                    for (let k = 0; k < span; k++) {
                        const a = tokens[i + k];
                        const b = tokens[j + k];
                        if (k < span - 1) {
                            if (a !== b) { prefixMatch = false; break; }
                        } else {
                            if (a !== b && !b.startsWith(a)) { prefixMatch = false; break; }
                        }
                    }
                    if (prefixMatch) {
                        // Drop earlier shorter restart tokens[i .. j-1]
                        i = j;
                        changed = true;
                        dropped = true;
                        break;
                    }
                }
                if (!dropped) {
                    out2.push(tokens[i]);
                    i++;
                }
            }
            tokens = out2;
        }
        return tokens.join(' ');
    }
    window.__baCollapseSpeechStutter = collapseSpeechStutter;

    // Deduplicates Android Chromium cumulative isFinal result arrays cleanly
    function dedupeSpeechTranscriptParts(rawSegments) {
        const acc = [];
        for (const raw of (rawSegments || [])) {
            const seg = collapseSpeechStutter(String(raw || '').replace(/\s+/g, ' ').trim());
            if (!seg) continue;
            if (acc.length === 0) {
                acc.push(seg);
                continue;
            }
            const prev = acc[acc.length - 1];
            const nPrev = normSpeechKey(prev);
            const nSeg = normSpeechKey(seg);
            if (!nSeg) continue;
            if (nSeg === nPrev) continue;
            if (nSeg.startsWith(nPrev)) {
                acc[acc.length - 1] = seg;
                continue;
            }
            if (nPrev.startsWith(nSeg) || (nPrev.endsWith(nSeg) && nSeg.length >= 2)) {
                continue;
            }
            const cp = commonPrefixLen(nPrev, nSeg);
            if (cp >= 3 && cp >= Math.min(nPrev.length, nSeg.length) * 0.6) {
                acc[acc.length - 1] = nSeg.length >= nPrev.length ? seg : prev;
                continue;
            }
            acc.push(seg);
        }
        return collapseSpeechStutter(acc.join(' '));
    }
    window.__baDedupeSpeechSegments = dedupeSpeechTranscriptParts;

    function resetAiRecorderUi() {
        if (_activeRecorderTimer) {
            clearInterval(_activeRecorderTimer);
            _activeRecorderTimer = null;
        }
        if (_activeMediaStream) {
            try { _activeMediaStream.getTracks().forEach(t => t.stop()); } catch (e) {}
            _activeMediaStream = null;
        }
        if (_activeRecorderBtn) {
            _activeRecorderBtn.innerHTML = _activeRecorderOrigHtml;
            _activeRecorderBtn.className = _activeRecorderOrigClass;
            _activeRecorderBtn.dataset.recording = '0';
            _activeRecorderBtn.disabled = false;
            _activeRecorderBtn = null;
        }
        _activeMediaRecorder = null;
    }

    function stopActiveVoiceInput(options = {}) {
        if (_activeRecognition) {
            try { _activeRecognition.stop(); } catch (e) {}
            _activeRecognition = null;
        }
        if (_activeVoiceBtn) {
            _activeVoiceBtn.innerHTML = _activeVoiceOrigHtml;
            _activeVoiceBtn.className = _activeVoiceOrigClass;
            _activeVoiceBtn.dataset.recording = '0';
            _activeVoiceBtn = null;
        }
        if (options.abortRecorder && _activeMediaRecorder) {
            _abortActiveRecorder = true;
            try {
                if (_activeMediaRecorder.state !== 'inactive') _activeMediaRecorder.stop();
            } catch (e) {}
            resetAiRecorderUi();
        }
    }

    function pickSupportedAudioMime() {
        if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
        const candidates = [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/mp4',
            'audio/ogg;codecs=opus',
            'audio/ogg'
        ];
        for (const c of candidates) {
            try {
                if (MediaRecorder.isTypeSupported(c)) return c;
            } catch (e) {}
        }
        return '';
    }

    async function toggleAiVoiceRecorder(targetInputId, btnEl, opts = {}) {
        const targetEl = document.getElementById(targetInputId);
        if (!targetEl) return;
        const statusEl = opts.statusId ? document.getElementById(opts.statusId) : null;

        // If already recording on this button -> finish and transcribe!
        if (_activeMediaRecorder && _activeRecorderBtn === btnEl && btnEl && btnEl.dataset.recording === '1') {
            _abortActiveRecorder = false;
            try {
                if (_activeMediaRecorder.state !== 'inactive') {
                    _activeMediaRecorder.stop();
                }
            } catch (e) {
                resetAiRecorderUi();
            }
            return;
        }

        stopActiveVoiceInput({ abortRecorder: true });

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
            baToast('이 브라우저는 직접 녹음을 지원하지 않아 빠른 받아쓰기로 전환합니다.');
            toggleKoreanVoiceInput(targetInputId, btnEl, opts);
            return;
        }

        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
        } catch (err) {
            const name = err && err.name ? err.name : '';
            if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
                baToast('마이크 권한이 거부되었습니다. 주소창 왼쪽 아이콘에서 마이크 권한을 허용해 주세요.');
            } else if (name === 'NotFoundError') {
                baToast('연결된 마이크를 찾을 수 없습니다.');
            } else {
                baToast('마이크를 열 수 없습니다. 브라우저 마이크 권한을 확인해 주세요.');
            }
            if (statusEl) {
                statusEl.textContent = '⚠️ 마이크 권한을 허용한 뒤 다시 눌러주세요.';
                statusEl.className = 'text-xs font-bold text-rose-600';
            }
            return;
        }

        const chosenMime = pickSupportedAudioMime();
        let mr;
        try {
            mr = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
        } catch (e) {
            try {
                mr = new MediaRecorder(stream);
            } catch (e2) {
                try { stream.getTracks().forEach(t => t.stop()); } catch (_) {}
                baToast('이 기기에서 녹음기를 시작할 수 없어 빠른 받아쓰기로 전환합니다.');
                toggleKoreanVoiceInput(targetInputId, btnEl, opts);
                return;
            }
        }

        const chunks = [];
        const startedAt = Date.now();
        _abortActiveRecorder = false;
        _activeMediaStream = stream;
        _activeMediaRecorder = mr;

        const origHtml = btnEl ? btnEl.innerHTML : '';
        const origClass = btnEl ? btnEl.className : '';
        if (btnEl) {
            _activeRecorderBtn = btnEl;
            _activeRecorderOrigHtml = origHtml;
            _activeRecorderOrigClass = origClass;
            btnEl.dataset.recording = '1';
            btnEl.className = 'px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer animate-pulse shrink-0 whitespace-nowrap';
            btnEl.innerHTML = '<span>🔴 녹음 중 00:00 (누르면 완료)</span>';
        }
        if (statusEl) {
            statusEl.textContent = '🎙️ 편하게 말씀하세요 (중간에 쉬어도 끊기지 않습니다). 끝나면 빨간 버튼을 눌러주세요.';
            statusEl.className = 'text-xs font-extrabold text-rose-600';
        }

        _activeRecorderTimer = setInterval(() => {
            const sec = Math.floor((Date.now() - startedAt) / 1000);
            const mm = String(Math.floor(sec / 60)).padStart(2, '0');
            const ss = String(sec % 60).padStart(2, '0');
            if (_activeRecorderBtn) {
                _activeRecorderBtn.innerHTML = `<span>🔴 녹음 중 ${mm}:${ss} (누르면 완료)</span>`;
            }
            if (sec >= 180 && _activeMediaRecorder && _activeMediaRecorder.state !== 'inactive') {
                baToast('최대 녹음 시간(3분)에 도달해 자동으로 AI 전사를 시작합니다.');
                try { _activeMediaRecorder.stop(); } catch (e) {}
            }
        }, 500);

        mr.ondataavailable = (ev) => {
            if (ev && ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        mr.onstop = async () => {
            const wasAborted = _abortActiveRecorder;
            const elapsedMs = Date.now() - startedAt;
            const finalMime = mr.mimeType || chosenMime || 'audio/webm';

            // Release mic & timer immediately so Android green mic dot clears
            if (_activeRecorderTimer) {
                clearInterval(_activeRecorderTimer);
                _activeRecorderTimer = null;
            }
            if (_activeMediaStream) {
                try { _activeMediaStream.getTracks().forEach(t => t.stop()); } catch (e) {}
                _activeMediaStream = null;
            }
            _activeMediaRecorder = null;

            if (wasAborted) {
                resetAiRecorderUi();
                return;
            }

            const blob = new Blob(chunks, { type: finalMime });
            if (elapsedMs < 600 || blob.size < 1000) {
                resetAiRecorderUi();
                if (statusEl) {
                    statusEl.textContent = '⚠️ 녹음이 너무 짧습니다. 버튼을 누르고 1초 이상 말씀한 뒤 다시 눌러주세요.';
                    statusEl.className = 'text-xs font-bold text-amber-700';
                }
                baToast('녹음이 너무 짧습니다. 1초 이상 말씀해 주세요.');
                return;
            }

            if (btnEl) {
                btnEl.dataset.recording = '0';
                btnEl.disabled = true;
                btnEl.className = 'px-3.5 py-2 rounded-xl bg-amber-600 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm shrink-0 whitespace-nowrap';
                btnEl.innerHTML = '<span>⏳ AI 글로 옮기는 중...</span>';
            }
            if (statusEl) {
                statusEl.textContent = '🎧 AI가 녹음 내용을 정확하게 받아쓰는 중... (약 2~5초)';
                statusEl.className = 'text-xs font-extrabold text-[#003891]';
            }

            try {
                const base64 = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const r = String(reader.result || '');
                        const idx = r.indexOf(',');
                        resolve(idx >= 0 ? r.slice(idx + 1) : r);
                    };
                    reader.onerror = () => reject(new Error('녹음 데이터 읽기 실패'));
                    reader.readAsDataURL(blob);
                });

                const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
                const res = await fetch('/api/config?action=transcribe-audio', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders },
                    body: JSON.stringify({
                        action: 'transcribe-audio',
                        audioBase64: base64,
                        mimeType: finalMime
                    })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.ok || !data.transcript) {
                    const msg = data.error || 'AI 음성 인식에 실패했습니다. 다시 시도해 주세요.';
                    if (statusEl) {
                        statusEl.textContent = `⚠️ ${msg}`;
                        statusEl.className = 'text-xs font-bold text-amber-700';
                    }
                    baToast(msg);
                    return;
                }

                const cleanTxt = String(data.transcript || '').trim();
                const baseVal = opts.replace ? '' : (targetEl.value || '').trim();
                const sep = baseVal ? (opts.newline ? '\n' : ' ') : '';
                targetEl.value = [baseVal, cleanTxt].filter(Boolean).join(sep);
                targetEl.dispatchEvent(new Event('input', { bubbles: true }));

                if (statusEl) {
                    statusEl.textContent = '✅ AI 음성 인식 완료! 아래 버튼으로 바로 분석하거나 내용을 다듬어 보세요.';
                    statusEl.className = 'text-xs font-extrabold text-emerald-700';
                }
                baToast('✅ AI 음성 인식이 완료되었습니다.');
                if (typeof opts.onDone === 'function') {
                    try { opts.onDone(targetEl.value, cleanTxt); } catch (e) {}
                }
            } catch (err) {
                if (statusEl) {
                    statusEl.textContent = '⚠️ 네트워크 오류로 음성 인식에 실패했습니다. 다시 시도해 주세요.';
                    statusEl.className = 'text-xs font-bold text-rose-600';
                }
                baToast('음성 인식 요청 중 오류가 발생했습니다.');
            } finally {
                if (btnEl) {
                    btnEl.innerHTML = origHtml;
                    btnEl.className = origClass;
                    btnEl.dataset.recording = '0';
                    btnEl.disabled = false;
                }
                _activeRecorderBtn = null;
            }
        };

        try {
            mr.start(500);
        } catch (e) {
            resetAiRecorderUi();
            baToast('녹음 시작에 실패했습니다. 잠시 후 다시 눌러주세요.');
        }
    }
    window.toggleAiVoiceRecorder = toggleAiVoiceRecorder;

    function toggleKoreanVoiceInput(targetInputId, btnEl, opts = {}) {
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
            // Browser lacks Web Speech API -> seamlessly use AI Voice Recorder
            if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined') {
                toggleAiVoiceRecorder(targetInputId, btnEl, opts);
                return;
            }
            baToast('이 브라우저는 음성인식을 지원하지 않습니다. 크롬·삼성인터넷 또는 사파리에서 이용해 주세요.');
            return;
        }

        const targetEl = document.getElementById(targetInputId);
        if (!targetEl) return;

        // If clicking the currently active mic button -> stop recording
        if (_activeVoiceBtn && btnEl && _activeVoiceBtn === btnEl && btnEl.dataset.recording === '1') {
            stopActiveVoiceInput();
            return;
        }

        stopActiveVoiceInput({ abortRecorder: true });

        const ua = navigator.userAgent || '';
        const isAndroid = /Android/i.test(ua);

        const rec = new SpeechRec();
        rec.lang = 'ko-KR';
        rec.interimResults = true;
        // Android Chrome / Samsung Browser has a known Chromium bug where continuous=true
        // fires cumulative duplicate isFinal results ("내일 내일 내일 월요일에...").
        // Force single-utterance mode on Android + full-array deduplication on all platforms.
        rec.continuous = isAndroid ? false : Boolean(opts.continuous);
        rec.maxAlternatives = 1;

        const baseValue = opts.replace ? '' : (targetEl.value || '').trim();
        let lastRecognized = '';
        let latestFinal = '';
        const statusEl = opts.statusId ? document.getElementById(opts.statusId) : null;

        if (btnEl) {
            _activeVoiceBtn = btnEl;
            _activeVoiceOrigHtml = btnEl.innerHTML;
            _activeVoiceOrigClass = btnEl.className;
            btnEl.dataset.recording = '1';
            btnEl.className = 'px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer animate-pulse shrink-0 whitespace-nowrap';
            btnEl.innerHTML = '<span>🔴 듣는 중... (누르면 중지)</span>';
        }
        if (statusEl) {
            statusEl.textContent = isAndroid
                ? '🎤 한 문장씩 또렷하게 말씀해 주세요. (긴 메모는 [🎙️ AI 음성 녹음] 추천)'
                : '🎤 말씀하세요! 한국어로 자동 받아쓰기 중입니다...';
            statusEl.className = 'text-xs font-extrabold text-rose-600';
        }

        rec.onresult = (event) => {
            const finalParts = [];
            const interimParts = [];
            for (let i = 0; i < event.results.length; i++) {
                const res = event.results[i];
                const tr = res && res[0] ? String(res[0].transcript || '').trim() : '';
                if (!tr) continue;
                if (res.isFinal) {
                    finalParts.push(tr);
                } else {
                    interimParts.push(tr);
                }
            }
            latestFinal = dedupeSpeechTranscriptParts(finalParts);
            const combinedParts = latestFinal ? [latestFinal, ...interimParts] : interimParts;
            lastRecognized = dedupeSpeechTranscriptParts(combinedParts);

            const sep = baseValue ? (opts.newline ? '\n' : ' ') : '';
            const merged = [baseValue, lastRecognized].filter(Boolean).join(sep);
            targetEl.value = merged;
            targetEl.dispatchEvent(new Event('input', { bubbles: true }));

            const livePreview = interimParts.length ? interimParts[interimParts.length - 1] : lastRecognized;
            if (statusEl && livePreview) {
                statusEl.textContent = `🎤 인식 중: "${livePreview}"`;
            }
        };

        rec.onerror = (event) => {
            const errCode = event && event.error ? event.error : 'unknown';
            if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
                baToast('마이크 권한이 거부되었습니다. 브라우저 주소창 왼쪽 아이콘에서 마이크 권한을 허용해 주세요.');
            } else if (errCode === 'no-speech') {
                baToast('목소리가 들리지 않았습니다. 마이크 가까이서 다시 말씀해 주세요.');
            } else if (errCode !== 'aborted') {
                baToast(`음성인식 오류(${errCode}): [🎙️ AI 음성 녹음] 버튼으로 시도해 보세요.`);
            }
            stopActiveVoiceInput();
            if (statusEl) {
                statusEl.textContent = errCode === 'no-speech'
                    ? '목소리가 감지되지 않았습니다. 다시 눌러 말씀해 주세요.'
                    : '음성 입력이 종료되었습니다.';
                statusEl.className = 'text-xs font-bold text-slate-500';
            }
        };

        rec.onend = () => {
            const finalSpoken = (latestFinal || lastRecognized || '').trim();
            if (finalSpoken) {
                const sep = baseValue ? (opts.newline ? '\n' : ' ') : '';
                targetEl.value = [baseValue, finalSpoken].filter(Boolean).join(sep);
                targetEl.dispatchEvent(new Event('input', { bubbles: true }));
            }
            const finalVal = (targetEl.value || '').trim();
            stopActiveVoiceInput();
            if (statusEl) {
                statusEl.textContent = finalSpoken
                    ? '✅ 음성 입력 완료! 아래 버튼으로 바로 분석하거나 내용을 다듬어 보세요.'
                    : '목소리가 인식되지 않았습니다. 다시 눌러 말씀해 주세요.';
                statusEl.className = finalSpoken
                    ? 'text-xs font-bold text-emerald-700'
                    : 'text-xs font-bold text-slate-500';
            }
            if (finalSpoken && typeof opts.onDone === 'function') {
                try { opts.onDone(finalVal, finalSpoken); } catch (e) {}
            }
        };

        _activeRecognition = rec;
        try {
            rec.start();
        } catch (e) {
            stopActiveVoiceInput();
            baToast('마이크 시작에 실패했습니다. 잠시 후 다시 눌러 주세요.');
        }
    }
    window.toggleKoreanVoiceInput = toggleKoreanVoiceInput;

    // =========================================================================
    // 2. VOICE & TRANSCRIPT CONSULTATION ANALYZER -> AUTO PROPERTY MATCHING
    // =========================================================================
    let _voiceMatchedResults = [];
    let _voiceSelectedIds = new Set();
    let _voiceLastAnalysis = null;

    const VOICE_SAMPLE_SCRIPTS = {
        clinic: `고객(박원장님, 010-4821-7790): 소장님 안녕하세요. 수성구 범어동이나 만촌동 쪽에 피부과·한의원 개원할 자리 알아보고 있습니다.
소장: 원장님 희망하시는 평수랑 예산대 어느 정도 생각하세요?
고객: 전용 50평에서 100평 정도면 좋겠고, 월세는 400~600만원 선, 보증금 1억 이내로 보고 있어요. 권리금은 없는 무권리였으면 좋겠고 환자분들 오셔야 하니까 엘리베이터랑 주차가 편해야 합니다. 역세권이면 더 좋고요.
소장: 알겠습니다. 렌트프리 가능 기간이랑 건축물대장상 의료시설·근린생활시설 용도 확인해서 이번 주 목요일 오후에 현장 투어 같이 도실 수 있게 후보 추려 보내드리겠습니다.`,
        office: `고객(김민수 대표님, 010-9123-4567): 수성구 범어동이나 동대구역 근처로 사무실 이전하려고 합니다. 직원 12명 정도 쓸 거라 전용 30평대~40평대 찾고 있어요.
소장: 예산이나 꼭 필요한 조건 있으신가요?
고객: 보증금 3천만원, 월세 200만원 이하로 무권리 매물 원합니다. 인테리어 깔끔하게 되어 있고 즉시입주 가능하면 좋겠고, 방문객 주차 편한 건물로 부탁드려요. 관리비랑 부가세 포함해서 월 고정비가 어느 정도 나오는지도 같이 정리해 주세요.`,
        building: `고객(이영호 이사님, 010-5501-8832): 대구 수성구나 동구 달구벌대로변 쪽으로 사옥 겸 투자용 매매 물건 찾고 있습니다.
소장: 통건물 매매와 대형 호실 매매 중 어떤 쪽 보시나요?
고객: 매매가 20억~25억 이하로 전용 100평 이상 대형 호실이나 통건물 매매 둘 다 검토 중입니다. 엘리베이터 있고 주차 대수 넉넉한 대로변 건물 위주로 등기부랑 건축물대장 확인해서 브리핑 자료 만들어 주세요. 다음 주 초에 임원진 보고 예정입니다.`
    };

    function cleanSubtitleAndTranscriptText(raw) {
        let s = String(raw || '').replace(/\r\n/g, '\n');
        // Strip WEBVTT header & SRT/VTT timestamps
        s = s.replace(/^WEBVTT.*$/gmi, '');
        s = s.replace(/^\d+\s*$/gm, '');
        s = s.replace(/\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}\s*-->\s*\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}.*/g, '');
        s = s.replace(/^\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/gm, '');
        s = s.replace(/\n{3,}/g, '\n\n');
        return s.trim();
    }

    function analyzeConsultationTranscript(rawText) {
        const cleaned = cleanSubtitleAndTranscriptText(rawText);
        const flat = cleaned.replace(/\s+/g, ' ').trim();

        // 1. Customer phone
        const phoneMatch = cleaned.match(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/);
        const customerPhone = phoneMatch
            ? phoneMatch[0].replace(/[^\d]/g, '').replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3')
            : '';

        // 2. Customer name / title hint
        let customerName = '';
        const badNameRe = /^(?:안녕|안녕하|여보세요|감사|문의|방금|저기|혹시|소장님|최가네|최이명|부동산|중개사|고객님?|의뢰인|손님)/;
        const namePatterns = [
            /(?:고객|의뢰인|손님|문의자)\s*\(\s*([가-힣A-Za-z0-9\s]{2,14}?)(?:\s*[,)\d])/,
            /([가-힣]{2,4}\s*(?:대표님|원장님|이사님|팀장님|과장님|실장님|사장님|부장님|선생님))/,
            /([가-힣]{2,4}\s*(?:대표|원장|이사|팀장|과장|실장|사장|부장))(?:\s*(?:입니다|인데요|예요|에요|이구요|구요|께서|가|이|은|는|[,.]))/,
            /(?:성함|이름|고객명)\s*[:은는]\s*([가-힣]{2,5}(?:\s*(?:대표님?|원장님?|이사님?|님))?)/
        ];
        for (const rx of namePatterns) {
            const m = cleaned.match(rx);
            if (m && m[1]) {
                const candidate = m[1].replace(/\s+/g, ' ').trim();
                if (candidate.length >= 2 && !badNameRe.test(candidate) && !/최가네|최이명|소장|부동산|중개사/.test(candidate)) {
                    customerName = candidate;
                    break;
                }
            }
        }

        // 3. Base structured parse via broker-suite.js parser
        const baseParsed = typeof window.parseNaturalPropertyQuery === 'function'
            ? window.parseNaturalPropertyQuery(flat)
            : { locations: [], tradeType: '', bizTypes: [], minPyeong: 0, maxPyeong: 0, maxDeposit: 0, maxRent: 0, maxSale: 0, floorReq: '', traits: [] };

        // 4. Extra spoken-Korean range enhancements (e.g. "월세 400~600만원", "20억~25억", "전용 50평에서 100평")
        const parsed = {
            ...baseParsed,
            locations: [...(baseParsed.locations || [])],
            bizTypes: [...(baseParsed.bizTypes || [])],
            traits: [...(baseParsed.traits || [])]
        };

        // Spoken range: "50평에서 100평" / "30~40평"
        const pyRange = flat.match(/(\d+(?:\.\d+)?)\s*평?(?:대)?\s*(?:에서|~|-|부터)\s*(\d+(?:\.\d+)?)\s*평/);
        if (pyRange) {
            const a = parseFloat(pyRange[1]);
            const b = parseFloat(pyRange[2]);
            if (a > 0 && b >= a) {
                parsed.minPyeong = Math.round(a);
                parsed.maxPyeong = Math.round(b);
            }
        }

        // Spoken rent range: "월세 400~600만원" / "월세 200에서 250"
        const rentRange = flat.match(/(?:월세|임대료)\s*(?:는|은)?\s*(\d+)\s*(?:만원|만)?\s*(?:에서|~|-)\s*(\d+)\s*(?:만원|만)?/);
        if (rentRange) {
            const hi = parseInt(rentRange[2], 10);
            if (hi > 0 && hi < 5000) parsed.maxRent = hi;
        } else if (!parsed.maxRent) {
            const rentSingle = flat.match(/(?:월세|임대료)\s*(?:는|은)?\s*(\d{2,4})\s*(?:만원|만)?\s*(?:이하|이내|선|정도|까지)/);
            if (rentSingle) parsed.maxRent = parseInt(rentSingle[1], 10);
        }

        // Spoken deposit: "보증금 1억" / "보증금 3천"
        if (!parsed.maxDeposit) {
            const depEok = flat.match(/보증금\s*(?:은|는)?\s*(\d+(?:\.\d+)?)\s*억/);
            const depCheon = flat.match(/보증금\s*(?:은|는)?\s*(\d+(?:\.\d+)?)\s*천/);
            const depMan = flat.match(/보증금\s*(?:은|는)?\s*(\d{3,5})\s*(?:만원|만)/);
            if (depEok) parsed.maxDeposit = Math.round(parseFloat(depEok[1]) * 10000);
            else if (depCheon) parsed.maxDeposit = Math.round(parseFloat(depCheon[1]) * 1000);
            else if (depMan) parsed.maxDeposit = parseInt(depMan[1], 10);
        }

        // Spoken sale range: "매매가 20억~25억"
        const saleRange = flat.match(/(?:매매가|매매|예산)\s*(?:는|은)?\s*(\d+(?:\.\d+)?)\s*억?\s*(?:에서|~|-)\s*(\d+(?:\.\d+)?)\s*억/);
        if (saleRange) {
            parsed.tradeType = 'sale';
            parsed.maxSale = Math.round(parseFloat(saleRange[2]) * 10000);
        } else if (!parsed.maxSale) {
            const saleSingle = flat.match(/(?:매매가|매매)\s*(?:는|은)?\s*(\d+(?:\.\d+)?)\s*억/);
            if (saleSingle) {
                parsed.tradeType = 'sale';
                parsed.maxSale = Math.round(parseFloat(saleSingle[1]) * 10000);
            }
        }

        // Extra traits from spoken Korean
        const traitRules = [
            { label: '무권리', rx: /무권리|권리금\s*없/ },
            { label: '주차 편리', rx: /주차\s*(?:편|넉넉|많|가능|대수)/ },
            { label: '엘리베이터', rx: /엘리베이터|승강기|엘베/ },
            { label: '역세권', rx: /역세권|지하철|도보/ },
            { label: '인테리어 완비', rx: /인테리어\s*(?:깔끔|완비|되어|있)/ },
            { label: '즉시입주', rx: /즉시\s*입주|바로\s*입주|공실/ },
            { label: '대로변/코너', rx: /대로변|코너|달구벌대로|동대구로/ },
            { label: '렌트프리', rx: /렌트프리|무상\s*임대|인테리어\s*기간/ }
        ];
        traitRules.forEach(r => {
            if (r.rx.test(flat) && !parsed.traits.includes(r.label)) parsed.traits.push(r.label);
        });

        // 5. Fact-only To-do checklist extracted strictly from phrases mentioned in conversation
        const todoRules = [
            { rx: /렌트프리|무상\s*임대|인테리어\s*기간/, label: '임대인 렌트프리(무상임대) 가능 기간 사전 확인' },
            { rx: /주차|고정주차/, label: '건물 총 주차 대수 및 무료·고정주차 조건 확인' },
            { rx: /건축물대장|용도|의료시설|근린생활|인허가|허가/, label: '건축물대장 용도 및 희망 업종 인허가 가능 여부 확인' },
            { rx: /등기부|근저당|융자|권리분석/, label: '등기부등본 권리관계(근저당·가압류) 확인 및 첨부' },
            { rx: /관리비|부가세|고정비/, label: '공용관리비·개별관리비·부가세 포함 월 고정비 산출' },
            { rx: /투어|현장|임장|방문|보러|목요일|금요일|월요일|화요일|수요일|다음\s*주|내일/, label: '현장 투어(임장) 일정 확정 및 방문 동선·주차 안내' },
            { rx: /브리핑|자료|보고|임원|대표님께|공유/, label: '맞춤 매물 브리핑 보드 작성 및 카톡/PDF 링크 발송' },
            { rx: /협의|조율|깎|절충|네고/, label: '임대인/매도인 측 보증금·월세·매매가 조율 의사 타진' },
            { rx: /도면|평면도|사진/, label: '실측 도면 및 최신 현장 실물 사진 확보·첨부' },
            { rx: /명도|입주\s*시기|언제\s*입주|즉시/, label: '현 임차인 명도 일정 및 입주 가능일 최종 확인' }
        ];
        const todos = [];
        todoRules.forEach(r => {
            if (r.rx.test(flat)) todos.push(r.label);
        });
        if (todos.length === 0 && flat.length > 10) {
            todos.push('추출된 조건 기준 후보 매물 2~4건 선별 및 브리핑 발송');
        }

        // 6. Synthesize clean query string for broker-suite.js matcher
        const qParts = [];
        if (parsed.locations.length) qParts.push(parsed.locations.slice(0, 3).join(' '));
        if (parsed.bizTypes.length) qParts.push(parsed.bizTypes.slice(0, 2).join(' '));
        if (parsed.tradeType === 'sale') qParts.push('매매');
        else if (parsed.tradeType === 'rent') qParts.push('임대');
        if (parsed.minPyeong && parsed.maxPyeong) qParts.push(`${parsed.minPyeong}~${parsed.maxPyeong}평`);
        else if (parsed.minPyeong) qParts.push(`${parsed.minPyeong}평 이상`);
        else if (parsed.maxPyeong) qParts.push(`${parsed.maxPyeong}평 이하`);
        if (parsed.maxDeposit) qParts.push(`보증금 ${parsed.maxDeposit}만 이하`);
        if (parsed.maxRent) qParts.push(`월세 ${parsed.maxRent}만 이하`);
        if (parsed.maxSale) {
            const saleLabel = parsed.maxSale >= 10000
                ? `${Number((parsed.maxSale / 10000).toFixed(1))}억 이하`
                : `${parsed.maxSale.toLocaleString()}만원 이하`;
            qParts.push(`매매가 ${saleLabel}`);
        }
        if (parsed.floorReq === '1f') qParts.push('1층');
        if (parsed.traits.length) qParts.push(parsed.traits.slice(0, 4).join(' '));
        const searchQuery = qParts.join(' ').trim() || flat.slice(0, 60);

        // 7. Key fact sentences from raw transcript
        const sentences = cleaned
            .split(/[\n.!?]+/)
            .map(x => x.trim())
            .filter(x => x.length >= 8 && /(\d|평|억|만원|월세|보증금|매매|주차|무권리|층|투어|방문|브리핑|협의|입주|용도|병원|의원|사무실|상가|건물)/.test(x));
        const keyQuotes = sentences.slice(0, 4);

        return {
            raw: cleaned,
            customerName,
            customerPhone,
            parsed,
            todos,
            keyQuotes,
            searchQuery
        };
    }

    function mountVoiceConsultationTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                            <span>🎙️ 음성 받아쓰기 · 통화 녹취 분석 → 자동 매물 매칭</span>
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">차 안에서 말로 바로 입력하거나, 갤럭시AI 통화요약·클로바노트 녹취록·녹음파일을 넣으면 고객 조건·할 일·후보 매물을 한 번에 뽑아드립니다.</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button type="button" id="ba-voice-ai-mic-btn" onclick="baToggleAiVoiceRecording()" class="px-3.5 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition whitespace-nowrap" title="갤럭시·아이폰·PC 모두 끊김과 단어 중복 없이 AI가 정확하게 받아씁니다">
                            <span>🎙️ AI 음성 녹음 (정확)</span>
                        </button>
                        <button type="button" id="ba-voice-mic-btn" onclick="baToggleVoiceDictation()" class="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-extrabold text-xs flex items-center gap-1 cursor-pointer transition whitespace-nowrap" title="짧은 한 문장 바로 받아쓰기">
                            <span>🎤 빠른 받아쓰기</span>
                        </button>
                        <label class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-extrabold text-xs flex items-center gap-1 cursor-pointer transition whitespace-nowrap" title="클로바노트·다글로·갤럭시AI 텍스트(.txt/.srt/.vtt) 또는 녹음파일(.m4a/.mp3/.wav)">
                            <span>📎 녹취/음성 파일</span>
                            <input type="file" id="ba-voice-file-input" accept=".txt,.srt,.vtt,.m4a,.mp3,.wav,.webm,.ogg,audio/*,text/plain" class="hidden" onchange="baHandleVoiceOrTranscriptFile(this)" />
                        </label>
                    </div>
                </div>

                <div class="space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span class="font-extrabold text-slate-500">샘플 체험:</span>
                            <button type="button" onclick="baLoadVoiceSample('clinic')" class="px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-bold cursor-pointer">🏥 수성구 병의원 상담</button>
                            <button type="button" onclick="baLoadVoiceSample('office')" class="px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-bold cursor-pointer">🏢 30평대 무권리 사무실</button>
                            <button type="button" onclick="baLoadVoiceSample('building')" class="px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-bold cursor-pointer">🏛️ 20억대 사옥·건물 매매</button>
                        </div>
                        <span id="ba-voice-status" class="text-xs font-bold text-slate-500">갤럭시·아이폰에서는 [🎙️ AI 음성 녹음]이 끊김·중복 없이 가장 정확합니다.</span>
                    </div>

                    <textarea id="ba-voice-transcript" rows="6" placeholder="위 [🎙️ AI 음성 녹음] 버튼을 누르고 편하게 말씀하신 뒤 다시 누르면 정확하게 글로 옮겨집니다.&#10;예: 내일 월요일 오전 10시 미팅, 수성구 범어동 30평대 무권리 사무실 월세 200 이하 주차 편한 곳 찾으심." class="w-full rounded-xl border-slate-300 bg-slate-50 focus:bg-white text-sm leading-relaxed font-medium text-slate-900 p-3.5 focus:border-[#003891] focus:ring-2 focus:ring-blue-200 resize-y"></textarea>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                            <input type="checkbox" id="ba-voice-include-private" class="rounded text-[#003891]" />
                            <span>🔒 비공개(숨김) 매물도 후보에 포함</span>
                        </label>
                        <div class="flex flex-wrap items-center gap-2">
                            <button type="button" onclick="baClearVoiceTool()" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs cursor-pointer">비우기</button>
                            <button type="button" onclick="baRunVoiceConsultationAnalysis()" class="px-5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-sm cursor-pointer transition">
                                <span>🤖 상담 내용 분석 + 후보 매물 자동 매칭</span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Analysis Output Area -->
                <div id="ba-voice-output" class="hidden space-y-4 pt-2 border-t border-slate-200 dark:border-slate-700"></div>
            </div>
        `;
    }
    window.mountVoiceConsultationTool = mountVoiceConsultationTool;

    window.baToggleAiVoiceRecording = function () {
        const btn = document.getElementById('ba-voice-ai-mic-btn');
        toggleAiVoiceRecorder('ba-voice-transcript', btn, {
            newline: true,
            statusId: 'ba-voice-status'
        });
    };

    window.baToggleVoiceDictation = function () {
        const btn = document.getElementById('ba-voice-mic-btn');
        toggleKoreanVoiceInput('ba-voice-transcript', btn, {
            continuous: true,
            newline: true,
            statusId: 'ba-voice-status'
        });
    };

    window.baLoadVoiceSample = function (key) {
        const ta = document.getElementById('ba-voice-transcript');
        if (!ta || !VOICE_SAMPLE_SCRIPTS[key]) return;
        ta.value = VOICE_SAMPLE_SCRIPTS[key];
        window.baRunVoiceConsultationAnalysis();
    };

    window.baClearVoiceTool = function () {
        const ta = document.getElementById('ba-voice-transcript');
        const out = document.getElementById('ba-voice-output');
        const st = document.getElementById('ba-voice-status');
        if (ta) ta.value = '';
        if (out) { out.innerHTML = ''; out.classList.add('hidden'); }
        if (st) { st.textContent = '마이크 입력·텍스트 붙여넣기 100% 무료 즉시 작동'; st.className = 'text-xs font-bold text-slate-500'; }
        _voiceMatchedResults = [];
        _voiceSelectedIds.clear();
        _voiceLastAnalysis = null;
    };

    window.baHandleVoiceOrTranscriptFile = async function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        const ta = document.getElementById('ba-voice-transcript');
        const st = document.getElementById('ba-voice-status');
        const nameLower = String(file.name || '').toLowerCase();

        // Text / Subtitle files (0원 local instant parse)
        if (/\.(txt|srt|vtt|csv|md)$/i.test(nameLower) || (file.type && file.type.startsWith('text/'))) {
            try {
                const txt = await file.text();
                if (ta) ta.value = cleanSubtitleAndTranscriptText(txt);
                if (st) {
                    st.textContent = `✅ "${file.name}" 텍스트 불러오기 완료! 자동 분석을 실행합니다.`;
                    st.className = 'text-xs font-extrabold text-emerald-700';
                }
                inputEl.value = '';
                await window.baRunVoiceConsultationAnalysis();
            } catch (e) {
                baToast('텍스트 파일을 읽는 중 오류가 발생했습니다.');
            }
            return;
        }

        // Audio files (.m4a, .mp3, .wav, .webm, .ogg) -> POST /api/config?action=transcribe-audio
        if (file.size > 4 * 1024 * 1024) {
            baToast('음성 파일은 4MB 이하까지 직접 전사 가능합니다. 긴 통화 녹음은 갤럭시AI·클로바노트 요약 텍스트를 붙여넣어 주세요!');
            inputEl.value = '';
            return;
        }

        if (st) {
            st.textContent = `🎧 "${file.name}" 음성 전사 중... (약 5~15초 소요)`;
            st.className = 'text-xs font-extrabold text-[#003891]';
        }

        try {
            const base64 = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    const res = String(reader.result || '');
                    const idx = res.indexOf(',');
                    resolve(idx >= 0 ? res.slice(idx + 1) : res);
                };
                reader.onerror = () => reject(new Error('파일 읽기 실패'));
                reader.readAsDataURL(file);
            });

            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            const res = await fetch('/api/config?action=transcribe-audio', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders },
                body: JSON.stringify({
                    action: 'transcribe-audio',
                    audioBase64: base64,
                    mimeType: file.type || 'audio/mp4'
                })
            });
            const data = await res.json().catch(() => ({}));
            if (!data.ok) {
                if (st) {
                    st.textContent = data.needsApiKey
                        ? '💡 녹음파일 직접 전사는 Vercel에 GEMINI_API_KEY 등록 시 활성화됩니다 (마이크 음성입력·텍스트 붙여넣기는 무료 즉시 사용 가능!)'
                        : `⚠️ ${data.error || '음성 전사 실패'}`;
                    st.className = 'text-xs font-extrabold text-amber-700';
                }
                baToast(data.error || '음성 전사에 실패했습니다.');
                inputEl.value = '';
                return;
            }
            if (ta) ta.value = data.transcript;
            if (st) {
                st.textContent = `✅ "${file.name}" 전사 완료! 고객 조건과 후보 매물을 자동 분석합니다.`;
                st.className = 'text-xs font-extrabold text-emerald-700';
            }
            inputEl.value = '';
            await window.baRunVoiceConsultationAnalysis();
        } catch (err) {
            if (st) {
                st.textContent = '⚠️ 음성 전사 요청 중 네트워크 오류가 발생했습니다.';
                st.className = 'text-xs font-bold text-rose-600';
            }
            baToast('음성 파일 전사 중 오류가 발생했습니다.');
            inputEl.value = '';
        }
    };

    let _voiceLastTotalPool = 0;

    window.baRunVoiceConsultationAnalysis = async function () {
        const ta = document.getElementById('ba-voice-transcript');
        const out = document.getElementById('ba-voice-output');
        const includePriv = Boolean(document.getElementById('ba-voice-include-private')?.checked);
        const raw = (ta ? ta.value : '').trim();
        if (!raw) {
            baToast('분석할 상담 내용이나 녹취 텍스트를 먼저 입력해 주세요.');
            return;
        }

        const analysis = analyzeConsultationTranscript(raw);
        _voiceLastAnalysis = analysis;

        let matched = { results: [], totalPool: 0 };
        if (typeof window.matchBrokerProperties === 'function') {
            matched = await window.matchBrokerProperties(analysis.searchQuery, includePriv);
        }
        _voiceMatchedResults = matched.results || [];
        _voiceLastTotalPool = matched.totalPool || 0;
        _voiceSelectedIds.clear();
        _voiceMatchedResults.slice(0, 3).filter(r => r.pct >= 55).forEach(r => _voiceSelectedIds.add(r.meta.id));

        if (out) {
            out.classList.remove('hidden');
            renderVoiceAnalysisOutput(analysis, _voiceLastTotalPool);
        }
    };

    function buildVoiceMatchCardsHtml() {
        if (_voiceMatchedResults.length === 0) {
            return '<div class="text-center py-6 text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-300">추출된 조건에 바로 일치하는 공개 매물이 적습니다. [비공개 매물 포함]을 체크하거나 조건을 조금 넓혀 다시 분석해 보세요.</div>';
        }
        return _voiceMatchedResults.slice(0, 10).map(r => {
            const m = r.meta;
            const checked = _voiceSelectedIds.has(m.id);
            const priceTxt = m.isSale
                ? `매매 ${baFormatManwon(m.salePrice)}`
                : `보 ${baFormatManwon(m.deposit)} / 월 ${baFormatManwon(m.rent)}`;
            return `
                <div onclick="baToggleVoiceMatchSelect('${baEsc(m.id)}')" class="p-3 rounded-xl border ${checked ? 'border-[#003891] bg-blue-50/40 ring-1 ring-[#003891]/20' : 'border-slate-200 bg-white hover:border-slate-400'} cursor-pointer transition flex items-start gap-3">
                    <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); baToggleVoiceMatchSelect('${baEsc(m.id)}')" class="mt-1 w-4 h-4 rounded text-[#003891] shrink-0 cursor-pointer" />
                    <div class="flex-1 min-w-0 space-y-1">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="px-2 py-0.5 rounded bg-[#0B2545] text-white text-[10px] font-black">적합도 ${r.pct}%</span>
                            <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-extrabold border border-slate-200">NO.${baEsc(m.propNo)}</span>
                            ${m.isPrivate ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold">🔒 비공개</span>' : ''}
                            <span class="text-xs font-black text-[#003891]">${baEsc(priceTxt)}</span>
                            ${m.primaryPyeong ? `<span class="text-xs font-extrabold text-slate-700">· ${m.primaryPyeong}평</span>` : ''}
                        </div>
                        <div class="font-extrabold text-xs sm:text-sm text-slate-900 truncate">${baEsc(m.title)}</div>
                        <div class="text-[11px] text-slate-500 truncate">${baEsc(m.address || '')} ${m.currentFloor ? `· ${baEsc(m.currentFloor)}` : ''}</div>
                        <div class="flex flex-wrap gap-1 pt-0.5">
                            ${(r.reasons || []).map(rs => `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">✓ ${baEsc(rs)}</span>`).join('')}
                            ${(r.warnings || []).map(w => `<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">△ ${baEsc(w)}</span>`).join('')}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderVoiceAnalysisOutput(analysis, totalPool) {
        const out = document.getElementById('ba-voice-output');
        if (!out) return;
        const p = analysis.parsed || {};
        const specChips = [];
        if (analysis.customerName) specChips.push({ k: '고객명', v: analysis.customerName });
        if (analysis.customerPhone) specChips.push({ k: '연락처', v: analysis.customerPhone });
        if (p.locations && p.locations.length) specChips.push({ k: '희망 지역', v: p.locations.join(', ') });
        if (p.tradeType) specChips.push({ k: '거래유형', v: p.tradeType === 'sale' ? '매매' : '임대' });
        if (p.bizTypes && p.bizTypes.length) specChips.push({ k: '업종·용도', v: p.bizTypes.join(', ') });
        if (p.minPyeong && p.maxPyeong) specChips.push({ k: '희망 면적', v: `${p.minPyeong}~${p.maxPyeong}평` });
        else if (p.minPyeong) specChips.push({ k: '희망 면적', v: `${p.minPyeong}평 이상` });
        else if (p.maxPyeong) specChips.push({ k: '희망 면적', v: `${p.maxPyeong}평 이하` });
        if (p.maxDeposit) specChips.push({ k: '보증금 예산', v: `${baFormatManwon(p.maxDeposit)} 이하` });
        if (p.maxRent) specChips.push({ k: '월세 예산', v: `${baFormatManwon(p.maxRent)} 이하` });
        if (p.maxSale) specChips.push({ k: '매매 예산', v: `${baFormatManwon(p.maxSale)} 이하` });
        if (p.floorReq) specChips.push({ k: '층수', v: p.floorReq === '1f' ? '1층' : p.floorReq === 'low' ? '저층' : p.floorReq === 'high' ? '고층' : '지하' });
        if (p.traits && p.traits.length) specChips.push({ k: '필수 조건', v: p.traits.join(' · ') });

        const cardsHtml = buildVoiceMatchCardsHtml();

        out.innerHTML = `
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <!-- Left: Extracted Facts -->
                <div class="bg-[#F8FAFC] rounded-xl border border-slate-200 p-4 space-y-3">
                    <div class="flex items-center justify-between gap-2">
                        <h4 class="font-black text-sm text-[#0B2545] flex items-center gap-1.5">
                            <span>📋 추출된 고객 조건 (팩트 요약)</span>
                        </h4>
                        <span class="text-[10px] font-extrabold px-2 py-0.5 rounded bg-blue-50 text-[#003891] border border-blue-200">추출 키워드 기반</span>
                    </div>
                    ${specChips.length > 0 ? `
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            ${specChips.map(c => `
                                <div class="bg-white rounded-lg border border-slate-200 px-3 py-2">
                                    <div class="text-[10px] font-bold text-slate-400">${baEsc(c.k)}</div>
                                    <div class="text-xs font-extrabold text-slate-900 mt-0.5">${baEsc(c.v)}</div>
                                </div>
                            `).join('')}
                        </div>
                    ` : '<div class="text-xs text-slate-500">구체적인 숫자/지역 조건이 감지되지 않아 전체 키워드로 매칭했습니다.</div>'}

                    ${analysis.keyQuotes.length > 0 ? `
                        <div class="pt-2 border-t border-slate-200 space-y-1">
                            <div class="text-[11px] font-extrabold text-slate-600">📌 원문 핵심 발췌</div>
                            ${analysis.keyQuotes.map(q => `<div class="text-[11px] text-slate-700 bg-white px-2.5 py-1.5 rounded border border-slate-200/80 leading-snug">• ${baEsc(q)}</div>`).join('')}
                        </div>
                    ` : ''}
                </div>

                <!-- Right: Actionable Follow-up Checklist -->
                <div class="bg-[#F8FAFC] rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                    <div class="space-y-2.5">
                        <h4 class="font-black text-sm text-[#0B2545] flex items-center gap-1.5">
                            <span>✅ 실무 후속 조치 (To-do 체크리스트)</span>
                        </h4>
                        <div class="space-y-1.5">
                            ${analysis.todos.map((td, idx) => `
                                <label class="flex items-start gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200 cursor-pointer hover:border-blue-300 transition">
                                    <input type="checkbox" class="mt-0.5 rounded text-[#003891]" />
                                    <span class="text-xs font-bold text-slate-800">${idx + 1}. ${baEsc(td)}</span>
                                </label>
                            `).join('')}
                        </div>
                    </div>

                    <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                        <button type="button" onclick="baCopyVoiceSummary()" class="flex-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-extrabold text-xs cursor-pointer transition whitespace-nowrap">
                            📋 상담 요약·할 일 복사
                        </button>
                        <button type="button" onclick="baSendVoiceToReplyGenerator()" class="flex-1 px-3 py-2 rounded-xl bg-[#FEE500] hover:bg-[#f5dc00] text-slate-900 border border-amber-300 font-black text-xs cursor-pointer transition whitespace-nowrap">
                            💬 이 상담 기준 카톡 답장
                        </button>
                        <button type="button" onclick="baOpenVoiceGoogleCalendar()" class="flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer transition whitespace-nowrap" title="상담 내용의 고객·조건·방문일정을 구글 캘린더에 원클릭 등록">
                            📅 구글 캘린더 등록
                        </button>
                    </div>
                </div>
            </div>

            <!-- Matched DB Properties -->
            <div class="space-y-3 pt-2">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h4 class="font-black text-sm text-[#0B2545]">🏢 최가네 DB 자동 추천 후보 매물 (${_voiceMatchedResults.length}건 · 전체 ${totalPool}건 중)</h4>
                        <p class="text-[11px] text-slate-500">자동 추출 검색식: <b class="text-[#003891]">${baEsc(analysis.searchQuery)}</b></p>
                    </div>
                    <button type="button" id="ba-voice-send-briefing-btn" onclick="baSendVoiceMatchesToBriefing()" ${_voiceSelectedIds.size === 0 ? 'disabled' : ''} class="px-4 py-2.5 rounded-xl ${_voiceSelectedIds.size > 0 ? 'bg-[#003891] hover:bg-blue-800 text-white cursor-pointer shadow-sm' : 'bg-slate-200 text-slate-400 cursor-not-allowed'} font-black text-xs sm:text-sm transition whitespace-nowrap">
                        🚀 선택한 ${_voiceSelectedIds.size}건으로 손님 브리핑 바로 만들기
                    </button>
                </div>
                <div id="ba-voice-match-cards" class="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
                    ${cardsHtml}
                </div>
            </div>
        `;
    }

    window.baToggleVoiceMatchSelect = function (id) {
        if (_voiceSelectedIds.has(id)) _voiceSelectedIds.delete(id);
        else _voiceSelectedIds.add(id);
        const cardsBox = document.getElementById('ba-voice-match-cards');
        const sendBtn = document.getElementById('ba-voice-send-briefing-btn');
        if (cardsBox) {
            cardsBox.innerHTML = buildVoiceMatchCardsHtml();
        }
        if (sendBtn) {
            const cnt = _voiceSelectedIds.size;
            sendBtn.disabled = cnt === 0;
            sendBtn.textContent = `🚀 선택한 ${cnt}건으로 손님 브리핑 바로 만들기`;
            sendBtn.className = `px-4 py-2.5 rounded-xl ${cnt > 0 ? 'bg-[#003891] hover:bg-blue-800 text-white cursor-pointer shadow-sm' : 'bg-slate-200 text-slate-400 cursor-not-allowed'} font-black text-xs sm:text-sm transition whitespace-nowrap`;
        }
    };

    window.baCopyVoiceSummary = function () {
        if (!_voiceLastAnalysis) return;
        const a = _voiceLastAnalysis;
        const lines = [
            `[최가네부동산 상담 분석 요약]`,
            a.customerName ? `• 고객명: ${a.customerName}` : '',
            a.customerPhone ? `• 연락처: ${a.customerPhone}` : '',
            `• 추출 조건: ${a.searchQuery}`,
            ``,
            `[후속 할 일 체크리스트]`,
            ...a.todos.map((t, i) => `${i + 1}. ${t}`)
        ].filter(Boolean);
        if (_voiceSelectedIds.size > 0) {
            lines.push('', '[추천 후보 매물]');
            _voiceMatchedResults.filter(r => _voiceSelectedIds.has(r.meta.id)).forEach((r, i) => {
                const m = r.meta;
                const pStr = m.isSale ? `매매 ${baFormatManwon(m.salePrice)}` : `보 ${baFormatManwon(m.deposit)} / 월 ${baFormatManwon(m.rent)}`;
                lines.push(`${i + 1}) NO.${m.propNo} ${m.address || m.title} (${m.primaryPyeong ? m.primaryPyeong + '평 · ' : ''}${pStr})`);
            });
        }
        baCopyText(lines.join('\n'), '상담 분석 요약과 할 일 체크리스트가 복사되었습니다!');
    };

    window.baSendVoiceMatchesToBriefing = async function () {
        const ids = Array.from(_voiceSelectedIds);
        if (ids.length === 0) {
            baToast('브리핑에 담을 매물을 먼저 체크해 주세요.');
            return;
        }
        const a = _voiceLastAnalysis || {};
        if (typeof window.showAdminTab === 'function') window.showAdminTab('briefing');
        if (typeof window.initBriefingAndMemoTab === 'function') await window.initBriefingAndMemoTab();
        if (typeof window.switchBriefingSubTab === 'function') window.switchBriefingSubTab('briefing');
        if (typeof window.startNewBriefingEditor === 'function') window.startNewBriefingEditor(false);

        const custNameEl = document.getElementById('bf-customer-name');
        const titleEl = document.getElementById('bf-title');
        const noteEl = document.getElementById('bf-general-note');
        if (custNameEl && a.customerName) custNameEl.value = a.customerName;
        if (titleEl && a.searchQuery) titleEl.value = `매물 브리핑 (${a.searchQuery.slice(0, 28)})`;
        if (noteEl && a.searchQuery) {
            noteEl.value = `${a.customerName ? a.customerName + ' ' : ''}상담에서 말씀하신 [${a.searchQuery}] 조건에 맞는 매물 후보를 정리했습니다. 보시고 관심 있는 곳 알려주시면 조건 확인해 드리겠습니다.`;
            if (typeof window.autoResizeBriefingTextarea === 'function') window.autoResizeBriefingTextarea(noteEl);
        }

        for (const id of ids) {
            if (typeof window.addPostToCurrentBriefing === 'function') {
                await window.addPostToCurrentBriefing(id, { deferSave: true, silent: true });
            }
        }
        if (typeof window.finalizeBatchBriefingAdditions === 'function') {
            await window.finalizeBatchBriefingAdditions();
        }
        const card = document.getElementById('briefing-editor-card');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        baToast(`🚀 상담 분석 기반 추천 매물 ${ids.length}건이 새 브리핑 보드에 자동으로 담겼습니다!`);
    };

    window.baSendVoiceToReplyGenerator = function () {
        if (!_voiceLastAnalysis) return;
        const a = _voiceLastAnalysis;
        const selectedMetas = _voiceMatchedResults
            .filter(r => _voiceSelectedIds.has(r.meta.id))
            .map(r => r.meta);
        const propSummary = selectedMetas.map((m, i) => {
            const pStr = m.isSale ? `매매 ${baFormatManwon(m.salePrice)}` : `보증금 ${baFormatManwon(m.deposit)} / 월세 ${baFormatManwon(m.rent)}`;
            return `${i + 1}) ${m.address || m.title} (NO.${m.propNo} · ${m.primaryPyeong ? m.primaryPyeong + '평 · ' : ''}${pStr})`;
        }).join('\n');

        window.openSmartReplyGenerator({
            scenario: 'first_reply',
            customerName: a.customerName || '고객님',
            customerPhone: a.customerPhone || '',
            conditionSummary: a.searchQuery || '',
            propertySummary: propSummary,
            extraNote: a.todos && a.todos.length ? a.todos.slice(0, 2).join(', ') : ''
        });
    };

    // =========================================================================
    // 3. SMART KAKAO & SMS REPLY GENERATOR (6 SCENARIOS + 2 TONES)
    // =========================================================================
    let _replyState = {
        scenario: 'briefing_send',
        tone: 'formal', // 'formal' | 'warm'
        docParty: 'biz', // 'biz' | 'corp' | 'landlord'
        customerName: '',
        customerPhone: '',
        briefingTitle: '',
        briefingUrl: '',
        briefingViewed: false,
        conditionSummary: '',
        propertySummary: '',
        extraNote: ''
    };

    const REPLY_SCENARIOS = [
        { id: 'briefing_send', label: '📊 맞춤 브리핑 발송' },
        { id: 'first_reply', label: '📩 첫 문의 신속 응대' },
        { id: 'tour_confirm', label: '🚗 현장 투어 일정 확정' },
        { id: 'nego_request', label: '🤝 조건 조율 요청' },
        { id: 'contract_docs', label: '📄 계약 준비서류 안내' },
        { id: 'followup', label: '🔄 미열람·투어 후 팔로업' }
    ];

    function buildSmartReplyMessage(st) {
        const rawName = String(st.customerName || '').trim();
        let honorific = '고객님';
        if (rawName) {
            if (rawName.endsWith('님')) {
                honorific = rawName;
            } else if (/(당|법인|센터|병원|의원|회사|협회|조합|재단|학교|기관|교회|사무소)$/.test(rawName)) {
                honorific = `${rawName} 담당자님`;
            } else if (/(대표|원장|이사|팀장|실장|과장|사장|부장|선생)$/.test(rawName)) {
                honorific = `${rawName}님`;
            } else {
                honorific = `${rawName} 고객님`;
            }
        }
        const isFormal = st.tone !== 'warm';
        const greeting = isFormal
            ? `안녕하세요, ${honorific}.\n최가네부동산 최이명입니다.`
            : `${honorific}, 안녕하세요. 최가네부동산입니다.`;
        const closing = isFormal
            ? `궁금한 점이나 추가 확인이 필요한 부분은 편하실 때 답장이나 전화(010-3548-4000) 주시면 바로 확인해 드리겠습니다.\n감사합니다.`
            : `보시고 궁금한 점이나 보고 싶은 곳 있으시면 카톡이나 전화(010-3548-4000)로 편하게 말씀해 주세요.`;

        const propBlock = st.propertySummary ? `\n\n[매물 요약]\n${st.propertySummary}` : '';
        const condBlock = st.conditionSummary ? `말씀하신 [${st.conditionSummary}] 조건` : '문의하신 조건';
        const urlBlock = st.briefingUrl ? `\n\n▶ 브리핑 자료 보기\n${st.briefingUrl}` : '';
        const extraBlock = st.extraNote ? `\n\n[참고 사항]\n${st.extraNote}` : '';

        switch (st.scenario) {
            case 'briefing_send':
                return [
                    greeting,
                    '',
                    `${st.briefingTitle ? `[${st.briefingTitle}] ` : ''}${condBlock}에 맞는 매물을 추려서 브리핑 자료로 정리했습니다.${propBlock}${urlBlock}`,
                    '',
                    '현장 사진, 네이버지도·카카오맵 위치, 조건 비교표, PDF 저장까지 한 링크에서 확인하실 수 있습니다.',
                    extraBlock ? `\n${extraBlock.trim()}` : '',
                    '',
                    closing
                ].filter(line => line !== null && line !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim();

            case 'first_reply':
                return [
                    greeting,
                    '',
                    `문의 주신 ${condBlock} 확인했습니다.`,
                    `비공개 매물 포함해서 조건에 맞는 곳만 먼저 추린 뒤 사진·건축물대장 기준으로 정리해서 보내드리겠습니다.${propBlock}${extraBlock}`,
                    '',
                    '희망 입주 시기나 꼭 필요한 조건(주차 대수, 1층 여부, 인테리어 등)이 더 있으시면 한 줄만 남겨주세요.',
                    '',
                    closing
                ].join('\n').replace(/\n{3,}/g, '\n\n').trim();

            case 'tour_confirm':
                return [
                    greeting,
                    '',
                    `말씀 나눈 현장 투어 일정 안내드립니다.${propBlock}`,
                    '',
                    `• 일시·장소: ${st.extraNote || '협의된 일정 (시간/장소 입력해 주세요)'}`,
                    `• 확인 사항: 주차 동선, 실면적·채광·시설 상태, 임대인 협의 가능 조건`,
                    st.briefingUrl ? `• 브리핑 미리 보기: ${st.briefingUrl}` : '',
                    '',
                    isFormal
                        ? '도착 10분 전 연락 주시면 건물 앞에서 기다리고 있겠습니다. 조심히 오십시오.'
                        : '도착 10분 전에 연락 주시면 건물 앞에서 뵙겠습니다. 조심히 오세요.',
                    '',
                    '최가네부동산 최이명 (010-3548-4000)'
                ].filter(Boolean).join('\n').replace(/\n{3,}/g, '\n\n').trim();

            case 'nego_request':
                return [
                    greeting,
                    '',
                    `진행 중인 매물 조건 조율 건으로 연락드립니다.${propBlock}`,
                    '',
                    `[협의 요청 조건]\n${st.extraNote || '• 보증금 / 월세 / 렌트프리 기간 / 매매가 등 희망 조건을 입력해 주세요.'}`,
                    '',
                    isFormal
                        ? '계약 의사가 분명한 조건으로 상대방과 협의 중입니다. 답변 확인되는 대로 바로 연락드리겠습니다.'
                        : '말씀하신 조건으로 최대한 맞춰보고, 답변 오는 대로 바로 공유드리겠습니다.',
                    '',
                    closing
                ].join('\n').replace(/\n{3,}/g, '\n\n').trim();

            case 'contract_docs': {
                let docList = '';
                if (st.docParty === 'corp') {
                    docList = [
                        '1. 법인등기부등본 (최근 3개월 이내)',
                        '2. 법인인감증명서 (최근 3개월 이내) 및 법인인감도장',
                        '3. 사업자등록증 사본',
                        '4. 대표이사 신분증 (대리인 계약 시: 위임장 + 대리인 신분증 + 법인인감 날인)',
                        '5. 계약금 이체 한도 사전 확인'
                    ].join('\n');
                } else if (st.docParty === 'landlord') {
                    docList = [
                        '1. 신분증 (법인 소유 시 법인인감증명서·법인등기부등본·법인인감)',
                        '2. 도장 (막도장 가능 / 대리 계약 시 인감증명서·위임장)',
                        '3. 임대료·계약금 수령 계좌 사본 및 사업자등록증 사본(부가세 발행 시)',
                        '4. 시설·관리비·주차 등 인수인계 참고 사항'
                    ].join('\n');
                } else {
                    docList = [
                        '1. 대표자 신분증 (주민등록증 또는 운전면허증)',
                        '2. 도장 (서명 가능, 법인/공동명의 시 추가 확인)',
                        '3. 사업자등록증 사본 (보유 시 / 신규 개업 시 계약 후 발급 가능)',
                        '4. 계약금 이체 한도 사전 확인'
                    ].join('\n');
                }
                const partyLabel = st.docParty === 'corp' ? '법인·기관' : (st.docParty === 'landlord' ? '임대인·매도인' : '개인사업자(임차·매수)');
                return [
                    greeting,
                    '',
                    `계약 당일 필요한 [${partyLabel}] 준비서류 정리해 드립니다.${propBlock}`,
                    '',
                    `[준비서류]`,
                    docList,
                    extraBlock ? `\n${extraBlock.trim()}` : '',
                    '',
                    '계약 전 최신 등기부등본·건축물대장·세금 완납 여부와 특약은 저희 쪽에서 미리 확인해 준비해 두겠습니다.',
                    '',
                    closing
                ].filter(line => line !== null && line !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim();
            }

            case 'followup':
            default:
                return [
                    greeting,
                    '',
                    st.briefingViewed
                        ? `앞서 보내드린 ${st.briefingTitle ? `[${st.briefingTitle}] ` : ''}브리핑 보시고 마음에 드는 곳이나 더 확인해 볼 부분이 있으신지 연락드립니다.${urlBlock}`
                        : `앞서 보내드린 ${st.briefingTitle ? `[${st.briefingTitle}] ` : ''}브리핑 링크가 묻혔을까 봐 다시 한 번 보내드립니다.${urlBlock}`,
                    propBlock ? `\n${propBlock.trim()}` : '',
                    extraBlock ? `\n${extraBlock.trim()}` : '',
                    '',
                    '보신 매물 외에 가격대나 평수, 위치 기준이 바뀌셨으면 말씀해 주세요. 최근 새로 나온 매물로 다시 추려드리겠습니다.',
                    '',
                    closing
                ].filter(line => line !== null && line !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim();
        }
    }

    function mountKakaoReplyTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                            <span>💬 상황별 카톡 · 문자 답장 원클릭 생성기</span>
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">저장된 브리핑·상담 리드·매물을 선택하면 실제 조건과 링크가 자동 채워진 정중한 답장을 1초 만에 만들어 드립니다.</p>
                    </div>
                    <div class="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 shrink-0">
                        <button type="button" id="ba-tone-formal" onclick="baSetReplyTone('formal')" class="px-3 py-1.5 rounded-lg bg-[#0B2545] text-white font-extrabold text-xs cursor-pointer transition">정중·법인용</button>
                        <button type="button" id="ba-tone-warm" onclick="baSetReplyTone('warm')" class="px-3 py-1.5 rounded-lg text-slate-600 font-bold text-xs cursor-pointer transition">부드러운 대표용</button>
                    </div>
                </div>

                <!-- Data Source Loaders -->
                <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5 bg-[#F8FAFC] p-3.5 rounded-xl border border-slate-200">
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-700 mb-1">📂 저장된 브리핑 불러오기</label>
                        <select id="ba-reply-briefing-select" onchange="baLoadBriefingIntoReply(this.value)" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white">
                            <option value="">-- 브리핑 선택 --</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-700 mb-1">📲 상담 문의(리드) 불러오기</label>
                        <select id="ba-reply-lead-select" onchange="baLoadLeadIntoReply(this.value)" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white">
                            <option value="">-- 최근 문의 선택 --</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-700 mb-1">🏢 등록 매물 추가 참조</label>
                        <select id="ba-reply-post-select" onchange="baAppendPostIntoReply(this.value)" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white">
                            <option value="">-- 매물 요약 추가 --</option>
                        </select>
                    </div>
                </div>

                <!-- Scenario Selector Pills -->
                <div class="space-y-2">
                    <div class="text-xs font-extrabold text-slate-700">1. 발송 상황 선택</div>
                    <div id="ba-reply-scenario-pills" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"></div>
                    <div id="ba-reply-docparty-row" class="hidden pt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span class="font-extrabold text-slate-600">당사자 구분:</span>
                        <button type="button" data-dp="biz" onclick="baSetReplyDocParty('biz')" class="ba-dp-btn px-2.5 py-1 rounded-lg bg-[#003891] text-white font-bold cursor-pointer">개인사업자(임차·매수)</button>
                        <button type="button" data-dp="corp" onclick="baSetReplyDocParty('corp')" class="ba-dp-btn px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer">법인·기관</button>
                        <button type="button" data-dp="landlord" onclick="baSetReplyDocParty('landlord')" class="ba-dp-btn px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer">임대인·매도인</button>
                    </div>
                </div>

                <!-- Editable Context Fields + Generated Message -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div class="lg:col-span-5 space-y-2.5 bg-[#F8FAFC] p-3.5 rounded-xl border border-slate-200">
                        <div class="text-xs font-extrabold text-slate-800">2. 자동 채워진 정보 (자유 수정)</div>
                        <div class="grid grid-cols-2 gap-2">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-0.5">고객명</label>
                                <input type="text" id="ba-reply-cust-name" oninput="baSyncReplyInputs()" placeholder="예: 김민수 대표님" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white" />
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 mb-0.5">연락처 (문자 발송용)</label>
                                <input type="text" id="ba-reply-cust-phone" oninput="baSyncReplyInputs()" placeholder="010-0000-0000" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white" />
                            </div>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-0.5">브리핑 링크 (선택)</label>
                            <input type="text" id="ba-reply-url" oninput="baSyncReplyInputs()" placeholder="https://www.choi114.com/briefing?id=..." class="w-full rounded-lg border-slate-300 text-xs font-medium p-2 bg-white" />
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-0.5">안내 매물 요약 (자동 채움)</label>
                            <textarea id="ba-reply-props" rows="3" oninput="baSyncReplyInputs()" placeholder="예: 1) 수협G타워 7층 (전용 182평 · 매매 21억)" class="w-full rounded-lg border-slate-300 text-xs font-medium p-2 bg-white resize-y"></textarea>
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 mb-0.5" id="ba-reply-extra-label">추가 안내 / 투어 일시 / 협의 조건</label>
                            <textarea id="ba-reply-extra" rows="2" oninput="baSyncReplyInputs()" placeholder="예: 내일(목) 오후 2시 범어역 3번 출구 앞 집결 / 렌트프리 1개월 요청" class="w-full rounded-lg border-slate-300 text-xs font-medium p-2 bg-white resize-y"></textarea>
                        </div>
                    </div>

                    <div class="lg:col-span-7 flex flex-col justify-between space-y-2.5">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-xs font-black text-[#0B2545]">3. 완성된 카톡 · 문자 문구 (직접 수정 가능)</span>
                            <div class="flex items-center gap-2">
                                <span id="ba-reply-char-count" class="text-[11px] font-bold text-slate-400">0자</span>
                                <button type="button" onclick="baHumanizeReplyText()" class="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-extrabold cursor-pointer transition" title="AI 상투어·과장 수식어를 담백한 실무 말투로 자동 정리">🧹 AI 말투 빼기</button>
                                <button type="button" onclick="baRebuildReplyText()" class="text-[11px] font-extrabold text-[#003891] hover:underline cursor-pointer">🔄 문구 새로 생성</button>
                            </div>
                        </div>
                        <textarea id="ba-reply-output" rows="13" oninput="baUpdateReplyCharCount()" class="w-full flex-1 rounded-xl border-2 border-[#003891]/30 bg-white text-sm leading-relaxed font-medium text-slate-900 p-4 focus:border-[#003891] focus:ring-2 focus:ring-blue-200 resize-y"></textarea>
                        <div class="flex flex-wrap items-center gap-2 pt-1">
                            <button type="button" onclick="baCopyReplyText()" class="flex-1 min-w-[140px] px-4 py-3 rounded-xl bg-[#FEE500] hover:bg-[#f2da00] text-[#191600] font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition">
                                <span>💬 카톡용 문구 복사</span>
                            </button>
                            <button type="button" onclick="baOpenReplySms()" class="flex-1 min-w-[140px] px-4 py-3 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition">
                                <span>📱 문자 앱으로 보내기</span>
                            </button>
                            <button type="button" onclick="baOpenReplyGoogleCalendar()" class="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition whitespace-nowrap" title="고객명·연락처·매물·일정 메모를 구글 캘린더에 바로 등록">
                                <span>📅 캘린더 일정</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        renderReplyScenarioPills();
        refreshKakaoReplyDataSources();
        baRebuildReplyText();
    }
    window.mountKakaoReplyTool = mountKakaoReplyTool;

    function renderReplyScenarioPills() {
        const box = document.getElementById('ba-reply-scenario-pills');
        if (!box) return;
        box.innerHTML = REPLY_SCENARIOS.map(sc => {
            const active = sc.id === _replyState.scenario;
            return `
                <button type="button" onclick="baSetReplyScenario('${sc.id}')" class="px-2.5 py-2.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${active ? 'bg-[#003891] text-white border-[#003891] shadow-xs' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}">
                    ${baEsc(sc.label)}
                </button>
            `;
        }).join('');

        const dpRow = document.getElementById('ba-reply-docparty-row');
        if (dpRow) dpRow.classList.toggle('hidden', _replyState.scenario !== 'contract_docs');

        const extraLbl = document.getElementById('ba-reply-extra-label');
        if (extraLbl) {
            if (_replyState.scenario === 'tour_confirm') extraLbl.textContent = '방문 일시 및 집결지 (필수 입력 추천)';
            else if (_replyState.scenario === 'nego_request') extraLbl.textContent = '협의 요청 조건 (금액·렌트프리 등)';
            else extraLbl.textContent = '추가 안내 메모 (선택)';
        }
    }

    async function refreshKakaoReplyDataSources() {
        const bfSel = document.getElementById('ba-reply-briefing-select');
        const leadSel = document.getElementById('ba-reply-lead-select');
        const postSel = document.getElementById('ba-reply-post-select');

        if (bfSel) {
            const list = typeof window.getAdminBriefingsList === 'function' ? window.getAdminBriefingsList() : [];
            bfSel.innerHTML = '<option value="">-- 브리핑 선택 --</option>' + list.map(b => {
                const v = Number(b.viewCount) || 0;
                const tag = v > 0 ? `👀${v}회` : '⏳미열람';
                return `<option value="${baEsc(b.id)}">[${tag}] ${baEsc(b.customerName || '고객')} · ${baEsc((b.title || '').slice(0, 24))}</option>`;
            }).join('');
        }

        if (leadSel) {
            const leads = typeof window.getAdminLeadsList === 'function' ? window.getAdminLeadsList() : [];
            leadSel.innerHTML = '<option value="">-- 최근 문의 선택 --</option>' + leads.slice(0, 40).map(l => {
                const lbl = `${l.name || '고객'} (${l.phone || '-'}) · ${(l.location || l.category || '').slice(0, 20)}`;
                return `<option value="${baEsc(String(l.id))}">${baEsc(lbl)}</option>`;
            }).join('');
        }

        if (postSel && typeof window.getBrokerSuitePosts === 'function') {
            const posts = await window.getBrokerSuitePosts(false);
            const sorted = [...(posts || [])].sort((a, b) => Number(b.propNo || 0) - Number(a.propNo || 0));
            postSel.innerHTML = '<option value="">-- 매물 요약 추가 --</option>' + sorted.slice(0, 120).map(m => {
                const pStr = m.isSale ? `매매 ${baFormatManwon(m.salePrice)}` : `보${baFormatManwon(m.deposit)}/월${baFormatManwon(m.rent)}`;
                return `<option value="${baEsc(m.id)}">#${baEsc(m.propNo)} · ${baEsc((m.address || m.title).slice(0, 22))} (${pStr})</option>`;
            }).join('');
        }
    }
    window.refreshKakaoReplyDataSources = refreshKakaoReplyDataSources;

    function pushReplyStateToInputs() {
        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
        setVal('ba-reply-cust-name', _replyState.customerName);
        setVal('ba-reply-cust-phone', _replyState.customerPhone);
        setVal('ba-reply-url', _replyState.briefingUrl);
        setVal('ba-reply-props', _replyState.propertySummary);
        setVal('ba-reply-extra', _replyState.extraNote);
    }

    window.baSyncReplyInputs = function () {
        const getVal = (id) => (document.getElementById(id)?.value || '').trim();
        _replyState.customerName = getVal('ba-reply-cust-name');
        _replyState.customerPhone = getVal('ba-reply-cust-phone');
        _replyState.briefingUrl = getVal('ba-reply-url');
        _replyState.propertySummary = getVal('ba-reply-props');
        _replyState.extraNote = getVal('ba-reply-extra');
        baRebuildReplyText();
    };

    window.baSetReplyScenario = function (sc) {
        _replyState.scenario = sc;
        renderReplyScenarioPills();
        baRebuildReplyText();
    };

    window.baSetReplyTone = function (tone) {
        _replyState.tone = tone;
        const fBtn = document.getElementById('ba-tone-formal');
        const wBtn = document.getElementById('ba-tone-warm');
        if (fBtn) fBtn.className = tone === 'formal' ? 'px-3 py-1.5 rounded-lg bg-[#0B2545] text-white font-extrabold text-xs cursor-pointer transition' : 'px-3 py-1.5 rounded-lg text-slate-600 font-bold text-xs cursor-pointer transition';
        if (wBtn) wBtn.className = tone === 'warm' ? 'px-3 py-1.5 rounded-lg bg-[#0B2545] text-white font-extrabold text-xs cursor-pointer transition' : 'px-3 py-1.5 rounded-lg text-slate-600 font-bold text-xs cursor-pointer transition';
        baRebuildReplyText();
    };

    window.baSetReplyDocParty = function (dp) {
        _replyState.docParty = dp;
        document.querySelectorAll('.ba-dp-btn').forEach(btn => {
            const active = btn.dataset.dp === dp;
            btn.className = active
                ? 'ba-dp-btn px-2.5 py-1 rounded-lg bg-[#003891] text-white font-bold cursor-pointer'
                : 'ba-dp-btn px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer';
        });
        baRebuildReplyText();
    };

    function baRebuildReplyText() {
        const out = document.getElementById('ba-reply-output');
        if (!out) return;
        out.value = buildSmartReplyMessage(_replyState);
        baUpdateReplyCharCount();
    }
    window.baRebuildReplyText = baRebuildReplyText;

    function baUpdateReplyCharCount() {
        const out = document.getElementById('ba-reply-output');
        const cnt = document.getElementById('ba-reply-char-count');
        if (out && cnt) cnt.textContent = `${(out.value || '').length}자`;
    }
    window.baUpdateReplyCharCount = baUpdateReplyCharCount;

    window.baHumanizeReplyText = function () {
        const out = document.getElementById('ba-reply-output');
        if (!out || !out.value.trim()) return;
        const orig = out.value;
        const cleaned = typeof window.humanizeBrokerText === 'function'
            ? window.humanizeBrokerText(orig)
            : orig;
        out.value = cleaned;
        baUpdateReplyCharCount();
        if (cleaned !== orig) {
            baToast('🧹 AI 상투어와 과장 표현을 담백한 실무 말투로 정리했습니다.');
        } else {
            baToast('✅ 이미 담백한 실무 말투로 작성되어 수정할 AI 상투어가 없습니다.');
        }
    };

    window.baCopyReplyText = function () {
        const out = document.getElementById('ba-reply-output');
        baCopyText(out ? out.value : '', '카톡 답장 문구가 복사되었습니다! 카카오톡에 바로 붙여넣으세요.');
    };

    window.baOpenReplySms = function () {
        const out = document.getElementById('ba-reply-output');
        const msg = (out ? out.value : '').trim();
        const phone = String(_replyState.customerPhone || '').replace(/[^\d]/g, '');
        if (!msg) {
            baToast('발송할 문구가 비어 있습니다.');
            return;
        }
        const ua = navigator.userAgent || '';
        const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
        if (!isMobile) {
            baCopyText(msg, '📋 PC 환경이라 문자 문구를 클립보드에 복사했습니다. 카톡·문자 앱에 붙여넣으세요.');
            return;
        }
        const sep = /iPhone|iPad|iPod/i.test(ua) ? '&' : '?';
        window.location.href = `sms:${phone}${sep}body=${encodeURIComponent(msg)}`;
    };

    function parseKoreanCalendarDates(rawText) {
        const text = String(rawText || '');
        const now = new Date();
        let target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 14, 0, 0);

        const md = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
        if (md) {
            const mo = Number(md[1]) - 1;
            const d = Number(md[2]);
            let y = now.getFullYear();
            if (mo < now.getMonth() - 1) y += 1;
            target = new Date(y, mo, d, 14, 0, 0);
        } else if (/오늘/.test(text)) {
            target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.min(20, now.getHours() + 2), 0, 0);
        } else if (/모레/.test(text)) {
            target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 14, 0, 0);
        } else if (/내일/.test(text)) {
            target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 14, 0, 0);
        } else {
            const dowMap = { '일': 0, '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6 };
            const dm = text.match(/(이번\s*주|다음\s*주)?\s*([일월화수목금토])요일/);
            if (dm) {
                const prefix = (dm[1] || '').replace(/\s+/g, '');
                const want = dowMap[dm[2]];
                // Korean week starts on Monday (Mon=0 .. Sun=6)
                const todayMonIdx = (now.getDay() + 6) % 7;
                const wantMonIdx = (want + 6) % 7;
                let diff;
                if (prefix === '다음주') {
                    diff = (7 - todayMonIdx) + wantMonIdx;
                } else if (prefix === '이번주') {
                    diff = wantMonIdx - todayMonIdx;
                    if (diff < 0) diff += 7;
                } else {
                    diff = (want - now.getDay() + 7) % 7;
                    if (diff === 0) diff = 7;
                }
                target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff, 14, 0, 0);
            }
        }

        const tm = text.match(/(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|(\s*반))?/);
        if (tm) {
            let h = Number(tm[2]);
            const m = tm[3] ? Number(tm[3]) : (tm[4] ? 30 : 0);
            if (tm[1] === '오후' && h < 12) h += 12;
            else if (tm[1] === '오전' && h === 12) h = 0;
            else if (!tm[1] && h >= 1 && h <= 7) h += 12;
            target.setHours(h, m, 0, 0);
        }

        const end = new Date(target.getTime() + 60 * 60 * 1000);
        const fmt = (dt) => (
            String(dt.getFullYear())
            + String(dt.getMonth() + 1).padStart(2, '0')
            + String(dt.getDate()).padStart(2, '0')
            + 'T'
            + String(dt.getHours()).padStart(2, '0')
            + String(dt.getMinutes()).padStart(2, '0')
            + '00'
        );
        return `${fmt(target)}/${fmt(end)}`;
    }

    function openGoogleCalendarQuickEvent({ title, location, details, rawText }) {
        const params = new URLSearchParams({
            action: 'TEMPLATE',
            text: title || '[최가네부동산] 고객 현장 투어',
            dates: parseKoreanCalendarDates(rawText || details || ''),
            ctz: 'Asia/Seoul',
            details: details || '',
            location: location || '대구광역시'
        });
        window.open(`https://calendar.google.com/calendar/render?${params.toString()}`, '_blank', 'noopener,noreferrer');
    }
    window.openGoogleCalendarQuickEvent = openGoogleCalendarQuickEvent;

    window.baOpenVoiceGoogleCalendar = function () {
        if (!_voiceLastAnalysis) return;
        const a = _voiceLastAnalysis;
        const raw = document.getElementById('ba-voice-transcript')?.value || '';
        const selectedMetas = _voiceMatchedResults
            .filter(r => _voiceSelectedIds.has(r.meta.id))
            .map(r => r.meta);
        const propLines = selectedMetas.map((m, i) => {
            const pStr = m.isSale ? `매매 ${baFormatManwon(m.salePrice)}` : `보증금 ${baFormatManwon(m.deposit)} / 월세 ${baFormatManwon(m.rent)}`;
            return `${i + 1}) NO.${m.propNo} ${m.address || m.title} (${m.primaryPyeong ? m.primaryPyeong + '평 · ' : ''}${pStr})`;
        }).join('\n');

        const details = [
            `[최가네부동산 상담/투어 일정]`,
            a.customerName ? `• 고객명: ${a.customerName}` : '',
            a.customerPhone ? `• 연락처: ${a.customerPhone}` : '',
            a.searchQuery ? `• 희망조건: ${a.searchQuery}` : '',
            propLines ? `\n[후보 매물]\n${propLines}` : '',
            a.todos && a.todos.length ? `\n[확인 체크리스트]\n${a.todos.map((t, i) => `${i + 1}. ${t}`).join('\n')}` : ''
        ].filter(Boolean).join('\n');

        const loc = (selectedMetas[0] && selectedMetas[0].address) || (a.parsed && a.parsed.locations && a.parsed.locations[0]) || '대구광역시';
        openGoogleCalendarQuickEvent({
            title: `[최가네 투어] ${a.customerName || '고객'} (${a.searchQuery ? a.searchQuery.slice(0, 18) : '현장 미팅'})`,
            location: loc,
            details,
            rawText: raw
        });
    };

    window.baOpenReplyGoogleCalendar = function () {
        const cust = _replyState.customerName || '고객';
        const details = [
            `[최가네부동산 고객 일정]`,
            `• 고객명: ${cust}`,
            _replyState.customerPhone ? `• 연락처: ${_replyState.customerPhone}` : '',
            _replyState.briefingUrl ? `• 브리핑 링크: ${_replyState.briefingUrl}` : '',
            _replyState.propertySummary ? `\n[매물 요약]\n${_replyState.propertySummary}` : '',
            _replyState.extraNote ? `\n[일정/메모]\n${_replyState.extraNote}` : ''
        ].filter(Boolean).join('\n');

        openGoogleCalendarQuickEvent({
            title: `[최가네 투어/미팅] ${cust}`,
            location: '대구광역시',
            details,
            rawText: `${_replyState.extraNote || ''} ${_replyState.propertySummary || ''}`
        });
    };

    window.baLoadBriefingIntoReply = function (briefingId) {
        if (!briefingId) return;
        const list = typeof window.getAdminBriefingsList === 'function' ? window.getAdminBriefingsList() : [];
        const b = list.find(x => String(x.id) === String(briefingId));
        if (!b) return;
        const items = Array.isArray(b.items) ? b.items : [];
        const propSummary = items.map((it, idx) => {
            const tType = String(it.tradeType || '').toLowerCase();
            const isSale = tType === 'sale' || tType.includes('매매') || Number(it.salePrice) > 0;
            let priceTxt = '';
            if (isSale) {
                priceTxt = `매매 ${baFormatManwon(it.salePrice)}`;
                if (Number(it.deposit) > 0 || Number(it.rent) > 0) {
                    priceTxt += ` · 기보증금 ${baFormatManwon(it.deposit)} / 월세 ${baFormatManwon(it.rent)}`;
                }
            } else {
                priceTxt = `보증금 ${baFormatManwon(it.deposit)} / 월세 ${baFormatManwon(it.rent)}`;
            }
            const rawArea = String(it.area || '').trim();
            const isPlaceholderArea = !rawArea || /아래\s*기재|별도\s*기재/.test(rawArea);
            const fmtSqm = (val) => {
                const s = String(val || '').trim();
                if (!s) return '';
                if (/㎡|m²|평/i.test(s)) return s;
                const num = Number(s.replace(/,/g, ''));
                return Number.isFinite(num) && num > 0 ? `${num.toLocaleString()}㎡` : s;
            };
            const spec = it.buildingSpec || {};
            const specAreaParts = (!isSale && (spec.exclusiveArea || spec.supplyArea))
                ? [
                    spec.exclusiveArea ? `전용 ${fmtSqm(spec.exclusiveArea)}` : '',
                    spec.supplyArea ? `공급 ${fmtSqm(spec.supplyArea)}` : ''
                ].filter(Boolean)
                : [
                    spec.exclusiveArea ? `전용 ${fmtSqm(spec.exclusiveArea)}` : '',
                    spec.landArea ? `대지 ${fmtSqm(spec.landArea)}` : '',
                    spec.grossFloorArea ? `연면적 ${fmtSqm(spec.grossFloorArea)}` : ''
                ].filter(Boolean);
            const areaTxt = isPlaceholderArea ? specAreaParts.join(' · ') : rawArea;
            return `${idx + 1}) ${it.title || it.address || '추천 매물'} (${areaTxt ? areaTxt + ' · ' : ''}${priceTxt})`;
        }).join('\n');

        const vCnt = Number(b.viewCount) || 0;
        const picks = Array.isArray(b.customerPicks) ? b.customerPicks : [];
        const latestPick = picks.length > 0 ? picks[0] : null;
        _replyState.customerName = b.customerName || '';
        _replyState.customerPhone = b.customerPhone || '';
        _replyState.briefingTitle = b.title || '';
        _replyState.briefingUrl = `${window.location.origin}/briefing?id=${encodeURIComponent(b.id)}`;
        _replyState.briefingViewed = vCnt > 0;
        _replyState.propertySummary = propSummary;
        _replyState.conditionSummary = b.title || '';
        _replyState.extraNote = latestPick
            ? `선택하신 [매물 ${latestPick.propNo || ''}] (${latestPick.pickType || ''}${latestPick.customerMemo ? ' / ' + latestPick.customerMemo : ''}) 기준으로 임대인 협의와 방문 일정 먼저 맞춰보겠습니다.`
            : '';
        _replyState.scenario = vCnt > 0 ? 'followup' : 'briefing_send';

        const bfSel = document.getElementById('ba-reply-briefing-select');
        if (bfSel) bfSel.value = String(b.id);

        pushReplyStateToInputs();
        renderReplyScenarioPills();
        baRebuildReplyText();
    };

    window.baLoadLeadIntoReply = function (leadId) {
        if (!leadId) return;
        const leads = typeof window.getAdminLeadsList === 'function' ? window.getAdminLeadsList() : [];
        const l = leads.find(x => String(x.id) === String(leadId));
        if (!l) return;

        const condParts = [l.location, l.category, l.pyeong, l.floor, l.budget].filter(v => v && v !== '-');
        _replyState.customerName = l.name || '';
        _replyState.customerPhone = l.phone || '';
        _replyState.briefingTitle = '';
        _replyState.briefingUrl = '';
        _replyState.conditionSummary = condParts.join(' · ');
        _replyState.propertySummary = l.location && l.location !== '-' ? `• 문의 내용: ${condParts.join(' / ')}` : '';
        _replyState.extraNote = l.notes || l.memo || '';
        _replyState.scenario = 'first_reply';

        const leadSel = document.getElementById('ba-reply-lead-select');
        if (leadSel) leadSel.value = String(l.id);

        pushReplyStateToInputs();
        renderReplyScenarioPills();
        baRebuildReplyText();
    };

    window.baAppendPostIntoReply = async function (postId) {
        if (!postId || typeof window.getBrokerSuitePosts !== 'function') return;
        const posts = await window.getBrokerSuitePosts(false);
        const m = (posts || []).find(x => String(x.id) === String(postId));
        if (!m) return;
        const pStr = m.isSale ? `매매 ${baFormatManwon(m.salePrice)}` : `보증금 ${baFormatManwon(m.deposit)} / 월세 ${baFormatManwon(m.rent)}`;
        const line = `• ${m.address || m.title} (NO.${m.propNo} · ${m.primaryPyeong ? m.primaryPyeong + '평 · ' : ''}${pStr})`;
        _replyState.propertySummary = _replyState.propertySummary ? `${_replyState.propertySummary}\n${line}` : line;
        pushReplyStateToInputs();
        baRebuildReplyText();
    };

    window.openSmartReplyGenerator = async function (ctx = {}) {
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.initBrokerSuiteTab === 'function') await window.initBrokerSuiteTab();
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('reply');

        await refreshKakaoReplyDataSources();

        if (ctx.briefingId) {
            window.baLoadBriefingIntoReply(ctx.briefingId);
        } else if (ctx.leadId) {
            window.baLoadLeadIntoReply(ctx.leadId);
        } else {
            _replyState = {
                ..._replyState,
                scenario: ctx.scenario || _replyState.scenario,
                customerName: ctx.customerName != null ? ctx.customerName : _replyState.customerName,
                customerPhone: ctx.customerPhone != null ? ctx.customerPhone : _replyState.customerPhone,
                briefingTitle: ctx.briefingTitle || '',
                briefingUrl: ctx.briefingUrl || '',
                briefingViewed: Boolean(ctx.briefingViewed),
                conditionSummary: ctx.conditionSummary || '',
                propertySummary: ctx.propertySummary || '',
                extraNote: ctx.extraNote || ''
            };
            pushReplyStateToInputs();
            renderReplyScenarioPills();
            baRebuildReplyText();
        }

        const pane = document.getElementById('bs-subview-reply');
        if (pane) pane.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
})();
