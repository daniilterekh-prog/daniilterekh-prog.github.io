const mapProjects = [{"slug": "odyssey-residence", "name": "Одиссей Residence", "location": "Евпатория · Крым", "fact": "Бассейн 300 м²", "lat": 45.18536, "lon": 33.316189, "number": "01", "price": "11 817 000 ₽", "priceNote": ""}, {"slug": "beriy-palace", "name": "Beriy Palace", "location": "Евпатория", "fact": "Первая береговая линия", "lat": 45.189693, "lon": 33.424689, "number": "02", "price": "10 707 515 ₽", "priceNote": ""}, {"slug": "sansara-saki", "name": "Сансара", "location": "Саки · Крым", "fact": "250 м пляжа", "lat": 45.104172, "lon": 33.546104, "number": "03", "price": "8 631 000 ₽", "priceNote": "По акции"}, {"slug": "atlas-sudak", "name": "Атлас", "location": "Крым · Судак", "fact": "30 м до пляжа", "lat": 44.838326, "lon": 34.985715, "number": "04", "price": "15 588 000 ₽", "priceNote": ""}, {"slug": "romanov-yalta", "name": "Романов", "location": "Ялта", "fact": "Виды на море и горы", "lat": 44.50115, "lon": 34.18193, "number": "05", "price": "14 780 840 ₽", "priceNote": ""}, {"slug": "kedrovy-nikita", "name": "Кедровый", "location": "Ялта · Отрадное", "fact": "80 м до моря", "lat": 44.505442, "lon": 34.228948, "number": "06", "price": "40 590 000 ₽", "priceNote": ""}];
const mapControls = [...document.querySelectorAll('.map-pin, .map-option')];
function selectMapProject(slug, focus = true, showCard = focus) {
  const project = mapProjects.find(item => item.slug === slug);
  if (!project) return;
  mapControls.forEach(control => control.setAttribute('aria-pressed', String(control.dataset.project === slug)));
  const image = document.querySelector('#map-image');
  image.src = `covers/${slug}.webp`;
  image.alt = project.name;
  const locationLink = document.querySelector('#map-location');
  locationLink.textContent = project.location;
  locationLink.href = 'https://www.openstreetmap.org/?mlat=' + project.lat + '&mlon=' + project.lon + '#map=16/' + project.lat + '/' + project.lon;
  document.querySelector('#map-selected-number').textContent = `${project.number} / 06`;
  document.querySelector('#map-name').textContent = project.name;
  document.querySelector('#map-fact').textContent = project.fact;
  const card = [...document.querySelectorAll('.catalog .card')].find(item => item.querySelector('.card-request')?.dataset.leadProject === slug);
  if (card) {
    document.querySelector('#map-summary').textContent = card.querySelector('.card-summary').textContent;
    const specs = document.querySelector('#map-specs');
    specs.replaceChildren(...[...card.querySelectorAll('.card-specs li')].map(item => item.cloneNode(true)));
  }
  document.querySelector('#map-price-value').textContent = project.price;
  document.querySelector('#map-price-note').textContent = project.priceNote;
  document.querySelector('#map-link').href = `projects/${slug}/index.html`;
  document.querySelector('#map-request-link').dataset.leadProject = slug;
  document.dispatchEvent(new CustomEvent('barn-map-selection',{detail:{slug, focus, showCard}}));
}
mapControls.forEach(control => control.addEventListener('click', () => selectMapProject(control.dataset.project)));


selectMapProject(mapProjects[0].slug,false);
