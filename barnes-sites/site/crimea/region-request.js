(function () {
  'use strict';
  const form = document.querySelector('#region-lead-form');
  if (!form) return;
  const fields = form.elements;
  const submit = form.querySelector('button[type="submit"]');
  const preview = document.querySelector('#request-preview');
  const formQuery = new URLSearchParams(location.search);
  const attribution = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid'];
  function copyAttribution() {
    attribution.forEach(key => { if (formQuery.has(key)) fields[key].value = formQuery.get(key).slice(0,255); });
  }
  copyAttribution();
  function selectProject(slug,source) {
    const select = fields.selected_project_id;
    if (slug && [...select.options].some(option => option.value === slug)) select.value = slug;
    updateProjectTitle();
    if (source) {
      fields.cta_id.value = `${source}_${slug || 'general'}`.slice(0,128);
      fields.cta_section.value = source;
    }
  }
  function updateProjectTitle() {
    const select = fields.selected_project_id;
    const name = select.value ? select.selectedOptions[0].textContent.trim() : '';
    fields.cta_text.value = name ? `Получить консультацию — ${name}`.slice(0,128) : 'Получить консультацию';
  }
  fields.selected_project_id.addEventListener('change', updateProjectTitle);
  updateProjectTitle();
  if (formQuery.has('project')) selectProject(formQuery.get('project'), 'project-detail');
  if (fields.selected_project_id.value && formQuery.get('intent')) fields.cta_text.value = formQuery.get('intent').trim().slice(0,128);
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-lead-source]');
    if (link) selectProject(link.dataset.leadProject,link.dataset.leadSource);
    const detail = event.target.closest('a.card-link, a.card-detail-button, #map-link, a.ba-visit');
    if (detail) {
      const target = new URL(detail.href,location.href);
      attribution.forEach(key => { if (formQuery.has(key)) target.searchParams.set(key,formQuery.get(key)); });
      detail.href = target.href;
    }
  });
  const config = window.LeadzaslonConfig;
  const live = location.protocol === 'https:' && config?.enabled === true && config.bindings?.some(binding => binding.enabled === true && binding.hostname === location.hostname && Number.isSafeInteger(binding.metrika_counter_id) && binding.metrika_counter_id > 0);
  if (live) {
    preview.hidden = true;
    submit.disabled = false;
    try {
      const controller = window.LeadzaslonForms.install(config);
      if (!controller.active) throw new Error('BINDING_UNAVAILABLE');
    } catch (error) {
      submit.disabled = true;
      preview.hidden = false;
      preview.textContent = 'Отправка временно недоступна. Свяжитесь с экспертом по телефону или в мессенджере.';
    }
  } else {
    submit.disabled = false;
    form.addEventListener('submit', event => {
      event.preventDefault();
      preview.hidden = false;
      preview.textContent = 'Это предпросмотр. Заявка не отправлена. После подключения домена она будет передаваться через Leadzaslon.';
    });
  }
})();
