// 개발용 DOM 조사 스크립트. frame.pingpong.ai의 대화 iframe(index.html) 안에서 실행된다.
// 단축키 대신 자동으로 저장한다(Windows의 Alt+Shift는 입력 언어 전환이라 쓰지 않는다).
// - "auto": 로드 8초 뒤 1회
// - "portal": 바텀시트·모달(#portal-container)이 열리거나 바뀌면 1.5초 뒤(최대 15회)
// - "stream": 답변 로딩(message-loading)이 나타나면 그때부터 40초 동안 DOM 변화를 기록한 뒤
// - "chat": 메시지 목록이 바뀌고 3초 동안 조용하면(최대 10회) — 추천 답변·강조 서식 확인용
(() => {
  if (!location.pathname.endsWith("/index.html")) return; // warm.html 등 제외

  const messages = [];
  window.addEventListener("message", (e) => {
    let data;
    try { data = JSON.stringify(e.data).slice(0, 4000); } catch { data = String(e.data).slice(0, 500); }
    messages.push({ t: Date.now(), origin: e.origin, data });
  });

  const counts = {};
  function snapshot(label, extra = {}, limit = 99) {
    counts[label] = (counts[label] || 0) + 1;
    if (counts[label] > limit) return;
    const payload = {
      label,
      href: location.href,
      time: new Date().toISOString(),
      viewport: [innerWidth, innerHeight],
      html: compactHtml(),
      postMessages: messages.slice(-50),
      ...extra,
    };
    chrome.runtime.sendMessage({ type: "zeta-probe-snapshot", payload });
    console.log("[zeta-probe] snapshot sent:", label, payload.html.length);
  }

  // 다운로드 data URL 크기 한도(약 2MB)를 넘지 않게 script·style·svg 내용과 긴 속성을 줄인다.
  function compactHtml() {
    const root = document.documentElement.cloneNode(true);
    root.querySelectorAll("head").forEach((n) => (n.innerHTML = ""));
    root.querySelectorAll("script, style, noscript").forEach((n) => (n.textContent = ""));
    root.querySelectorAll("svg").forEach((n) => (n.innerHTML = ""));
    root.querySelectorAll("*").forEach((el) => {
      for (const a of [...el.attributes]) {
        if (a.value.length > 300) el.setAttribute(a.name, a.value.slice(0, 300) + "…");
      }
    });
    return root.outerHTML;
  }

  function describe(el) {
    const attrs = [...el.attributes].map((a) => `${a.name}=${a.value.slice(0, 60)}`).join(" ");
    return `<${el.tagName.toLowerCase()} ${attrs}> ${(el.textContent || "").slice(0, 60)}`;
  }

  function debounce(fn, ms) {
    let t;
    return () => { clearTimeout(t); t = setTimeout(fn, ms); };
  }

  let streaming = false;
  function recordStream() {
    if (streaming) return;
    streaming = true;
    const changes = [];
    const started = Date.now();
    const obs = new MutationObserver((list) => {
      for (const m of list) {
        if (changes.length > 4000) break;
        const target = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        changes.push({
          dt: Date.now() - started,
          type: m.type,
          attr: m.attributeName || undefined,
          target: target ? describe(target).slice(0, 200) : null,
          added: [...m.addedNodes].slice(0, 3).map((n) => (n.nodeType === 1 ? describe(n).slice(0, 200) : "#text:" + n.textContent.slice(0, 80))),
          removed: m.removedNodes.length || undefined,
          text: m.type === "characterData" ? m.target.textContent.slice(0, 120) : undefined,
        });
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "data-testid", "data-paused", "disabled", "aria-busy"] });
    console.log("[zeta-probe] stream recording 40s");
    setTimeout(() => { obs.disconnect(); snapshot("stream", { changes }); streaming = false; }, 40000);
  }

  // 전송 버튼 클릭이나 입력창 Enter로 보내면 스트리밍 기록을 시작한다(로딩 감지가 빗나가도 잡히게).
  document.addEventListener("click", (e) => {
    if (e.target.closest?.('[data-testid="chat-send-button"], [aria-label="Regenerate answers"]')) recordStream();
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && e.target.matches?.('textarea[name="message"]')) recordStream();
  }, true);

  window.addEventListener("load", () => {
    setTimeout(() => snapshot("auto"), 8000);

    const portalSnap = debounce(() => snapshot("portal", {}, 15), 1500);
    const chatSnap = debounce(() => snapshot("chat", {}, 10), 3000);
    const dialogSnap = debounce(() => snapshot("dialog", {}, 15), 1500);

    new MutationObserver((list) => {
      for (const m of list) {
        const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (!el) continue;
        if (el.closest("#portal-container")) portalSnap();
        // 포털 밖에 열리는 화면(플롯 프로필·캐릭터 상세 등)도 잡는다.
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && (n.matches?.('[role="dialog"], [aria-modal="true"]') || n.querySelector?.('[role="dialog"], [aria-modal="true"]'))) dialogSnap();
        }
        if (m.addedNodes.length && !el.closest('[role="log"]') && !el.closest('[data-testid="chat-bottom-dock"]') && !el.closest("#portal-container")) dialogSnap();
        if (el.closest('[role="log"]') || el.closest('[data-testid="chat-bottom-dock"]')) chatSnap();
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && (n.matches?.('[data-testid="message-loading"]') || n.querySelector?.('[data-testid="message-loading"]'))) {
            if (!n.closest?.('[data-paused="true"]') && n.getAttribute?.("data-paused") !== "true") recordStream();
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
})();
