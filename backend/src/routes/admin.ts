import { Router } from 'express';
import { adminDb } from '../config/supabase.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = Router();
router.use(requireAdmin);

router.get('/summary', async (_req, res) => {
  if (!adminDb) return res.status(503).json({ error: 'Supabase belum dikonfigurasi.' });
  try {
    const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
    const [bookings, pending, equipment, payments] = await Promise.all([
      adminDb.from('bookings').select('id, status, total_price, created_at', { count: 'exact' }),
      adminDb.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      adminDb.from('equipment').select('id', { count: 'exact', head: true }).eq('is_active', true),
      adminDb.from('transactions').select('amount, created_at, status').eq('status', 'successful').gte('created_at', start.toISOString()),
    ]);
    if (bookings.error || pending.error || equipment.error || payments.error) {
      return res.status(500).json({ error: 'Gagal mengambil ringkasan dashboard.' });
    }
    const revenue = (payments.data || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
    return res.json({ totalBookings: bookings.count || 0, pendingBookings: pending.count || 0, activeEquipment: equipment.count || 0, monthlyRevenue: revenue });
  } catch {
    return res.status(500).json({ error: 'Terjadi kesalahan saat mengambil ringkasan dashboard.' });
  }
});

router.get('/accounts', async (_req, res) => {
  if (!adminDb) return res.status(503).json({ error: 'Supabase belum dikonfigurasi.' });
  const { data, error } = await adminDb.from('profiles')
    .select('id,name,email,phone,address,notes,role,is_active,created_at')
    .eq('role', 'customer').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: 'Gagal mengambil daftar akun pelanggan.' });
  return res.json(data || []);
});

router.get('/revenue', async (_req, res) => {
  if (!adminDb) return res.status(503).json({ error: 'Supabase belum dikonfigurasi.' });
  try {
    const since = new Date(); since.setMonth(since.getMonth() - 5, 1); since.setHours(0, 0, 0, 0);
    const { data, error } = await adminDb.from('transactions').select('amount, created_at')
      .eq('status', 'successful').gte('created_at', since.toISOString());
    if (error) return res.status(500).json({ error: 'Gagal mengambil data pendapatan.' });
    const buckets = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      buckets.set(d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }), 0);
    }
    for (const item of data || []) {
      const key = new Date(item.created_at).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + Number(item.amount || 0));
    }
    return res.json([...buckets.entries()].map(([month, revenue]) => ({ month, revenue })));
  } catch {
    return res.status(500).json({ error: 'Terjadi kesalahan saat mengambil data pendapatan.' });
  }
});

export default router;
