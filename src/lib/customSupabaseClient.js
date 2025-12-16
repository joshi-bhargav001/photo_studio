import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://hevrgmhuufaazlafnrel.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhldnJnbWh1dWZhYXpsYWZucmVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMzMDQ2MzQsImV4cCI6MjA3ODg4MDYzNH0.qsJA_Hrd-wKKaq4AduNKjzbVedI-4P2w7F9_f1mk2wA';

const customSupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

export default customSupabaseClient;

export { 
    customSupabaseClient,
    customSupabaseClient as supabase,
};
