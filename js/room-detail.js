// ============================================
// CoHome SG — Room Detail Page JS
// ============================================
// This page resolves the room by slug from the URL path: /room/[slug]
// or by ?slug= query param

let galleryIndex = 0;
let galleryImages = [];
const IMAGES_PER_SLIDE = 3;

document.addEventListener('DOMContentLoaded', async () => {
  renderNavbar('/room');
  renderFooter();

  const slug = getRoomSlug();
  if (!slug) {
    showError('Invalid room URL.');
    return;
  }

  await loadRoom(slug);
});

function getRoomSlug() {
  // Try ?slug= param first
  const params = new URLSearchParams(window.location.search);
  if (params.get('slug')) return params.get('slug');
  // Then try path: /room/[slug] or /room/[slug].html
  const parts = window.location.pathname.split('/');
  const last = parts[parts.length - 1].replace('.html', '');
  if (last && last !== 'detail' && last !== 'index') return last;
  return null;
}

async function loadRoom(slug) {
  const { data: room, error } = await supabaseClient
    .from('rooms')
    .select('*, properties(*)')
    .eq('slug', slug)
    .single();

  if (error || !room) {
    showError('Room not found.');
    return;
  }

  // Don't show rooms from hidden property
  if (room.properties?.name === '222A Tanjong Katong') {
    showError('Room not found.');
    return;
  }

  const property = room.properties;
  renderPage(room, property);
}

function renderPage(room, property) {
  // Update page title & meta
  document.getElementById('pageTitle').textContent = `${room.name} — CoHome SG`;
  document.getElementById('pageDesc').content = `${room.room_type} at ${property.address}. S$${room.price}/mo. ${room.status === 'available' ? 'Available now.' : 'Currently occupied.'}`;
  document.getElementById('breadcrumbRoom').textContent = room.name;

  // Build image list: room images first, then property common area images
  const roomImgs = room.room_images || [];
  const commonImgs = property?.common_area_images || [];
  galleryImages = [...roomImgs, ...commonImgs];
  if (galleryImages.length === 0) {
    galleryImages = ['https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1200'];
  }
  renderGallery();

  // Booking card
  renderBookingCard(room, property);

  // Left column
  renderRoomDetails(room);
  renderAmenities(room);
  renderRentDetails(room);
  renderMap(property);

  // Show content
  document.getElementById('roomDetailLoading').style.display = 'none';
  document.getElementById('roomDetailContent').style.display = 'block';
}

// ── Gallery ──
function renderGallery() {
  const slider = document.getElementById('gallerySlider');
  const thumbs = document.getElementById('galleryThumbs');
  slider.innerHTML = '';
  thumbs.innerHTML = '';

  // Group images into slides of 3
  const slideCount = Math.ceil(galleryImages.length / IMAGES_PER_SLIDE);
  
  for (let s = 0; s < slideCount; s++) {
    const slide = document.createElement('div');
    slide.className = 'gallery-slide';
    
    const startIdx = s * IMAGES_PER_SLIDE;
    const slideImages = galleryImages.slice(startIdx, startIdx + IMAGES_PER_SLIDE);
    
    slide.innerHTML = slideImages.map((src, i) => 
      `<img src="${src}" alt="Room image ${startIdx + i + 1}" loading="${s === 0 ? 'eager' : 'lazy'}">`
    ).join('');
    
    slider.appendChild(slide);

    // Add thumbnail for first image of each slide
    const thumb = document.createElement('div');
    thumb.className = `gallery-thumb${s === 0 ? ' active' : ''}`;
    thumb.innerHTML = `<img src="${galleryImages[startIdx]}" alt="Thumbnail ${s + 1}">`;
    thumb.onclick = () => goToGallery(s);
    thumbs.appendChild(thumb);
  }

  updateGalleryUI();
}

window.shiftGallery = (dir) => {
  const slideCount = Math.ceil(galleryImages.length / IMAGES_PER_SLIDE);
  galleryIndex = (galleryIndex + dir + slideCount) % slideCount;
  updateGalleryUI();
};

window.goToGallery = (i) => {
  galleryIndex = i;
  updateGalleryUI();
};

function updateGalleryUI() {
  const slider = document.getElementById('gallerySlider');
  if (!slider) return;
  
  slider.style.transform = `translateX(-${galleryIndex * 100}%)`;

  const slideCount = Math.ceil(galleryImages.length / IMAGES_PER_SLIDE);
  document.getElementById('galleryCounter').textContent = `${galleryIndex + 1} / ${slideCount}`;

  document.querySelectorAll('.gallery-thumb').forEach((t, i) => {
    t.classList.toggle('active', i === galleryIndex);
  });
}

