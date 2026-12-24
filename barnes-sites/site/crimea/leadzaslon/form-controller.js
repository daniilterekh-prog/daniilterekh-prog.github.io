/* One guarded DOM lifecycle per page. No automatic activation from draft profiles. */
(function () {
  'use strict';
  if (window.LeadzaslonForms) return;
  var installed, loadingProvider;
  var contextKeys = ['goal','selected_project_id','scenario','format','selected_format','budget','district'];
  var extraKeys = ['cta_id','cta_text','cta_section','utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid'];
  function error(code) { var e = new Error(code); e.code = code; return e; }
  function provider() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!loadingProvider) loadingProvider = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      var timer = setTimeout(failed, 12000);
      function failed() { clearTimeout(timer); script.remove(); reject(error('CHALLENGE_UNAVAILABLE')); }
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; script.async = true;
      script.onload = function () { clearTimeout(timer); if (window.turnstile) resolve(window.turnstile); else failed(); };
      script.onerror = failed; document.head.appendChild(script);
    }).catch(function (e) { loadingProvider = undefined; throw e; });
    return loadingProvider;
  }
  var loadingSmart;
  function smartProvider() {
    if(window.smartCaptcha) return Promise.resolve(window.smartCaptcha);
    if(!loadingSmart) loadingSmart=new Promise(function(resolve,reject){
      var script=document.createElement('script');
      var key='barnSmartReady'+crypto.randomUUID().replaceAll('-','');
      var timer=setTimeout(failed,12000);
      function cleanup(){clearTimeout(timer);delete window[key];}
      function failed(){cleanup();script.remove();reject(error('CHALLENGE_UNAVAILABLE'));}
      window[key]=function(){if(!window.smartCaptcha)return failed();cleanup();resolve(window.smartCaptcha);};
      script.onerror=failed;
      script.src='https://smartcaptcha.cloud.yandex.ru/captcha.js?render=onload&onload='+key;
      document.head.appendChild(script);
    }).catch(function(e){loadingSmart=undefined;throw e;});
    return loadingSmart;
  }
  function install(config) {
    if (installed) return installed;
    if (!config || config.enabled !== true) return Object.freeze({active:false,destroy:function(){}});
    config = JSON.parse(JSON.stringify(config));
    var site = config.sites.find(function (s) { return s.enabled === true && s.proposed_aliases.includes(location.hostname); });
    if (!site) return Object.freeze({active:false,destroy:function(){}});
    var locale = document.documentElement.lang === 'en' ? 'en' : 'ru';
    var states = new Map(), mounts = new WeakMap(), stopped = false;
    var labels = locale === 'en' ? {
      received:'Request received.',busy:'Sending…',proof:'Complete the check, then submit again.',
      consent:'Please confirm your consent.',invalid:'Please check the required fields.',
      retry:'The submission could not be confirmed. Retry with the same details.',
      changed:'A submission is still unresolved. Restore the previous details before retrying.',
      unavailable:'The check is unavailable. Please try again.',refresh:'Retry the check',next:'Send another request',
      consentText:'I consent to the processing of my personal data for this enquiry.'
    } : {
      received:'Заявка принята.',busy:'Отправляем…',proof:'Пройдите проверку и повторите отправку.',
      consent:'Подтвердите согласие на обработку данных.',invalid:'Проверьте обязательные поля.',
      retry:'Не удалось подтвердить отправку. Повторите её с прежними данными.',
      changed:'Есть незавершённая отправка. Восстановите прежние данные перед повтором.',
      unavailable:'Проверка недоступна. Попробуйте ещё раз.',refresh:'Повторить проверку',next:'Отправить другой запрос',
      consentText:'Даю согласие на обработку персональных данных для этого обращения.'
    };
    function message(s, text, status) {
      if (!s.form) return;
      s.status.textContent = text; s.status.setAttribute('aria-live', status === 'blocked' ? 'assertive' : 'polite');
      s.form.setAttribute('data-af-state', status);
    }
    function binding(rule) {
      var list = config.bindings.filter(function (b) { return b.enabled === true && b.hostname === location.hostname && b.locale === locale && b.role === rule.role; });
      return list.length === 1 ? list[0] : null;
    }
    function locate(form) {
      if (!form || form.tagName !== 'FORM' || form.hasAttribute('data-af-conversion')) return null;
      var rules = site.forms.filter(function (r) { return form.matches(r.selector); });
      if (!rules.length) return null;
      var valid = rules.filter(function (r) { return r.required_field_names.every(function (name) { return form.elements.namedItem(name); }); });
      if (valid.length !== 1 || !binding(valid[0])) return {invalid:true};
      return {rule:valid[0],binding:binding(valid[0])};
    }
    function sender(s) {
      if (!s.sender) {
        if (!window.LeadzaslonGateway || !window.LeadzaslonConversion) throw error('CLIENT_UNAVAILABLE');
        var nativeEmit = window.LeadzaslonConversion.create(s.binding.conversion_form_id);
        s.sender = window.LeadzaslonGateway.create(s.binding,{emitConversion:function(id,data){return nativeEmit(data);}});
      }
      return s.sender;
    }
    function removeWidget(s) {
      s.generation++;
      var smart = s.challenge && s.challenge.provider === 'smartcaptcha';
      s.token = ''; s.challenge = null;
      if (smart && s.widget !== undefined && window.smartCaptcha) {
        try { window.smartCaptcha.destroy(s.widget); } catch (_) {}
      }
      if (!smart && s.widget !== undefined && window.turnstile) { try { window.turnstile.remove(s.widget); } catch (_) {} }
      s.widget = undefined; if (s.host) s.host.replaceChildren();
    }
    function prepare(s) {
      if (s.complete || !s.form) return Promise.resolve();
      if (s.widget !== undefined) return Promise.resolve();
      var generation = s.generation;
      if (s.preparing && s.prepareGeneration === generation) return s.preparing;
      s.prepareGeneration = generation;
      var job = (async function () {
        var challenge = await sender(s).prepare();
        if (!challenge) throw error('CHALLENGE_UNAVAILABLE');
        var smart = challenge.provider === 'smartcaptcha';
        var api = await (smart ? smartProvider() : provider());
        if (stopped || !s.form || generation !== s.generation) return;
        s.challenge = challenge;
        if (smart) {
        function clear(status) {
          if(generation!==s.generation)return;
          s.token='';
          if(!s.busy)message(s,status==='blocked'?labels.unavailable:labels.proof,status);
        }
        s.widget=api.render(s.host,{sitekey:challenge.sitekey,hl:locale,callback:function(token){
          if(generation===s.generation)s.token=token;
        }});
        api.subscribe(s.widget,'token-expired',function(){clear('needs-proof');});
        ['network-error','javascript-error'].forEach(function(event){
          api.subscribe(s.widget,event,function(){clear('blocked');});
        });
          return;
        }
        s.widget = api.render(s.host,{sitekey:challenge.sitekey,action:challenge.action,cData:challenge.cdata,
          size:'compact',appearance:'interaction-only',language:locale,'response-field':false,
          retry:'never','refresh-expired':'manual','refresh-timeout':'manual','feedback-enabled':false,
          callback:function(token){if(generation===s.generation)s.token=token;},
          'expired-callback':function(){if(generation===s.generation){s.token='';if(!s.busy)message(s,labels.proof,'needs-proof');}},
          'error-callback':function(){if(generation===s.generation){s.token='';if(!s.busy)message(s,labels.unavailable,'blocked');}},
          'timeout-callback':function(){if(generation===s.generation){s.token='';if(!s.busy)message(s,labels.proof,'needs-proof');}}
        });
      })().finally(function(){if(s.preparing===job)s.preparing=null;});
      s.preparing = job; return job;
    }
    function tracker(s) {
      if (s.tracker) s.tracker.destroy();
      s.tracker = window.AntiFraud && window.AntiFraud.trackForm ? window.AntiFraud.trackForm(s.form) : null;
    }
    function setValue(field, value) {
      if (!field || !['INPUT','SELECT','TEXTAREA'].includes(field.tagName)) return;
      var proto = field.tagName === 'SELECT' ? HTMLSelectElement.prototype : field.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      var setter = Object.getOwnPropertyDescriptor(proto,'value').set; setter.call(field,value);
      field.dispatchEvent(new Event(field.tagName==='SELECT'?'change':'input',{bubbles:true}));
    }
    function restore(s) {
      if (!s.form || !s.snapshot) return;
      [s.binding.name_field,s.binding.contact_field].concat(contextKeys).forEach(function(key){
        if (s.snapshot.has(key)) setValue(s.form.elements.namedItem(key),s.snapshot.get(key));
      });
    }
    function mount(form, found) {
      var s = states.get(found.binding.site_key);
      if (!s) { s={binding:found.binding,rule:found.rule,generation:0,token:'',unresolved:false,complete:false,busy:false};states.set(found.binding.site_key,s); }
      if (s.form === form) return s;
      if (s.form && s.form.isConnected) throw error('FORM_AMBIGUOUS');
      if (s.tracker) s.tracker.destroy(); removeWidget(s);
      s.form=form; s.generation++; mounts.set(form,s);
      form.method='post';form.action=site.guard_path||'/api/barnes-lead.php';
      var button=form.querySelector('button[type="submit"],input[type="submit"]');
      var ui=document.createElement('div');ui.setAttribute('data-leadzaslon-ui','true');ui.style.gridColumn='1 / -1';
      // Legacy context collectors inspect the first button. Keep service controls
      // after the original submit, while the challenge stays before it.
      var controls=document.createElement('div');controls.setAttribute('data-leadzaslon-controls','true');controls.style.gridColumn='1 / -1';
      var consent=form.querySelector(s.rule.consent_selector);
      if (!consent && s.rule.needs_explicit_consent_control) {
        var label=document.createElement('label');consent=document.createElement('input');consent.type='checkbox';consent.required=true;consent.setAttribute('data-leadzaslon-consent','true');
        label.style.cssText='display:flex;align-items:flex-start;gap:8px;line-height:1.4';
        ['width','min-width','max-width','height','min-height','max-height'].forEach(function(key){consent.style.setProperty(key,'18px','important');});
        consent.style.setProperty('padding','0','important');consent.style.setProperty('margin','2px 0 0','important');consent.style.setProperty('appearance','auto','important');consent.style.setProperty('flex','0 0 18px','important');
        label.append(consent,document.createTextNode(' '+labels.consentText));ui.appendChild(label);
      }
      s.consent=consent;
      if (!form.elements.namedItem('website')) {
        var trap=document.createElement('label');trap.setAttribute('aria-hidden','true');trap.style.cssText='position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden';
        trap.textContent='Website';var input=document.createElement('input');input.name='website';input.type='text';input.tabIndex=-1;input.autocomplete='off';trap.appendChild(input);ui.appendChild(trap);
      }
      s.host=document.createElement('div');s.host.setAttribute('data-af-challenge','true');ui.appendChild(s.host);
      var refresh=document.createElement('button');refresh.type='button';refresh.textContent=labels.refresh;refresh.addEventListener('click',function(){if(s.busy||s.complete)return;removeWidget(s);prepare(s).catch(function(){message(s,labels.unavailable,'blocked');});});controls.appendChild(refresh);
      s.status=document.createElement('div');s.status.setAttribute('role','status');s.status.setAttribute('aria-live','polite');ui.appendChild(s.status);
      s.next=document.createElement('button');s.next.type='button';s.next.textContent=labels.next;s.next.hidden=true;
      s.next.addEventListener('click',function(){
        if (!s.complete||s.busy) return;
        if(s.sender)s.sender.destroy();s.sender=null;s.complete=false;s.snapshot=null;s.unresolved=false;removeWidget(s);
        s.disabled.forEach(function(x){x[0].disabled=x[1];});s.next.hidden=true;
        [s.binding.name_field,s.binding.contact_field].forEach(function(key){setValue(form.elements.namedItem(key),'');});
        if(s.consent)s.consent.checked=false;tracker(s);message(s,'','ready');form.elements.namedItem(s.binding.name_field)?.focus();
      });controls.appendChild(s.next);
      form.insertBefore(ui,button||null);form.appendChild(controls);s.ui=ui;s.controls=controls;s.disabled=Array.from(form.elements).filter(function(x){return x!==s.next;}).map(function(x){return[x,x.disabled];});
      tracker(s);if(s.unresolved)restore(s);
      if(s.busy||s.complete)s.disabled.forEach(function(x){x[0].disabled=true;});
      s.next.hidden=!s.complete;message(s,s.complete?labels.received:s.unresolved?labels.retry:'',s.complete?'received':s.unresolved?'pending':'ready');
      return s;
    }
    function detach(s) { if(s.tracker)s.tracker.destroy();s.tracker=null;removeWidget(s);s.form=null;s.generation++; }
    function scan() {
      if(stopped)return;
      states.forEach(function(s){if(s.form&&!s.form.isConnected)detach(s);});
      document.querySelectorAll('form').forEach(function(form){var found=locate(form);if(found&&!found.invalid){try{mount(form,found);}catch(_){form.setAttribute('data-af-state','blocked');}}});
    }
    function capture(s) {
      var raw=new FormData(s.form);
      if(window.BarnesLeadContext)raw=window.BarnesLeadContext.enrich(raw);
      if(!raw||typeof raw.get!=='function')throw error('INVALID_REQUEST');
      var data=new URLSearchParams();
      [s.binding.name_field,s.binding.contact_field].concat(contextKeys,extraKeys).forEach(function(key){var value=raw.get(key);if(value!==null&&value!==undefined){if(typeof value!=='string')throw error('INVALID_REQUEST');data.set(key,value.trim());}});
      data.set('website',raw.get('website')?'filled':'');return data;
    }
    async function onSubmit(event) {
      var form=event.target,found=locate(form);if(!found)return;
      event.preventDefault();event.stopImmediatePropagation();
      if(found.invalid){form.setAttribute('data-af-state','blocked');return;}
      var s;try{s=mount(form,found);}catch(_){form.setAttribute('data-af-state','blocked');return;}
      if(s.busy||s.complete)return;
      if(!s.consent||!s.consent.checked){message(s,labels.consent,'blocked');s.consent?.focus();return;}
      if(!form.reportValidity()){message(s,labels.invalid,'blocked');return;}
      var data;
      try {data=capture(s);}catch(_){message(s,labels.invalid,'blocked');return;}
      if(s.unresolved&&[s.binding.name_field,s.binding.contact_field].concat(contextKeys).some(function(key){return(data.get(key)||'')!==(s.snapshot.get(key)||'');})) {message(s,labels.changed,'blocked');return;}
      s.busy=true;form.setAttribute('aria-busy','true');s.disabled.forEach(function(x){x[0].disabled=true;});message(s,labels.busy,'pending');
      try {
        sender(s);
        if(!s.unresolved){await prepare(s);if(!s.token)throw error('CHALLENGE_REQUIRED');s.snapshot=data;}
        s.unresolved=true;
        var result=await s.sender.submit(s.snapshot,{consent:true,signals:s.tracker?s.tracker.snapshot(true):{},challengeToken:s.token||undefined});
        s.unresolved=false;s.complete=true;
        try{await s.sender.convert();if(s.form)s.form.setAttribute('data-af-conversion-state','resolved');}
        catch(_){if(s.form)s.form.setAttribute('data-af-conversion-state','unavailable');}
        message(s,labels.received,'received');removeWidget(s);
      } catch(e) {
        if(['PHONE_INVALID','INVALID_REQUEST','BODY_TOO_LARGE','NONCE_EXPIRED','NONCE_USED','NONCE_INVALID'].includes(e.code)){s.unresolved=false;s.snapshot=null;}
        if(['NONCE_EXPIRED','NONCE_USED','NONCE_INVALID','CHALLENGE_INVALID'].includes(e.code))removeWidget(s);
        var proof=['CHALLENGE_REQUIRED','CHALLENGE_INVALID'].includes(e.code);
        message(s,proof?labels.proof:e.code==='UNRESOLVED_SUBMISSION'?labels.changed:s.unresolved?labels.retry:labels.unavailable,proof?'needs-proof':'blocked');
        if(proof){s.unresolved=false;s.snapshot=null;}
        if(proof)prepare(s).catch(function(){});
      } finally {
        s.busy=false;if(s.form){s.form.removeAttribute('aria-busy');if(!s.complete)s.disabled.forEach(function(x){x[0].disabled=x[1];});else{s.next.hidden=false;s.next.disabled=false;}}
      }
    }
    function onInteract(event) {
      var form=event.target.closest&&event.target.closest('form'),found=locate(form);if(!found||found.invalid)return;
      try{var s=mount(form,found);if(!s.complete)prepare(s).catch(function(){if(!s.busy)message(s,labels.unavailable,'blocked');});}catch(_){}
    }
    document.addEventListener('submit',onSubmit,true);document.addEventListener('focusin',onInteract,true);document.addEventListener('pointerdown',onInteract,true);
    var observer=new MutationObserver(scan);observer.observe(document.body,{childList:true,subtree:true});scan();
    installed=Object.freeze({active:true,destroy:function(){
      if(Array.from(states.values()).some(function(s){return s.busy||s.unresolved;}))throw error('UNRESOLVED_SUBMISSION');
      stopped=true;observer.disconnect();document.removeEventListener('submit',onSubmit,true);document.removeEventListener('focusin',onInteract,true);document.removeEventListener('pointerdown',onInteract,true);
      states.forEach(function(s){if(s.sender)s.sender.destroy();if(s.tracker)s.tracker.destroy();removeWidget(s);if(s.form){s.disabled.forEach(function(x){x[0].disabled=x[1];});s.form.removeAttribute('data-af-state');s.form.removeAttribute('aria-busy');s.ui.remove();s.controls.remove();}});states.clear();installed=null;
    }});return installed;
  }
  window.LeadzaslonForms=Object.freeze({install:install});
})();
