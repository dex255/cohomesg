

let currentUser = null;

const propertyRoomCounts = {
    'Changi Court #02-07': 6,
    'Changi Court #04-07': 6,
    'Serenity Park #04-06': 6,
    'Hillview Green #07-04': 7,
    'Hillview Residence #02-05': 6,
    'Seasons Park #11-01': 6,
    '486A Sims Avenue': 6,
    '262A Tanjong Katong': 5,
    '222A Tanjong Katong': 5
};

let currentLandlordId = null;
let currentRoomNumber = null;

async function adminLogin() {
    const email = document.getElementById('adminEmail').value;
    const password = document.getElementById('adminPassword').value;
    const errorDiv = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');

    if (!email || !password) {
        errorDiv.textContent = 'Please enter email and password';
        errorDiv.style.display = 'block';
        return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="material-icons">sync</span> Signing in...';

    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) throw error;

        currentUser = data.user;
        document.getElementById('adminLogin').style.display = 'none';
        document.getElementById('adminApp').classList.add('visible');
        document.body.classList.remove('admin-body');
        switchTab('dashboard');
        loadDashboard();
    } catch (err) {
        errorDiv.textContent = err.message || 'Login failed';
        errorDiv.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<span class="material-icons">login</span> Sign In';
    }
}

function checkAuth() {
    const adminLogin = document.getElementById('adminLogin');
    const adminApp = document.getElementById('adminApp');
    
    supabaseClient.auth.getSession().then(async ({ data: { session } }) => {
        if (session) {
            currentUser = session.user;
            adminLogin.style.display = 'none';
            adminApp.classList.add('visible');
            document.body.classList.remove('admin-body');
            await loadAllData();
            renderDashboard();
        }
    });
}

let dataLoaded = false;

async function loadAllData() {
    if (dataLoaded && allPropertiesData.length > 0) return;

    const [{ data: properties }, { data: rooms }, { data: tenants }, { data: landlords }] = await Promise.all([
        supabaseClient.from('properties').select('*'),
        supabaseClient.from('rooms').select('*'),
        supabaseClient.from('tenants').select('*').eq('is_archived', false),
        supabaseClient.from('landlords').select('*')
    ]);

    allPropertiesData = properties || [];
    allRoomsData = rooms || [];
    allTenantsData = tenants || [];
    allLandlords = landlords || [];
    dataLoaded = true;
}

function switchTab(tabName) {
    closeSidebar();
    document.querySelectorAll('.admin-tab').forEach(tab => tab.style.display = 'none');
    document.querySelectorAll('.admin-nav-item').forEach(nav => nav.classList.remove('active'));
    
    const tab = document.getElementById('tab-' + tabName);
    if (tab) tab.style.display = 'block';
    const nav = document.getElementById('nav-' + tabName);
    if (nav) nav.classList.add('active');
    
    if (tabName === 'dashboard') {
        if (allPropertiesData.length > 0) renderDashboard();
        else loadAllData().then(renderDashboard);
    }
    else if (tabName === 'properties') {
        if (allPropertiesData.length > 0) loadPropertiesTable();
        else loadAllData().then(loadPropertiesTable);
    }
    else if (tabName === 'tenants') {
        if (allTenantsData.length > 0) loadTenantsTable();
        else loadAllData().then(loadTenantsTable);
    }
    else if (tabName === 'blog') loadBlogTable();
}

async function renderDashboard() {
    const period = parseInt(document.getElementById('dashboardPeriod')?.value || '30');
    const now = new Date();
    document.getElementById('dashboardDate').textContent = now.toLocaleDateString('en-SG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    const totalProperties = allPropertiesData.length;
    const totalRooms = allRoomsData.length;
    const occupiedRooms = allRoomsData.filter(r => r.status === 'occupied').length;
    const vacantRooms = allRoomsData.filter(r => r.status === 'available' || r.status === 'vacant').length;
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;
    const activeTenants = allTenantsData.filter(t => t.status === 'active');
    const totalTenants = allTenantsData.length;

    const today = new Date();
    const todayTime = today.getTime();
    const todayDay = today.getDate();
    const fiveDaysFromNow = new Date(today);
    fiveDaysFromNow.setDate(fiveDaysFromNow.getDate() + 5);
    const fiveDaysDay = fiveDaysFromNow.getDate();
    const periodEnd = new Date(todayTime + period * 24 * 60 * 60 * 1000);
    const twoMonthsLater = new Date(todayTime + 60 * 24 * 60 * 60 * 1000);

    const expiringTenants = allTenantsData.filter(t => {
        if (!t.end_date || t.status === 'vacant') return false;
        const end = new Date(t.end_date);
        return end >= today && end <= twoMonthsLater;
    }).sort((a, b) => new Date(a.end_date) - new Date(b.end_date));

    const rentDueTenants = allTenantsData.filter(t => {
        if (!t.due_day || t.status === 'vacant') return false;
        const dueDay = t.due_day;
        if (todayDay <= fiveDaysDay) {
            return dueDay >= todayDay && dueDay <= fiveDaysDay;
        } else {
            return dueDay >= todayDay || dueDay <= fiveDaysDay;
        }
    }).sort((a, b) => a.due_day - b.due_day);

    const projectedMonthlyIncome = activeTenants.reduce((sum, t) => sum + (t.rental_amount || 0), 0);
    const totalLandlordPayable = (allLandlords || []).reduce((sum, l) => sum + (l.rental || 0), 0);
    const netIncome = projectedMonthlyIncome - totalLandlordPayable;

    renderOccupancyChart(allPropertiesData, allRoomsData);
    renderRoomTypeChart(allRoomsData);

    let kpiHtml = `
        <div class="kpi-card" style="border-left:5px solid #9b59b6;">
            <div class="kpi-icon" style="background:rgba(155,89,182,0.1);color:#9b59b6;"><span class="material-icons">holiday_village</span></div>
            <div class="kpi-content">
                <div class="kpi-value">${totalProperties}</div>
                <div class="kpi-label">Properties</div>
            </div>
        </div>
        <div class="kpi-card" style="border-left:5px solid #3498db;">
            <div class="kpi-icon" style="background:rgba(52,152,219,0.1);color:#3498db;"><span class="material-icons">meeting_room</span></div>
            <div class="kpi-content">
                <div class="kpi-value">${totalRooms}</div>
                <div class="kpi-label">Total Rooms</div>
            </div>
        </div>
        <div class="kpi-card" style="border-left:5px solid #27ae60;">
            <div class="kpi-icon" style="background:rgba(39,174,96,0.1);color:#27ae60;"><span class="material-icons">person</span></div>
            <div class="kpi-content">
                <div class="kpi-value">${occupiedRooms}</div>
                <div class="kpi-label">Occupied</div>
            </div>
        </div>
        <div class="kpi-card" style="border-left:5px solid #e74c3c;">
            <div class="kpi-icon" style="background:rgba(231,76,60,0.1);color:#e74c3c;"><span class="material-icons">event_busy</span></div>
            <div class="kpi-content">
                <div class="kpi-value">${vacantRooms}</div>
                <div class="kpi-label">Vacant</div>
            </div>
        </div>
        <div class="kpi-card" style="border-left:5px solid #f39c12;">
            <div class="kpi-icon" style="background:rgba(243,156,18,0.1);color:#f39c12;"><span class="material-icons">pie_chart</span></div>
            <div class="kpi-content">
                <div class="kpi-value">${occupancyRate}%</div>
                <div class="kpi-label">Overall Occupancy</div>
            </div>
        </div>
        <div class="kpi-card" style="border-left:5px solid #1abc9c;">
            <div class="kpi-icon" style="background:rgba(26,188,156,0.1);color:#1abc9c;"><span class="material-icons">people</span></div>
            <div class="kpi-content">
                <div class="kpi-value">${totalTenants}</div>
                <div class="kpi-label">Total Tenants</div>
            </div>
        </div>
        <div class="kpi-card" style="border-left:5px solid #e74c3c;">
            <div class="kpi-icon" style="background:rgba(231,76,60,0.1);color:#e74c3c;"><span class="material-icons">schedule</span></div>
            <div class="kpi-content">
                <div class="kpi-value">${expiringTenants.length}</div>
                <div class="kpi-label">Expiring Soon</div>
            </div>
        </div>
        <div class="kpi-card" style="border-left:5px solid #f39c12;">
            <div class="kpi-icon" style="background:rgba(243,156,18,0.1);color:#f39c12;"><span class="material-icons">event</span></div>
            <div class="kpi-content">
                <div class="kpi-value">${rentDueTenants.length}</div>
                <div class="kpi-label">Rent Due (5 days)</div>
            </div>
        </div>
    `;
    document.getElementById('dashboardKpiCards').innerHTML = kpiHtml;

    let expiringHtml = '';
    if (expiringTenants.length === 0) {
        expiringHtml = '<div class="empty-state"><span class="material-icons">check_circle</span><p>No tenants expiring in the next 2 months</p></div>';
    } else {
        expiringHtml = `<table class="admin-table"><thead><tr><th>Tenant</th><th>Room</th><th>End Date</th><th>Rent</th></tr></thead><tbody>`;
        expiringTenants.forEach(t => {
            const room = allRoomsData.find(r => r.id === t.room_id);
            const prop = room ? allPropertiesData.find(p => p.id === room.property_id) : null;
            const daysLeft = Math.ceil((new Date(t.end_date) - today) / (1000 * 60 * 60 * 24));
            expiringHtml += `<tr>
                <td>${t.tenant_name || '-'}</td>
                <td>${room?.name || prop?.name || '-'}</td>
                <td><span style="color:#e74c3c;font-weight:600;">${new Date(t.end_date).toLocaleDateString('en-SG')}</span> (${daysLeft}d)</td>
                <td>$${(t.rental_amount || 0).toLocaleString()}</td>
            </tr>`;
        });
        expiringHtml += '</tbody></table>';
    }
    document.getElementById('expiringTenantsList').innerHTML = expiringHtml;

    let dueHtml = '';
    if (rentDueTenants.length === 0) {
        dueHtml = '<div class="empty-state"><span class="material-icons">check_circle</span><p>No rent due in the next 5 days</p></div>';
    } else {
        dueHtml = `<table class="admin-table"><thead><tr><th>Tenant</th><th>Room</th><th>Due Day</th><th>Rent</th></tr></thead><tbody>`;
        rentDueTenants.forEach(t => {
            const room = allRoomsData.find(r => r.id === t.room_id);
            const prop = room ? allPropertiesData.find(p => p.id === room.property_id) : null;
            dueHtml += `<tr>
                <td>${t.tenant_name || '-'}</td>
                <td>${room?.name || prop?.name || '-'}</td>
                <td><span style="color:#f39c12;font-weight:600;">${t.due_day}th</span></td>
                <td>$${(t.rental_amount || 0).toLocaleString()}</td>
            </tr>`;
        });
        dueHtml += '</tbody></table>';
    }
    document.getElementById('rentDueList').innerHTML = dueHtml;

    document.getElementById('financialSummary').innerHTML = `
        <div style="display:grid;grid-template-columns:1fr;gap:16px;padding:16px;">
            <div style="background:#f8f9fa;border-radius:8px;padding:16px;text-align:center;">
                <div style="font-size:1.8rem;font-weight:700;color:#e74c3c;">$${totalLandlordPayable.toLocaleString()}</div>
                <div style="font-size:0.85rem;color:#666;margin-top:4px;">Total Landlord Rental Payable</div>
            </div>
            <div style="background:#f8f9fa;border-radius:8px;padding:16px;text-align:center;">
                <div style="font-size:1.8rem;font-weight:700;color:#3498db;">$${projectedMonthlyIncome.toLocaleString()}</div>
                <div style="font-size:0.85rem;color:#666;margin-top:4px;">Projected Monthly Tenant Income</div>
            </div>
            <div style="background:#f8f9fa;border-radius:8px;padding:16px;text-align:center;">
                <div style="font-size:1.8rem;font-weight:700;color:#27ae60;">$${netIncome.toLocaleString()}</div>
                <div style="font-size:0.85rem;color:#666;margin-top:4px;">Net Monthly Income</div>
            </div>
        </div>
    `;

    let buildingOccHtml = '<div style="padding:16px;">';
    allPropertiesData.forEach(p => {
        const propRooms = allRoomsData.filter(r => r.property_id === p.id);
        const propOccupied = propRooms.filter(r => r.status === 'occupied').length;
        const propRate = propRooms.length > 0 ? Math.round((propOccupied / propRooms.length) * 100) : 0;
        buildingOccHtml += `<div style="margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:0.9rem;">
                <span>${p.name}</span>
                <span style="font-weight:600;">${propOccupied}/${propRooms.length} (${propRate}%)</span>
            </div>
            <div style="background:#e0e0e0;border-radius:4px;height:8px;overflow:hidden;">
                <div style="background:${propRate >= 80 ? '#27ae60' : propRate >= 50 ? '#f39c12' : '#e74c3c'};height:100%;width:${propRate}%;border-radius:4px;"></div>
            </div>
        </div>`;
    });
    buildingOccHtml += '</div>';

    const roomTypeGroups = {};
    allRoomsData.forEach(r => {
        const type = r.room_type || 'Unknown';
        if (!roomTypeGroups[type]) roomTypeGroups[type] = { total: 0, occupied: 0 };
        roomTypeGroups[type].total++;
        if (r.status === 'occupied') roomTypeGroups[type].occupied++;
    });
    buildingOccHtml += '<div style="padding:0 16px 16px;"><h4 style="margin-bottom:10px;">By Room Type</h4>';
    for (const [type, data] of Object.entries(roomTypeGroups)) {
        const rate = data.total > 0 ? Math.round((data.occupied / data.total) * 100) : 0;
        buildingOccHtml += `<div style="margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:3px;font-size:0.85rem;">
                <span>${type}</span><span>${data.occupied}/${data.total} (${rate}%)</span>
            </div>
            <div style="background:#e0e0e0;border-radius:4px;height:6px;overflow:hidden;">
                <div style="background:${rate >= 80 ? '#27ae60' : rate >= 50 ? '#f39c12' : '#e74c3c'};height:100%;width:${rate}%;border-radius:4px;"></div>
            </div>
        </div>`;
    }
    buildingOccHtml += '</div>';
    document.getElementById('occupancyByBuilding').innerHTML = buildingOccHtml;
}

function renderOccupancyChart(properties, rooms) {
    const ctx = document.getElementById('occupancyChart');
    if (!ctx) return;

    if (window.occupancyChartInstance) {
        window.occupancyChartInstance.destroy();
    }

    const labels = properties.map(p => p.name.length > 15 ? p.name.substring(0, 15) + '...' : p.name);
    const occupiedData = properties.map(p => {
        const propRooms = rooms.filter(r => r.property_id === p.id);
        return propRooms.filter(r => r.status === 'occupied').length;
    });
    const vacantData = properties.map(p => {
        const propRooms = rooms.filter(r => r.property_id === p.id);
        return propRooms.filter(r => r.status === 'available' || r.status === 'vacant').length;
    });

    window.occupancyChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Occupied',
                    data: occupiedData,
                    backgroundColor: '#27ae60',
                    borderRadius: 4
                },
                {
                    label: 'Vacant',
                    data: vacantData,
                    backgroundColor: '#e74c3c',
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { usePointStyle: true, padding: 20 }
                }
            },
            scales: {
                x: {
                    ticks: { maxRotation: 45, minRotation: 45 },
                    grid: { display: false }
                },
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1 }
                }
            }
        }
    });
}

