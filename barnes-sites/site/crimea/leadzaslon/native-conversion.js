/* Local native form event only. Call from the gateway's validated conversion grant. */
(function () {
  'use strict';
  if (window.LeadzaslonConversion) return;
  var guarded = new WeakSet();
  var names = ['name', 'contact', 'goal', 'lead_id'];
  function fail(reason) { var e = new Error('CONVERSION_FORM_INVALID'); e.code = e.message; e.reason = reason || 'invalid-form'; throw e; }
  function create(id) {
    if (typeof id !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(id)) fail();
    if (document.querySelectorAll('#' + id).length > 1) fail();
    var form = document.getElementById(id);
    if (form && (form.tagName !== 'FORM' || form.getAttribute('data-af-conversion') !== 'true')) fail();
    if (!form) {
      form = document.createElement('form'); form.id = id; form.hidden = true;
      form.setAttribute('data-af-conversion', 'true'); form.setAttribute('aria-hidden', 'true');
      form.method = 'post'; form.action = '#';
      names.forEach(function (name) { var field = document.createElement('input'); field.name = name; field.type = 'text'; form.appendChild(field); });
      var button = document.createElement('button'); button.type = 'submit'; button.textContent = 'Filtered enquiry'; form.appendChild(button);
      document.body.appendChild(form);
    }
    form.hidden = true; form.setAttribute('aria-hidden', 'true');
    form.style.setProperty('display', 'none', 'important');
    names.forEach(function (name) {
      if (form.querySelectorAll('input[name="' + name + '"]').length !== 1) fail();
      var field = form.elements.namedItem(name);
      if (field.type !== 'text' || field.required || field.disabled) fail();
    });
    var submit = form.querySelector('button[type="submit"]');
    if (!submit || typeof form.requestSubmit !== 'function') fail();
    if (!guarded.has(form)) {
      form.addEventListener('submit', function (event) { event.preventDefault(); }); guarded.add(form);
    }
    return function (data) {
      if (!form.isConnected) fail('disconnected');
      if (!data || typeof data.name !== 'string' || data.name.length > 128 ||
          typeof data.contact !== 'string' || !data.contact || data.contact.length > 80 ||
          typeof data.goal !== 'string' || data.goal.length > 128 ||
          typeof data.lead_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.lead_id)) fail('invalid-conversion-payload');
      try {
        names.forEach(function (name) { form.elements.namedItem(name).value = data[name]; });
        form.requestSubmit(submit);
      } finally {
        form.querySelectorAll('input,textarea').forEach(function (field) { field.value = ''; });
      }
    };
  }
  window.LeadzaslonConversion = Object.freeze({create: create});
})();
