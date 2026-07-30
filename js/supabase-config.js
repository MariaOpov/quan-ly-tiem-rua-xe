const SUPABASE_URL =
    "https://gwgyrtevtlrqvxshwmnn.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_HlW_r_4t9rnfNsDHBNFY-A_en487Yst";

if (!window.supabase) {
    throw new Error(
        "Chưa tải thư viện Supabase JS. Hãy kiểm tra thẻ script CDN."
    );
}

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);