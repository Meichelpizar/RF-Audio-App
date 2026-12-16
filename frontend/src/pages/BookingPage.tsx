
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../supabase';
import {
  Check,
  ArrowRight,
  ShieldCheck,
  ShoppingBag
} from 'lucide-react';
import type { Equipment } from '../types/models';
import { demoEquipment } from '../data/demo';
import { money } from '../utils/format';

export function BookingPage({
  equipment,
  user,
  onDone,
  notify
}: {
  equipment: Equipment[];
  user: any;
  onDone: () => Promise<void> | void;
  notify: (s: string) => void;
}) {
  const params = new URLSearchParams(useLocation().search);

  const [itemId, setItemId] = useState(
    params.get('equipment') || equipment[0]?.id || ''
  );

  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [availability, setAvailability] = useState<any>(null);

  const [success, setSuccess] = useState<{
    url: string;
    code: string;
  } | null>(null);

  const item = equipment.find(e => e.id === itemId);

  const days =
    start && end
      ? Math.max(
          1,
          Math.ceil(
            (
              new Date(end + 'T00:00:00').getTime() -
              new Date(start + 'T00:00:00').getTime()
            ) / 86400000
          ) + 1
        )
      : 1;

  const total = (item?.price_per_day || 0) * days;

  // Mengecek ketersediaan peralatan dan realtime booking
  useEffect(() => {
    const client = supabase;
    let active = true;

    async function check() {
      if (!client || !item || !start || !end || end < start) {
        setAvailability(null);
        return;
      }

      const { data, error } = await client.rpc(
        'get_equipment_availability',
        {
          p_start_date: start,
          p_end_date: end
        }
      );

      if (active) {
        setAvailability(
          error
            ? null
            : (data || []).find(
                (x: any) => x.equipment_id === item.id
              ) || null
        );
      }
    }

    check();

    if (!client) {
      return () => {
        active = false;
      };
    }

    const channel = client
      .channel('booking-page-availability')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings'
        },
        () => check()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'booking_items'
        },
        () => check()
      )
      .subscribe();

    return () => {
      active = false;
      client.removeChannel(channel);
    };
  }, [itemId, start, end, item?.stock]);

  // Mengirim permintaan booking
  const submit = async (e: FormEvent) => {
    e.preventDefault();

    const client = supabase;

    if (!user || !client) {
      notify(
        'Silakan login dan pastikan Supabase sudah dikonfigurasi.'
      );
      return;
    }

    if (!item || !start || !end || end < start) {
      notify('Periksa peralatan dan tanggal sewa.');
      return;
    }

    if (
      availability &&
      Number(availability.available_stock) < 1
    ) {
      notify(
        'Peralatan tidak tersedia pada tanggal tersebut.'
      );
      return;
    }

    setBusy(true);

    try {
      const {
        data: bookingId,
        error: bookingError
      } = await client.rpc('create_booking_request', {
        p_equipment_id: item.id,
        p_start_date: start,
        p_end_date: end,
        p_event_address: address,
        p_event_notes: notes || null
      });

      if (bookingError) {
        throw bookingError;
      }

      const b = {
        id: String(bookingId)
      };

      await onDone();

      const { data: prof } = await client
        .from('profiles')
        .select('name,phone')
        .eq('id', user.id)
        .maybeSingle();

      const phone = (
        import.meta.env.VITE_RF_AUDIO_WHATSAPP || ''
      ).replace(/\D/g, '');

      const message = `Halo RF AUDIO, saya ingin konfirmasi reservasi.
Kode booking: ${b.id}
Nama: ${prof?.name || user.email}
WhatsApp pelanggan: ${prof?.phone || '-'}
Peralatan: ${item.name}
Tanggal: ${start} s/d ${end} (${days} hari)
Lokasi: ${address}
Estimasi total: ${money(total)}
Catatan: ${notes || '-'}`;

      const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;

      setSuccess({
        url,
        code: b.id
      });

      notify(
        'Reservasi berhasil disimpan. Lanjutkan konfirmasi melalui WhatsApp.'
      );
    } catch (err: any) {
      notify(err.message || 'Booking gagal dikirim.');
    } finally {
      setBusy(false);
    }
  };

  // Tampilan setelah booking berhasil
  if (success) {
    return (
      <main className="center-page">
        <div className="login-card">
          <span className="big-icon">
            <Check size={27} />
          </span>

          <div className="eyebrow">
            RESERVASI TERSIMPAN
          </div>

          <h2>Booking berhasil dibuat</h2>

          <p>
            Kode reservasi{' '}
            <b>
              #{success.code.slice(0, 8).toUpperCase()}
            </b>.
            Data sudah tersimpan dan dapat dilihat pada
            Dashboard Pelanggan.
          </p>

          <a
            className="btn btn-primary full-btn"
            href={success.url}
            target="_blank"
            rel="noreferrer"
          >
            Konfirmasi melalui WhatsApp
            <ArrowRight size={16} />
          </a>

          <Link className="back-link" to="/customer">
            Lihat dashboard pelanggan
          </Link>
        </div>
      </main>
    );
  }

  // Form booking
  return (
    <main className="section form-page">
      <div className="eyebrow">
        <span className="tiny-bar" />
        RESERVASI ONLINE
      </div>

      <h1>
        Rencanakan <span>acaramu.</span>
      </h1>

      <p className="form-intro">
        Pilih peralatan dan jadwal sewa. Tim RF AUDIO
        akan membantu konfirmasi melalui WhatsApp.
      </p>

      <form
        className="booking-layout"
        onSubmit={submit}
      >
        <div className="form-panel">
          <div className="form-section-title">
            <span>01</span>
            <div>
              <h3>Peralatan & tanggal</h3>
              <p>
                Pilih perangkat yang dibutuhkan dan
                jadwal sewa.
              </p>
            </div>
          </div>

          <label className="field-label">
            Pilih peralatan

            <select
              value={itemId}
              onChange={e => setItemId(e.target.value)}
              required
            >
              {equipment.map(e => (
                <option key={e.id} value={e.id}>
                  {e.name} — {money(e.price_per_day)}/hari
                </option>
              ))}
            </select>
          </label>

          <div className="field-row">
            <label className="field-label">
              Tanggal mulai

              <input
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={start}
                onChange={e => {
                  setStart(e.target.value);

                  if (end && e.target.value > end) {
                    setEnd(e.target.value);
                  }
                }}
                required
              />
            </label>

            <label className="field-label">
              Tanggal selesai

              <input
                type="date"
                min={
                  start ||
                  new Date().toISOString().slice(0, 10)
                }
                value={end}
                onChange={e => setEnd(e.target.value)}
                required
              />
            </label>
          </div>

          {availability && (
            <div className="availability-note">
              Tersedia {availability.available_stock} dari{' '}
              {availability.total_stock} unit ·{' '}
              {availability.reserved_stock} unit sedang
              dipesan / disewa pada rentang ini.
            </div>
          )}

          <div className="form-section-title spaced">
            <span>02</span>
            <div>
              <h3>Detail acara</h3>
              <p>
                Informasi ini membantu tim menyiapkan
                kebutuhanmu.
              </p>
            </div>
          </div>

          <label className="field-label">
            Lokasi acara

            <input
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Alamat / nama venue"
              required
            />
          </label>

          <label className="field-label">
            Catatan tambahan{' '}
            <span className="optional">(opsional)</span>

            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Jenis acara, kebutuhan teknis, atau informasi lainnya"
              rows={4}
            />
          </label>

          <button
            className="btn btn-primary full-btn"
            disabled={
              busy ||
              Boolean(
                availability &&
                Number(availability.available_stock) < 1
              )
            }
          >
            {busy
              ? 'Mengirim pengajuan...'
              : 'Ajukan Booking'}

            <ArrowRight size={16} />
          </button>

          <small className="form-disclaimer">
            <ShieldCheck size={14} />
            Satu booking mewakili satu paket/peralatan.
            Permintaan paket tambahan dapat didiskusikan
            dengan tim RF AUDIO.
          </small>
        </div>

        <aside className="booking-summary">
          <div className="summary-top">
            <span>RINGKASAN SEWA</span>
            <ShoppingBag size={19} />
          </div>

          {item && (
            <>
              <img
                className="summary-image"
                src={
                  item.image_url ||
                  demoEquipment[0].image_url!
                }
                alt={item.name}
              />

              <span className="summary-category">
                {item.category}
              </span>

              <h3>{item.name}</h3>
              <p>{item.description}</p>

              <div className="summary-line">
                <span>Harga per hari</span>
                <b>{money(item.price_per_day)}</b>
              </div>

              <div className="summary-line">
                <span>Durasi</span>
                <b>
                  {start && end
                    ? `${days} hari`
                    : 'Pilih tanggal'}
                </b>
              </div>

              <div className="summary-line">
                <span>Stok tersedia</span>
                <b>
                  {availability
                    ? availability.available_stock
                    : item.stock}{' '}
                  unit
                </b>
              </div>

              <div className="summary-total">
                <span>Estimasi total</span>
                <strong>{money(total)}</strong>
              </div>

              <small>
                Estimasi untuk satu unit/paket.
                Kebutuhan paket tambahan dibahas melalui
                WhatsApp.
              </small>
            </>
          )}
        </aside>
      </form>
    </main>
  );
}
