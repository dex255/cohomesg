// ============================================
// CoHome SG — Homepage JS
// ============================================

document.addEventListener('DOMContentLoaded', async () => {
  renderNavbar('/index.html');
  renderFooter();
  initHeroSlider();
  await loadLocations();
  await loadTestimonials();
});

// ── Hero Slideshow ──
let currentSlide = 0;
const SLIDE_INTERVAL = 5500;
let slideTimer;

function initHeroSlider() {
  const slides = document.querySelectorAll('.hero-slide');
  const texts = document.querySelectorAll('.hero-text');
  const dots = document.querySelectorAll('.hero-dot');

  function activateSlide(index) {
    if (slides.length > 0) {
      slides.forEach(s => s.classList.remove('active'));
      if (slides[index]) slides[index].classList.add('active');
    }
    if (texts.length > 0) {
      texts.forEach(t => t.classList.remove('active'));
      if (texts[index]) texts[index].classList.add('active');
    }
    if (dots.length > 0) {
      dots.forEach(d => d.classList.remove('active'));
      if (dots[index]) dots[index].classList.add('active');
    }
    currentSlide = index;
  }

  window.goToSlide = (i) => {
    clearInterval(slideTimer);
    activateSlide(i);
    slideTimer = setInterval(() => {
      activateSlide((currentSlide + 1) % slides.length);
    }, SLIDE_INTERVAL);
  };

  activateSlide(0);
  slideTimer = setInterval(() => {
    activateSlide((currentSlide + 1) % slides.length);
  }, SLIDE_INTERVAL);
}

// ── Locations / Tabs ──
async function loadLocations() {
  const { data: properties, error } = await supabaseClient
    .from('properties')
    .select('*, rooms(*)')
    .neq('name', '222A Tanjong Katong');

  if (error || !properties || properties.length === 0) {
    document.getElementById('locationTabs').innerHTML = '<p style="color:var(--text-muted);text-align:center;">No locations found.</p>';
    document.getElementById('locationPanels').innerHTML = '';
    return;
  }

  const tabsEl = document.getElementById('locationTabs');
  const panelsEl = document.getElementById('locationPanels');
  tabsEl.innerHTML = '';
  panelsEl.innerHTML = '';

  properties.forEach((prop, i) => {
    // Tab button
    const tab = document.createElement('button');
    tab.className = `tab-btn${i === 0 ? ' active' : ''}`;
    tab.textContent = prop.name;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    tab.setAttribute('aria-controls', `panel-${prop.id}`);
    tab.onclick = () => switchTab(prop.id, properties);
    tabsEl.appendChild(tab);

    // Panel
    const panel = document.createElement('div');
    panel.className = `location-panel${i === 0 ? ' active' : ''}`;
    panel.id = `panel-${prop.id}`;
    panel.setAttribute('role', 'tabpanel');

    const commonImg = (prop.common_area_images && prop.common_area_images[0])
      || 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800';

    panel.innerHTML = `
      <div class="location-img-col">
        <img src="${commonImg}" alt="${prop.name} common area" loading="lazy">
        <div class="location-img-overlay">
          <h3>${prop.name}</h3>
          <div class="gold-divider" style="margin-bottom:8px;"></div>
          <span class="badge-district">${prop.district}</span>
          &nbsp;
          <span class="badge-district">${prop.property_type}</span>
        </div>
      </div>
      <div class="location-carousel-col">
        <div class="location-carousel-wrapper">
          <div class="location-carousel" id="carousel-${prop.id}">
          </div>
        </div>
        <div class="carousel-nav-btns">
          <button class="carousel-nav-btn" onclick="scrollCarousel('carousel-${prop.id}', -1)" aria-label="Scroll left">
            <span class="material-icons">chevron_left</span>
          </button>
          <button class="carousel-nav-btn" onclick="scrollCarousel('carousel-${prop.id}', 1)" aria-label="Scroll right">
            <span class="material-icons">chevron_right</span>
          </button>
        </div>
      </div>
    `;
    panelsEl.appendChild(panel);

    // Add room cards to carousel
    const carousel = panel.querySelector(`#carousel-${prop.id}`);
    if (prop.rooms && prop.rooms.length > 0) {
      const sortedRooms = [...prop.rooms].sort((a, b) => {
        const getRoomNum = (name) => {
          const match = name?.match(/Room\s*(\d+)/i) || name?.match(/(\d+)$/);
          return match ? parseInt(match[1], 10) : 999;
        };
        return getRoomNum(a.name) - getRoomNum(b.name);
      });
      sortedRooms.forEach(room => {
        const card = createRoomCard(room, prop);
        card.style.flex = '0 0 calc(33.333% - 14px)';
        card.style.minWidth = '260px';
        carousel.appendChild(card);
      });
    } else {
      carousel.innerHTML = '<p style="color:var(--text-muted);padding:20px;">No rooms currently listed.</p>';
    }
  });
}

