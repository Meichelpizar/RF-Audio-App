import type { Equipment, Booking } from '../types/models';

export const demoEquipment: Equipment[] = [
 {id:'demo-1',name:'Paket Sound System 2.000 Watt',category:'Paket Sound System',description:'Paket ringkas untuk acara keluarga, rapat, dan gathering.',price_per_day:850000,image_url:'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1000&q=85',stock:3},
 {id:'demo-2',name:'Paket Sound System 5.000 Watt',category:'Paket Sound System',description:'Suara bertenaga untuk acara outdoor dan panggung menengah.',price_per_day:1750000,image_url:'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=85',stock:2},
 {id:'demo-3',name:'Speaker Active 15 Inch',category:'Speaker',description:'Speaker aktif untuk kebutuhan audio event.',price_per_day:250000,image_url:'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=1000&q=85',stock:6},
 {id:'demo-4',name:'Wireless Microphone Set',category:'Mikrofon',description:'Set mikrofon nirkabel untuk MC, seminar, dan presentasi.',price_per_day:180000,image_url:'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=1000&q=85',stock:8},
 {id:'demo-5',name:'Mixer Audio 12 Channel',category:'Mixer',description:'Mixer audio untuk pengaturan input dan output acara.',price_per_day:300000,image_url:'https://images.unsplash.com/photo-1593078166035-9b4d6e2f6b1b?auto=format&fit=crop&w=1000&q=85',stock:3},
 {id:'demo-6',name:'Lighting Stage Basic',category:'Lighting',description:'Paket lighting sederhana untuk memperkuat suasana panggung.',price_per_day:450000,image_url:'https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1000&q=85',stock:4}
];

export const demoBookings: Booking[] = [
 {id:'RFA-2026-0142',start_date:'2026-10-29',end_date:'2026-10-30',total_price:1750000,status:'pending',created_at:new Date().toISOString(),profiles:{name:'Andi Pratama',email:'andi@email.com'}},
 {id:'RFA-2026-0141',start_date:'2026-10-27',end_date:'2026-10-27',total_price:1030000,status:'confirmed',created_at:new Date().toISOString(),profiles:{name:'Nadia Putri',email:'nadia@email.com'}},
 {id:'RFA-2026-0140',start_date:'2026-10-24',end_date:'2026-10-24',total_price:850000,status:'completed',created_at:new Date().toISOString(),profiles:{name:'Bima Saputra',email:'bima@email.com'}}
];
