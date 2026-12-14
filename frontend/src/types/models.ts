export type Equipment = {
  id: string; name: string; category: string; description: string | null;
  price_per_day: number; image_url: string | null; stock: number;
  reserved_stock?: number; available_stock?: number; is_active?: boolean;
};

export type Booking = {
  id: string; start_date: string; end_date: string; total_price: number;
  status: string; created_at: string; event_address?: string;
  profiles?: { name: string; email: string };
  booking_items?: { quantity: number; equipment?: { name: string } }[];
};
