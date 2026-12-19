// Alamat Supabase dan anon key untuk browser. Anon key memang publik;
// data tetap terlindungi oleh aturan RLS di supabase/setup.sql.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ url: process.env.SUPABASE_URL || null, anonKey: process.env.SUPABASE_ANON_KEY || null });
}
