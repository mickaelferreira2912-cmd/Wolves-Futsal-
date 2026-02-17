
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://cugekwlwbhpxlgkiuwht.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_MYoLvyJYou1Y8mJyU_m5Sw_J8JrzxfC';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
