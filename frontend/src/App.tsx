import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from './supabase';
import type { Equipment, Booking } from './types/models';
import { demoEquipment, demoBookings } from './data/demo';
import { LandingPage } from './pages/LandingPage';
import { AuthCallback, AuthPage } from './pages/AuthPages';
import { BookingPage } from './pages/BookingPage';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { ArrowRight, AudioLines, Menu, Moon, Sun, X } from 'lucide-react';
import logo from "./rf-audio-logo.png";

function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('rfa-theme') === 'dark');
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [equipment, setEquipment] = useState<Equipment[]>(demoEquipment);
  const [bookings, setBookings] = useState<Booking[]>(demoBookings);
  const [notice, setNotice] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('rfa-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setUser(data.session?.user || null));
    const { data: { subscription } } = sb.auth.onAuthStateChange((_e, session) => {
      setProfile(null);
      setUser(session?.user || null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let alive = true;
    async function load() {
      const sb = supabase;
      if (!sb || !user) {
        setProfile(null);
        return;
      }
      const { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (alive) setProfile(data);
    }
    load();
    return () => { alive = false; };
  }, [user]);

  useEffect(() => {
    let alive = true;
    async function load() {
      const sb = supabase;
      if (!sb) return;
      const { data: e } = await sb.from('equipment').select('*').eq('is_active', true).order('created_at');
      const today = new Date().toISOString().slice(0, 10);
      const { data: a } = await sb.rpc('get_equipment_availability', { p_start_date: today, p_end_date: today });
      if (alive && e?.length) {
        setEquipment((e as Equipment[]).map(x => ({ ...x, ...((a || []).find((v: any) => v.equipment_id === x.id) || {}) } as Equipment)));
      }
    }
    load();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    async function load() {
      const sb = supabase;
      if (!sb || !user) return;
      let q = sb.from('bookings').select('*, profiles(name,email)').order('created_at', { ascending: false }).limit(50);
      if (profile?.role !== 'admin') q = q.eq('customer_id', user.id);
      const { data } = await q;
      if (alive && data) setBookings(data as any);
    }
    load();
    return () => { alive = false; };
  }, [user, profile]);

  const isAdmin = profile?.role === 'admin' && profile?.is_active !== false;
  const isAuthed = Boolean(user);
  const path = location.pathname;

  const signIn = async () => {
    const sb = supabase;
    if (!sb) {
      setNotice('Hubungkan Supabase terlebih dahulu. Lihat README.md untuk langkah konfigurasi.');
      return;
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/auth/callback' }
    });
    if (error) setNotice(error.message);
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    setUser(null);
    setProfile(null);
    navigate('/');
  };

  const refreshBookings = async () => {
    const sb = supabase;
    if (!sb || !user) return;
    let q = sb.from('bookings').select('*, profiles(name,email)').order('created_at', { ascending: false }).limit(50);
    if (!isAdmin) q = q.eq('customer_id', user.id);
    const { data } = await q;
    if (data) setBookings(data as any);
  };

  const reloadInventory = async () => {
    const sb = supabase;
    if (!sb) return;
    const { data } = await sb.from('equipment').select('*').eq('is_active', true).order('created_at');
    const today = new Date().toISOString().slice(0, 10);
    const { data: a } = await sb.rpc('get_equipment_availability', { p_start_date: today, p_end_date: today });
    if (data) {
      setEquipment((data as Equipment[]).map(x => ({ ...x, ...((a || []).find((v: any) => v.equipment_id === x.id) || {}) } as Equipment)));
    }
  };

  useEffect(() => {
    const sb = supabase;
    if (!sb || !user) return;
    const channel = sb
      .channel('rf-audio-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        refreshBookings();
        reloadInventory();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_items' }, () => {
        refreshBookings();
        reloadInventory();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipment' }, () => {
        reloadInventory();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        if (user) {
          sb.from('profiles').select('*').eq('id', user.id).maybeSingle().then(({ data }) => {
            if (data) setProfile(data);
          });
        }
      })
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, [user, profile]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/">
          <img src={logo} alt="RF AUDIO Logo" className="rf-logo" />
          <span>
            RF<span className="brand-light"> AUDIO</span>
            <small>BOOKING STUDIO</small>
          </span>
        </Link>
        {!path.startsWith('/customer') && !path.startsWith('/admin') && (
          <nav className="main-nav">
            <Link className={path === '/' ? 'active' : ''} to="/">Beranda</Link>
            <a href="/#catalog">Katalog</a>
            <a href="/#how">Cara Booking</a>
          </nav>
        )}
        <div className="top-actions">
          <button className="icon-btn theme-btn" onClick={() => setDark(!dark)} aria-label="Ganti tema">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {isAuthed ? (
            <>
              <Link className="btn btn-soft desktop-only" to={isAdmin ? '/admin' : '/customer'}>
                {isAdmin ? 'Dashboard Admin' : 'Area Saya'} <ArrowRight size={15} />
              </Link>
              <button className="avatar" onClick={() => navigate(isAdmin ? '/admin' : '/customer')}>
                {(profile?.name || user?.email || 'U').slice(0, 1).toUpperCase()}
              </button>
            </>
          ) : (
            <Link className="btn btn-primary" to="/login">Masuk <ArrowRight size={15} /></Link>
          )}
          <button className="icon-btn mobile-menu" onClick={() => setMobileNav(!mobileNav)}>
            <Menu />
          </button>
        </div>
      </header>
      {mobileNav && !path.startsWith('/customer') && !path.startsWith('/admin') && (
        <div className="mobile-links">
          <Link to="/" onClick={() => setMobileNav(false)}>Beranda</Link>
          <a href="/#catalog" onClick={() => setMobileNav(false)}>Katalog</a>
          {isAuthed && <Link to={isAdmin ? '/admin' : '/customer'} onClick={() => setMobileNav(false)}>Dashboard</Link>}
        </div>
      )}
      {notice && (
        <div className="toast">
          <span>{notice}</span>
          <button onClick={() => setNotice('')}><X size={16} /></button>
        </div>
      )}
      <Routes>
        <Route path="/" element={<LandingPage equipment={equipment} signIn={signIn} isAuthed={isAuthed} onBook={(id) => { if (!isAuthed) { setNotice('Masuk dengan Google terlebih dahulu untuk membuat booking.'); return; } navigate('/booking?equipment=' + id); }} />} />
        <Route path="/auth/callback" element={<AuthCallback profile={profile} />} />
        <Route path="/login" element={<AuthPage mode="login" notify={setNotice} />} />
        <Route path="/register" element={<AuthPage mode="register" notify={setNotice} />} />
        <Route path="/booking" element={!isAuthed ? <Navigate to="/login" replace /> : !profile ? <main className="center-page">Memuat profil...</main> : profile.role === 'customer' && profile.is_active !== false ? <BookingPage equipment={equipment} user={user} onDone={refreshBookings} notify={setNotice} /> : profile.role === 'admin' ? <Navigate to="/admin" replace /> : <Navigate to="/login" replace />} />
        <Route path="/customer" element={!isAuthed ? <Navigate to="/login" replace /> : profile?.role === 'admin' && profile?.is_active !== false ? <Navigate to="/admin" replace /> : profile?.role === 'customer' && profile?.is_active !== false ? <CustomerDashboard profile={profile} bookings={bookings} signOut={signOut} onBook={() => navigate('/#catalog')} onProfileUpdated={setProfile} /> : profile ? <Navigate to="/login" replace /> : <main className="center-page">Memuat profil...</main>} />
        <Route path="/admin/*" element={!isAuthed ? <Navigate to="/login?role=admin" replace /> : isAdmin ? <AdminDashboard equipment={equipment} setEquipment={setEquipment} bookings={bookings} setBookings={setBookings} refresh={refreshBookings} profile={profile} signOut={signOut} notify={setNotice} /> : profile?.role === 'customer' && profile?.is_active !== false ? <Navigate to="/customer" replace /> : profile ? <Navigate to="/login" replace /> : <main className="center-page">Memuat profil...</main>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <footer className="footer">
        <Link className="brand" to="/">
          <span className="brand-mark"><AudioLines size={18} /></span>
          <span>RF<span className="brand-light"> AUDIO</span></span>
        </Link>
        <span>Audio untuk momen yang berarti.</span>
        <span>© 2026 RF AUDIO</span>
      </footer>
    </div>
  );
}

export default App;