function renderRoomTypeChart(rooms) {
    const ctx = document.getElementById('roomTypeChart');
    if (!ctx) return;

    if (window.roomTypeChartInstance) {
        window.roomTypeChartInstance.destroy();
    }

    const typeGroups = {};
    rooms.forEach(r => {
        const type = r.room_type || 'Unknown';
        if (!typeGroups[type]) typeGroups[type] = 0;
        typeGroups[type]++;
    });

    const labels = Object.keys(typeGroups);
    const data = Object.values(typeGroups);
    const colors = ['#9b59b6', '#3498db', '#27ae60', '#f39c12', '#e74c3c', '#1abc9c'];

    window.roomTypeChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { usePointStyle: true, padding: 15 }
                }
            },
            cutout: '60%'
        }
    });
}

async function loadOperations() {
    const { data: landlords, error } = await supabaseClient
        .from('landlords')
        .select('*')
        .order('address');

    if (error) {
        console.error('Error loading landlords:', error);
        document.getElementById('tenancyList').innerHTML = '<div class="empty-state"><span class="material-icons">error_outline</span><p>Error loading data</p></div>';
        return;
    }

    const { data: tenancies } = await supabaseClient
        .from('tenancy_agreements')
        .select('*')
        .eq('is_archived', false);

    const container = document.getElementById('tenancyList');
    let html = '<div class="ops-properties">';

    // Each landlord = one property
    landlords.forEach(landlord => {
        const propName = extractPropertyName(landlord.address);
        const roomCount = propertyRoomCounts[propName] || 7;
        const landlordTenancies = tenancies.filter(t => t.landlord_id === landlord.id);
        const occupied = landlordTenancies.filter(t => t.status === 'active').length;
        
        html += `
            <div class="ops-property">
                <div class="ops-property-header">
                    <h3 class="ops-property-name">${extractPropertyName(landlord.address)}</h3>
                    <div class="ops-property-address">${landlord.address}</div>
                    <div class="ops-property-stats">${occupied}/${roomCount} rooms</div>
                </div>
                
                <div class="ops-landlord" id="landlord-${landlord.id}">
                    <div class="landlord-header">
                        <span class="landlord-label">Landlord</span>
                        <button class="btn-link" onclick="toggleEditLandlord('${landlord.id}')">${currentLandlordId === landlord.id ? 'Cancel' : 'Edit'}</button>
                    </div>
        `;

        if (currentLandlordId === landlord.id) {
            html += `
                <div class="landlord-form">
                    <div class="form-row">
                        <div class="form-group"><label>Name</label><input type="text" id="l-name-${landlord.id}" value="${landlord.name || ''}"></div>
                        <div class="form-group"><label>NRIC</label><input type="text" id="l-nric-${landlord.id}" value="${landlord.nric || ''}"></div>
                    </div>
                    <div class="form-row">
                        <div class="form-group"><label>Monthly Rental (S$)</label><input type="number" id="l-rental-${landlord.id}" value="${landlord.rental || ''}"></div>
                        <div class="form-group"><label>Deposit (S$)</label><input type="number" id="l-deposit-${landlord.id}" value="${landlord.landlord_deposit || ''}"></div>
                    </div>
                    <div class="form-row">
                        <div class="form-group"><label>Lease Start</label><input type="date" id="l-start-${landlord.id}" value="${landlord.lease_start || ''}"></div>
                        <div class="form-group"><label>Lease End</label><input type="date" id="l-end-${landlord.id}" value="${landlord.lease_end || ''}"></div>
                    </div>
                    <div class="form-row">
                        <div class="form-group"><label>Bank</label><input type="text" id="l-bank-${landlord.id}" value="${landlord.bank_name || ''}"></div>
                        <div class="form-group"><label>Account</label><input type="text" id="l-account-${landlord.id}" value="${landlord.bank_account || ''}"></div>
                    </div>
                    <button class="btn btn-primary btn-sm" onclick="saveLandlord('${landlord.id}')">Save Landlord</button>
                </div>
            `;
        } else {
            html += `
                <div class="landlord-details">
                    <div><strong>${landlord.name}</strong> (${landlord.nric || 'N/A'})</div>
                    <div class="landlord-financial">
                        Rent: $${landlord.rental || 0}/mo | Deposit: $${landlord.landlord_deposit || 0}<br>
                        Lease: ${landlord.lease_start || ''} to ${landlord.lease_end || ''}<br>
                        Bank: ${landlord.bank_name || ''} ${landlord.bank_account || ''}
                    </div>
                </div>
            `;
        }
        html += '</div>';

        html += `<div class="ops-rooms">`;
        for (let i = 1; i <= roomCount; i++) {
            const tenancy = landlordTenancies.find(t => t.room_number === i.toString());
            if (tenancy) {
                const statusClass = tenancy.status === 'active' ? 'room-occupied' : 'room-expired';
                html += `
                    <div class="ops-room ${statusClass}" onclick="editTenancy('${tenancy.id}', '${propName}', ${i})">
                        <div class="room-num">${i}</div>
                        <div class="room-tenant-name">${tenancy.tenant_name || ''}</div>
                        <div class="room-dates">${tenancy.start_date?.slice(0,5) || ''} - ${tenancy.end_date?.slice(0,5) || ''}</div>
                        <div class="room-rent">$${tenancy.rental_amount || 0}</div>
                    </div>
                `;
            } else {
                html += `
                    <div class="ops-room room-vacant" onclick="addTenancy('${landlord.id}', ${i})">
                        <div class="room-num">${i}</div>
                        <div class="room-tenant-name">Vacant</div>
                    </div>
                `;
            }
        }
        html += '</div></div>';
    });

    html += '</div>';
    container.innerHTML = html;
}

