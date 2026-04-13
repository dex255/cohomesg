-- =========================================
-- CoHome SG — Complete Migration
-- Run in Supabase SQL Editor
-- =========================================

-- 1. LANDLORDS TABLE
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

-- 2. TENANCY AGREEMENTS TABLE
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

-- 3. MONTHLY FINANCIALS TABLE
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

-- 4. OPERATIONAL TASKS TABLE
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

-- ENABLE RLS
ALTER TABLE landlords ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenancy_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_financials ENABLE ROW LEVEL SECURITY;
ALTER TABLE operational_tasks ENABLE ROW LEVEL SECURITY;

-- RLS POLICIES
CREATE POLICY "Allow all by authenticated" ON landlords FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow all by authenticated" ON tenancy_agreements FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow all by authenticated" ON monthly_financials FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow all by authenticated" ON operational_tasks FOR ALL USING (auth.role() = 'authenticated');

-- INDEXES
CREATE INDEX idx_tenancy_room ON tenancy_agreements(room_id);
CREATE INDEX idx_tenancy_status ON tenancy_agreements(status);
CREATE INDEX idx_tenancy_end ON tenancy_agreements(end_date);
CREATE INDEX idx_financials_date ON monthly_financials(year, month);
CREATE INDEX idx_tasks_date ON operational_tasks(scheduled_date);
CREATE INDEX idx_tasks_type ON operational_tasks(task_type);

-- =========================================
-- INSERT LANDLORD DATA
-- =========================================

INSERT INTO landlords (name, email, phone, nric, address, expected_rent, payment_day, bank_name, bank_account) VALUES
('Chew Wai Hing', NULL, NULL, 'S0065746H', '157E Tamarind Road, #04-06, Serenity Park, Singapore 806109', 3800, 1, 'OCBC', '594-270357-001'),
('Tan Wee Teng and Grace Foo Munn Rie', NULL, NULL, 'S1582879Z and S1793052D', '486A Sims Avenue, Singapore 387558', 5000, 1, 'UOB Current', '364-308-253-3'),
('Toh Zhen Chuan', NULL, NULL, 'S8106234Z', '262A Tanjong Katong Road, Singapore 437049', 5500, 1, 'OCBC', '613-885-730-001'),
('Loh Hock Joo', NULL, NULL, 'S2022014G', '222A Tanjong Katong Road, Singapore 437013', 3400, 1, 'NRIC', 'S2022014G'),
('Ho Shu Hsi Jeanette', NULL, NULL, 'S7301209J', '708 Upper Changi Road East, #02-07, Changi Court, Singapore 486838', 3800, 1, 'POSB Saving', '050-71388-1'),
('Chang Min Li', NULL, NULL, 'S7437928A', '708 Upper Changi Road East, #04-07, Changi Court, Singapore 486838', 4200, 1, 'POSB', '136-38414-7'),
('Goh Puay Hwee', NULL, NULL, 'S0106024D', '63 Hume Avenue #07-04, Hillview Green, Singapore 598742', 4300, 1, 'POSB', '004-47907-6'),
('Tan Boon Wah', NULL, NULL, 'S0448938A', '138 Hillview Avenue #02-05, Singapore', 4300, 1, 'OCBC Saving', '527-2-055970'),
('Tan Chong What & Lau Shook Peng', NULL, NULL, 'S6875472J & S6975073G', '495 Yio Chu Kang Road #11-01, Singapore 787080', 4500, 1, 'DBS', '070-006797-8');

-- =========================================
-- INSERT TENANCY AGREEMENTS DATA
-- Note: Using Excel serial dates (Excel date = days since 1899-12-30)
-- Convert: Excel 46006 = 2025-12-08, etc.
-- =========================================

-- Serenity Park #04-06 (6 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('Amin Md Rashedul & Bepary Md Sumon', 1300, 1300, '2025-12-08', '2027-02-28', 15, 'active'),
('VACANT', 0, 0, NULL, NULL, NULL, 'vacant'),
('Sung Jamyung', 1100, 1100, '2025-08-21', '2026-12-31', 18, 'active'),
('Gounder Balakrishnan Anapalagan', 1200, 1800, '2025-09-22', '2027-01-31', 27, 'active'),
('Su Zar Ni Tun & Han Qike', 1200, 1200, '2025-12-09', '2026-08-31', 15, 'active'),
('Kamsawong Kannika', 650, 825, '2025-09-25', '2026-05-31', 30, 'active');

