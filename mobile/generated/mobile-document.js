export const mobileStorageKey = 'little-pause-garden-v1';
export function createMobileDocument(html, stored = null) {
  // The bridge runs in the document itself before the garden script, including on Android.
  // Escaping '<' prevents saved intentions/nicknames from terminating a script element.
  const initial = JSON.stringify(stored).replaceAll('<','\\u003c');
  const bridge = `<script>(() => {
    let value = ${initial};
    const storage = {
      getItem(key) { return key === '${mobileStorageKey}' ? value : null; },
      setItem(key, next) {
        if (key !== '${mobileStorageKey}') return;
        value = String(next);
        window.ReactNativeWebView.postMessage(JSON.stringify({type:'save',key,value}));
      },
      removeItem(key) { if(key === '${mobileStorageKey}') { value=null;window.ReactNativeWebView.postMessage(JSON.stringify({type:'save',key,value:null}));} }
    };
    Object.defineProperty(window, 'localStorage', {value:storage,configurable:true});
  })();<\/script>`;
  return html.replace('</head>', bridge + '</head>');
}
