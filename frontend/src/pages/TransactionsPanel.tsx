import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase, isConfigured } from '../supabase';
import { Activity, ArrowDownRight, ArrowRight, AudioLines, BarChart3, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Disc3, Headphones, LayoutDashboard, LogIn, LogOut, Menu, Moon, Music2, Package, Plus, Search, Settings2, ShieldCheck, ShoppingBag, Sun, Users, Wallet, X } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Equipment, Booking } from '../types/models';
import { demoEquipment } from '../data/demo';
import { money } from '../utils/format';
import { BookingTable, Status } from '../components/DataDisplay';

export function TransactionsPanel({notify}:{notify:(s:string)=>void}){const [rows,setRows]=useState<any[]>([]);useEffect(()=>{async function load(){if(!supabase)return;const {data,error}=await supabase.from('transactions').select('*, bookings(id,customer_id,profiles(name,email))').order('created_at',{ascending:false}).limit(100);if(error)notify(error.message);else setRows(data||[])}load()},[]);return <div className="dash-panel"><div className="panel-heading"><div><h3>Riwayat transaksi</h3><p>100 transaksi terbaru</p></div></div>{!rows.length?<div className="empty-state"><Wallet size={26}/><b>Belum ada transaksi</b><span>Transaksi yang dicatat admin akan muncul di sini.</span></div>:<div className="table-scroll"><table><thead><tr><th>TANGGAL</th><th>BOOKING</th><th>METODE</th><th>JUMLAH</th><th>STATUS</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{new Date(r.created_at).toLocaleDateString('id-ID')}<small>{new Date(r.created_at).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}</small></td><td><b>#{String(r.booking_id).slice(0,8).toUpperCase()}</b><small>{r.bookings?.profiles?.name||'Pelanggan'}</small></td><td><span className="method-chip">{({cash:'Tunai',transfer:'Transfer',qris:'QRIS'} as any)[r.method]||r.method}</span></td><td><b>{money(r.amount)}</b></td><td><Status status={r.status==='successful'?'completed':r.status==='failed'?'cancelled':'pending'}/></td></tr>)}</tbody></table></div>}</div>}
