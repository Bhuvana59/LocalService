const { createClient } = require('@supabase/supabase-js');

const apiUrl = process.env.SUPABASE_API_URL || process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!apiUrl) {
  throw new Error('SUPABASE_API_URL is required to connect to Supabase.');
}
if (!secretKey) {
  throw new Error('SUPABASE_SECRET_KEY is required for server-side Supabase access.');
}

const supabaseUrl = apiUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const supabase = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

async function execute(query) {
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return data;
}

async function executeCount(query) {
  const { count, error } = await query;
  if (error) {
    throw error;
  }
  return count || 0;
}

async function executeAll(buildQuery, pageSize = 1000) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await execute(buildQuery().range(offset, offset + pageSize - 1));
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

module.exports = { supabase, execute, executeCount, executeAll };
