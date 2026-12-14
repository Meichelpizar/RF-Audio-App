import type { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import { adminDb, anonKey, supabaseUrl } from '../config/supabase.js';

/** Verifies the Supabase access token and requires an active admin profile. */
export async function requireAdmin(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!supabaseUrl || !anonKey || !adminDb) {
      res.status(503).json({ error: 'Backend Supabase belum dikonfigurasi.' }); return;
    }
    const header = _req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) { res.status(401).json({ error: 'Token autentikasi diperlukan.' }); return; }

    const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });
    const { data: { user }, error } = await authClient.auth.getUser(token);
    if (error || !user) { res.status(401).json({ error: 'Sesi tidak valid.' }); return; }

    const { data: profile, error: profileError } = await adminDb
      .from('profiles').select('role, is_active').eq('id', user.id).maybeSingle();
    if (profileError) { res.status(500).json({ error: 'Gagal memverifikasi profil pengguna.' }); return; }
    if (!profile || profile.role !== 'admin' || !profile.is_active) {
      res.status(403).json({ error: 'Akses khusus admin.' }); return;
    }
    res.locals.user = user;
    return next();
  } catch {
    res.status(500).json({ error: 'Gagal memverifikasi akses.' });
  }
}