// ── Booking Card ──
function renderBookingCard(room, property) {
  const statusClass = room.status === 'available' ? 'badge-available' : 'badge-occupied';
  const statusLabel = room.status === 'available' ? '● Available Now' : '● Occupied';
  document.getElementById('bookingStatus').innerHTML = `<span class="badge ${statusClass}">${statusLabel}</span>`;
  document.getElementById('bookingRoomName').textContent = room.name;

  // Meta tags
  const meta = [
    { icon: 'place', label: property?.district || '' },
    { icon: 'home_work', label: property?.property_type || '' },
    { icon: 'king_bed', label: room.room_type },
  ].filter(m => m.label);
  document.getElementById('bookingMeta').innerHTML = meta.map(m =>
    `<div class="booking-tag"><span class="material-icons">${m.icon}</span>${m.label}</div>`
  ).join('');

  // Price
  document.getElementById('bookingPrice').innerHTML =
    `S$${Number(room.price).toLocaleString()}<span>/month</span>`;
  document.getElementById('bookingUtilities').textContent =
    `Utilities included (capped at S$${room.utilities_cap || 60}/mo)`;

  // WhatsApp link
  const message = encodeURIComponent(`Hi CoHome SG! I'm interested in "${room.name}" (${room.room_type}) at ${property?.address}. Can I arrange a viewing?`);
  document.getElementById('whatsappBtn').href = `https://wa.me/6588093036?text=${message}`;
}

// ── Room Details ──
function renderRoomDetails(room) {
  const items = [
    { icon: 'home', label: 'Room Type', value: room.room_type },
    { icon: 'hotel', label: 'Bed Type', value: room.bed_type || 'N/A' },
    { icon: 'air', label: 'Air Conditioning', value: room.has_aircon ? 'Air Conditioning with scheduled servicing' : 'No Air-Con' },
    { icon: 'wb_sunny', label: 'Window', value: room.has_window ? 'Window' : 'No Window' },
    { icon: 'desk', label: 'Furnishing', value: room.is_fully_furnished ? 'Fully furnished with bed, desk, chair & storage space' : 'Unfurnished' },
  ];
  document.getElementById('roomDetailsItems').innerHTML = items.map(item => `
    <div class="detail-item">
      <span class="material-icons">${item.icon}</span>
      <div>
        <div class="detail-item-label">${item.label}</div>
        <div class="detail-item-value">${item.value}</div>
      </div>
    </div>
  `).join('');
}

// ── Amenities ──
function renderAmenities(room) {
  const amenities = [
    { icon: 'wifi', label: 'High Speed Wi-Fi', available: room.has_wifi },
    { icon: 'cleaning_services', label: 'Weekly Cleaning', available: room.has_weekly_cleaning },
    { icon: 'microwave', label: 'Microwave', available: room.has_microwave },
    { icon: 'soup_kitchen', label: 'Induction Cooker', available: room.has_induction_cooker },
    { icon: 'local_laundry_service', label: 'Washer', available: room.has_washer },
    { icon: 'dry', label: 'Dryer', available: room.has_dryer },
    { icon: 'kitchen', label: 'Refrigerator', available: room.has_refrigerator },
  ];

  document.getElementById('amenitiesGrid').innerHTML = amenities.map(a => `
    <div class="amenity-item${a.available ? '' : ' unavailable'}">
      <span class="material-icons">${a.icon}</span>
      <span>${a.label}</span>
      ${a.available
        ? '<span style="color:var(--available);font-size:0.7rem;font-weight:600;">✓ Available</span>'
        : '<span style="color:var(--text-muted);font-size:0.7rem;">Not Available</span>'}
    </div>
  `).join('');
}

// ── Rent Details ──
function renderRentDetails(room) {
  const rows = [
    { label: 'Monthly Rent', value: `S$${Number(room.price).toLocaleString()}` },
    { label: `Utilities (cap at S$${room.utilities_cap || 60})`, value: 'Included' },
    { label: 'Security Deposit', value: `${room.security_deposit_months || 1} month${room.security_deposit_months > 1 ? 's' : ''}` },
    { label: 'Payment Option', value: room.payment_option || 'Monthly' },
  ];
  document.getElementById('rentDetails').innerHTML = rows.map((r, i) =>
    `<div class="rent-row${i === 0 ? ' total' : ''}">
      <span class="rent-row-label">${r.label}</span>
      <span class="rent-row-value">${r.value}</span>
    </div>`
  ).join('');
}

// ── Map ──
function renderMap(property) {
  const mapWrap = document.getElementById('mapWrapper');
  document.getElementById('mapAddress').textContent = property?.address || '';

  if (property?.google_maps_embed) {
    mapWrap.innerHTML = `<iframe src="${property.google_maps_embed}" allowfullscreen="" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
  } else {
    mapWrap.innerHTML = `
      <div class="map-placeholder">
        <span class="material-icons">map</span>
        <span>${property?.address || 'Address not available'}</span>
      </div>`;
  }
}

function showError(msg) {
  document.getElementById('roomDetailLoading').innerHTML = `
    <div style="text-align:center;padding:40px;">
      <span class="material-icons" style="font-size:3rem;color:var(--mid-grey);">error_outline</span>
      <p style="color:var(--text-muted);margin-top:12px;">${msg}</p>
      <a href="/room" class="btn btn-outline" style="margin-top:20px;">Browse All Rooms</a>
    </div>`;
}
