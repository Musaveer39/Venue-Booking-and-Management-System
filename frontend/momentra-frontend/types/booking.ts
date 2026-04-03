// types/booking.ts
export interface Payment {
  date: string;
  amount: number;
  mode: string;
  reference?: string | null;
}

export interface SpaceDetails {
  id: string;
  name: string;
  capacity: number | null;
  pricing_model: string;
  price_half_day: number | null;
  price_full_day: number | null;
  price_per_person_veg: number | null;
  price_per_person_nonveg: number | null;
  calculated_price: number;
  guest_count?: number | null;
  food_type?: string | null;
  hall: {
    id: string | null;
    name: string | null;
    address: string | null;
  } | null;
}

export interface BookingDetails {
  id: string;
  user_id: string;
  date: string;
  slot_type: string;
  pricing_model: string;
  total_amount: number;
  original_amount?: number;
  discount_amount?: number;
  amount_paid?: number;
  payments?: Payment[];
  created_at: string | null;
  spaces: SpaceDetails[];
  spaces_count: number;
  user?: {
    id: string | null;
    name: string | null;
    email: string | null;
    phone: string | null;
  } | null;
}