function extractPropertyName(address) {
    if (!address) return 'Unknown';
    const parts = address.split(',');
    const base = parts[0].trim();
    const unitMatch = base.match(/#(\d+-\d+)/);
    const unit = unitMatch ? ` #${unitMatch[1]}` : '';
    let name = base.replace(/#\d+-\d+/g, '').trim();
    const aliases = {
        '708 Upper Changi Road East': 'Changi Court',
        '157E Tamarind Road': 'Serenity Park',
        '63 Hume Avenue': 'Hillview Green',
        '138 Hillview Avenue': 'Hillview Residence',
        '495 Yio Chu Kang Road': 'Seasons Park',
        '486A Sims Avenue': '486A Sims Avenue',
        '262A Tanjong Katong Road': '262A Tanjong Katong',
        '222A Tanjong Katong Road': '222A Tanjong Katong'
    };
    return (aliases[name] || name) + unit;
}

async function showExpiringTenancies() {
    const { data } = await supabaseClient
        .from('tenancy_agreements')
        .select('*')
        .eq('is_archived', false)
        .eq('status', 'active');

    const expiring = (data || []).filter(t => {
        if (!t.end_date) return false;
        const days = (new Date(t.end_date) - new Date()) / (1000 * 60 * 60 * 24);
        return days > 0 && days <= 60;
    });

    const track = document.getElementById('carouselTrack');
    if (track) {
        track.innerHTML = expiring.length ? expiring.map(t => `
            <div class="reminder-card">
                <div class="reminder-card-top">
                    <span class="reminder-status expiring"><span class="material-icons" style="font-size:0.8rem;">schedule</span> Expiring Soon</span>
                </div>
                <div class="reminder-card-tenant">${t.tenant_name}</div>
                <div class="reminder-card-date"><span class="material-icons" style="font-size:0.9rem;vertical-align:middle;">event</span> ${t.end_date}</div>
            </div>
        `).join('') : '<div class="empty-state"><span class="material-icons" style="font-size:2rem;">check_circle</span><p>No expiring tenancies</p></div>';
    }
}

function toggleEditLandlord(landlordId) {
    if (currentLandlordId === landlordId) {
        currentLandlordId = null;
    } else {
        currentLandlordId = landlordId;
    }
    loadOperations();
}

async function saveLandlord(landlordId) {
    // Check if it's from the inline edit in operations (has IDs with landlordId suffix)
    if (landlordId && document.getElementById(`l-name-${landlordId}`)) {
        const data = {
            name: document.getElementById(`l-name-${landlordId}`).value,
            nric: document.getElementById(`l-nric-${landlordId}`).value,
            rental: parseFloat(document.getElementById(`l-rental-${landlordId}`).value) || 0,
            landlord_deposit: parseFloat(document.getElementById(`l-deposit-${landlordId}`).value) || 0,
            lease_start: document.getElementById(`l-start-${landlordId}`).value,
            lease_end: document.getElementById(`l-end-${landlordId}`).value,
            bank_name: document.getElementById(`l-bank-${landlordId}`).value,
            bank_account: document.getElementById(`l-account-${landlordId}`).value
        };
        await supabaseClient.from('landlords').update(data).eq('id', landlordId);
        currentLandlordId = null;
        loadOperations();
        return;
    }
    
    // Otherwise it's from the modal form
    const id = document.getElementById('landlordId').value;
    const data = {
        name: document.getElementById('landlordName').value,
        address: document.getElementById('landlordAddress').value,
        nric: document.getElementById('landlordNric').value,
        rental: parseFloat(document.getElementById('landlordRental').value) || 0,
        landlord_deposit: parseFloat(document.getElementById('landlordDeposit').value) || 0,
        lease_start: document.getElementById('landlordLeaseStart').value,
        lease_end: document.getElementById('landlordLeaseEnd').value,
        bank_name: document.getElementById('landlordBank').value,
        bank_account: document.getElementById('landlordAccount').value
    };
    
    if (id) {
        await supabaseClient.from('landlords').update(data).eq('id', id);
    } else {
        await supabaseClient.from('landlords').insert(data);
    }
    
    closeModal('landlordModal');
}

async function openLandlordModal(id) {
    const modal = document.getElementById('landlordModal');
    if (!modal) return;
    
    document.getElementById('landlordId').value = id || '';
    document.getElementById('landlordName').value = '';
    document.getElementById('landlordEmail').value = '';
    document.getElementById('landlordPhone').value = '';
    document.getElementById('landlordNric').value = '';
    document.getElementById('landlordAddress').value = '';
    document.getElementById('landlordRental').value = '';
    document.getElementById('landlordDeposit').value = '';
    document.getElementById('landlordLeaseStart').value = '';
    document.getElementById('landlordLeaseEnd').value = '';
    document.getElementById('landlordBank').value = '';
    document.getElementById('landlordAccount').value = '';
    document.getElementById('landlordNotes').value = '';
    document.getElementById('landlordModalTitle').textContent = id ? 'Edit Landlord' : 'Add Landlord';
    
    if (id) {
        const { data } = await supabaseClient.from('landlords').select('*').eq('id', id).single();
        if (data) {
            document.getElementById('landlordName').value = data.name || '';
            document.getElementById('landlordNric').value = data.nric || '';
            document.getElementById('landlordAddress').value = data.address || '';
            document.getElementById('landlordRental').value = data.rental || '';
            document.getElementById('landlordDeposit').value = data.landlord_deposit || '';
            document.getElementById('landlordLeaseStart').value = data.lease_start || '';
            document.getElementById('landlordLeaseEnd').value = data.lease_end || '';
            document.getElementById('landlordBank').value = data.bank_name || '';
            document.getElementById('landlordAccount').value = data.bank_account || '';
        }
    }
    
    modal.style.display = 'flex';
}

function editTenancy(tenancyId, propertyName, roomNumber) {
    currentRoomNumber = roomNumber;
    openTenancyEditModal(tenancyId, propertyName);
}

function addTenancy(landlordId, roomNumber) {
    currentRoomNumber = roomNumber;
    openTenancyEditModal(null, null, landlordId);
}

async function openTenancyEditModal(tenancyId, propertyName, landlordId) {
    const modal = document.getElementById('tenancyModal');
    if (!modal) return;

    document.getElementById('tenancyModalTitle').textContent = tenancyId ? 'Edit Tenancy' : 'Add Tenancy';
    document.getElementById('tenancyId').value = tenancyId || '';

    const landlordSelect = document.getElementById('tenancyLandlord');
    if (landlordSelect) {
        const { data: landlords } = await supabaseClient.from('landlords').select('id,name').order('name');
        landlordSelect.innerHTML = (landlords || []).map(l => `<option value="${l.id}">${l.name}</option>`).join('');
        if (landlordId) landlordSelect.value = landlordId;
    }

    document.getElementById('tenancyRoom').value = currentRoomNumber || '';
    document.getElementById('tenancyTenant').value = '';
    document.getElementById('tenancyStatus').value = 'active';
    document.getElementById('tenancyStart').value = '';
    document.getElementById('tenancyEnd').value = '';
    document.getElementById('tenancyRent').value = '';
    document.getElementById('tenancyDeposit').value = '';

    if (tenancyId) {
        const { data } = await supabaseClient.from('tenancy_agreements').select('*').eq('id', tenancyId).single();
        if (data) {
            document.getElementById('tenancyTenant').value = data.tenant_name || '';
            document.getElementById('tenancyStatus').value = data.status || 'active';
            document.getElementById('tenancyRoom').value = data.room_number || '';
            if (landlordSelect) landlordSelect.value = data.landlord_id || '';
            document.getElementById('tenancyStart').value = data.start_date || '';
            document.getElementById('tenancyEnd').value = data.end_date || '';
            document.getElementById('tenancyRent').value = data.rental_amount || '';
            document.getElementById('tenancyDeposit').value = data.security_deposit || '';
        }
    }

    modal.style.display = 'flex';
}

async function saveTenancy() {
    const id = document.getElementById('tenancyId').value;
    const data = {
        landlord_id: document.getElementById('tenancyLandlord').value,
        tenant_name: document.getElementById('tenancyTenant').value,
        room_number: document.getElementById('tenancyRoom').value,
        status: document.getElementById('tenancyStatus').value,
        start_date: document.getElementById('tenancyStart').value,
        end_date: document.getElementById('tenancyEnd').value,
        rental_amount: parseFloat(document.getElementById('tenancyRent').value) || 0,
        security_deposit: parseFloat(document.getElementById('tenancyDeposit').value) || 0
    };

    if (id) {
        await supabaseClient.from('tenancy_agreements').update(data).eq('id', id);
    } else {
        await supabaseClient.from('tenancy_agreements').insert(data);
    }

    closeModal('tenancyModal');
    loadOperations();
}

function renderLandlordList(landlords) {
    const container = document.getElementById('landlordList');
    if (!container) return;

    let html = '<div class="landlord-cards">';
    landlords.forEach(l => {
        const address = l.address || '';
        const rental = l.rental ? `$${l.rental}/mo` : 'N/A';
        html += `
            <div class="landlord-card" onclick="loadTenancyListByLandlord('${l.id}')">
                <div class="landlord-card-header">
                    <div class="landlord-name">${l.name}</div>
                    <div class="landlord-nric">${l.nric || ''}</div>
                </div>
                <div class="landlord-address">${address}</div>
                <div class="landlord-rental">${rental}</div>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

async function loadTenancyListByLandlord(landlordId) {
    const { data: tenancies, error } = await supabaseClient
        .from('tenancy_agreements')
        .select('*')
        .eq('landlord_id', landlordId);

    if (error) {
        console.error('Error loading tenancies:', error);
        return;
    }

    showTenancyModal(tenancies);
}

function showTenancyModal(tenancies) {
    const modal = document.getElementById('tenancyModal');
    if (!modal) {
        console.error('tenancyModal not found');
        return;
    }

    modal.style.display = 'flex';
    const body = modal.querySelector('.modal-body');
    if (!body) return;

    body.innerHTML = `
        <table class="admin-table" style="width:100%;">
            <thead><tr><th>Room</th><th>Tenant</th><th>Rent</th><th>Dates</th><th>Status</th></tr></thead>
            <tbody>
                ${tenancies.map(t => `
                    <tr>
                        <td>${t.room_number || '-'}</td>
                        <td>${t.tenant_name || '-'}</td>
                        <td>$${t.rental_amount || 0}</td>
                        <td>${t.start_date?.slice(0,10) || ''} - ${t.end_date?.slice(0,10) || ''}</td>
                        <td><span class="tenancy-room-status ${t.status}">${t.status}</span></td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
        ${tenancies.length === 0 ? '<div class="empty-state">No tenancies found</div>' : ''}
    `;
}

function openForgotPasswordModal() {
    const email = document.getElementById('adminEmail').value;
    if (!email) {
        const errorDiv = document.getElementById('loginError');
        errorDiv.textContent = 'Please enter your email address first';
        errorDiv.style.display = 'block';
        return;
    }

    supabaseClient.auth.resetPasswordForEmail(email).then(() => {
        const errorDiv = document.getElementById('loginError');
        errorDiv.textContent = 'Password reset email sent! Check your inbox.';
        errorDiv.style.display = 'block';
        errorDiv.style.color = 'green';
    }).catch(err => {
        const errorDiv = document.getElementById('loginError');
        errorDiv.textContent = err.message || 'Failed to send reset email';
        errorDiv.style.display = 'block';
    });
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
}

function switchTab(tabName) {
    closeSidebar();
    document.querySelectorAll('.admin-tab').forEach(tab => tab.style.display = 'none');
    document.querySelectorAll('.admin-nav-item').forEach(nav => nav.classList.remove('active'));
    
    const tab = document.getElementById('tab-' + tabName);
    if (tab) tab.style.display = 'block';
    const nav = document.getElementById('nav-' + tabName);
    if (nav) nav.classList.add('active');
    
    if (tabName === 'dashboard') { loadDashboard(); }
    else if (tabName === 'properties') loadPropertiesTable();
    else if (tabName === 'tenants') loadTenantsTable();
    else if (tabName === 'blog') loadBlogTable();
}

async function adminLogout() {
    await supabaseClient.auth.signOut();
    currentUser = null;
    document.getElementById('adminLogin').style.display = 'flex';
    document.getElementById('adminApp').classList.remove('visible');
    document.body.classList.add('admin-body');
}

function toggleSidebar() {
    const sidebar = document.getElementById('adminSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar) sidebar.classList.toggle('open');
    if (overlay) overlay.classList.toggle('active');
}

function closeSidebar() {
    const sidebar = document.getElementById('adminSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('active');
}

function handleMobileMenu() {
    const menuToggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('adminSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (menuToggle) {
        const isMobile = window.innerWidth <= 900;
        menuToggle.style.display = isMobile ? 'flex' : 'none';
    }
    if (window.innerWidth > 900) {
        if (sidebar) sidebar.classList.remove('open');
        if (overlay) overlay.classList.remove('active');
    }
}

window.addEventListener('resize', handleMobileMenu);
document.addEventListener('DOMContentLoaded', handleMobileMenu);

function closeSidebarOnOverlay(event) {
    const sidebar = document.getElementById('adminSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar && sidebar.classList.contains('open') && event.target === overlay) {
        sidebar.classList.remove('open');
        overlay.classList.remove('active');
    }
}

let carouselIndex = 0;
function slideCarousel(dir) {
    carouselIndex += dir;
    const track = document.getElementById('carouselTrack');
    if (track) {
        const items = track.children.length - 3;
        if (carouselIndex < 0) carouselIndex = Math.max(0, items);
        if (carouselIndex > items) carouselIndex = Math.max(0, items);
        track.style.transform = `translateX(-${carouselIndex * 320}px)`;
    }
}

function toggleTenancySection() {
    const section = document.getElementById('tenancyListSection');
    const icon = document.getElementById('tenancySectionIcon');
    if (section) {
        const list = section.querySelector('.tenancy-list');
        if (list) list.style.display = list.style.display === 'none' ? 'block' : 'none';
    }
    if (icon) icon.textContent = icon.textContent === 'expand_more' ? 'expand_less' : 'expand_more';
}

function toggleArchived() {
    const archived = document.getElementById('archivedList');
    const icon = document.getElementById('archivedIcon');
    if (archived) archived.style.display = archived.style.display === 'none' ? 'block' : 'none';
    if (icon) icon.textContent = icon.textContent === 'expand_more' ? 'expand_less' : 'expand_more';
}

async function loadPropertiesTable() {
    const container = document.getElementById('propertiesTableWrap');
    if (!container) return;
    
    if (allPropertiesData.length === 0) {
        const { data: properties, error } = await supabaseClient.from('properties').select('*').order('name');
        if (error) { container.innerHTML = '<div class="empty-state">Error loading properties</div>'; return; }
        if (!properties || properties.length === 0) { container.innerHTML = '<div class="empty-state">No properties found</div>'; return; }
        allPropertiesData = properties;
    }
    
    const { data: rooms } = allRoomsData.length > 0 
        ? { data: allRoomsData } 
        : await supabaseClient.from('rooms').select('*');
    const { data: landlords } = allLandlords.length > 0 
        ? { data: allLandlords } 
        : await supabaseClient.from('landlords').select('*');
    const { data: tenants } = allTenantsData.length > 0 
        ? { data: allTenantsData } 
        : await supabaseClient.from('tenants').select('*').eq('is_archived', false);
    
    allPropertiesData = properties || [];
    allRoomsData = rooms || [];
    allTenantsData = tenants || [];
    
    const totalProperties = allPropertiesData.length;
    const totalRooms = allRoomsData.length;
    const occupiedRooms = allRoomsData.filter(r => r.status === 'occupied').length;
    const vacantRooms = allRoomsData.filter(r => r.status === 'available' || r.status === 'vacant').length;
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;
    
    document.getElementById('totalProperties').textContent = totalProperties;
    document.getElementById('totalRooms').textContent = totalRooms;
    document.getElementById('occupiedRooms').textContent = occupiedRooms;
    document.getElementById('vacantRooms').textContent = vacantRooms;
    document.getElementById('occupancyRate').textContent = occupancyRate + '%';
    
    const resultsCount = document.getElementById('filterResultsCount');
    if (resultsCount && rooms) {
        resultsCount.textContent = `Showing ${rooms.length} room${rooms.length !== 1 ? 's' : ''}`;
    }
    
    let html = '';
    for (const p of properties) {
        const propRooms = rooms ? rooms.filter(r => r.property_id === p.id).sort((a, b) => {
            const getRoomNum = (name) => {
                const match = name?.match(/Room\s*(\d+)/i) || name?.match(/(\d+)$/);
                return match ? parseInt(match[1], 10) : 999;
            };
            return getRoomNum(a.name) - getRoomNum(b.name);
        }) : [];
        const propertyIcon = p.property_type === 'Shophouse' ? 'store' : 'apartment';
        const landlord = landlords?.find(l => l.id === p.landlord_id);
        
        html += `
        <div class="property-group" style="margin-bottom:24px;border:1px solid rgba(0,0,0,0.1);border-radius:8px;overflow:hidden;">
            <div class="property-group-header" style="background:#1a1a2e;color:#ffffff;padding:16px;display:flex;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:12px;">
                    <span class="material-icons" style="font-size:1.5rem;color:#c8a96e;">${propertyIcon}</span>
                    <div>
                        <h3 style="margin:0;font-size:1.1rem;color:#ffffff;">${p.name || ''}</h3>
                        <div style="font-size:0.85rem;opacity:0.8;color:#ffffff;">${p.address || ''} | ${p.property_type || ''}</div>
                    </div>
                </div>
                <div style="display:flex;gap:8px;">
                    <button class="table-action-btn" style="color:#ffffff;background:rgba(255,255,255,0.15);" onclick="toggleLandlordSection('${p.id}')" title="Landlord Info"><span class="material-icons">person</span></button>
                    <button class="table-action-btn" style="color:#ffffff;background:rgba(255,255,255,0.15);" onclick="openRoomModal('${p.id}')" title="Add Room"><span class="material-icons">add_circle</span></button>
                    <button class="table-action-btn" style="color:#ffffff;background:rgba(255,255,255,0.15);" onclick="openPropertyModal('${p.id}')" title="Edit Property"><span class="material-icons">settings</span></button>
                </div>
            </div>
            
            <!-- Landlord Info Collapsible -->
            <div id="landlord-section-${p.id}" class="landlord-section" style="display:block;background:#f8f9fa;border-bottom:1px solid #e0e0e0;padding:16px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h4 style="margin:0;font-size:0.9rem;color:#1a1a2e;display:flex;align-items:center;gap:8px;">
                        <span class="material-icons" style="font-size:1.1rem;color:#c8a96e;">person</span>
                        Landlord Information
                    </h4>
                    <button onclick="editLandlordInProperty('${p.id}')" style="background:none;border:none;color:#c8a96e;cursor:pointer;display:flex;align-items:center;gap:4px;font-size:0.8rem;">
                        <span class="material-icons" style="font-size:1rem;">edit</span> Edit
                    </button>
                </div>
                <div id="landlord-display-${p.id}" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;font-size:0.85rem;color:#555;">
                    ${landlord ? `
                        <div><strong style="color:#1a1a2e;">Name:</strong> ${landlord.name || '-'}</div>
                        <div><strong style="color:#1a1a2e;">NRIC:</strong> ${landlord.nric || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Phone:</strong> ${landlord.phone || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Email:</strong> ${landlord.email || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Address:</strong> ${landlord.address || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Monthly Rental:</strong> $${landlord.rental || 0}</div>
                        <div><strong style="color:#1a1a2e;">Deposit:</strong> $${landlord.deposit || 0}</div>
                        <div><strong style="color:#1a1a2e;">Lease:</strong> ${landlord.lease_start || '-'} to ${landlord.lease_end || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Bank:</strong> ${landlord.bank_name || '-'} ${landlord.bank_account || ''}</div>
                    ` : `<div style="grid-column:1/-1;color:#999;">No landlord assigned. <button onclick="editLandlordInProperty('${p.id}')" style="background:none;border:none;color:#c8a96e;cursor:pointer;text-decoration:underline;">Assign landlord</button></div>`}
                </div>
                <div id="landlord-edit-${p.id}" style="display:none;grid-template-columns:repeat(2,1fr);gap:12px;">
                    <input type="hidden" id="prop-landlord-id-${p.id}" value="${landlord?.id || ''}">
                    <div class="form-group">
                        <label>Name</label>
                        <input type="text" id="prop-l-name-${p.id}" value="${landlord?.name || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>NRIC</label>
                        <input type="text" id="prop-l-nric-${p.id}" value="${landlord?.nric || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Phone</label>
                        <input type="text" id="prop-l-phone-${p.id}" value="${landlord?.phone || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" id="prop-l-email-${p.id}" value="${landlord?.email || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group" style="grid-column:1/-1;">
                        <label>Address</label>
                        <input type="text" id="prop-l-address-${p.id}" value="${landlord?.address || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Monthly Rental (S$)</label>
                        <input type="number" id="prop-l-rental-${p.id}" value="${landlord?.rental || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Deposit (S$)</label>
                        <input type="number" id="prop-l-deposit-${p.id}" value="${landlord?.deposit || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Lease Start</label>
                        <input type="date" id="prop-l-lease-start-${p.id}" value="${landlord?.lease_start || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Lease End</label>
                        <input type="date" id="prop-l-lease-end-${p.id}" value="${landlord?.lease_end || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Bank Name</label>
                        <input type="text" id="prop-l-bank-${p.id}" value="${landlord?.bank_name || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Bank Account</label>
                        <input type="text" id="prop-l-account-${p.id}" value="${landlord?.bank_account || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div style="grid-column:1/-1;display:flex;gap:8px;margin-top:8px;">
                        <button onclick="saveLandlordInProperty('${p.id}')" class="btn btn-primary" style="padding:8px 16px;">Save Landlord</button>
                        <button onclick="cancelLandlordEdit('${p.id}')" class="btn btn-outline" style="padding:8px 16px;border:1px solid #ddd;">Cancel</button>
                    </div>
                </div>
            </div>
            
            <div style="padding:0;">
        `;
        
        if (propRooms.length === 0) {
            html += `<div class="empty-state" style="padding:24px;background:#ffffff;">
                <span class="material-icons" style="font-size:2.5rem;opacity:0.4;">hotel</span>
                <p>No rooms - click + to add a room</p>
            </div>`;
        } else {
            html += `<table class="admin-table"><thead><tr><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">meeting_room</span> Room</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">category</span> Type</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">bed</span> Bed</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">info</span> Status</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">person</span> Tenant</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">event</span> Start</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">event</span> End</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">attach_money</span> Rent</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">edit</span> Actions</th></tr></thead><tbody>`;
            propRooms.forEach(r => {
                const isOccupied = r.status === 'occupied';
                const tenancy = allTenantsData?.find(t => t.room_id === r.id && t.status !== 'vacant');
                const isExpiring = tenancy?.end_date && new Date(tenancy.end_date) <= new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
                const statusText = isExpiring ? 'Expiring' : (isOccupied ? 'Occupied' : 'Vacant');
                const statusBg = isExpiring ? '#f39c12' : (isOccupied ? '#27ae60' : '#95a5a6');
                const tenantName = tenancy?.tenant_name || '-';
                const startDate = tenancy?.start_date ? tenancy.start_date.slice(0, 10) : '-';
                const endDate = tenancy?.end_date ? tenancy.end_date.slice(0, 10) : '-';
                html += `<tr>
                    <td style="background:#ffffff;"><strong>${r.name || ''}</strong></td>
                    <td style="background:#ffffff;">${r.room_type || ''}</td>
                    <td style="background:#ffffff;">${r.bed_type || ''}</td>
                    <td style="background:#ffffff;"><span style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:${statusBg};color:white;border-radius:12px;font-size:0.75rem;font-weight:600;text-transform:uppercase;">${statusText}</span></td>
                    <td style="background:#ffffff;">${tenantName}</td>
                    <td style="background:#ffffff;">${startDate}</td>
                    <td style="background:#ffffff;">${endDate}</td>
                    <td style="background:#ffffff;font-weight:700;color:#2c3e50;">$${r.price || 0}</td>
                    <td style="background:#ffffff;">
                        <button class="table-action-btn" onclick="openRoomModal(null, '${r.id}')" title="Edit Room" style="color:#1a1a2e;"><span class="material-icons">edit</span></button>
                        <button class="table-action-btn" onclick="deleteRoom('${r.id}')" title="Delete Room" style="color:#e74c3c;margin-left:4px;"><span class="material-icons">delete</span></button>
                    </td>
                </tr>`;
            });
            html += '</tbody></table>';
        }
        
        html += `</div></div>`;
    }
    
    container.innerHTML = html;
    
    populateFilterDropdowns();
    filterProperties();
}

let allPropertiesData = [];
let allRoomsData = [];
let allTenantsData = [];
let allLandlords = [];

function populateFilterDropdowns() {
    const propSelect = document.getElementById('filterProperty');
    if (!propSelect) return;
    
    const currentPropertyFilter = propSelect.value;
    const propertyOptions = allPropertiesData.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    propSelect.innerHTML = '<option value="">All Properties</option>' + propertyOptions;
    propSelect.value = currentPropertyFilter;
}

function filterProperties() {
    const container = document.getElementById('propertiesTableWrap');
    if (!container) return;
    
    const propertyFilter = document.getElementById('filterProperty')?.value || '';
    const statusFilter = document.getElementById('filterStatus')?.value || '';
    const typeFilter = document.getElementById('filterType')?.value || '';
    const priceRangeFilter = document.getElementById('filterPriceRange')?.value || '';
    
    let filteredRooms = [...allRoomsData];
    
    if (propertyFilter) {
        filteredRooms = filteredRooms.filter(r => r.property_id === propertyFilter);
    }
    
    if (statusFilter) {
        filteredRooms = filteredRooms.filter(r => r.status === statusFilter);
    }
    
    if (typeFilter) {
        filteredRooms = filteredRooms.filter(r => r.room_type === typeFilter);
    }
    
    if (priceRangeFilter) {
        const [min, max] = priceRangeFilter.split('-').map(Number);
        filteredRooms = filteredRooms.filter(r => {
            const price = parseFloat(r.price) || 0;
            return price >= min && price <= max;
        });
    }
    
    const resultsCount = document.getElementById('filterResultsCount');
    if (resultsCount) {
        resultsCount.textContent = `Showing ${filteredRooms.length} room${filteredRooms.length !== 1 ? 's' : ''}`;
    }
    
    const totalProperties = allPropertiesData.length;
    const totalRooms = allRoomsData.length;
    const occupiedRooms = allRoomsData.filter(r => r.status === 'occupied').length;
    const vacantRooms = allRoomsData.filter(r => r.status === 'available' || r.status === 'vacant').length;
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;
    
    document.getElementById('totalProperties').textContent = totalProperties;
    document.getElementById('totalRooms').textContent = totalRooms;
    document.getElementById('occupiedRooms').textContent = occupiedRooms;
    document.getElementById('vacantRooms').textContent = vacantRooms;
    document.getElementById('occupancyRate').textContent = occupancyRate + '%';
    
    renderFilteredProperties(filteredRooms, allPropertiesData);
}

function renderFilteredProperties(rooms, properties) {
    const container = document.getElementById('propertiesTableWrap');
    if (!container) return;
    
    supabaseClient.from('landlords').select('*').then(({ data: landlords }) => {
    
    let html = '';
    for (const p of properties) {
        const propRooms = rooms.filter(r => r.property_id === p.id).sort((a, b) => {
            const getRoomNum = (name) => {
                const match = name?.match(/Room\s*(\d+)/i) || name?.match(/(\d+)$/);
                return match ? parseInt(match[1], 10) : 999;
            };
            return getRoomNum(a.name) - getRoomNum(b.name);
        });
        const propertyIcon = p.property_type === 'Shophouse' ? 'store' : 'apartment';
        const landlord = landlords?.find(l => l.id === p.landlord_id);
        
        if (propRooms.length === 0 && document.getElementById('filterProperty')?.value) continue;
        
        html += `
        <div class="property-group" style="margin-bottom:24px;border:1px solid rgba(0,0,0,0.1);border-radius:8px;overflow:hidden;">
            <div class="property-group-header" style="background:#1a1a2e;color:#ffffff;padding:16px;display:flex;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:12px;">
                    <span class="material-icons" style="font-size:1.5rem;color:#c8a96e;">${propertyIcon}</span>
                    <div>
                        <h3 style="margin:0;font-size:1.1rem;color:#ffffff;">${p.name || ''}</h3>
                        <div style="font-size:0.85rem;opacity:0.8;color:#ffffff;">${p.address || ''} | ${p.property_type || ''}</div>
                    </div>
                </div>
                <div style="display:flex;gap:8px;">
                    <button class="table-action-btn" style="color:#ffffff;background:rgba(255,255,255,0.15);" onclick="toggleLandlordSection('${p.id}')" title="Landlord Info"><span class="material-icons">person</span></button>
                    <button class="table-action-btn" style="color:#ffffff;background:rgba(255,255,255,0.15);" onclick="openRoomModal('${p.id}')" title="Add Room"><span class="material-icons">add_circle</span></button>
                    <button class="table-action-btn" style="color:#ffffff;background:rgba(255,255,255,0.15);" onclick="openPropertyModal('${p.id}')" title="Edit Property"><span class="material-icons">settings</span></button>
                </div>
            </div>
            
            <div id="landlord-section-${p.id}" class="landlord-section" style="display:block;background:#f8f9fa;border-bottom:1px solid #e0e0e0;padding:16px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <h4 style="margin:0;font-size:0.9rem;color:#1a1a2e;display:flex;align-items:center;gap:8px;">
                        <span class="material-icons" style="font-size:1.1rem;color:#c8a96e;">person</span> Landlord Information
                    </h4>
                    <button onclick="editLandlordInProperty('${p.id}')" style="background:none;border:none;color:#c8a96e;cursor:pointer;display:flex;align-items:center;gap:4px;font-size:0.8rem;">
                        <span class="material-icons" style="font-size:1rem;">edit</span> Edit
                    </button>
                </div>
                <div id="landlord-display-${p.id}" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;font-size:0.85rem;color:#555;">
                    ${landlord ? `
                        <div><strong style="color:#1a1a2e;">Name:</strong> ${landlord.name || '-'}</div>
                        <div><strong style="color:#1a1a2e;">NRIC:</strong> ${landlord.nric || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Phone:</strong> ${landlord.phone || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Email:</strong> ${landlord.email || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Address:</strong> ${landlord.address || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Monthly Rental:</strong> $${landlord.rental || 0}</div>
                        <div><strong style="color:#1a1a2e;">Deposit:</strong> $${landlord.deposit || 0}</div>
                        <div><strong style="color:#1a1a2e;">Lease:</strong> ${landlord.lease_start || '-'} to ${landlord.lease_end || '-'}</div>
                        <div><strong style="color:#1a1a2e;">Bank:</strong> ${landlord.bank_name || '-'} ${landlord.bank_account || ''}</div>
                    ` : `<div style="grid-column:1/-1;color:#999;">No landlord assigned.</div>`}
                </div>
                <div id="landlord-edit-${p.id}" style="display:none;grid-template-columns:repeat(2,1fr);gap:12px;">
                    <input type="hidden" id="prop-landlord-id-${p.id}" value="${landlord?.id || ''}">
                    <div class="form-group">
                        <label>Name</label>
                        <input type="text" id="prop-l-name-${p.id}" value="${landlord?.name || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>NRIC</label>
                        <input type="text" id="prop-l-nric-${p.id}" value="${landlord?.nric || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Phone</label>
                        <input type="text" id="prop-l-phone-${p.id}" value="${landlord?.phone || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" id="prop-l-email-${p.id}" value="${landlord?.email || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group" style="grid-column:1/-1;">
                        <label>Address</label>
                        <input type="text" id="prop-l-address-${p.id}" value="${landlord?.address || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Monthly Rental (S$)</label>
                        <input type="number" id="prop-l-rental-${p.id}" value="${landlord?.rental || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Deposit (S$)</label>
                        <input type="number" id="prop-l-deposit-${p.id}" value="${landlord?.deposit || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Lease Start</label>
                        <input type="date" id="prop-l-lease-start-${p.id}" value="${landlord?.lease_start || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Lease End</label>
                        <input type="date" id="prop-l-lease-end-${p.id}" value="${landlord?.lease_end || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Bank Name</label>
                        <input type="text" id="prop-l-bank-${p.id}" value="${landlord?.bank_name || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div class="form-group">
                        <label>Bank Account</label>
                        <input type="text" id="prop-l-account-${p.id}" value="${landlord?.bank_account || ''}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:4px;">
                    </div>
                    <div style="grid-column:1/-1;display:flex;gap:8px;margin-top:8px;">
                        <button onclick="saveLandlordInProperty('${p.id}')" class="btn btn-primary" style="padding:8px 16px;">Save Landlord</button>
                        <button onclick="cancelLandlordEdit('${p.id}')" class="btn btn-outline" style="padding:8px 16px;border:1px solid #ddd;">Cancel</button>
                    </div>
                </div>
            </div>
            
            <div style="padding:0;">
        `;
        
        if (propRooms.length === 0) {
            html += `<div class="empty-state" style="padding:24px;background:#ffffff;">
                <span class="material-icons" style="font-size:2.5rem;opacity:0.4;">hotel</span>
                <p>No rooms match the filter criteria</p>
            </div>`;
        } else {
            html += `<table class="admin-table"><thead><tr><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">meeting_room</span> Room</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">category</span> Type</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">bed</span> Bed</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">info</span> Status</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">person</span> Tenant</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">event</span> Start</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">event</span> End</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">attach_money</span> Rent</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">edit</span> Actions</th></tr></thead><tbody>`;
            propRooms.forEach(r => {
                const isOccupied = r.status === 'occupied';
                const tenancy = allTenantsData?.find(t => t.room_id === r.id && t.status !== 'vacant');
                const isExpiring = tenancy?.end_date && new Date(tenancy.end_date) <= new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
                const statusText = isExpiring ? 'Expiring' : (isOccupied ? 'Occupied' : 'Vacant');
                const statusBg = isExpiring ? '#f39c12' : (isOccupied ? '#27ae60' : '#95a5a6');
                const tenantName = tenancy?.tenant_name || '-';
                const startDate = tenancy?.start_date ? tenancy.start_date.slice(0, 10) : '-';
                const endDate = tenancy?.end_date ? tenancy.end_date.slice(0, 10) : '-';
                html += `<tr>
                    <td style="background:#ffffff;"><strong>${r.name || ''}</strong></td>
                    <td style="background:#ffffff;">${r.room_type || ''}</td>
                    <td style="background:#ffffff;">${r.bed_type || ''}</td>
                    <td style="background:#ffffff;"><span style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:${statusBg};color:white;border-radius:12px;font-size:0.75rem;font-weight:600;text-transform:uppercase;">${statusText}</span></td>
                    <td style="background:#ffffff;">${tenantName}</td>
                    <td style="background:#ffffff;">${startDate}</td>
                    <td style="background:#ffffff;">${endDate}</td>
                    <td style="background:#ffffff;font-weight:700;color:#2c3e50;">$${r.price || 0}</td>
                    <td style="background:#ffffff;"><button class="table-action-btn" onclick="openRoomModal(null, '${r.id}')" title="Edit Room" style="color:#1a1a2e;"><span class="material-icons">edit</span></button>
                        <button class="table-action-btn" onclick="deleteRoom('${r.id}')" title="Delete Room" style="color:#e74c3c;margin-left:4px;"><span class="material-icons">delete</span></button>
                    </td>
                </tr>`;
            });
            html += '</tbody></table>';
        }
        
        html += `</div></div>`;
    }
    
    if (!html) {
        html = '<div class="empty-state"><span class="material-icons" style="font-size:2.5rem;opacity:0.4;">search_off</span><p>No rooms found</p></div>';
    }
    
    container.innerHTML = html;
    
    });
}

function toggleLandlordSection(propertyId) {
    const section = document.getElementById('landlord-section-' + propertyId);
    if (section) {
        section.style.display = section.style.display === 'none' ? 'block' : 'none';
    }
}

function editLandlordInProperty(propertyId) {
    document.getElementById('landlord-display-' + propertyId).style.display = 'none';
    document.getElementById('landlord-edit-' + propertyId).style.display = 'grid';
}

function cancelLandlordEdit(propertyId) {
    document.getElementById('landlord-display-' + propertyId).style.display = 'grid';
    document.getElementById('landlord-edit-' + propertyId).style.display = 'none';
}

async function saveLandlordInProperty(propertyId) {
    const landlordId = document.getElementById('prop-landlord-id-' + propertyId).value;
    const data = {
        name: document.getElementById('prop-l-name-' + propertyId).value,
        nric: document.getElementById('prop-l-nric-' + propertyId).value,
        phone: document.getElementById('prop-l-phone-' + propertyId).value,
        email: document.getElementById('prop-l-email-' + propertyId).value,
        address: document.getElementById('prop-l-address-' + propertyId).value,
        rental: parseFloat(document.getElementById('prop-l-rental-' + propertyId).value) || 0,
        deposit: parseFloat(document.getElementById('prop-l-deposit-' + propertyId).value) || 0,
        lease_start: document.getElementById('prop-l-lease-start-' + propertyId).value,
        lease_end: document.getElementById('prop-l-lease-end-' + propertyId).value,
        bank_name: document.getElementById('prop-l-bank-' + propertyId).value,
        bank_account: document.getElementById('prop-l-account-' + propertyId).value
    };
    
    if (landlordId) {
        await supabaseClient.from('landlords').update(data).eq('id', landlordId);
    } else {
        const { data: newLandlord } = await supabaseClient.from('landlords').insert(data).select().single();
        if (newLandlord) {
            await supabaseClient.from('properties').update({ landlord_id: newLandlord.id }).eq('id', propertyId);
        }
    }
    
    alert('Landlord saved successfully!');
    cancelLandlordEdit(propertyId);
    loadPropertiesTable();
}

function clearFilters() {
    document.getElementById('filterProperty').value = '';
    document.getElementById('filterStatus').value = '';
    document.getElementById('filterType').value = '';
    document.getElementById('filterPriceRange').value = '';
    filterProperties();
}

async function deleteRoom(roomId) {
    if (!confirm('Are you sure you want to delete this room? This action cannot be undone.')) {
        return;
    }
    
    const { error } = await supabaseClient.from('rooms').delete().eq('id', roomId);
    
    if (error) {
        alert('Error deleting room: ' + error.message);
        return;
    }
    
    alert('Room deleted successfully!');
    loadPropertiesTable();
}

async function loadRoomsTable() {
    const container = document.getElementById('roomsTableWrap');
    if (!container) return;
    
    const { data, error } = await supabaseClient.from('rooms').select('*, properties(name)');
    if (error) { container.innerHTML = '<div class="empty-state">Error loading rooms</div>'; return; }
    
    if (!data || data.length === 0) {
        container.innerHTML = '<div class="empty-state">No rooms found</div>';
        return;
    }
    
    let html = `<table class="admin-table"><thead><tr><th>Room</th><th>Property</th><th>Status</th><th>Rent</th><th>Actions</th></tr></thead><tbody>`;
    data.forEach(r => {
        html += `<tr>
            <td>${r.name || ''}</td>
            <td>${r.properties?.name || ''}</td>
            <td>${r.status || ''}</td>
            <td>$${r.rental_price || 0}</td>
            <td><button class="table-action-btn" onclick="openRoomModal('${r.id}')"><span class="material-icons">edit</span></button></td>
        </tr>`;
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadBlogTable() {
    const container = document.getElementById('blogTableWrap');
    if (!container) return;
    
    const { data, error } = await supabaseClient.from('blog_articles').select('*').order('created_at', { ascending: false });
    if (error) { container.innerHTML = '<div class="empty-state">Error loading blog posts</div>'; return; }
    
    if (!data || data.length === 0) {
        container.innerHTML = '<div class="empty-state">No blog posts found</div>';
        return;
    }
    
    let html = `<table class="admin-table"><thead><tr><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">title</span> Title</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">toggle_on</span> Status</th><th><span class="material-icons" style="font-size:1rem;vertical-align:middle;">edit</span> Actions</th></tr></thead><tbody>`;
    data.forEach(b => {
        const statusIcon = b.published ? 'public' : 'drafts';
        const statusColor = b.published ? '#27ae60' : '#f39c12';
        html += `<tr>
            <td><strong>${b.title || ''}</strong></td>
            <td><span style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:rgba(0,0,0,0.05);border-radius:4px;font-size:0.8rem;"><span class="material-icons" style="font-size:0.9rem;">${statusIcon}</span>${b.published ? 'Published' : 'Draft'}</span></td>
            <td><button class="table-action-btn" onclick="openBlogModal('${b.id}')" title="Edit Article"><span class="material-icons">edit</span></button></td>
        </tr>`;
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadTenantsTable() {
    const container = document.getElementById('tenantsTableWrap');
    if (!container) return;
    
    const { data: tenants, error } = allTenantsData.length > 0
        ? { data: allTenantsData }
        : await supabaseClient.from('tenants').select('*').order('created_at', { ascending: false });
    
    const { data: rooms } = allRoomsData.length > 0
        ? { data: allRoomsData }
        : await supabaseClient.from('rooms').select('id, name, property_id');
    const { data: properties } = allPropertiesData.length > 0
        ? { data: allPropertiesData }
        : await supabaseClient.from('properties').select('id, name').order('name');
    
    if (error) { container.innerHTML = '<div class="empty-state">Error loading tenants</div>'; return; }
    
    const roomMap = {};
    rooms.forEach(r => { roomMap[r.id] = r; });
    
    const propMap = {};
    properties.forEach(p => { propMap[p.id] = p.name; });
    
    allTenantsData = (tenants || []).map(t => {
        const room = roomMap[t.room_id];
        return {
            ...t,
            room_name: room?.name || '-',
            property_name: room ? propMap[room.property_id] || '-' : '-'
        };
    });
    
    const propSelect = document.getElementById('filterTenantProperty');
    if (propSelect) {
        const currentVal = propSelect.value;
        propSelect.innerHTML = '<option value="">All Properties</option>';
        properties.forEach(p => {
            propSelect.innerHTML += `<option value="${p.name}">${p.name}</option>`;
        });
        propSelect.value = currentVal;
    }
    
    const dueDaySelect = document.getElementById('filterTenantDueDay');
    if (dueDaySelect) {
        const dueDays = [...new Set(allTenantsData.map(t => t.due_day).filter(d => d))].sort((a, b) => a - b);
        const currentVal = dueDaySelect.value;
        dueDaySelect.innerHTML = '<option value="">All Due Days</option>';
        dueDays.forEach(d => {
            dueDaySelect.innerHTML += `<option value="${d}">${getOrdinal(d)}</option>`;
        });
        dueDaySelect.value = currentVal;
    }
    
    renderTenantsTable(allTenantsData);
    filterTenants();
    
    const today = new Date();
    today.setHours(0,0,0,0);
    const twoMonthsLater = new Date(today);
    twoMonthsLater.setDate(twoMonthsLater.getDate() + 60);
    const fiveDaysLater = new Date(today);
    fiveDaysLater.setDate(fiveDaysLater.getDate() + 5);
    
    const expiringTenants = allTenantsData.filter(t => {
        if (!t.end_date || t.status === 'vacant') return false;
        const endDate = new Date(t.end_date);
        return endDate >= today && endDate <= twoMonthsLater;
    }).sort((a, b) => new Date(a.end_date) - new Date(b.end_date));
    
    const dueSoonTenants = allTenantsData.filter(t => {
        if (!t.due_day || t.status === 'vacant') return false;
        const dueDate = new Date(today);
        dueDate.setDate(t.due_day);
        if (dueDate < today) {
            dueDate.setMonth(dueDate.getMonth() + 1);
        }
        return dueDate >= today && dueDate <= fiveDaysLater;
    }).sort((a, b) => {
        const aDate = new Date(today); aDate.setDate(a.due_day);
        const bDate = new Date(today); bDate.setDate(b.due_day);
        if (aDate < today) aDate.setMonth(aDate.getMonth() + 1);
        if (bDate < today) bDate.setMonth(bDate.getMonth() + 1);
        return aDate - bDate;
    });
    
    const totalTenants = allTenantsData.length;
    const upcomingTenants = allTenantsData.filter(t => t.status === 'upcoming');
    
    document.getElementById('activeCount').textContent = totalTenants;
    document.getElementById('upcomingCount').textContent = upcomingTenants.length;
    document.getElementById('expiringCount').textContent = expiringTenants.length;
    document.getElementById('dueSoonCount').textContent = dueSoonTenants.length;
    
    let summaryHtml = '';
    if (expiringTenants.length > 0) {
        summaryHtml += `<div style="flex:1;background:#fff7f6;border-radius:10px;border:3px solid #e74c3c;padding:16px;box-shadow:0 4px 12px rgba(231,76,60,0.15);margin-right:12px;">
            <h4 style="margin:0 0 12px 0;color:#c0392b;font-size:0.9rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;border-bottom:2px solid #e74c3c;padding-bottom:8px;display:inline-block;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">⚠️ Expiring Soon</h4>`;
        expiringTenants.slice(0, 5).forEach(t => {
            const endDate = new Date(t.end_date).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });
            const roomMatch = t.room_name?.replace(t.property_name, '').match(/(Room\s*\d+)/i);
            const roomBold = roomMatch ? `<strong>${roomMatch[1]}</strong>` : '';
            summaryHtml += `<div style="display:flex;justify-content:space-between;font-size:0.85rem;padding:6px 0;border-bottom:1px solid #fadbd8;font-weight:500;"><span>${escapeHtml(t.tenant_name)} - ${escapeHtml(t.property_name)} ${roomBold}</span><span style="color:#c0392b;font-weight:700;">${endDate}</span></div>`;
        });
        if (expiringTenants.length > 5) {
            summaryHtml += `<div style="font-size:0.75rem;color:#c0392b;text-align:center;padding-top:8px;font-weight:600;">+${expiringTenants.length - 5} more</div>`;
        }
        summaryHtml += '</div>';
    }
    
    if (dueSoonTenants.length > 0) {
        summaryHtml += `<div style="flex:1;background:#fef9e7;border-radius:10px;border:3px solid #f39c12;padding:16px;box-shadow:0 4px 12px rgba(243,156,18,0.15);">
            <h4 style="margin:0 0 12px 0;color:#b7950b;font-size:0.9rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;border-bottom:2px solid #f39c12;padding-bottom:8px;display:inline-block;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">💰 Rent Due</h4>`;
        dueSoonTenants.slice(0, 5).forEach(t => {
            const roomMatch = t.room_name?.replace(t.property_name, '').match(/(Room\s*\d+)/i);
            const roomBold = roomMatch ? `<strong>${roomMatch[1]}</strong>` : '';
            summaryHtml += `<div style="display:flex;justify-content:space-between;font-size:0.85rem;padding:6px 0;border-bottom:1px solid #fdeaa8;font-weight:500;"><span>${escapeHtml(t.tenant_name)} - ${escapeHtml(t.property_name)} ${roomBold}</span><span style="color:#b7950b;font-weight:700;">${getOrdinal(t.due_day)}</span></div>`;
        });
        if (dueSoonTenants.length > 5) {
            summaryHtml += `<div style="font-size:0.75rem;color:#b7950b;text-align:center;padding-top:8px;font-weight:600;">+${dueSoonTenants.length - 5} more</div>`;
        }
        summaryHtml += '</div>';
    }
    
    document.getElementById('tenantSummaryList').innerHTML = summaryHtml;
}

function renderTenantsTable(tenants) {
    const container = document.getElementById('tenantsTableWrap');
    if (!container) return;
    
    const countEl = document.getElementById('tenantFilterResultsCount');
    if (countEl) countEl.textContent = `Showing ${tenants.length} tenant${tenants.length !== 1 ? 's' : ''}`;
    
    if (!tenants || tenants.length === 0) {
        container.innerHTML = '<div class="empty-state">No tenants found</div>';
        return;
    }
    
    let html = `<table class="admin-table"><thead><tr>
        <th>Tenant</th>
        <th>Property / Room</th>
        <th>Period</th>
        <th>Due Day</th>
        <th>Rent/Month</th>
        <th>Deposit</th>
        <th>Status</th>
        <th>Agreement</th>
        <th>Actions</th>
    </tr></thead><tbody>`;
    
    tenants.forEach(t => {
        const property = t.property_name || '-';
        const room = t.room_name || '-';
        const roomNumMatch = room.replace(property, '').match(/(Room\s*\d+)/i);
        const roomNum = roomNumMatch ? `<strong>${roomNumMatch[1]}</strong>` : '';
        const propRoom = room !== '-' ? `${escapeHtml(property)} ${roomNum}` : escapeHtml(property);
        const startDate = t.start_date ? new Date(t.start_date).toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
        const endDate = t.end_date ? new Date(t.end_date).toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
        const dueDay = t.due_day ? getOrdinal(t.due_day) : '-';
        const statusClass = t.status === 'active' ? '#27ae60' : t.status === 'expiring' ? '#f39c12' : t.status === 'upcoming' ? '#3498db' : '#95a5a6';
        const statusLabel = t.status === 'active' ? 'Active' : t.status === 'expiring' ? 'Expiring' : t.status === 'upcoming' ? 'Upcoming' : t.status === 'vacant' ? 'Vacant' : t.status || '-';
        const agreementLink = t.tenancy_agreement ? `<a href="${t.tenancy_agreement}" target="_blank" title="View Agreement"><span class="material-icons" style="font-size:1rem;">description</span></a>` : '-';
        
        html += `<tr>
            <td><strong>${escapeHtml(t.tenant_name || '')}</strong>${t.tenant_phone ? `<br><span style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(t.tenant_phone)}</span>` : ''}</td>
            <td><strong>${propRoom}</strong></td>
            <td>${startDate} - ${endDate}</td>
            <td>${dueDay}</td>
            <td>$${t.rental_amount?.toLocaleString() || '0'}</td>
            <td>$${t.security_deposit?.toLocaleString() || '0'}</td>
            <td><span style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:${statusClass}20;border-radius:4px;font-size:0.75rem;color:${statusClass};font-weight:600;">${statusLabel}</span></td>
            <td>${agreementLink}</td>
            <td><button class="table-action-btn" onclick="openTenantModal('${t.id}')" title="Edit Tenant"><span class="material-icons">edit</span></button><button class="table-action-btn" onclick="archiveTenant('${t.id}')" title="Archive Tenant"><span class="material-icons">archive</span></button></td>
        </tr>`;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

function getOrdinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function escapeHtml(str) {
    if (!str) return '';
    return str.toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function filterTenants() {
    const propFilter = document.getElementById('filterTenantProperty')?.value || '';
    const statusFilter = document.getElementById('filterTenantStatus')?.value || '';
    const dueDayFilter = document.getElementById('filterTenantDueDay')?.value || '';
    const rentFilter = document.getElementById('filterTenantRentRange')?.value || '';
    const searchFilter = document.getElementById('searchTenantName')?.value.toLowerCase() || '';
    
    let filtered = [...allTenantsData];
    
    if (searchFilter) {
        filtered = filtered.filter(t => (t.tenant_name || '').toLowerCase().includes(searchFilter));
    }
    
    if (propFilter) {
        filtered = filtered.filter(t => t.property_name === propFilter);
    }
    
    if (statusFilter) {
        if (statusFilter === 'expiring') {
            const threeMonthsFromNow = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
            filtered = filtered.filter(t => t.end_date && new Date(t.end_date) <= threeMonthsFromNow && t.status !== 'vacant');
        } else {
            filtered = filtered.filter(t => t.status === statusFilter);
        }
    }
    
    if (dueDayFilter) {
        filtered = filtered.filter(t => t.due_day === parseInt(dueDayFilter));
    }
    
    if (rentFilter) {
        const [min, max] = rentFilter.split('-').map(Number);
        filtered = filtered.filter(t => t.rental_amount >= min && t.rental_amount <= max);
    }
    
    renderTenantsTable(filtered);
}

function clearTenantFilters() {
    document.getElementById('filterTenantProperty').value = '';
    document.getElementById('filterTenantStatus').value = '';
    document.getElementById('filterTenantDueDay').value = '';
    document.getElementById('filterTenantRentRange').value = '';
    document.getElementById('searchTenantName').value = '';
    renderTenantsTable(allTenantsData);
}

let editingPropertyId = null;
async function openPropertyModal(id) {
    editingPropertyId = id;
    const modal = document.getElementById('propertyModal');
    if (!modal) return;
    
    document.getElementById('propertyId').value = id || '';
    document.getElementById('propName').value = '';
    document.getElementById('propSlug').value = '';
    document.getElementById('propAddress').value = '';
    document.getElementById('propDistrict').value = '';
    document.getElementById('propDistrictCode').value = '';
    document.getElementById('propDesc').value = '';
    document.getElementById('propMap').value = '';
    document.getElementById('propImages').value = '';
    document.getElementById('propertyModalTitle').textContent = id ? 'Edit Property' : 'Add Property';
    
    if (id) {
        const { data } = await supabaseClient.from('properties').select('*').eq('id', id).single();
        if (data) {
            document.getElementById('propName').value = data.name || '';
            document.getElementById('propSlug').value = data.slug || '';
            document.getElementById('propAddress').value = data.address || '';
            document.getElementById('propDistrict').value = data.district || '';
            document.getElementById('propDistrictCode').value = data.district_code || '';
            document.getElementById('propDesc').value = data.description || '';
            document.getElementById('propMap').value = data.google_maps_embed || '';
            document.getElementById('propImages').value = (data.common_area_images || []).join('\n');
            updatePropImagePreviews();
        }
    } else {
        updatePropImagePreviews();
    }
    
    modal.style.display = 'flex';
}

async function saveProperty() {
    const id = document.getElementById('propertyId').value;
    const data = {
        name: document.getElementById('propName').value,
        slug: document.getElementById('propSlug').value || document.getElementById('propName').value.toLowerCase().replace(/\s+/g, '-'),
        address: document.getElementById('propAddress').value,
        district: document.getElementById('propDistrict').value,
        district_code: document.getElementById('propDistrictCode').value,
        property_type: document.getElementById('propType')?.value || 'Condominium',
        description: document.getElementById('propDesc').value,
        google_maps_embed: document.getElementById('propMap').value,
        common_area_images: document.getElementById('propImages').value.split('\n').filter(url => url.trim())
    };
    
    if (id) {
        await supabaseClient.from('properties').update(data).eq('id', id);
    } else {
        await supabaseClient.from('properties').insert(data);
    }
    
    closeModal('propertyModal');
    loadPropertiesTable();
}

let editingRoomId = null;
let currentPropertyIdForRoom = null;
async function openRoomModal(propertyId, roomId) {
    editingRoomId = roomId || null;
    currentPropertyIdForRoom = propertyId || null;
    const modal = document.getElementById('roomModal');
    if (!modal) return;
    
    const { data: props } = await supabaseClient.from('properties').select('*').order('name');
    const propSelect = document.getElementById('roomPropId');
    if (propSelect) {
        propSelect.innerHTML = (props || []).map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    }
    
    document.getElementById('roomId').value = roomId || '';
    document.getElementById('roomName').value = '';
    document.getElementById('roomSlug').value = '';
    document.getElementById('roomStatus').value = 'available';
    document.getElementById('roomType').value = 'Premium Single Room';
    document.getElementById('roomPrice').value = '';
    document.getElementById('roomUtilities').value = '';
    document.getElementById('roomDeposit').value = '1';
    document.getElementById('roomBed').value = 'Single Bed';
    document.getElementById('roomPayment').value = 'Monthly';
    document.getElementById('roomImages').value = '';
    updateRoomImagePreviews();
    document.getElementById('chkAircon').checked = true;
    document.getElementById('chkFurnished').checked = true;
    document.getElementById('chkWindow').checked = true;
    document.getElementById('chkAirconServiced').checked = true;
    document.getElementById('chkWifi').checked = true;
    document.getElementById('chkCleaning').checked = true;
    document.getElementById('chkWasher').checked = true;
    document.getElementById('chkFridge').checked = true;
    document.getElementById('chkMicrowave').checked = false;
    document.getElementById('chkCooker').checked = false;
    document.getElementById('chkDryer').checked = false;
    
    if (propSelect && propertyId) {
        propSelect.value = propertyId;
    }
    
    document.getElementById('roomModalTitle').textContent = roomId ? 'Edit Room' : 'Add Room';
    
    if (roomId) {
        const { data } = await supabaseClient.from('rooms').select('*').eq('id', roomId).single();
        if (data) {
            document.getElementById('roomName').value = data.name || '';
            document.getElementById('roomSlug').value = data.slug || '';
            if (propSelect) propSelect.value = data.property_id || '';
            document.getElementById('roomStatus').value = data.status || 'available';
            document.getElementById('roomType').value = data.room_type || 'Premium Single Room';
            document.getElementById('roomPrice').value = data.price || '';
            document.getElementById('roomUtilities').value = data.utilities_cap || '';
            document.getElementById('roomDeposit').value = data.security_deposit_months || '1';
            document.getElementById('roomBed').value = data.bed_type || 'Single Bed';
            document.getElementById('roomPayment').value = data.payment_option || 'Monthly';
            document.getElementById('roomImages').value = (data.room_images || []).join('\n');
            updateRoomImagePreviews();
            document.getElementById('chkAircon').checked = data.has_aircon || false;
            document.getElementById('chkFurnished').checked = data.is_fully_furnished || false;
            document.getElementById('chkWindow').checked = data.has_window || false;
            document.getElementById('chkAirconServiced').checked = data.aircon_serviced || false;
            document.getElementById('chkWifi').checked = data.has_wifi || false;
            document.getElementById('chkCleaning').checked = data.has_weekly_cleaning || false;
            document.getElementById('chkWasher').checked = data.has_washer || false;
            document.getElementById('chkFridge').checked = data.has_refrigerator || false;
            document.getElementById('chkMicrowave').checked = data.has_microwave || false;
            document.getElementById('chkCooker').checked = data.has_induction_cooker || false;
            document.getElementById('chkDryer').checked = data.has_dryer || false;
        }
    }
    
    modal.style.display = 'flex';
}

async function saveRoom() {
    const id = document.getElementById('roomId').value;
    const data = {
        name: document.getElementById('roomName').value,
        slug: document.getElementById('roomSlug').value || document.getElementById('roomName').value.toLowerCase().replace(/\s+/g, '-'),
        property_id: document.getElementById('roomPropId').value,
        status: document.getElementById('roomStatus')?.value || 'available',
        room_type: document.getElementById('roomType')?.value || 'Premium Single Room',
        price: parseFloat(document.getElementById('roomPrice').value) || 0,
        utilities_cap: parseFloat(document.getElementById('roomUtilities').value) || 0,
        security_deposit_months: parseInt(document.getElementById('roomDeposit').value) || 1,
        bed_type: document.getElementById('roomBed')?.value || 'Single Bed',
        payment_option: document.getElementById('roomPayment').value || 'Monthly',
        room_images: document.getElementById('roomImages').value.split('\n').filter(url => url.trim()),
        has_aircon: document.getElementById('chkAircon').checked,
        is_fully_furnished: document.getElementById('chkFurnished').checked,
        has_window: document.getElementById('chkWindow').checked,
        aircon_serviced: document.getElementById('chkAirconServiced').checked,
        has_wifi: document.getElementById('chkWifi').checked,
        has_weekly_cleaning: document.getElementById('chkCleaning').checked,
        has_washer: document.getElementById('chkWasher').checked,
        has_refrigerator: document.getElementById('chkFridge').checked,
        has_microwave: document.getElementById('chkMicrowave').checked,
        has_induction_cooker: document.getElementById('chkCooker').checked,
        has_dryer: document.getElementById('chkDryer').checked
    };
    
    if (id) {
        await supabaseClient.from('rooms').update(data).eq('id', id);
    } else {
        await supabaseClient.from('rooms').insert(data);
    }
    
    closeModal('roomModal');
    loadPropertiesTable();
}

let editingBlogId = null;
async function openBlogModal(id) {
    editingBlogId = id;
    const modal = document.getElementById('blogModal');
    if (!modal) return;
    
    document.getElementById('blogId').value = id || '';
    document.getElementById('blogTitle').value = '';
    document.getElementById('blogSlug').value = '';
    document.getElementById('blogExcerpt').value = '';
    document.getElementById('blogContent').value = '';
    document.getElementById('blogCover').value = '';
    document.getElementById('blogAuthor').value = 'CoHome SG';
    document.getElementById('blogTags').value = '';
    document.getElementById('blogPublished').checked = false;
    document.getElementById('blogModalTitle').textContent = id ? 'Edit Article' : 'New Article';
    
    if (id) {
        const { data } = await supabaseClient.from('blog_articles').select('*').eq('id', id).single();
        if (data) {
            document.getElementById('blogTitle').value = data.title || '';
            document.getElementById('blogSlug').value = data.slug || '';
            document.getElementById('blogExcerpt').value = data.excerpt || '';
            document.getElementById('blogContent').value = data.content || '';
            document.getElementById('blogCover').value = data.cover_image || '';
            document.getElementById('blogAuthor').value = data.author || 'CoHome SG';
            document.getElementById('blogTags').value = (data.tags || []).join(', ');
            document.getElementById('blogPublished').checked = data.published || false;
        }
    }
    
    modal.style.display = 'flex';
}

async function saveBlog() {
    const id = document.getElementById('blogId').value;
    const data = {
        title: document.getElementById('blogTitle').value,
        slug: document.getElementById('blogSlug').value || document.getElementById('blogTitle').value.toLowerCase().replace(/\s+/g, '-'),
        content: document.getElementById('blogContent').value,
        excerpt: document.getElementById('blogExcerpt').value,
        cover_image: document.getElementById('blogCover').value,
        author: document.getElementById('blogAuthor').value || 'CoHome SG',
        tags: document.getElementById('blogTags').value.split(',').map(t => t.trim()).filter(t => t),
        published: document.getElementById('blogPublished').checked,
        published_at: document.getElementById('blogPublished').checked ? new Date().toISOString() : null
    };
    
    if (id) {
        await supabaseClient.from('blog_articles').update(data).eq('id', id);
    } else {
        await supabaseClient.from('blog_articles').insert(data);
    }
    
    closeModal('blogModal');
    loadBlogTable();
}

async function archiveTenancy() {
    const id = document.getElementById('tenancyId').value;
    if (!id) return;
    
    if (confirm('Archive this tenancy?')) {
        await supabaseClient.from('tenancy_agreements').update({ is_archived: true }).eq('id', id);
        closeModal('tenancyModal');
        loadOperations();
    }
}

let editingTestimonialId = null;
async function openTestimonialModal(id) {
    editingTestimonialId = id;
    const modal = document.getElementById('testimonialModal');
    if (!modal) return;
    
    document.getElementById('testimonialId').value = id || '';
    document.getElementById('testimonialAuthor').value = '';
    document.getElementById('testimonialContent').value = '';
    document.getElementById('testimonialRole').value = 'Tenant';
    
    if (id) {
        const { data } = await supabaseClient.from('testimonials').select('*').eq('id', id).single();
        if (data) {
            document.getElementById('testimonialAuthor').value = data.author || '';
            document.getElementById('testimonialContent').value = data.content || '';
            document.getElementById('testimonialRole').value = data.role || 'Tenant';
        }
    }
    
    modal.style.display = 'flex';
}

async function saveTestimonial() {
    const id = document.getElementById('testimonialId').value;
    const data = {
        author: document.getElementById('testimonialAuthor').value,
        content: document.getElementById('testimonialContent').value,
        role: document.getElementById('testimonialRole').value
    };
    
    if (id) {
        await supabaseClient.from('testimonials').update(data).eq('id', id);
    } else {
        await supabaseClient.from('testimonials').insert(data);
    }
    
    closeModal('testimonialModal');
}

async function sendPasswordReset() {
    const email = document.getElementById('forgotPasswordEmail').value;
    if (!email) {
        alert('Please enter email');
        return;
    }
    
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email);
    if (error) {
        alert(error.message);
    } else {
        alert('Password reset email sent!');
        closeModal('forgotPasswordModal');
    }
}

let editingTaskId = null;
async function openTaskModal(id) {
    editingTaskId = id;
    const modal = document.getElementById('taskModal');
    if (!modal) return;
    
    document.getElementById('taskId').value = id || '';
    document.getElementById('taskTitle').value = '';
    document.getElementById('taskDesc').value = '';
    document.getElementById('taskPriority').value = 'medium';
    document.getElementById('taskDue').value = '';
    document.getElementById('taskStatus').value = 'pending';
    document.getElementById('taskModalTitle').textContent = id ? 'Edit Task' : 'Add Task';
    
    if (id) {
        const { data } = await supabaseClient.from('operational_tasks').select('*').eq('id', id).single();
        if (data) {
            document.getElementById('taskTitle').value = data.title || '';
            document.getElementById('taskDesc').value = data.description || '';
            document.getElementById('taskPriority').value = data.priority || 'medium';
            document.getElementById('taskDue').value = data.due_date || '';
            document.getElementById('taskStatus').value = data.status || 'pending';
        }
    }
    
    modal.style.display = 'flex';
}

async function saveTask() {
    const id = document.getElementById('taskId').value;
    const data = {
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('taskDesc').value,
        priority: document.getElementById('taskPriority').value,
        due_date: document.getElementById('taskDue').value,
        status: document.getElementById('taskStatus').value
    };
    
    if (id) {
        await supabaseClient.from('operational_tasks').update(data).eq('id', id);
    } else {
        await supabaseClient.from('operational_tasks').insert(data);
    }
    
    closeModal('taskModal');
}

function handlePropImageUpload(input) {
    const files = input.files;
    if (!files || files.length === 0) return;
    
    const textarea = document.getElementById('propImages');
    const currentUrls = textarea.value.split('\n').filter(url => url.trim());
    
    Array.from(files).forEach(file => {
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = function(e) {
                currentUrls.push(e.target.result);
                textarea.value = currentUrls.join('\n');
                updatePropImagePreviews();
            };
            reader.readAsDataURL(file);
        }
    });
    
    input.value = '';
}

function updatePropImagePreviews() {
    const textarea = document.getElementById('propImages');
    const previewContainer = document.getElementById('propImagesPreview');
    if (!textarea || !previewContainer) return;
    
    const urls = textarea.value.split('\n').filter(url => url.trim());
    
    if (urls.length === 0) {
        previewContainer.innerHTML = '<div class="empty-state" style="width:100%;padding:12px;font-size:0.85rem;color:var(--text-muted);"><span class="material-icons" style="font-size:1.5rem;">add_photo_alternate</span><p>No images added yet - upload or paste URLs above</p></div>';
        return;
    }
    
    previewContainer.innerHTML = urls.map((url, index) => `
        <div style="position:relative;width:120px;height:80px;flex-shrink:0;">
            <img src="${url}" alt="Property image ${index + 1}" style="width:100%;height:100%;object-fit:cover;border-radius:6px;border:1px solid var(--light-grey);" 
                onerror="this.style.display='none'" onload="this.style.display='block'">
            <button onclick="removePropImage(${index})" title="Remove image" 
                style="position:absolute;top:-6px;right:-6px;width:24px;height:24px;background:var(--occupied);color:white;border:none;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:1rem;">
                <span class="material-icons" style="font-size:1rem;">close</span>
            </button>
        </div>
    `).join('');
}

function removePropImage(index) {
    const textarea = document.getElementById('propImages');
    const urls = textarea.value.split('\n').filter(url => url.trim());
    urls.splice(index, 1);
    textarea.value = urls.join('\n');
    updatePropImagePreviews();
}

function handleRoomImageUpload(input) {
    const files = input.files;
    if (!files || files.length === 0) return;
    
    const textarea = document.getElementById('roomImages');
    const currentUrls = textarea.value.split('\n').filter(url => url.trim());
    
    Array.from(files).forEach(file => {
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = function(e) {
                currentUrls.push(e.target.result);
                textarea.value = currentUrls.join('\n');
                updateRoomImagePreviews();
            };
            reader.readAsDataURL(file);
        }
    });
    
    input.value = '';
}

function updateRoomImagePreviews() {
    const textarea = document.getElementById('roomImages');
    const previewContainer = document.getElementById('roomImagesPreview');
    if (!textarea || !previewContainer) return;
    
    const urls = textarea.value.split('\n').filter(url => url.trim());
    
    if (urls.length === 0) {
        previewContainer.innerHTML = '<div class="empty-state" style="width:100%;padding:12px;font-size:0.85rem;color:var(--text-muted);"><span class="material-icons" style="font-size:1.5rem;">add_photo_alternate</span><p>No images added yet - upload or paste URLs above</p></div>';
        return;
    }
    
    previewContainer.innerHTML = urls.map((url, index) => `
        <div style="position:relative;width:120px;height:80px;flex-shrink:0;">
            <img src="${url}" alt="Room image ${index + 1}" style="width:100%;height:100%;object-fit:cover;border-radius:6px;border:1px solid var(--light-grey);" 
                onerror="this.style.display='none'" onload="this.style.display='block'">
            <button onclick="removeRoomImage(${index})" title="Remove image" 
                style="position:absolute;top:-6px;right:-6px;width:24px;height:24px;background:var(--occupied);color:white;border:none;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:1rem;">
                <span class="material-icons" style="font-size:1rem;">close</span>
            </button>
        </div>
    `).join('');
}

function removeRoomImage(index) {
    const textarea = document.getElementById('roomImages');
    const urls = textarea.value.split('\n').filter(url => url.trim());
    urls.splice(index, 1);
    textarea.value = urls.join('\n');
    updateRoomImagePreviews();
}

document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
});

let editingTenantId = null;
async function openTenantModal(id) {
    editingTenantId = id;
    
    const { data: rooms } = await supabaseClient.from('rooms').select('id, name, property_id, properties(name)');
    const { data: properties } = await supabaseClient.from('properties').select('id, name').order('name');
    
    let modal = document.getElementById('tenantModal');
    if (!modal) {
        const modalHtml = `<div class="modal-overlay" id="tenantModal">
  <div class="modal modal-wide">
    <div class="modal-header">
      <h3 id="tenantModalTitle">Add Tenant</h3>
      <button class="modal-close" onclick="closeModal('tenantModal')"><span class="material-icons">close</span></button>
    </div>
    <div class="modal-body">
      <input type="hidden" id="tenantId">
      <div class="form-row">
        <div class="form-group"><label>Tenant Name *</label><input type="text" id="tenantName" placeholder="Tenant name"></div>
        <div class="form-group"><label>Phone</label><input type="text" id="tenantPhone" placeholder="+65xxxxxxx"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Room *</label><select id="tenantRoom"></select></div>
        <div class="form-group"><label>Status</label>
          <select id="tenantStatus">
            <option value="active">Active</option>
            <option value="expiring">Expiring Soon</option>
            <option value="upcoming">Upcoming</option>
            <option value="vacant">Vacant</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Start Date</label><input type="date" id="tenantStart"></div>
        <div class="form-group"><label>End Date</label><input type="date" id="tenantEnd"></div>
        <div class="form-group"><label>Due Day (1-31)</label><input type="number" id="tenantDueDay" min="1" max="31"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Monthly Rent (S$)</label><input type="number" id="tenantRent" placeholder="1300"></div>
        <div class="form-group"><label>Security Deposit (S$)</label><input type="number" id="tenantDeposit" placeholder="1300"></div>
      </div>
      <div class="form-group"><label>Notes</label><textarea id="tenantNotes" rows="2" placeholder="Additional notes"></textarea></div>
      <div class="form-group"><label>Tenancy Agreement (PDF/Word)</label>
        <input type="file" id="tenantAgreement" accept=".pdf,.doc,.docx">
        <div id="tenantAgreementPreview"></div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeModal('tenantModal')">Cancel</button>
      <button class="btn btn-primary" onclick="saveTenant()">Save Tenant</button>
    </div>
  </div>
</div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        modal = document.getElementById('tenantModal');
    }
    
    document.getElementById('tenantId').value = id || '';
    document.getElementById('tenantName').value = '';
    document.getElementById('tenantPhone').value = '';
    document.getElementById('tenantRoom').innerHTML = '';
    document.getElementById('tenantStatus').value = 'active';
    document.getElementById('tenantStart').value = '';
    document.getElementById('tenantEnd').value = '';
    document.getElementById('tenantDueDay').value = '';
    document.getElementById('tenantRent').value = '';
    document.getElementById('tenantDeposit').value = '';
    document.getElementById('tenantNotes').value = '';
    document.getElementById('tenantAgreement').value = '';
    document.getElementById('tenantAgreementPreview').innerHTML = '';
    document.getElementById('tenantModalTitle').textContent = id ? 'Edit Tenant' : 'Add Tenant';
    
    rooms.forEach(r => {
        const propName = r.properties?.name || '';
        document.getElementById('tenantRoom').innerHTML += `<option value="${r.id}">${propName} ${r.name.replace(propName, '').trim()}</option>`;
    });
    
    if (id) {
        const { data } = await supabaseClient.from('tenants').select('*').eq('id', id).single();
        if (data) {
            document.getElementById('tenantName').value = data.tenant_name || '';
            document.getElementById('tenantPhone').value = data.tenant_phone || '';
            document.getElementById('tenantRoom').value = data.room_id || '';
            document.getElementById('tenantStatus').value = data.status || 'active';
            document.getElementById('tenantStart').value = data.start_date || '';
            document.getElementById('tenantEnd').value = data.end_date || '';
            document.getElementById('tenantDueDay').value = data.due_day || '';
            document.getElementById('tenantRent').value = data.rental_amount || '';
            document.getElementById('tenantDeposit').value = data.security_deposit || '';
            document.getElementById('tenantNotes').value = data.notes || '';
            if (data.tenancy_agreement) {
                document.getElementById('tenantAgreementPreview').innerHTML = `<a href="${data.tenancy_agreement}" target="_blank" class="btn btn-outline btn-sm">View Agreement</a> <button type="button" class="btn btn-outline btn-sm" style="color:#e74c3c;border-color:#e74c3c;" onclick="this.parentElement.innerHTML='';window.deleteAgreementFlag=true;">Delete</button>`;
            }
        }
    }
    
    modal.style.display = 'flex';
}

async function saveTenant() {
    const id = document.getElementById('tenantId').value;
    const fileInput = document.getElementById('tenantAgreement');
    const file = fileInput.files[0];
    let tenancyAgreementUrl = null;
    const deleteAgreement = window.deleteAgreementFlag;
    window.deleteAgreementFlag = false;
    
    if (id && deleteAgreement) {
        const { data: tenant } = await supabaseClient.from('tenants').select('tenancy_agreement').eq('id', id).single();
        if (tenant?.tenancy_agreement) {
            const fileName = tenant.tenancy_agreement.split('/').pop();
            await supabaseClient.storage.from('tenancy-agreements').remove([fileName]);
            await supabaseClient.from('tenants').update({ tenancy_agreement: null }).eq('id', id);
        }
    }
    
    if (file) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${id || Date.now()}-${Math.random().toString(36).substr(2,9)}.${fileExt}`;
        const { data: uploadData, error: uploadError } = await supabaseClient.storage
            .from('tenancy-agreements')
            .upload(fileName, file);
        if (uploadError) {
            showToast('Failed to upload file: ' + uploadError.message);
            return;
        }
        const { data: { publicUrl } } = supabaseClient.storage.from('tenancy-agreements').getPublicUrl(fileName);
        tenancyAgreementUrl = publicUrl;
    }
    
    const data = {
        tenant_name: document.getElementById('tenantName').value,
        tenant_phone: document.getElementById('tenantPhone').value,
        room_id: document.getElementById('tenantRoom').value,
        status: document.getElementById('tenantStatus').value,
        start_date: document.getElementById('tenantStart').value || null,
        end_date: document.getElementById('tenantEnd').value || null,
        due_day: parseInt(document.getElementById('tenantDueDay').value) || null,
        rental_amount: parseFloat(document.getElementById('tenantRent').value) || null,
        security_deposit: parseFloat(document.getElementById('tenantDeposit').value) || null,
        notes: document.getElementById('tenantNotes').value
    };
    
    if (tenancyAgreementUrl) {
        data.tenancy_agreement = tenancyAgreementUrl;
    }
    
    if (!data.tenant_name || !data.room_id) {
        showToast('Please fill in required fields');
        return;
    }
    
    try {
        if (id) {
            await supabaseClient.from('tenants').update(data).eq('id', id);
            showToast('Tenant updated');
        } else {
            await supabaseClient.from('tenants').insert([data]);
            showToast('Tenant added');
        }
        closeModal('tenantModal');
        loadTenantsTable();
    } catch (err) {
        showToast(err.message);
    }
}

async function archiveTenant(id) {
    if (!confirm('Archive this tenant?')) return;
    
    try {
        await supabaseClient.from('tenants').update({ is_archived: true }).eq('id', id);
        showToast('Tenant archived');
        loadTenantsTable();
    } catch (err) {
        showToast(err.message);
    }
}

function showToast(message) {
    const toast = document.getElementById('adminToast');
    if (!toast) return;
    toast.textContent = message;
    toast.style.display = 'block';
    setTimeout(() => { toast.style.display = 'none'; }, 3000);
}