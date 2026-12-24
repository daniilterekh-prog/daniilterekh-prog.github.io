/* Shared transport only. DOM interception, widgets and publication are separate gates. */
(function () {
  'use strict';
  if (window.LeadzaslonGateway) return;
  var idPattern = /^[A-Za-z0-9_-]{1,128}$/;
  var catalog = ['selected_project_id', 'scenario', 'format', 'selected_format', 'budget', 'district'];
  function error(code) { var value = new Error(code); value.code = code; return value; }
  function read(data, key) {
    var value = data && typeof data.get === 'function' ? data.get(key) : data && data[key];
    if (value === undefined || value === null) return '';
    if (typeof value !== 'string') throw error('INVALID_REQUEST');
    return value.trim();
  }
  function create(source, options) {
    var binding = Object.freeze(Object.assign({}, source));
    var sdk = window.AntiFraud;
    var emit = options && options.emitConversion;
    var validNames = ['site_key', 'form_id', 'conversion_form_id', 'name_field', 'contact_field']
      .every(function (key) { return typeof binding[key] === 'string' && idPattern.test(binding[key]); });
    if (binding.enabled !== true || binding.hostname !== location.hostname ||
        !['ru', 'en'].includes(binding.locale) || !validNames ||
        !Number.isSafeInteger(binding.metrika_counter_id) || binding.metrika_counter_id <= 0 ||
        typeof emit !== 'function') throw error('CONFIGURATION_INVALID');
    if (!sdk || typeof sdk.createClient !== 'function' || typeof sdk.readAttribution !== 'function') {
      throw error('CLIENT_UNAVAILABLE');
    }
    var client = sdk.createClient({siteKey: binding.site_key, apiBaseUrl: 'https://leadzaslon.ru',
      metrikaCounterId: binding.metrika_counter_id, timeoutMs: 15000});
    var accepted, acceptedInput, converting, converted = false, disposed = false;
    function alive() { if (disposed) throw error('CLIENT_DESTROYED'); }
    return Object.freeze({
      prepare: function () { alive(); return client.prepare(); },
      submit: async function (data, settings) {
        alive();
        settings = settings || {};
        if (settings.consent !== true) throw error('CONSENT_REQUIRED');
        var contact = read(data, binding.contact_field);
        var page = new URL(location.href); page.search = ''; page.hash = '';
        var landing = {locale: binding.locale, page_url: page.href, form_id: binding.form_id};
        ['goal', 'cta_id', 'cta_text', 'cta_section'].concat(catalog).forEach(function (key) {
          var value = read(data, key);
          if (value) landing[key] = value;
        });
        var attribution = new URL(location.href);
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'yclid'].forEach(function (key) {
          var value = read(data, key);
          if (value) attribution.searchParams.set(key, value);
        });
        var input = {phone: contact.charAt(0) === '@' ? '' : contact,
          name: read(data, binding.name_field), consent: 'granted', landing: landing,
          attribution: sdk.readAttribution(attribution.href),
          signals: Object.assign({}, settings.signals, {honeypot_filled: Boolean(read(data, 'website'))}),
          challengeToken: settings.challengeToken};
        if (contact.charAt(0) === '@') input.telegram = contact;
        var result = await client.submit(input);
        alive();
        accepted = input.signals.honeypot_filled ? null : result;
        acceptedInput = Object.freeze({name: input.name, contact: input.telegram || input.phone,
          goal: input.landing.goal || ''});
        return result;
      },
      convert: function () {
        alive();
        if (!accepted || !['accepted','pending_delivery','queued_crm','qualified'].includes(accepted.status) || converted) return Promise.resolve(false);
        if (!converting) converting = (async function () {
          var grant = await client.claimConversion();
          alive();
          if (grant.emit !== true) { converted = true; return false; }
          // Consume locally before invoking the renderer: its exception must never duplicate an event.
          converted = true;
          if (grant.form_id !== binding.conversion_form_id) throw error('CONVERSION_FORM_INVALID');
          await emit(grant.form_id, Object.freeze(Object.assign({}, acceptedInput, {lead_id: accepted.lead_id})));
          return true;
        })().finally(function () { converting = undefined; });
        return converting;
      },
      destroy: function () { disposed = true; client.destroy(); accepted = acceptedInput = undefined; }
    });
  }
  window.LeadzaslonGateway = Object.freeze({create: create});
})();
