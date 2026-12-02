export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type BookingType = "bus" | "hotel" | "tour";
export type BookingStatus =
  | "pending"
  | "dikonfirmasi"
  | "selesai"
  | "dibatalkan";
export type PaymentStatus =
  | "unpaid"
  | "paid"
  | "failed"
  | "expired"
  | "refunded";
export type FulfillmentStatus =
  | "menunggu_konfirmasi"
  | "terkonfirmasi"
  | "gagal"
  | "dibatalkan"
  | "selesai";
export type RefundStatus = "diajukan" | "diproses" | "selesai" | "manual";
export type EmailTemplate =
  | "pembayaran_diterima"
  | "pesanan_terkonfirmasi"
  | "pesanan_gagal"
  | "pesanan_dibatalkan";
export type EmailLogStatus = "sent" | "failed" | "skipped";
export type UserRole = "user" | "admin";
export type DiscountType = "percent" | "fixed";
export type DiscountAppliesTo = "all" | "bus" | "hotel" | "tour";
export type ReviewType = "bus" | "hotel" | "tour";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          phone: string | null;
          phone_verified_at: string | null;
          avatar_url: string | null;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          phone?: string | null;
          phone_verified_at?: string | null;
          avatar_url?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string | null;
          phone?: string | null;
          phone_verified_at?: string | null;
          avatar_url?: string | null;
          role?: UserRole;
          updated_at?: string;
        };
        Relationships: [];
      };
      phone_otps: {
        Row: {
          id: string;
          user_id: string;
          phone: string;
          code_hash: string;
          expires_at: string;
          attempts: number;
          consumed_at: string | null;
          ip_hash: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          phone: string;
          code_hash: string;
          expires_at: string;
          attempts?: number;
          consumed_at?: string | null;
          ip_hash?: string | null;
          created_at?: string;
        };
        Update: {
          attempts?: number;
          consumed_at?: string | null;
          expires_at?: string;
          ip_hash?: string | null;
        };
        Relationships: [];
      };
      bus_terminals: {
        Row: {
          id: string;
          city: string;
          name: string;
          address: string | null;
          lat: number | null;
          lng: number | null;
          maps_url: string | null;
          notes: string | null;
          is_active: boolean;
          is_primary: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          city: string;
          name: string;
          address?: string | null;
          lat?: number | null;
          lng?: number | null;
          maps_url?: string | null;
          notes?: string | null;
          is_active?: boolean;
          is_primary?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["bus_terminals"]["Insert"]>;
        Relationships: [];
      };
      buses: {
        Row: {
          id: string;
          name: string;
          class: string;
          origin: string;
          destination: string;
          departure_time: string;
          arrival_time: string;
          price: number;
          total_seats: number;
          image_url: string | null;
          company_id: string | null;
          facilities: string[] | null;
          is_active: boolean;
          boarding_terminal_id: string | null;
          dropoff_terminal_id: string | null;
          boarding_note: string | null;
          dropoff_note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          class: string;
          origin: string;
          destination: string;
          departure_time: string;
          arrival_time: string;
          price: number;
          total_seats: number;
          image_url?: string | null;
          company_id?: string | null;
          facilities?: string[] | null;
          is_active?: boolean;
          boarding_terminal_id?: string | null;
          dropoff_terminal_id?: string | null;
          boarding_note?: string | null;
          dropoff_note?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["buses"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "buses_company_id_fkey";
            columns: ["company_id"];
            referencedRelation: "bus_companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "buses_boarding_terminal_id_fkey";
            columns: ["boarding_terminal_id"];
            referencedRelation: "bus_terminals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "buses_dropoff_terminal_id_fkey";
            columns: ["dropoff_terminal_id"];
            referencedRelation: "bus_terminals";
            referencedColumns: ["id"];
          },
        ];
      };
      bus_companies: {
        Row: {
          id: string;
          name: string;
          logo_url: string | null;
          slug: string | null;
          description: string | null;
          rating: number | null;
          photos: string[];
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          logo_url?: string | null;
          slug?: string | null;
          description?: string | null;
          rating?: number | null;
          photos?: string[];
          is_active?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["bus_companies"]["Insert"]>;
        Relationships: [];
      };
      destinations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          tagline: string | null;
          image_url: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          tagline?: string | null;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["destinations"]["Insert"]>;
        Relationships: [];
      };
      hotels: {
        Row: {
          id: string;
          name: string;
          city: string;
          address: string;
          description: string | null;
          rating: number;
          image_url: string | null;
          facilities: string[] | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          city: string;
          address: string;
          description?: string | null;
          rating?: number;
          image_url?: string | null;
          facilities?: string[] | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["hotels"]["Insert"]>;
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          hotel_id: string;
          name: string;
          price_per_night: number;
          capacity: number;
          stock: number;
          image_url: string | null;
          is_active: boolean;
        };
        Insert: {
          id?: string;
          hotel_id: string;
          name: string;
          price_per_night: number;
          capacity: number;
          stock: number;
          image_url?: string | null;
          is_active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["rooms"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "rooms_hotel_id_fkey";
            columns: ["hotel_id"];
            referencedRelation: "hotels";
            referencedColumns: ["id"];
          },
        ];
      };
      tour_packages: {
        Row: {
          id: string;
          slug: string;
          title: string;
          destination: string;
          duration: string;
          price: number;
          description: string | null;
          itinerary: Json | null;
          includes: string[] | null;
          excludes: string[] | null;
          images: string[] | null;
          image_url: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          destination: string;
          duration: string;
          price: number;
          description?: string | null;
          itinerary?: Json | null;
          includes?: string[] | null;
          excludes?: string[] | null;
          images?: string[] | null;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["tour_packages"]["Insert"]
        >;
        Relationships: [];
      };
      discounts: {
        Row: {
          id: string;
          code: string | null;
          name: string;
          type: DiscountType;
          value: number;
          applies_to: DiscountAppliesTo;
          item_id: string | null;
          min_purchase: number;
          max_discount: number | null;
          start_date: string | null;
          end_date: string | null;
          quota: number | null;
          used_count: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          code?: string | null;
          name: string;
          type: DiscountType;
          value: number;
          applies_to?: DiscountAppliesTo;
          item_id?: string | null;
          min_purchase?: number;
          max_discount?: number | null;
          start_date?: string | null;
          end_date?: string | null;
          quota?: number | null;
          used_count?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["discounts"]["Insert"]>;
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          user_id: string;
          type: ReviewType;
          item_id: string;
          booking_id: string | null;
          rating: number;
          comment: string | null;
          is_visible: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: ReviewType;
          item_id: string;
          booking_id?: string | null;
          rating: number;
          comment?: string | null;
          is_visible?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["reviews"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey";
            columns: ["booking_id"];
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          id: string;
          user_id: string;
          type: BookingType;
          item_id: string;
          item_name: string | null;
          start_date: string | null;
          end_date: string | null;
          quantity: number;
          total_price: number;
          status: BookingStatus;
          details: Json | null;
          discount_id: string | null;
          discount_amount: number;
          final_price: number;
          payment_status: PaymentStatus;
          payment_method: string | null;
          order_id: string | null;
          snap_token: string | null;
          paid_at: string | null;
          payment_expires_at: string | null;
          pickup_address: string | null;
          pickup_city: string | null;
          pickup_notes: string | null;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_time: string | null;
          fulfillment_status: FulfillmentStatus;
          partner_name: string | null;
          partner_booking_code: string | null;
          admin_notes: string | null;
          confirmed_at: string | null;
          confirmed_by: string | null;
          terms_accepted: boolean;
          terms_accepted_at: string | null;
          terms_version: string | null;
          inventory_released: boolean;
          boarding_terminal_id: string | null;
          dropoff_terminal_id: string | null;
          refund_status: RefundStatus | null;
          refund_reason: string | null;
          refund_notes: string | null;
          refund_account: string | null;
          refunded_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: BookingType;
          item_id: string;
          item_name?: string | null;
          start_date?: string | null;
          end_date?: string | null;
          quantity?: number;
          total_price: number;
          status?: BookingStatus;
          details?: Json | null;
          discount_id?: string | null;
          discount_amount?: number;
          final_price?: number;
          payment_status?: PaymentStatus;
          payment_method?: string | null;
          order_id?: string | null;
          snap_token?: string | null;
          paid_at?: string | null;
          payment_expires_at?: string | null;
          pickup_address?: string | null;
          pickup_city?: string | null;
          pickup_notes?: string | null;
          pickup_lat?: number | null;
          pickup_lng?: number | null;
          pickup_time?: string | null;
          fulfillment_status?: FulfillmentStatus;
          partner_name?: string | null;
          partner_booking_code?: string | null;
          admin_notes?: string | null;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          terms_accepted?: boolean;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          inventory_released?: boolean;
          boarding_terminal_id?: string | null;
          dropoff_terminal_id?: string | null;
          refund_status?: RefundStatus | null;
          refund_reason?: string | null;
          refund_notes?: string | null;
          refund_account?: string | null;
          refunded_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["bookings"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "bookings_discount_id_fkey";
            columns: ["discount_id"];
            referencedRelation: "discounts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_boarding_terminal_id_fkey";
            columns: ["boarding_terminal_id"];
            referencedRelation: "bus_terminals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_dropoff_terminal_id_fkey";
            columns: ["dropoff_terminal_id"];
            referencedRelation: "bus_terminals";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          booking_id: string;
          order_id: string;
          gross_amount: number | null;
          payment_type: string | null;
          transaction_status: string | null;
          raw_response: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          order_id: string;
          gross_amount?: number | null;
          payment_type?: string | null;
          transaction_status?: string | null;
          raw_response?: Json | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["payments"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey";
            columns: ["booking_id"];
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_logs: {
        Row: {
          id: string;
          admin_id: string | null;
          action: string;
          entity: string;
          entity_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_id?: string | null;
          action: string;
          entity: string;
          entity_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["admin_logs"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "admin_logs_admin_id_fkey";
            columns: ["admin_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      security_events: {
        Row: {
          id: string;
          event_type: string;
          severity: string;
          actor_id: string | null;
          actor_role: string | null;
          target_type: string | null;
          target_id: string | null;
          detail: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_type: string;
          severity?: string;
          actor_id?: string | null;
          actor_role?: string | null;
          target_type?: string | null;
          target_id?: string | null;
          detail?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["security_events"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "security_events_actor_id_fkey";
            columns: ["actor_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      cs_messages: {
        Row: {
          id: string;
          user_id: string | null;
          name: string;
          email: string;
          message: string;
          subject: string | null;
          phone: string | null;
          status: string;
          admin_reply: string | null;
          replied_at: string | null;
          replied_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          name: string;
          email: string;
          message: string;
          subject?: string | null;
          phone?: string | null;
          status?: string;
          admin_reply?: string | null;
          replied_at?: string | null;
          replied_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["cs_messages"]["Insert"]>;
        Relationships: [];
      };
      booking_vouchers: {
        Row: {
          id: string;
          booking_id: string;
          file_path: string;
          file_name: string;
          voucher_code: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          file_path: string;
          file_name: string;
          voucher_code?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["booking_vouchers"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "booking_vouchers_booking_id_fkey";
            columns: ["booking_id"];
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      email_logs: {
        Row: {
          id: string;
          booking_id: string | null;
          template: EmailTemplate;
          to_email: string;
          status: EmailLogStatus;
          error: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id?: string | null;
          template: EmailTemplate;
          to_email: string;
          status: EmailLogStatus;
          error?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["email_logs"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "email_logs_booking_id_fkey";
            columns: ["booking_id"];
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      legal_pages: {
        Row: {
          slug: string;
          title: string;
          content: string;
          version: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          slug: string;
          title: string;
          content: string;
          version?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["legal_pages"]["Insert"]>;
        Relationships: [];
      };
      bus_inventory: {
        Row: {
          id: string;
          bus_id: string;
          travel_date: string;
          seats_total: number;
          seats_booked: number;
          is_open: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          bus_id: string;
          travel_date: string;
          seats_total?: number;
          seats_booked?: number;
          is_open?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["bus_inventory"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "bus_inventory_bus_id_fkey";
            columns: ["bus_id"];
            referencedRelation: "buses";
            referencedColumns: ["id"];
          },
        ];
      };
      room_inventory: {
        Row: {
          id: string;
          room_id: string;
          stay_date: string;
          rooms_total: number;
          rooms_booked: number;
          price_override: number | null;
          is_open: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          stay_date: string;
          rooms_total?: number;
          rooms_booked?: number;
          price_override?: number | null;
          is_open?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["room_inventory"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "room_inventory_room_id_fkey";
            columns: ["room_id"];
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      admin_set_role: {
        Args: { p_user_id: string; p_role: string };
        Returns: undefined;
      };
      create_booking_secure: {
        Args: {
          p_type: string;
          p_item_id: string;
          p_start_date: string | null;
          p_end_date: string | null;
          p_quantity: number;
          p_details?: Json;
          p_promo_code?: string | null;
        };
        Returns: string;
      };
      preview_discount: {
        Args: { p_code: string; p_type: string; p_amount: number };
        Returns: Json;
      };
      admin_revenue_summary: {
        Args: { p_months?: number };
        Returns: Json;
      };
      admin_revenue_report: {
        Args: { p_from: string; p_to: string; p_type: string };
        Returns: Json;
      };
      admin_revenue_transactions: {
        Args: {
          p_from: string;
          p_to: string;
          p_type: string;
          p_limit: number;
          p_offset: number;
          p_search: string;
        };
        Returns: Json;
      };
      security_rate_limit: {
        Args: { p_key_hash: string; p_max: number; p_window_seconds: number };
        Returns: boolean;
      };
      log_security_event: {
        Args: {
          p_event_type: string;
          p_severity?: string;
          p_actor_id?: string | null;
          p_target_type?: string | null;
          p_target_id?: string | null;
          p_detail?: Json;
        };
        Returns: undefined;
      };
      cancel_own_booking: {
        Args: { p_booking_id: string };
        Returns: boolean;
      };
      update_booking_pickup: {
        Args: {
          p_booking_id: string;
          p_address: string;
          p_city: string;
          p_notes?: string | null;
          p_lat?: number | null;
          p_lng?: number | null;
          p_time?: string | null;
        };
        Returns: undefined;
      };
      release_booking_inventory: {
        Args: { p_booking_id: string };
        Returns: boolean;
      };
      cancel_booking_request: {
        Args: { p_booking_id: string; p_reason?: string | null };
        Returns: boolean;
      };
      get_bus_availability: {
        Args: { p_bus_id: string; p_date: string };
        Returns: Json;
      };
      get_room_availability: {
        Args: { p_room_id: string; p_checkin: string; p_checkout: string };
        Returns: Json;
      };
    };
    Enums: {
      booking_type: BookingType;
      booking_status: BookingStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
