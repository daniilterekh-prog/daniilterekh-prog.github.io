'use strict';
window.initCrimeaFallback = function ({dest, names, directory, layout: overview, showResidence, hideResidence, alignStage}) {
  const screen = document.querySelector('.cr-map-screen');
  screen.classList.add('ba-fallback');
  if (window.BarnSignature) {
    const title = document.createElement('div');
    title.className = 'ba-location ba-fallback-title';
    const brand = document.createElement('div');
    brand.className = 'ba-title ba-branded';
    brand.append(window.BarnSignature());
    title.append(brand);
    screen.append(title);
  }
  const hero = document.querySelector('.map-hero');
  if (!hero) return;
  const views = [...hero.querySelectorAll('.map-visual')];
  const poiMenu = hero.querySelector('.atlas-poi-menu');
  const poiOptions = [...hero.querySelectorAll('[data-poi-option]')];
  const poiToggle = hero.querySelector('[data-poi-toggle]');
  const cameraControls = hero.querySelector('.atlas-camera-controls');
  const cameras = new Map();
  let city = '';
  const back = document.createElement('button');
  back.type='button';back.className='ba-back';back.textContent='← К карте Крыма';back.hidden=true;
  screen.append(back);
  function refresh(){layout(visibleView());}
  function enter(key,slug){
    const view=visibleView();
    closePoi(view);
    if(city||key)alignStage();
    hideResidence();city=key;
    hero.dataset.scene=key||'crimea';
    screen.classList.toggle('ba-local',!!city);directory.hidden=!!city;back.hidden=!city;
    view.setAttribute('aria-label',city?names[key]+' · карта города':'Карта Крыма. Выберите город или проект.');
    for(const pin of view.querySelectorAll('.map-pin')){
      const project=mapProjects.find(p=>p.slug===pin.dataset.project);
      pin.closest('.map-marker').hidden=!city||!project||dest(project)!==city;
    }
    reset(view);layout(view);
    if(city){
      const p=mapProjects.find(q=>q.slug===slug)||mapProjects.find(q=>dest(q)===city);
      if(!slug)selectMapProject(p.slug,false);
      const pin=Array.from(view.querySelectorAll('.map-pin')).find(b=>b.dataset.project===p.slug);
      if(pin)focusPoint(view,pin.closest('.map-marker'),slug?3.5:2.55);
    }
  }
  back.onclick=()=>{stopTour();enter('');};
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 3.8;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeView = null;
  let landmarksVisible = true;
  let activeCategory = 'Все';
  const poiFilters = [...hero.querySelectorAll('[data-poi-filter]')];

  function visibleView() {
    return views.find(view => !view.hidden);
  }
  function stateFor(view) {
    return cameras.get(view);
  }
  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }
  function constrain(view, state) {
    const limitX = Math.max(0, (state.width * state.zoom - view.clientWidth*(city ? .29 : 1)) / 2);
    const limitY = Math.max(0, (state.height * state.zoom - view.clientHeight*(city ? .20 : 1)) / 2);
    state.x = clamp(state.x, -limitX, limitX);
    state.y = clamp(state.y, -limitY, limitY);
  }
  function render(view, immediate = false) {
    const state = stateFor(view);
    if (!state || !view.clientWidth || !view.clientHeight) return;
    constrain(view, state);
    const stage = state.stage;
    stage.style.transitionDuration = immediate || reducedMotion.matches ? '0ms' : '';
    stage.style.setProperty('--camera-x', state.x + 'px');
    stage.style.setProperty('--camera-y', state.y + 'px');
    stage.style.setProperty('--camera-zoom', state.zoom);
    stage.style.setProperty('--camera-inverse', 1 / state.zoom);
    view.classList.toggle('is-zoomed', state.zoom > 1.01);
  }
  function layout(view) {
    const state = stateFor(view);
    if (!state || !view.clientWidth || !view.clientHeight) return;
    const inset = view.clientHeight < 495 ? 24 : Math.min(view.clientHeight * .31, 238);
    const base=city?null:overview(view.clientWidth,view.clientHeight);
    const width = base?base.mapWidth:Math.min(view.clientWidth,(view.clientHeight-inset)*state.aspect);
    state.stage.style.translate=base?'0 '+Math.round(base.dy)+'px':'none';
    const height=width/state.aspect;
    if (state.width && state.height) {
      state.x *= width / state.width;
      state.y *= height / state.height;
    } else if (view.clientWidth<760) {
      state.x=0;
    }
    state.width = width;
    state.height = height;
    state.stage.style.width = width + 'px';
    state.stage.style.height = height + 'px';
    render(view, true);
  }
  function reset(view) {
    const state = stateFor(view);
    state.zoom = 1;
    state.x = 0;
    state.y = 0;
    render(view);
  }
  function focusPoint(view, point, zoom) {
    const state = stateFor(view);
    if (!state || !state.width) return;
    const x = parseFloat(point.style.left) / 100;
    const y = parseFloat(point.style.top) / 100;
    state.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    state.x = (0.5 - x) * state.width * state.zoom;
    state.y = (0.5 - y) * state.height * state.zoom;
    render(view);
  }
  function applyLayer(view) {
    const photo = view.querySelector('.map-stage>img');
    const src = photo.dataset.atlasSrc;
    if (photo.getAttribute('src') !== src) photo.setAttribute('src', src);
  }
  function closePoi(view) {
    if (!view) return;
    view.querySelector('.atlas-spot-popover').hidden = true;
    view.querySelectorAll('.map-poi').forEach(button => button.setAttribute('aria-pressed', 'false'));
  }
  function setLandmarks(enabled) {
    landmarksVisible = enabled;
    poiToggle.setAttribute('aria-pressed',String(enabled));
    poiToggle.querySelector('[data-poi-state]').textContent = enabled ? '✓' : '–';
    views.forEach(view => {
      view.querySelectorAll('.map-poi').forEach(point => { point.hidden = !enabled || (activeCategory !== 'Все' && point.dataset.poiCategory !== activeCategory); });
      if (!enabled) closePoi(view);
    });
  }
  function distanceToSelected(point) {
    const project = hero.querySelector('.map-pin[aria-pressed="true"]')?.closest('.map-marker');
    if (!project) return '';
    const radians = value => Number(value) * Math.PI / 180;
    const lat1 = radians(project.dataset.lat);
    const lat2 = radians(point.dataset.lat);
    const dLat = lat2-lat1;
    const dLon = radians(point.dataset.lon)-radians(project.dataset.lon);
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;
    const km = 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
    if (km < 1) return '≈ ' + Math.max(50,Math.round(km*20)*50) + ' м по прямой';
    return '≈ ' + new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(km) + ' км по прямой';
  }
  function showPoi(view, point) {
    hideResidence();
    closePoi(view);
    if (!point) return;
    if (!landmarksVisible) setLandmarks(true);
    const card = view.querySelector('.atlas-spot-popover');
    point.setAttribute('aria-pressed', 'true');
    card.querySelector('strong').textContent = point.dataset.poiName;
    card.querySelector('[data-poi-category]').textContent = point.dataset.poiCategory;
    const distance = distanceToSelected(point);
    card.querySelector('[data-poi-distance]').textContent = distance ? ' · ' + distance + ' от проекта' : '';
    const image = card.querySelector('.atlas-place-image');
    image.src = 'atlas/photos/' + point.dataset.poiId + '.webp';
    image.alt = point.dataset.poiName;
    card.hidden = false;
    if(city)focusPoint(view, point, 2.7);
    poiMenu.open = false;
  }
  function syncView() {
    const view = visibleView();
    if (!view) return;
    if (activeView !== view) {
      closePoi(activeView);
      activeView = view;
      layout(view);
      reset(view);
    }
    poiOptions.forEach(button => {
      button.hidden = button.dataset.view !== view.dataset.mapView || (activeCategory !== 'Все' && button.dataset.category !== activeCategory);
    });
    applyLayer(view);
  }
  views.forEach(view => {
    const stage = view.querySelector('.map-stage');
    const image = stage.querySelector('img');
    const state = {stage, aspect: Number(image.getAttribute('width')) / Number(image.getAttribute('height')), zoom:1, x:0, y:0, width:0, height:0};
    cameras.set(view,state);
    const pointers = new Map();
    const markerPointers = new Set();
    let suppressMarkerClick = false;
    view.querySelectorAll('.map-poi').forEach(point => point.addEventListener('click', () => showPoi(view,point)));
    view.querySelector('[data-poi-close]').addEventListener('click', () => closePoi(view));
    view.addEventListener('pointerdown', event => {
      if(!city)return;
      const control = event.target.closest('button,a');
      const markerTouch = event.pointerType === 'touch' && control?.matches('.map-pin,.map-poi');
      if ((control && !markerTouch) || event.button > 0) return;
      if (event.pointerType === 'mouse') view.focus({preventScroll:true});
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if (markerTouch) markerPointers.add(event.pointerId);
      else {
        view.setPointerCapture(event.pointerId);
        view.classList.add('is-dragging');
      }
      if (pointers.size === 2) {
        suppressMarkerClick = true;
        view.classList.add('is-dragging');
        for (const id of pointers.keys()) view.setPointerCapture(id);
      }
    });
    view.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      const previous = pointers.get(event.pointerId);
      pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if (pointers.size === 1 && !markerPointers.has(event.pointerId)) {
        state.x += event.clientX-previous.x;
        state.y += event.clientY-previous.y;
        render(view,true);
      }
    });
    function finish(event) {
      pointers.delete(event.pointerId);
      markerPointers.delete(event.pointerId);
      if (!pointers.size) {
        view.classList.remove('is-dragging');
        if (suppressMarkerClick) setTimeout(() => { suppressMarkerClick = false; }, 0);
      }
    }
    view.addEventListener('click',event => { if (suppressMarkerClick && event.target.closest('.map-pin,.map-poi')) {event.preventDefault();event.stopImmediatePropagation();} },true);
    view.addEventListener('pointerup',finish);
    view.addEventListener('pointercancel',finish);
    view.addEventListener('lostpointercapture',finish);
    view.addEventListener('keydown',event => {
      if (!city||event.target !== view) return;
      const movement = {ArrowLeft:[45,0],ArrowRight:[-45,0],ArrowUp:[0,45],ArrowDown:[0,-45]}[event.key];
      if (movement) {
        event.preventDefault();
        state.x += movement[0];state.y += movement[1];render(view);
      } else if (event.key === 'Home') {
        event.preventDefault();
        reset(view);
      }
    });
  });
  cameraControls.querySelectorAll('[data-camera]').forEach(button => button.addEventListener('click', () => {
    const view = visibleView();
    if (!view) return;
    const state = stateFor(view);
    if (button.dataset.camera === 'reset') enter(city);
  }));
  const observer = new ResizeObserver(entries => entries.forEach(entry => layout(entry.target)));
  views.forEach(view => observer.observe(view));

  poiToggle.addEventListener('click',() => setLandmarks(!landmarksVisible));
  poiFilters.forEach(button => button.addEventListener('click',() => {activeCategory=button.dataset.poiFilter;poiFilters.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));setLandmarks(true);syncView();}));
  poiOptions.forEach(button => button.addEventListener('click', () => {
    const view = visibleView();
    if (!view) return;
    const point = [...view.querySelectorAll('.map-poi')].find(item => item.dataset.poiId===button.dataset.poiOption);
    showPoi(view,point);
  }));
  document.addEventListener('barn-map-selection', event => {
    syncView();
    const view = visibleView();
    if (!view) return;
    closePoi(view);
    if(event.detail.focus){
      const p=mapProjects.find(q=>q.slug===event.detail.slug);
      if(p){enter(dest(p),p.slug);if(event.detail.showCard)showResidence(p);}
    }
    const selected = document.querySelector('.cr-map-details .map-option[aria-pressed="true"]');
    const list = document.querySelector('.cr-map-details .map-list');
    if (selected && list && window.matchMedia('(max-width:767px), (max-width:900px) and (pointer:coarse)').matches) {
      const box = selected.getBoundingClientRect();
      list.scrollLeft += box.left-list.getBoundingClientRect().left-(list.clientWidth-box.width)/2;
    }
  });
  document.addEventListener('pointerdown',event => {
    if (poiMenu.open && !poiMenu.contains(event.target)) poiMenu.open = false;
  });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && poiMenu.open) { poiMenu.open = false;poiMenu.querySelector('summary').focus(); }
  });
  syncView();
  const firstView=visibleView();
  window.BarnArrival?.run();
  enter('');
  const link = new URLSearchParams(location.search);
  const target = link.get('atlas');
  if (mapProjects.some(p=>p.slug===target)) selectMapProject(target,true,link.get('card')==='1');
  else if (target && Object.hasOwn(names,target) && target!=='crimea') enter(target);
  const tourButton=hero.querySelector('[data-map-tour]');
  let tourTimer=null;let tourIndex=0;
  function stopTour(){if(tourTimer)clearTimeout(tourTimer);tourTimer=null;tourButton.setAttribute('aria-pressed','false');tourButton.textContent='▶ Облёт';}
  function step(){
    if(tourIndex>=mapProjects.length){stopTour();return;}
    selectMapProject(mapProjects[tourIndex++].slug,true,false);
    tourTimer=setTimeout(step,2500);
  }
  tourButton.addEventListener('click',()=>{if(tourTimer){stopTour();return;}tourIndex=0;tourButton.setAttribute('aria-pressed','true');tourButton.textContent='■ Стоп';step();});
  firstView?.addEventListener('pointerdown',stopTour,{passive:true});
  return {enter,refresh};
};
