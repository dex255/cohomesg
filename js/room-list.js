// ============================================
// CoHome SG — Room List Page JS
// ============================================

let allRooms = [];
let allProperties = [];
let minPrice = 500;
let maxPrice = 3000;

document.addEventListener('DOMContentLoaded', async () => {
  renderNavbar('/room');
  renderFooter();
  initPriceSlider();
  await loadAllRooms();
  setupFilterListeners();
  parseURLParams();
  applyFilters();
});

// ── Auto-load on filter change ──
function setupFilterListeners() {
  document.addEventListener('change', (e) => {
    if (e.target.matches('input[type="radio"]')) {
      updateFilterLabels(e.target.name);
      applyFilters();
    }
  });
  
  document.addEventListener('input', (e) => {
    if (e.target.id === 'priceMinSlider' || e.target.id === 'priceMaxSlider') {
      applyFilters();
    }
  });
  
  document.addEventListener('change', (e) => {
    if (e.target.id === 'sortBy') {
      applyFilters();
    }
  });
}

function updateFilterLabels(name) {
  document.querySelectorAll(`input[name="${name}"]`).forEach(input => {
    const label = input.closest('.filter-option');
    if (label) label.classList.toggle('active', input.checked);
  });
}

// ── Load Data ──
async function loadAllRooms() {
  const { data: properties, error } = await supabaseClient
    .from('properties')
    .select('*, rooms(*)')
    .neq('name', '222A Tanjong Katong');

  if (error) { showError(); return; }

  allProperties = properties || [];
  allRooms = [];
  allProperties.forEach(prop => {
    if (prop.rooms) {
      prop.rooms.forEach(room => {
        allRooms.push({ ...room, property: prop });
      });
    }
  });
}

// ── Parse URL params ──
function parseURLParams() {
  const params = new URLSearchParams(window.location.search);
  const loc = params.get('location');
  const type = params.get('type');
  const budget = params.get('budget');

  if (loc) {
    const radio = document.querySelector(`input[name="location"][value="${loc}"]`);
    if (radio) radio.checked = true;
  }
  if (type) {
    const radio = document.querySelector(`input[name="roomType"][value="${type}"]`);
    if (radio) radio.checked = true;
  }
  if (budget) {
    const slider = document.getElementById('priceMaxSlider');
    if (slider) { slider.value = budget; updateSliderUI(); }
  }
}

// ── Filters ──
window.applyFilters = () => {
  const location = document.querySelector('input[name="location"]:checked')?.value || '';
  const propType = document.querySelector('input[name="propType"]:checked')?.value || '';
  const roomType = document.querySelector('input[name="roomType"]:checked')?.value || '';
  const status = document.querySelector('input[name="status"]:checked')?.value || '';
  const sortBy = document.getElementById('sortBy')?.value || 'price_asc';
  const localMin = parseInt(document.getElementById('priceMinSlider')?.value || 500);
  const localMax = parseInt(document.getElementById('priceMaxSlider')?.value || 3000);

  let filtered = allRooms.filter(room => {
    const prop = room.property;
    if (location && !prop.district_code.startsWith(location)) return false;
    if (propType && prop.property_type !== propType) return false;
    if (roomType && room.room_type !== roomType) return false;
    if (status && room.status !== status) return false;
    if (room.price < localMin || room.price > localMax) return false;
    return true;
  });

  // Sort
  if (sortBy === 'price_asc') filtered.sort((a, b) => a.price - b.price);
  else if (sortBy === 'price_desc') filtered.sort((a, b) => b.price - a.price);
  else filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  renderRooms(filtered);
};

window.resetFilters = () => {
  document.querySelectorAll('input[type="radio"]').forEach(r => r.checked = false);
  document.querySelector('input[name="location"][value=""]').checked = true;
  document.querySelector('input[name="propType"][value=""]').checked = true;
  document.querySelector('input[name="roomType"][value=""]').checked = true;
  document.querySelector('input[name="status"][value=""]').checked = true;
  document.getElementById('priceMinSlider').value = 500;
  document.getElementById('priceMaxSlider').value = 3000;
  updateSliderUI();
  applyFilters();
};

// ── Render ──
function renderRooms(rooms) {
  const grid = document.getElementById('roomsGrid');
  const count = document.getElementById('resultsCount');
  const noResults = document.getElementById('noResults');

  grid.innerHTML = '';

  if (rooms.length === 0) {
    noResults.style.display = 'flex';
    noResults.style.flexDirection = 'column';
    noResults.style.alignItems = 'center';
    count.innerHTML = '<strong>0</strong> rooms found';
    return;
  }

  noResults.style.display = 'none';
  count.innerHTML = `<strong>${rooms.length}</strong> room${rooms.length !== 1 ? 's' : ''} found`;

  rooms.forEach(room => {
    const card = createRoomCard(room, room.property);
    card.style.width = '100%';
    card.style.flex = 'unset';
    grid.appendChild(card);
  });
}

function showError() {
  document.getElementById('roomsGrid').innerHTML = `
    <div style="grid-column:1/-1;text-align:center;padding:60px;">
      <span class="material-icons" style="font-size:3rem;color:var(--mid-grey);">error_outline</span>
      <p style="color:var(--text-muted);margin-top:12px;">Failed to load rooms. Please try again later.</p>
    </div>`;
}

// ── Price Slider ──
function initPriceSlider() {
  const minSlider = document.getElementById('priceMinSlider');
  const maxSlider = document.getElementById('priceMaxSlider');
  if (!minSlider || !maxSlider) return;

  minSlider.addEventListener('input', () => {
    if (parseInt(minSlider.value) >= parseInt(maxSlider.value) - 100) {
      minSlider.value = parseInt(maxSlider.value) - 100;
    }
    updateSliderUI();
  });
  maxSlider.addEventListener('input', () => {
    if (parseInt(maxSlider.value) <= parseInt(minSlider.value) + 100) {
      maxSlider.value = parseInt(minSlider.value) + 100;
    }
    updateSliderUI();
  });
  updateSliderUI();
}

function updateSliderUI() {
  const minSlider = document.getElementById('priceMinSlider');
  const maxSlider = document.getElementById('priceMaxSlider');
  const minLabel = document.getElementById('priceMin');
  const maxLabel = document.getElementById('priceMax');
  const fill = document.getElementById('rangeFill');
  if (!minSlider || !maxSlider) return;

  const min = parseInt(minSlider.value);
  const max = parseInt(maxSlider.value);
  const range = 3000 - 500;
  const leftPct = ((min - 500) / range) * 100;
  const rightPct = ((max - 500) / range) * 100;

  if (fill) {
    fill.style.left = leftPct + '%';
    fill.style.width = (rightPct - leftPct) + '%';
  }
  if (minLabel) minLabel.textContent = `S$${min.toLocaleString()}`;
  if (maxLabel) maxLabel.textContent = `S$${max.toLocaleString()}`;
}

// ── Mobile Filter Drawer ──
window.toggleMobileFilter = () => {
  const drawer = document.getElementById('filterDrawer');
  const overlay = document.getElementById('filterDrawerOverlay');
  const content = document.getElementById('filterDrawerContent');

  if (!drawer.classList.contains('open')) {
    // Clone filters panel content into drawer
    const panel = document.querySelector('.filters-panel');
    if (panel && content) {
      content.innerHTML = panel.innerHTML;
    }
  }

  drawer.classList.toggle('open');
  overlay.classList.toggle('open');
};
