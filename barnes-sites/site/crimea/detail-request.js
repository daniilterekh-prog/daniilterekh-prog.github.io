(function () {
  'use strict';
  const request = document.getElementById('project-request-link');
  const back = document.getElementById('project-back-link');
  const frame = document.querySelector('iframe.frame');
  if (!request) return;
  const query = new URLSearchParams(location.search);
  const keys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid'];
  [request,back].filter(Boolean).forEach(link => {
    const url = new URL(link.href,location.href);
    keys.forEach(key => { if (query.has(key)) url.searchParams.set(key,query.get(key)); });
    link.href = url.href;
  });
  window.addEventListener('message', event => {
    if (!frame || event.source !== frame.contentWindow || event.data?.type !== 'barn-project-request') return;
    if (location.protocol === 'file:' ? event.origin !== 'null' : event.origin !== location.origin) return;
    const target = new URL(request.href,location.href);
    if (typeof event.data.intent === 'string') target.searchParams.set('intent',event.data.intent.trim().slice(0,128));
    location.assign(target.href);
  });
})();