function switchTab(propId, properties) {
  const allTabs = document.querySelectorAll('.tab-btn');
  const allPanels = document.querySelectorAll('.location-panel');
  allTabs.forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
  allPanels.forEach(p => p.classList.remove('active'));

  const targetPanel = document.getElementById(`panel-${propId}`);
  if (targetPanel) {
    targetPanel.classList.add('active');
  }
  const idx = properties.findIndex(p => p.id === propId);
  if (idx >= 0) {
    allTabs[idx].classList.add('active');
    allTabs[idx].setAttribute('aria-selected', 'true');
  }
}

window.scrollCarousel = (id, dir) => {
  const el = document.getElementById(id);
  if (!el) return;
  const scrollAmount = el.querySelector('.room-card')?.offsetWidth + 20 || 300;
  el.scrollBy({ left: dir * scrollAmount, behavior: 'smooth' });
};

// ── Testimonials ──
let testimonialIndex = 0;
let allTestimonials = [];
const CARDS_PER_VIEW = () => window.innerWidth < 768 ? 1 : window.innerWidth < 900 ? 2 : 3;

async function loadTestimonials() {
  const { data, error } = await supabaseClient.from('testimonials').select('*');
  if (error || !data || data.length === 0) return;

  allTestimonials = data;
  renderTestimonialCards();
}

function renderTestimonialCards() {
  const carousel = document.getElementById('testimonialCarousel');
  const dotsEl = document.getElementById('testimonialDots');
  carousel.innerHTML = '';
  dotsEl.innerHTML = '';

  allTestimonials.forEach((t, i) => {
    const stars = Array(t.rating || 5).fill('<span class="material-icons">star</span>').join('');
    const initials = t.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const card = document.createElement('div');
    card.className = 'testimonial-card';
    card.innerHTML = `
      <div class="testimonial-stars">${stars}</div>
      <p class="testimonial-text">"${t.content}"</p>
      <div class="testimonial-author">
        <div class="testimonial-avatar">${initials}</div>
        <div>
          <div class="testimonial-name">${t.name}</div>
          <div class="testimonial-role">${t.role || 'CoHome Resident'}</div>
        </div>
      </div>
    `;
    carousel.appendChild(card);
  });

  const totalPages = Math.ceil(allTestimonials.length / CARDS_PER_VIEW());
  for (let i = 0; i < totalPages; i++) {
    const dot = document.createElement('button');
    dot.className = `test-dot${i === 0 ? ' active' : ''}`;
    dot.setAttribute('aria-label', `Go to page ${i + 1}`);
    dot.onclick = () => { testimonialIndex = i; updateTestimonialPos(); };
    dotsEl.appendChild(dot);
  }
  updateTestimonialPos();
}

window.shiftTestimonials = (dir) => {
  const cpv = CARDS_PER_VIEW();
  const maxIndex = Math.max(0, Math.ceil(allTestimonials.length / cpv) - 1);
  testimonialIndex = Math.max(0, Math.min(testimonialIndex + dir, maxIndex));
  updateTestimonialPos();
};

function updateTestimonialPos() {
  const carousel = document.getElementById('testimonialCarousel');
  const cpv = CARDS_PER_VIEW();
  const cardWidth = carousel.querySelector('.testimonial-card')?.offsetWidth || 0;
  const gap = 24;
  const offset = testimonialIndex * cpv * (cardWidth + gap);
  carousel.style.transform = `translateX(-${offset}px)`;

  document.querySelectorAll('.test-dot').forEach((d, i) => {
    d.classList.toggle('active', i === testimonialIndex);
  });
}

// ── Search ──
window.doSearch = () => {
  const loc = document.getElementById('searchLocation').value;
  const type = document.getElementById('searchRoomType').value;
  const budget = document.getElementById('searchBudget').value;
  const params = new URLSearchParams();
  if (loc) params.append('location', loc);
  if (type) params.append('type', type);
  if (budget) params.append('budget', budget);
  window.location.href = `/room${params.toString() ? '?' + params.toString() : ''}`;
};

// Resize handler
window.addEventListener('resize', () => {
  if (allTestimonials.length > 0) renderTestimonialCards();
});
