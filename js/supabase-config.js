// CoHome SG — Supabase Client Configuration
const SUPABASE_URL = 'https://rpzefdlcnevtydyayocf.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_9AaZ_tdkajos-Ooh9nEZMQ_nJqVS-MQ';

const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
