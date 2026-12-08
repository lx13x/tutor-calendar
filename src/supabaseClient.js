import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pqfygzqywimzkyeuvcjc.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBxZnlnenF5d2ltemt5ZXV2Y2pjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3MjM0MzMsImV4cCI6MjExMjI5OTQzM30.0eQQeGvc28oWLEe2ft4vXMWb5Tw98EcOTg6y9U8dxHs';

export const supabase = createClient(supabaseUrl, supabaseKey);