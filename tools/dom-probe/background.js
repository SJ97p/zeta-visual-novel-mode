// 개발용: probe.js가 보낸 스냅샷을 다운로드 폴더(zeta-probe/)에 JSON으로 저장한다.
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== "zeta-probe-snapshot") return;
  const json = JSON.stringify(msg.payload, null, 1);
  const url = "data:application/json;charset=utf-8," + encodeURIComponent(json);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  chrome.downloads.download({ url, filename: `zeta-probe/${msg.payload.label}-${stamp}.json` });
});
