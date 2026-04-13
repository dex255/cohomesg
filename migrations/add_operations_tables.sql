-- =========================================
-- CoHome SG — Operations Dashboard Tables
-- Run this in Supabase SQL Editor
-- =========================================

-- 1. Landlords table
CREATE TABLE IF NOT EXISTS landlords (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  nric TEXT,
  address TEXT,
  expected_rent DECIMAL(10,2) NOT NULL,
  payment_day INTEGER DEFAULT 1,
  bank_name TEXT,
  bank_account TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tenancy Agreements table (links rooms to tenants)
CREATE TABLE IF NOT EXISTS tenancy_agreements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
  landlord_id UUID REFERENCES landlords(id) ON DELETE SET NULL,
  tenant_name TEXT NOT NULL,
  tenant_email TEXT,
  tenant_phone TEXT,
  tenant_nric TEXT,
  emergency_contact TEXT,
  emergency_phone TEXT,
  rental_amount DECIMAL(10,2) NOT NULL,
  security_deposit DECIMAL(10,2) DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  due_day INTEGER DEFAULT 1,
  status TEXT DEFAULT 'active',
  is_archived BOOLEAN DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Monthly Financials (revenue vs cost tracking)
CREATE TABLE IF NOT EXISTS monthly_financials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
  revenue_rent DECIMAL(10,2) DEFAULT 0,
  revenue_other DECIMAL(10,2) DEFAULT 0,
  cost_landlord DECIMAL(10,2) DEFAULT 0,
  cost_maintenance DECIMAL(10,2) DEFAULT 0,
  cost_utilities DECIMAL(10,2) DEFAULT 0,
  cost_other DECIMAL(10,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(property_id, year, month)
);

-- 4. Operational Tasks (scheduled maintenance)
CREATE TABLE IF NOT EXISTS operational_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
  task_type TEXT NOT NULL,
  task_name TEXT NOT NULL,
  scheduled_date DATE,
  completed_date DATE,
  status TEXT DEFAULT 'pending',
  assigned_to TEXT,
  cost DECIMAL(10,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Task types: 'aircon_service', 'pest_control', 'weekly_cleaning', 'rent_reminder', 'tenancy_renewal'

-- Enable RLS
ALTER TABLE landlords ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenancy_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_financials ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational_tasks ENABLE ROW LEVEL SECURITY;

-- RLS Policies (allow all operations by authenticated users)
CREATE POLICY "Allow all by authenticated" ON landlords FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow all by authenticated" ON tenancy_agreements FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow all by authenticated" ON monthly_financials FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow all by authenticated" ON operational_tasks FOR ALL USING (auth.role() = 'authenticated');

-- Insert sample landlords (example data - update with real data)
-- INSERT INTO landlords (name, email, phone, expected_rent, payment_day) VALUES
-- ('John Doe', 'john@example.com', '+6512345678', 2500, 1),
-- ('Smith Family', 'smith@example.com', '+6587654321', 3200, 1);

-- Insert sample operational tasks (example data)
-- INSERT INTO operational_tasks (property_id, task_type, task_name, scheduled_date) VALUES
-- (property_uuid, 'rent_reminder', 'Rent Due - 486A Sims', '2026-04-15');

-- Add indexes for better query performance
CREATE INDEX idx_tenancy_room ON tenancy_agreements(room_id);
CREATE INDEX idx_tenancy_status ON tenancy_agreements(status);
CREATE INDEX idx_tenancy_end ON tenancy_agreements(end_date);
CREATE INDEX idx_financials_date ON monthly_financials(year, month);
CREATE INDEX idx_tasks_date ON operational_tasks(scheduled_date);
CREATE INDEX idx_tasks_type ON operational_tasks(task_type);