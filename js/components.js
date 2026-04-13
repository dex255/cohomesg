// ============================================
// CoHome SG — Shared Components
// ============================================

// ── Navbar ──
function renderNavbar(activePage = '') {
  const pages = [
    { href: '/room', label: 'Find a Room' },
    { href: '/landlords.html', label: 'For Landlords' },
    { href: '/coliving-perks.html', label: 'Co-Living Perks' },
    { href: '/about-us.html', label: 'About Us' },
    { href: '/blog.html', label: 'Blog' },
  ];

  const navHTML = `
    <nav class="navbar" id="mainNav">
      <div class="navbar-inner">
        <a href="/index.html" class="navbar-logo">
          <img src="/cohome-logo.png" alt="CoHome SG" style="height:40px;">
        </a>
        <div class="navbar-links">
          ${pages.map(p => `<a href="${p.href}" class="${activePage === p.href ? 'active' : ''}">${p.label}</a>`).join('')}
        </div>
        <button class="navbar-hamburger" aria-label="Toggle menu" onclick="toggleMobileNav()">
          <span></span><span></span><span></span>
        </button>
      </div>
    </nav>
    <div class="mobile-nav" id="mobileNav">
      ${pages.map(p => `<a href="${p.href}" class="${activePage === p.href ? 'active' : ''}">${p.label}</a>`).join('')}
    </div>
  `;

  document.body.insertAdjacentHTML('afterbegin', navHTML);

  // Scroll behaviour
  const nav = document.getElementById('mainNav');
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 60);
  });
}

function toggleMobileNav() {
  document.getElementById('mobileNav').classList.toggle('open');
}

// ── Footer ──
function renderFooter() {
  const footerHTML = `
    <footer class="footer">
      <div class="footer-inner">
        <div class="footer-brand">
          <img src="/cohome-logo.png" alt="CoHome SG" style="height:48px;margin-bottom:16px;">
          <p>Singapore's most trusted co-living community. Fully furnished rooms with flexible leases in prime locations.</p>
          <div class="footer-social">
            <a href="https://www.facebook.com/cohome.sg" target="_blank" rel="noopener" aria-label="Facebook">
              <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
            </a>
            <a href="https://www.instagram.com/cohomesg/" target="_blank" rel="noopener" aria-label="Instagram">
              <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
            </a>
            <a href="https://www.carousell.sg/u/cohomesg/" target="_blank" rel="noopener" aria-label="Carousell">
              <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path fill="white" d="M8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0zm2 0a2 2 0 1 1 4 0 2 2 0 0 1-4 0z"/></svg>
            </a>
          </div>
        </div>
        <div class="footer-col">
          <h4>Navigation</h4>
          <ul>
            <li><a href="/index.html">Home</a></li>
            <li><a href="/room">Find a Room</a></li>
            <li><a href="/landlords.html">For Landlords</a></li>
            <li><a href="/coliving-perks.html">Co-Living Perks</a></li>
            <li><a href="/about-us.html">About Us</a></li>
            <li><a href="/blog.html">Blog</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Popular Locations</h4>
          <ul>
            <li><a href="/room?location=D14">D14 Geylang</a></li>
            <li><a href="/room?location=D15">D15 Katong</a></li>
            <li><a href="/room?location=D21">D21 Upper Bukit Timah</a></li>
            <li><a href="/room?location=D16">D16 Upper East Coast</a></li>
          </ul>
        </div>
        <div class="footer-col footer-contact">
          <h4>Contact Us</h4>
          <p><span class="material-icons">phone</span> <a href="tel:+6588093036">+65 8809 3036</a></p>
          <p><span class="material-icons">email</span> <a href="mailto:hello@cohomesg.com">hello@cohomesg.com</a></p>
          <p><span class="material-icons">location_on</span> Singapore</p>
          <div style="margin-top:16px;">
            <a href="https://wa.me/6588093036" class="btn btn-whatsapp btn-sm" style="padding:10px 20px;font-size:0.85rem;">
              <span class="material-icons">chat</span> WhatsApp Us
            </a>
          </div>
        </div>
      </div>
      <div class="footer-bottom">
        <p>&copy; ${new Date().getFullYear()} CoHome SG. All rights reserved.</p>
        <p>Crafted with ♥ for Singapore's co-living community</p>
      </div>
    </footer>
  `;
  document.body.insertAdjacentHTML('beforeend', footerHTML);
}

// ── Room Card ──
function createRoomCard(room, property) {
  const statusClass = room.status === 'available' ? 'badge-available' : 'badge-occupied';
  const statusLabel = room.status === 'available' ? '● Available' : '● Occupied';
  const img = (room.room_images && room.room_images[0]) || 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=600';
  const address = property ? property.address : '';
  const slug = room.slug;

  const features = [];
  if (room.bed_type) features.push({ icon: 'hotel', label: room.bed_type });
  if (room.has_aircon) features.push({ icon: 'air', label: 'Air-con' });
  if (room.is_fully_furnished) features.push({ icon: 'chair', label: 'Furnished' });
  if (room.has_window) features.push({ icon: 'wb_sunny', label: 'Window' });
  else features.push({ icon: 'block', label: 'No Window' });

  const card = document.createElement('div');
  card.className = 'room-card';
  card.setAttribute('role', 'article');
  card.innerHTML = `
    <div class="room-card-img">
      <img src="${img}" alt="${room.name}" loading="lazy">
      <div class="room-card-badge">
        <span class="badge ${statusClass}">${statusLabel}</span>
      </div>
    </div>
    <div class="room-card-body">
      <div class="room-card-type">${room.room_type}</div>
      <div class="room-card-price">S$${Number(room.price).toLocaleString()}<span>/mo</span></div>
      <div class="room-card-address"><span class="material-icons">place</span>${address}</div>
      <div class="room-card-features">
        ${features.map(f => `<div class="room-card-feature"><span class="material-icons">${f.icon}</span>${f.label}</div>`).join('')}
      </div>
    </div>
  `;
  card.addEventListener('click', () => {
    window.location.href = `/room/${slug}`;
  });
  return card;
}