-- 486A Sims Ave (6 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('Hon Zhen Pte. Ltd.', 1200, 1200, '2025-09-08', '2027-02-28', 4, 'active'),
('VACANT', 0, 0, NULL, NULL, NULL, 'vacant'),
('Lim Taehyeok', 1700, 1700, '2025-09-22', '2026-03-31', 27, 'expiring'),
('Jo Hyoungmok', 1700, 1700, '2025-08-25', '2026-03-31', 30, 'expiring'),
('Pascal Ferrari', 2200, 3300, '2025-04-15', '2027-02-28', NULL, 'active'),
('VACANT', 0, 0, NULL, NULL, NULL, 'vacant');

-- 262A Tanjong Katong Rd (5 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('Miah Md Al Amin & Islam Md Ajadul', 1300, 1300, '2025-09-09', '2026-08-31', 5, 'active'),
('VACANT', 0, 0, NULL, NULL, NULL, 'vacant'),
('NSK Baustoffe', 1200, 1200, '2025-08-25', '2027-02-28', 30, 'active'),
('Wang Jinfeng & Ngyuen Thi Yen', 1250, 1250, '2025-04-13', '2026-10-31', 29, 'active'),
('He Zhifang & Liu Shan Shan', 1500, 2250, '2025-09-19', '2026-06-30', 25, 'active');

-- 222A Tanjong Katong Rd (5 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('United Channel Services Pte. Ltd.', 1100, 2200, '2025-12-07', '2027-08-31', 20, 'active'),
('United Channel Services Pte. Ltd.', 1100, 2200, '2025-12-07', '2027-08-31', 20, 'active'),
('United Channel Services Pte. Ltd.', 1100, 2200, '2025-12-07', '2027-08-31', 20, 'active'),
('United Channel Services Pte. Ltd.', 1100, 2200, '2025-12-07', '2027-08-31', 20, 'active'),
('United Channel Services Pte. Ltd.', 1100, 2200, '2025-12-07', '2027-08-31', 20, 'active');

-- Changi Court #02-07 (6 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('Han Jonghyeon', 1600, 1600, '2025-10-08', '2027-04-30', 24, 'active'),
('Wiljenayaka Kankanamge Rishan Sachinthana', 1100, 1100, '2025-12-14', '2026-06-30', 29, 'active'),
('Chew Yheng Yheng and Chan Chun Aun', 1300, 1800, '2025-10-10', '2027-04-30', 26, 'active'),
('Khairul Afiq & Md Shafiq', 1300, 1950, '2025-06-20', '2026-06-03', 3, 'expiring'),
('Tan Paul Yee', 900, 1350, '2025-07-21', '2026-05-31', 6, 'active'),
('Tay Jia Yi', 950, 1425, '2025-07-21', '2026-05-31', 7, 'active');

-- Changi Court #04-07 (6 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('Robee Melaine Tan Balbueana', 1500, 1500, '2025-09-23', '2026-12-31', 30, 'active'),
('Edwin Ang', 1100, 1650, '2025-07-30', '2027-08-31', 27, 'active'),
('Hanchapola Appuhamilage Gihan', 1100, 1100, '2025-12-24', '2027-04-30', 27, 'active'),
('Beh Bao Jen & Ngin Kai Tong', 1300, 1300, '2025-09-20', '2026-10-31', 27, 'active'),
('Gordon Chang Fan Bin', 900, 900, '2025-11-27', '2026-07-31', 21, 'active'),
('Charis Foo En Hui', 950, 1350, '2025-07-28', '2026-05-31', 4, 'active');

-- Hillview Green #07-04 (7 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('Cho Wooyeong', 1300, 1300, '2026-01-26', '2026-09-30', 21, 'active'),
('Daniel Dickson Pillai', 1700, 1700, '2025-11-20', '2027-01-31', 15, 'active'),
('Ryoo Yoonmin', 1300, 1300, '2025-12-10', '2027-02-28', 23, 'active'),
('Kim Seohyeon', 1000, 1000, '2025-08-22', '2026-06-30', 8, 'active'),
('Jeon Jinwoo', 1000, 1000, '2025-11-29', '2027-06-30', 24, 'active'),
('Ramachandran Kurumathi', 850, 1050, '2025-12-10', '2026-08-31', 3, 'active'),
('Jayaseelan Raja Mohan', 720, 720, '2025-12-03', '2026-06-30', 7, 'active');

-- Hillview Residence #02-05 (6 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('VACANT', 0, 0, NULL, NULL, NULL, 'vacant'),
('Rana Dip Sankar', 1600, 1600, '2025-12-17', '2026-06-30', 2, 'active'),
('VACANT', 0, 0, NULL, NULL, NULL, 'vacant'),
('Lee Chong Tick', 1000, 1000, '2026-03-26', '2027-03-25', 26, 'active'),
('VACANT', 0, 0, NULL, NULL, NULL, 'vacant'),
('Kim Guenho', 950, 950, '2026-01-27', '2027-04-30', 22, 'active');

-- Seasons Park (6 rooms)
INSERT INTO tenancy_agreements (tenant_name, rental_amount, security_deposit, start_date, end_date, due_day, status) VALUES
('Chin Shuo Wu and Michelle Chia Jean Yan', 1900, 1900, '2026-04-01', '2027-08-31', 26, 'upcoming'),
('VACANT', 0, 0, NULL, NULL, NULL, 'vacant'),
('Wang Teng', 1300, 1300, '2026-03-11', '2027-06-30', 5, 'active'),
('Sreejith Kaniyarakkal', 1000, 1000, '2026-03-11', '2027-06-30', 5, 'active'),
('Kim Dajoon', 1000, 1000, '2026-02-08', '2026-09-30', 14, 'active'),
('Lovely', 900, 900, '2026-03-02', '2028-03-31', 27, 'active');

-- =========================================
-- INSERT MONTHLY FINANCIALS (Sample data for current and next 2 months)
-- Revenue from tenants, Cost to landlords
-- =========================================

-- Current month: April 2026
INSERT INTO monthly_financials (year, month, revenue_rent, cost_landlord) VALUES
(2026, 4, 22870, 3800),  -- Serenity Park
(2026, 4, 15700, 5000), -- 486A Sims
(2026, 4, 11750, 5500), -- 262A TK
(2026, 4, 11000, 3400), -- 222A TK
(2026, 4, 13600, 3800), -- CC02-07
(2026, 4, 12800, 4200), -- CC04-07
(2026, 4, 17370, 4300), -- Hillview Green
(2026, 4, 8550, 4300),  -- Hillview Residence
(2026, 4, 12100, 4500); -- Seasons Park

-- May 2026
INSERT INTO monthly_financials (year, month, revenue_rent, cost_landlord) VALUES
(2026, 5, 22870, 3800),
(2026, 5, 15700, 5000),
(2026, 5, 11750, 5500),
(2026, 5, 11000, 3400),
(2026, 5, 13600, 3800),
(2026, 5, 12800, 4200),
(2026, 5, 17370, 4300),
(2026, 5, 8550, 4300),
(2026, 5, 12100, 4500);

-- June 2026
INSERT INTO monthly_financials (year, month, revenue_rent, cost_landlord) VALUES
(2026, 6, 22870, 3800),
(2026, 6, 15700, 5000),
(2026, 6, 11750, 5500),
(2026, 6, 11000, 3400),
(2026, 6, 13600, 3800),
(2026, 6, 12800, 4200),
(2026, 6, 17370, 4300),
(2026, 6, 8550, 4300),
(2026, 6, 12100, 4500);

-- =========================================
-- INSERT OPERATIONAL TASKS (Reminders)
-- =========================================

INSERT INTO operational_tasks (task_type, task_name, scheduled_date, status) VALUES
('rent_reminder', 'Rent Due - All Properties', '2026-04-15', 'pending'),
('rent_reminder', 'Rent Due - All Properties', '2026-05-01', 'pending'),
('rent_reminder', 'Rent Due - All Properties', '2026-06-01', 'pending'),
('tenancy_renewal', 'TA Renewal - 486A Sims RM3', '2026-04-01', 'pending'),
('tenancy_renewal', 'TA Renewal - 486A Sims RM4', '2026-04-01', 'pending'),
('tenancy_renewal', 'TA Renewal - Changi CC02-07 RM4', '2026-04-03', 'pending');

-- Weekly cleaning tasks (sample)
INSERT INTO operational_tasks (task_type, task_name, scheduled_date, status) VALUES
('weekly_cleaning', 'Weekly Cleaning - Serenity Park', '2026-04-12', 'pending'),
('weekly_cleaning', 'Weekly Cleaning - 486A Sims', '2026-04-12', 'pending'),
('weekly_cleaning', 'Weekly Cleaning - 262A TK', '2026-04-12', 'pending'),
('weekly_cleaning', 'Weekly Cleaning - Changi Court', '2026-04-12', 'pending'),
('weekly_cleaning', 'Weekly Cleaning - Hillview Green', '2026-04-12', 'pending');

-- Aircon service
INSERT INTO operational_tasks (task_type, task_name, scheduled_date, status) VALUES
('aircon_service', 'AC Service - Serenity Park', '2026-04-20', 'pending'),
('aircon_service', 'AC Service - 486A Sims', '2026-04-20', 'pending'),
('aircon_service', 'AC Service - Changi Court', '2026-04-20', 'pending');

-- Pest control
INSERT INTO operational_tasks (task_type, task_name, scheduled_date, status) VALUES
('pest_control', 'Pest Control - All Properties', '2026-05-01', 'pending');

SELECT 'Migration completed! ' || COUNT(*) || ' records inserted.' AS result FROM landlords;