export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Row<T> = {
  Row: T;
  Insert: Partial<T>;
  Update: Partial<T>;
  Relationships: never[];
};

export type Database = {
  public: {
    Tables: {
      restaurant_deletion_requests: Row<{
        id: string; restaurant_id: string; requested_by: string | null; owner_user_id: string | null;
        include_owner: boolean; slug: string | null; name: string | null;
        status: "scheduled" | "cancelled" | "database_deleted" | "completed";
        execute_after: string; created_at: string; completed_at: string | null;
        lease_until: string | null; lease_token: string | null; last_error: string | null; attempts: number; last_attempt_at: string | null;
        previous_status: string | null; previous_deleted_at: string | null; previous_deleted_by: string | null;
        previous_deactivated_at: string | null; previous_deactivated_by: string | null;
      }>;

      live_checkout_settings: Row<{
        restaurant_id: string; enabled: boolean; entry_code: string;
        radius_m: number; max_sessions: number; idle_minutes: number;
        business_timezone: string; daily_cutoff: string;
      }>;
      live_checkout_sessions: Row<{
        id: string; restaurant_id: string; browser_hash: string; broadcast_key: string;
        code: string; customer_name: string; customer_email: string | null; status: "building" | "ready" | "reviewed" | "confirmed" | "awaiting_payment" | "completed" | "cancelled";
        version: number; items: Json; total: number; last_activity_at: string; expires_at: string; order_id: string | null;
      }>;
      table_visits: Row<{ id: string; restaurant_id: string; table_id: string; status: "open" | "closed" | "cancelled"; opened_by: string | null; opened_at: string; closed_by: string | null; closed_at: string | null; notes: string | null }>;
      waiter_table_scans: Row<{ restaurant_id: string; waiter_user_id: string; table_id: string; visit_id: string | null; scanned_at: string }>;
      waiter_table_assignments: Row<{ restaurant_id: string; table_id: string; waiter_user_id: string }>;
      table_service_calls: Row<{
        id: string; restaurant_id: string; table_id: string; request_id: string; tracking_token: string;
        assigned_waiter_id: string | null; status: "pending" | "attended" | "expired";
        attended_by: string | null; created_at: string; attended_at: string | null; notification_claimed_at: string | null;
      }>;
      bank_collection_settings: Row<{ singleton: boolean; connection_id: string | null; enabled: boolean; authorized_at: string | null; authorized_by: string | null; updated_at: string }>;
      bank_collection_receivables: Row<{ request_id: string; restaurant_id: string; receiver_restaurant_id: string; amount: number; currency: string; created_at: string }>;
      bank_group_bills: Row<{
        id: string; session_id: string; participant_id: string; restaurant_id: string; amount: number; items: Json;
        mode: "qr" | "cash"; paid_request_id: string | null; requested_by: string | null; cash_assumed_by: string | null;
        order_id: string | null; voided_at: string | null; created_at: string;
      }>;
      bank_order_activations: Row<{
        request_id: string;
        created_at: string;
        completed_at: string | null;
        operation_token: string | null;
        operation_until: string | null;
        attempts: number;
        next_attempt_at: string;
        notification_claimed: boolean;
      }>;
      bank_qr_connections: Row<{
        id: string;
        restaurant_id: string;
        environment: "certification" | "production";
        label: string;
        credentials_ciphertext: string;
        encryption_mode: "bank_api" | "pre_encrypted";
        branch_code: string;
        active: boolean;
        orders_enabled: boolean;
        checked_at: string | null;
        check_result: "ok" | "error" | null;
        last_error_code: string | null;
        last_error_stage: string | null;
        last_http_status: number | null;
        last_bank_code: number | null;
        created_by: string;
        created_at: string;
      }>;
      bank_qr_test_requests: Row<{
        receiver_restaurant_id: string;
        collection_route: "merchant" | "platform";
        group_bill_id: string | null;
        id: string;
        connection_id: string;
        environment: "certification" | "production";
        restaurant_id: string;
        transaction_id: string;
        amount: number;
        currency: "BOB" | "USD";
        due_date: string;
        description: string;
        status: "generating" | "unknown" | "failed" | "pending" | "paid" | "cancelled" | "expired" | "review";
        qr_id: string | null;
        qr_image: string | null;
        verified_at: string | null;
        bank_transaction_id: string | null;
        notification_received_at: string | null;
        order_id: string | null;
        order_paid_at: string | null;
        application_state: "not_linked" | "pending" | "waiting_cash" | "applied" | "review";
        application_code: string | null;
        applied_at: string | null;
        next_check_at: string;
        last_attempt_at: string | null;
        consecutive_failures: number;
        last_error_code: string | null;
        last_error_stage: string | null;
        last_http_status: number | null;
        last_bank_code: number | null;
        operation_token: string | null;
        operation_until: string | null;
        created_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      profiles: Row<{
        id: string;
        full_name: string | null;
        email: string | null;
        phone: string | null;
        document_number: string | null;
        document_number_normalized: string | null;
        birth_date: string | null;
        owner_profile_completed_at: string | null;
        global_role: Database["public"]["Enums"]["app_role"] | null;
        created_at: string;
        updated_at: string;
      }>;
      customer_profiles: Row<{
        id: string;
        full_name: string;
        email: string;
        phone: string;
        phone_normalized: string;
        document_number: string;
        document_number_normalized: string;
        provider: "email" | "google";
        status: "active" | "blocked";
        last_sign_in_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      customer_addresses: Row<{
        id: string;
        customer_id: string;
        label: string;
        address: string;
        latitude: number | null;
        longitude: number | null;
        maps_url: string | null;
        city: string | null;
        apartment: string | null;
        building_name: string | null;
        reference: string | null;
        is_default: boolean;
        created_at: string;
        updated_at: string;
      }>;
      customer_favorites: Row<{
        id: string;
        customer_id: string;
        kind: "restaurant" | "product";
        restaurant_id: string;
        product_id: string | null;
        created_at: string;
      }>;
      owner_branch_entitlements: Row<{
        owner_user_id: string;
        branch_limit: number;
        created_by: string | null;
        updated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      owner_branch_capacity_requests: Row<{
        id: string;
        owner_user_id: string;
        source_restaurant_id: string;
        requested_additional: number;
        reason: string | null;
        status: "pending" | "approved" | "rejected";
        current_limit: number;
        approved_limit: number | null;
        payment_amount: number;
        payment_currency: string;
        payment_qr_url: string | null;
        payment_qr_note: string | null;
        payment_proof_url: string | null;
        payment_proof_file_name: string | null;
        payment_proof_file_size: number;
        payment_proof_uploaded_at: string | null;
        resolved_by: string | null;
        resolved_at: string | null;
        resolution_notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      owner_platform_billing_settings: Row<{
        owner_user_id: string;
        billing_anchor_day: number;
        next_due_date: string;
        reminder_days: number;
        grace_days: number;
        currency: string;
        platform_qr_url: string | null;
        platform_qr_note: string | null;
        created_by: string | null;
        updated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      owner_platform_payment_cycles: Row<{
        payment_promised_on: string | null;
        payment_promise_note: string | null;
        payment_promise_requested_by: string | null;
        payment_promise_requested_at: string | null;
        payment_promise_status: "pending" | "approved" | "rejected" | null;
        payment_promise_reviewed_by: string | null;
        payment_promise_reviewed_at: string | null;
        payment_extension_until: string | null;
        id: string;
        owner_user_id: string;
        due_date: string;
        period_key: string;
        branch_count: number;
        primary_price_monthly: number;
        additional_price_monthly: number;
        amount_due: number;
        usage_window_starts_on: string | null;
        usage_window_ends_on: string | null;
        usage_order_count: number;
        is_billable: boolean;
        currency: string;
        status: "pending" | "proof_uploaded" | "verified" | "paid" | "overdue" | "cancelled";
        proof_url: string | null;
        proof_uploaded_at: string | null;
        proof_verified_at: string | null;
        proof_verified_by: string | null;
        paid_at: string | null;
        paid_by: string | null;
        notes: string | null;
        resolution_notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      platform_branch_request_payment_settings: Row<{
        id: boolean;
        amount: number;
        currency: string;
        qr_url: string | null;
        qr_note: string | null;
        updated_by: string | null;
        updated_at: string;
      }>;
      platform_rider_payment_settings: Row<{
        id: boolean;
        amount: number;
        currency: string;
        qr_url: string | null;
        qr_note: string | null;
        updated_by: string | null;
        updated_at: string;
      }>;
      platform_whatsapp_settings: Row<{
        id: string;
        catalog_pilot_model: "off" | "luna" | "spark" | "gemini";
        bot_enabled: boolean;
        response_tone: "friendly" | "direct" | "formal";
        welcome_message: string | null;
        restaurant_picker_message: string | null;
        fallback_message: string | null;
        human_handoff_message: string | null;
        draft_timeout_minutes: number;
        created_by: string | null;
        updated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurants: Row<{
        id: string;
        name: string;
        slug: string;
        is_public: boolean;
        description: string | null;
        status: Database["public"]["Enums"]["restaurant_status"];
        logo_url: string | null;
        banner_url: string | null;
        primary_color: string;
        secondary_color: string | null;
        whatsapp: string | null;
        address: string | null;
        city: string | null;
        business_type: Database["public"]["Enums"]["business_type"] | null;
        public_category: string | null;
        owner_user_id: string | null;
        owner_name: string | null;
        owner_email: string | null;
        waiter_limit: number;
        background_color: string;
        surface_color: string;
        text_color: string;
        muted_color: string;
        border_color: string;
        nav_background_color: string;
        nav_text_color: string;
        menu_background_image_url: string | null;
        public_banner_size: "compact" | "standard" | "large";
        latitude: number | null;
        longitude: number | null;
        maps_url: string | null;
        address_reference: string | null;
        deactivated_at: string | null;
        deactivated_by: string | null;
        deleted_at: string | null;
        deleted_by: string | null;
        restored_at: string | null;
        restored_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_settings: Row<{
        id: string;
        restaurant_id: string;
        delivery_enabled: boolean;
        pickup_enabled: boolean;
        table_orders_enabled: boolean;
        inventory_enabled: boolean;
        cash_enabled: boolean;
        kitchen_enabled: boolean;
        delivery_fee: number;
        delivery_qr_prepayment_enabled: boolean;
        far_delivery_distance_km: number;
        free_delivery_from: number | null;
        min_order_amount: number;
        currency: string;
        invoice_enabled: boolean;
        qr_payment_url: string | null;
        qr_account_name: string | null;
        qr_account_document: string | null;
        qr_bank_name: string | null;
        qr_account_type: string | null;
        qr_currency: string;
        print_format: "thermal_58" | "thermal_80" | "large";
        auto_print_kitchen: boolean;
        print_logo: boolean;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_queue_settings: Row<{
        id: string;
        restaurant_id: string;
        queue_enabled: boolean;
        base_prep_minutes: number;
        kitchen_capacity: number;
        min_estimate_minutes: number;
        max_estimate_minutes: number;
        weekend_multiplier: number;
        rush_multiplier: number;
        item_complexity_minutes: number;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_print_connectors: Row<{
        id: string;
        restaurant_id: string;
        token: string;
        linked_at: string | null;
        last_seen_at: string | null;
        revoked_at: string | null;
        created_by: string | null;
        revoked_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_delivery_zones: Row<{
        id: string;
        restaurant_id: string;
        name: string;
        city: string | null;
        center_latitude: number | null;
        center_longitude: number | null;
        radius_km: number;
        delivery_fee: number;
        min_order_amount: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      platform_delivery_rate_tiers: Row<{
        id: string;
        min_distance_km: number;
        max_distance_km: number;
        delivery_fee: number;
        is_active: boolean;
        sort_order: number;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_rider_invites: Row<{
        id: string;
        restaurant_id: string;
        invite_token: string;
        is_active: boolean;
        created_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      rider_applications: Row<{
        id: string;
        invite_id: string;
        restaurant_id: string;
        full_name: string;
        email: string;
        phone: string;
        document_number: string;
        document_number_normalized: string;
        plate_number: string;
        plate_number_normalized: string;
        vehicle_owner_name: string;
        ruat_number: string;
        ci_front_url: string;
        ci_back_url: string;
        ruat_front_url: string;
        ruat_back_url: string;
        owner_document_url: string;
        plate_photo_url: string;
        payment_proof_url: string;
        payment_proof_file_name: string | null;
        payment_proof_file_size: number;
        payment_amount: number;
        payment_currency: string;
        payment_qr_url: string | null;
        payment_qr_note: string | null;
        status: "submitted" | "approved" | "rejected";
        rider_user_id: string | null;
        reviewed_by: string | null;
        reviewed_at: string | null;
        resolution_notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_riders: Row<{
        id: string;
        restaurant_id: string;
        rider_application_id: string;
        rider_user_id: string | null;
        full_name: string;
        email: string;
        phone: string;
        document_number: string;
        plate_number: string;
        vehicle_owner_name: string;
        ruat_number: string;
        status: "active" | "suspended";
        membership_amount: number;
        membership_currency: string;
        membership_started_at: string;
        membership_valid_until: string;
        approved_by: string | null;
        approved_at: string;
        created_at: string;
        updated_at: string;
      }>;
      rider_renewal_requests: Row<{
        id: string;
        restaurant_rider_id: string;
        restaurant_id: string;
        payment_amount: number;
        payment_currency: string;
        payment_qr_url: string | null;
        payment_qr_note: string | null;
        payment_proof_url: string;
        payment_proof_file_name: string | null;
        payment_proof_file_size: number;
        status: "submitted" | "approved" | "rejected";
        approved_valid_until: string | null;
        reviewed_by: string | null;
        reviewed_at: string | null;
        resolution_notes: string | null;
        created_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_memberships: Row<{
        id: string;
        restaurant_id: string;
        user_id: string;
        role: Database["public"]["Enums"]["app_role"];
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_announcements: Row<{
        id: string;
        restaurant_id: string;
        type: "announcement" | "closure";
        title: string;
        body: string | null;
        image_url: string | null;
        starts_at: string;
        ends_at: string | null;
        is_active: boolean;
        created_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      categories: Row<{
        id: string;
        restaurant_id: string;
        name: string;
        description: string | null;
        image_url: string | null;
        sort_order: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      products: Row<{
        id: string;
        restaurant_id: string;
        category_id: string | null;
        name: string;
        description: string | null;
        price: number;
        compare_at_price: number | null;
        prep_minutes: number;
        image_url: string | null;
        whatsapp_image_url: string | null;
        image_position_x: number;
        image_position_y: number;
        image_zoom: number;
        is_available: boolean;
        is_featured: boolean;
        product_kind: "standard" | "promotion" | "lunch";
        available_from: string | null;
        available_until: string | null;
        available_days: number[] | null;
        available_start_time: string | null;
        available_end_time: string | null;
        order_count: number;
        last_ordered_at: string | null;
        track_stock: boolean;
        sort_order: number;
        created_at: string;
        updated_at: string;
      }>;
      product_variants: Row<{
        id: string;
        restaurant_id: string;
        product_id: string;
        name: string;
        description: string | null;
        price_delta: number;
        sort_order: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      product_option_groups: Row<{
        id: string;
        restaurant_id: string;
        product_id: string;
        name: string;
        description: string | null;
        min_choices: number;
        max_choices: number;
        is_required: boolean;
        sort_order: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      product_options: Row<{
        id: string;
        restaurant_id: string;
        product_id: string;
        option_group_id: string;
        name: string;
        description: string | null;
        price_delta: number;
        inventory_item_id: string | null;
        inventory_quantity: number | null;
        inventory_waste_factor: number;
        sort_order: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      table_qr_keys: Row<{
        table_id: string;
        key: string;
      }>;
      tables: Row<{
        id: string;
        restaurant_id: string;
        name: string;
        code: string;
        status: "available" | "occupied" | "waiting_order" | "served" | "checkout_requested";
        capacity: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      orders: Row<{
        bank_schedule_hold: boolean;
        bank_checkout_hold: boolean;
        bank_group_session_id: string | null;
        group_prepaid_amount: number;
        group_cash_due: number;
        id: string;
        restaurant_id: string;
        customer_id: string | null;
        table_id: string | null;
        table_visit_id: string | null;
        order_number: string;
        public_request_id: string | null;
        recovery_key_hash: string | null;
        bank_payment_required: boolean;
        bank_auto_accept: boolean;
        customer_name: string | null;
        customer_phone: string | null;
        customer_email: string | null;
        customer_address: string | null;
        delivery_address_detail: string | null;
        delivery_latitude: number | null;
        delivery_longitude: number | null;
        delivery_maps_url: string | null;
        delivery_distance_km: number | null;
        requires_prepayment: boolean;
        requested_fulfillment_at: string | null;
        eta_adjustment_minutes: number;
        eta_adjusted_at: string | null;
        eta_adjusted_by: string | null;
        invoice_required: boolean;
        invoice_document_type: string | null;
        invoice_document_number: string | null;
        invoice_name: string | null;
        invoice_issued_at: string | null;
        invoice_issued_by: string | null;
        invoice_number: string | null;
        invoice_notes: string | null;
        order_type: "table" | "delivery" | "pickup" | "pos";
        order_origin: Database["public"]["Enums"]["order_origin"];
        status: "pending" | "accepted" | "preparing" | "ready" | "delivered" | "cancelled";
        payment_status: "pending" | "paid" | "cancelled" | "refunded";
        payment_method: "cash" | "qr" | "bank_transfer" | "card" | "other";
        payment_receipt_url: string | null;
        payment_receipt_uploaded_at: string | null;
        payment_receipt_reference: string | null;
        payment_verified_at: string | null;
        group_order_session_id: string | null;
        subtotal: number;
        delivery_fee: number;
        discount_total: number;
        total: number;
        notes: string | null;
        tracking_token: string;
        accepted_at: string | null;
        preparing_at: string | null;
        ready_at: string | null;
        delivered_at: string | null;
        cancelled_at: string | null;
        cancellation_reason: string | null;
        print_requested_at: string | null;
        printed_at: string | null;
        pos_print_claim_token: string | null;
        pos_print_device_id: string | null;
        pos_print_claimed_at: string | null;
        pos_print_state: "printing" | "printed" | "failed" | "uncertain" | null;
        pos_print_retry_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      order_items: Row<{
        id: string;
        order_id: string;
        product_id: string | null;
        product_name: string;
        variant_id: string | null;
        option_ids: string[];
        unit_price: number;
        quantity: number;
        subtotal: number;
        prep_minutes: number;
        notes: string | null;
        created_at: string;
      }>;
      order_delivery_links: Row<{
        id: string;
        restaurant_id: string;
        order_id: string;
        restaurant_rider_id: string | null;
        delivery_token: string;
        delivery_phone: string | null;
        delivery_name: string | null;
        pickup_confirmation_code: string | null;
        delivery_confirmation_code: string | null;
        pickup_code_verified_at: string | null;
        delivery_code_verified_at: string | null;
        pickup_code_attempts: number;
        delivery_code_attempts: number;
        status: "active" | "arrived" | "delivered" | "cancelled" | "expired";
        dispatch_source: "manual_qr" | "rider_auto" | "rider_manual";
        rider_offer_id: string | null;
        assigned_at: string | null;
        opened_at: string | null;
        arrived_at: string | null;
        delivered_at: string | null;
        expires_at: string;
        rider_latitude: number | null;
        rider_longitude: number | null;
        rider_location_accuracy_m: number | null;
        rider_location_heading: number | null;
        rider_location_speed_mps: number | null;
        rider_location_updated_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      rider_availability: Row<{
        restaurant_rider_id: string;
        rider_user_id: string;
        is_available: boolean;
        available_date: string;
        latitude: number | null;
        longitude: number | null;
        accuracy_m: number | null;
        heading: number | null;
        speed_mps: number | null;
        last_seen_at: string;
        created_at: string;
        updated_at: string;
      }>;
      rider_push_tokens: Row<{
        id: string;
        rider_user_id: string;
        restaurant_rider_id: string | null;
        expo_push_token: string;
        device_id: string | null;
        platform: string | null;
        app_version: string | null;
        is_enabled: boolean;
        last_seen_at: string;
        created_at: string;
        updated_at: string;
      }>;
      rider_delivery_offers: Row<{
        id: string;
        order_id: string;
        restaurant_id: string;
        restaurant_rider_id: string;
        rider_user_id: string | null;
        status: "pending" | "accepted" | "rejected" | "expired" | "cancelled";
        offer_round: number;
        distance_km: number | null;
        active_dispatches: number;
        recent_deliveries: number;
        acceptance_rate: number | null;
        score: number;
        random_weight: number;
        expires_at: string;
        responded_at: string | null;
        response_reason: string | null;
        created_at: string;
        updated_at: string;
      }>;
      multisite_orders: Row<{
        bank_payments: boolean;
        bank_group_session_id: string | null;
        products_prepaid_amount: number;
        id: string;
        public_request_id: string;
        tracking_token: string;
        customer_name: string;
        customer_phone: string | null;
        customer_email: string | null;
        customer_address: string;
        delivery_address_detail: string | null;
        delivery_latitude: number;
        delivery_longitude: number;
        delivery_maps_url: string | null;
        status: "submitted" | "accepted" | "preparing" | "ready_for_dispatch" | "rider_searching" | "rider_countered" | "rider_assigned" | "in_delivery" | "delivered" | "partially_cancelled" | "cancelled";
        payment_status: "pending" | "paid" | "cancelled" | "refunded";
        payment_method: Database["public"]["Enums"]["payment_method_type"];
        subtotal: number;
        delivery_fee: number;
        total: number;
        rider_fee_suggested: number;
        rider_fee_minimum: number;
        rider_fee_maximum: number;
        route_plan: Json;
        notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      multisite_order_children: Row<{
        pickup_confirmation_code: string;
        pickup_code_attempts: number;
        picked_up_at: string | null;
        id: string;
        multisite_order_id: string;
        restaurant_id: string;
        order_id: string;
        pickup_position: number;
        release_delay_minutes: number;
        estimated_ready_minutes: number;
        status: Database["public"]["Enums"]["order_status"];
        subtotal: number;
        created_at: string;
        updated_at: string;
      }>;
      multisite_rider_offers: Row<{
        id: string;
        multisite_order_id: string;
        restaurant_rider_id: string;
        rider_user_id: string | null;
        status: "pending" | "countered" | "accepted" | "rejected" | "expired" | "cancelled";
        offer_round: number;
        offered_fee: number;
        counter_fee: number | null;
        distance_km: number | null;
        score: number;
        expires_at: string;
        responded_at: string | null;
        response_reason: string | null;
        created_at: string;
        updated_at: string;
      }>;
      multisite_delivery_dispatches: Row<{
        delivery_confirmation_code: string;
        delivery_code_attempts: number;
        rider_latitude: number | null;
        rider_longitude: number | null;
        rider_location_updated_at: string | null;
        id: string;
        multisite_order_id: string;
        rider_offer_id: string | null;
        restaurant_rider_id: string;
        rider_user_id: string | null;
        accepted_fee: number;
        status: "active" | "arrived" | "delivered" | "cancelled";
        assigned_at: string;
        arrived_at: string | null;
        delivered_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      group_order_sessions: Row<{
        bank_payments: boolean;
        bank_funding_confirmed: boolean;
        bank_submission_token: string | null;
        bank_submission_until: string | null;
        id: string;
        restaurant_id: string;
        public_token: string;
        host_access_token: string;
        host_participant_id: string | null;
        host_name: string;
        host_phone: string | null;
        collect_mode: "host_collects" | "restaurant_collects" | "internal_cash";
        host_qr_url: string | null;
        multisite_enabled: boolean;
        multisite_radius_km: number;
        multisite_max_pickups: number;
        status: "open" | "locked" | "submitting" | "submitted" | "cancelled" | "expired";
        submitted_order_id: string | null;
        submitted_multisite_order_id: string | null;
        submitted_snapshot: Json;
        submitted_at: string | null;
        subtotal: number;
        delivery_fee: number;
        total: number;
        expires_at: string;
        created_at: string;
        updated_at: string;
      }>;
      group_order_participants: Row<{
        id: string;
        session_id: string;
        participant_token: string;
        device_token: string | null;
        display_name: string;
        phone: string | null;
        role: "host" | "guest";
        payment_status: "pending" | "qr_uploaded" | "paid_qr" | "cash_pending" | "covered_by_host" | "excluded";
        payment_method: Database["public"]["Enums"]["payment_method_type"] | null;
        payment_note: string | null;
        payment_receipt_url: string | null;
        payment_receipt_uploaded_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      group_order_items: Row<{
        id: string;
        session_id: string;
        participant_id: string;
        restaurant_id: string;
        product_id: string;
        product_name: string;
        variant_id: string | null;
        option_ids: string[];
        unit_price: number;
        quantity: number;
        subtotal: number;
        notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      order_cancellation_reviews: Row<{
        id: string;
        restaurant_id: string;
        order_id: string;
        order_number: string;
        order_status_at_cancellation: Database["public"]["Enums"]["order_status"];
        payment_status_at_cancellation: "pending" | "paid" | "cancelled" | "refunded";
        order_type: "table" | "delivery" | "pickup" | "pos";
        total: number;
        payment_method: Database["public"]["Enums"]["payment_method_type"] | null;
        cancellation_kind: "rejected" | "cancelled" | "deleted";
        reason: string;
        cancelled_by: string | null;
        cancelled_by_name: string | null;
        cancelled_by_email: string | null;
        cancelled_at: string;
        payment_receipt_url: string | null;
        payment_receipt_reference: string | null;
        payment_receipt_uploaded_at: string | null;
        requested_fulfillment_at: string | null;
        accepted_at: string | null;
        ready_at: string | null;
        dispatched_at: string | null;
        delivered_at: string | null;
        cash_session_id: string | null;
        cash_movement_id: string | null;
        owner_review_status: "pending" | "approved" | "observed";
        owner_review_notes: string | null;
        owner_reviewed_by: string | null;
        owner_reviewed_at: string | null;
        snapshot: Json;
        created_at: string;
        updated_at: string;
      }>;
      mobile_push_tokens: Row<{
        id: string;
        expo_push_token: string;
        customer_phone: string | null;
        customer_phone_normalized: string;
        device_id: string | null;
        platform: string | null;
        app_version: string | null;
        is_enabled: boolean;
        last_seen_at: string;
        created_at: string;
        updated_at: string;
      }>;
      mobile_order_push_tokens: Row<{
        order_id: string;
        restaurant_id: string;
        expo_push_token: string;
        customer_phone: string | null;
        last_notified_status: string | null;
        last_notified_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      mobile_push_notification_logs: Row<{
        id: string;
        order_id: string | null;
        restaurant_id: string | null;
        expo_push_token: string | null;
        event_type: string;
        status: string | null;
        title: string;
        body: string;
        expo_ticket_id: string | null;
        response_status: string | null;
        response_payload: Json | null;
        error_message: string | null;
        created_at: string;
      }>;
      restaurant_pos_push_tokens: Row<{
        id: string;
        restaurant_id: string;
        user_id: string | null;
        expo_push_token: string;
        device_id: string | null;
        platform: string | null;
        app_version: string | null;
        is_enabled: boolean;
        last_seen_at: string;
        last_notified_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_public_visits: Row<{
        id: string;
        restaurant_id: string;
        visited_at: string;
      }>;
      cash_sessions: Row<{
        id: string;
        restaurant_id: string;
        opened_by: string | null;
        closed_by: string | null;
        status: Database["public"]["Enums"]["cash_session_status"];
        opening_amount: number;
        expected_amount: number;
        counted_amount: number | null;
        difference_amount: number | null;
        opened_at: string;
        closed_at: string | null;
        notes: string | null;
      }>;
      cash_movements: Row<{
        bank_group_bill_id: string | null;
        group_balance_order_id: string | null;
        id: string;
        bank_qr_request_id: string | null;
        restaurant_id: string;
        cash_session_id: string | null;
        order_id: string | null;
        type: Database["public"]["Enums"]["cash_movement_type"];
        payment_method: Database["public"]["Enums"]["payment_method_type"];
        amount: number;
        description: string | null;
        created_by: string | null;
        created_at: string;
      }>;
      inventory_items: Row<{
        id: string;
        restaurant_id: string;
        name: string;
        item_kind: "finished" | "ingredient" | "supply";
        unit: string;
        current_stock: number;
        min_stock: number;
        unit_cost: number;
        sku: string | null;
        category: string | null;
        category_id: string | null;
        purchase_unit: string | null;
        purchase_to_stock_factor: number;
        supplier_id: string | null;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      inventory_movements: Row<{
        id: string;
        restaurant_id: string;
        inventory_item_id: string;
        type: Database["public"]["Enums"]["inventory_movement_type"];
        quantity: number;
        previous_stock: number;
        new_stock: number;
        reason: string | null;
        created_by: string | null;
        created_at: string;
        from_zone_id: string | null;
        to_zone_id: string | null;
        supplier_id: string | null;
        order_id: string | null;
        related_movement_id: string | null;
      }>;
      inventory_lots: Row<{
        id: string;
        restaurant_id: string;
        inventory_item_id: string;
        supplier_id: string | null;
        lot_code: string | null;
        expires_on: string | null;
        initial_quantity: number;
        remaining_quantity: number;
        notes: string | null;
        received_at: string;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      inventory_categories: Row<{
        id: string;
        restaurant_id: string;
        name: string;
        description: string | null;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      inventory_zones: Row<{
        id: string;
        restaurant_id: string;
        name: string;
        description: string | null;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      inventory_item_zones: Row<{
        id: string;
        restaurant_id: string;
        inventory_item_id: string;
        zone_id: string;
        stock: number;
        updated_at: string;
      }>;
      product_suppliers: Row<{
        id: string;
        restaurant_id: string;
        product_id: string;
        supplier_id: string;
        notes: string | null;
        created_at: string;
      }>;
      inventory_suppliers: Row<{
        id: string;
        restaurant_id: string;
        name: string;
        phone: string | null;
        notes: string | null;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      product_ingredients: Row<{
        id: string;
        restaurant_id: string;
        product_id: string;
        inventory_item_id: string;
        quantity: number;
        waste_factor: number;
        notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      inventory_counts: Row<{
        id: string;
        restaurant_id: string;
        status: "open" | "closed";
        opened_by: string | null;
        closed_by: string | null;
        opened_at: string;
        closed_at: string | null;
        notes: string | null;
      }>;
      inventory_count_lines: Row<{
        id: string;
        inventory_count_id: string;
        restaurant_id: string;
        inventory_item_id: string;
        expected_stock: number;
        counted_stock: number;
        difference_stock: number;
        notes: string | null;
        created_at: string;
      }>;
      module_settings: Row<{
        id: string;
        restaurant_id: string;
        module_key: string;
        is_enabled: boolean;
        created_at: string;
        updated_at: string;
      }>;
      subscription_plans: Row<{
        id: string;
        key: string;
        name: string;
        description: string | null;
        price_monthly: number;
        additional_restaurant_price_monthly: number;
        max_restaurants: number;
        max_users_per_restaurant: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      plan_modules: Row<{
        id: string;
        plan_id: string;
        module_key: string;
        is_enabled: boolean;
        created_at: string;
      }>;
      restaurant_subscriptions: Row<{
        id: string;
        restaurant_id: string;
        plan_id: string;
        status: Database["public"]["Enums"]["subscription_status"];
        starts_at: string;
        ends_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_platform_billing: Row<{
        id: string;
        restaurant_id: string;
        billing_anchor_date: string;
        next_due_date: string;
        reminder_days: number;
        platform_qr_url: string | null;
        platform_qr_note: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_platform_payment_cycles: Row<{
        id: string;
        restaurant_id: string;
        due_date: string;
        proof_url: string | null;
        proof_uploaded_at: string | null;
        proof_verified_at: string | null;
        proof_verified_by: string | null;
        paid_at: string | null;
        paid_by: string | null;
        notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_owner_change_requests: Row<{
        id: string;
        restaurant_id: string;
        requested_by: string;
        current_owner_name: string | null;
        current_owner_email: string | null;
        requested_owner_name: string;
        requested_owner_email: string;
        reason: string | null;
        eligible_at: string;
        status: Database["public"]["Enums"]["owner_change_request_status"];
        approved_at: string | null;
        approved_by: string | null;
        rejected_at: string | null;
        rejected_by: string | null;
        resolution_notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      admin_audit_logs: Row<{
        id: string;
        actor_user_id: string | null;
        actor_email: string | null;
        restaurant_id: string | null;
        restaurant_name_snapshot: string | null;
        action: string;
        entity_type: string;
        entity_id: string | null;
        severity: "info" | "warning" | "critical";
        ip_address: string | null;
        user_agent: string | null;
        metadata: Json;
        created_at: string;
      }>;
      admin_message_templates: Row<{
        id: string;
        title: string;
        body: string;
        is_active: boolean;
        created_by: string | null;
        updated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_whatsapp_quick_replies: Row<{
        id: string;
        restaurant_id: string;
        title: string;
        body: string;
        category: string;
        is_active: boolean;
        created_by: string | null;
        updated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_whatsapp_bot_settings: Row<{
        restaurant_id: string;
        bot_enabled: boolean;
        response_tone: "friendly" | "direct" | "formal";
        greeting_message: string | null;
        menu_intro_message: string | null;
        checkout_message: string | null;
        location_request_message: string | null;
        qr_payment_message: string | null;
        receipt_request_message: string | null;
        fallback_message: string | null;
        human_handoff_message: string | null;
        created_by: string | null;
        updated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      support_impersonation_sessions: Row<{
        id: string;
        actor_user_id: string;
        target_user_id: string;
        restaurant_id: string;
        target_role: Database["public"]["Enums"]["app_role"];
        purpose: string;
        mode: "read_only";
        token_hash: string;
        status: "active" | "ended" | "expired" | "revoked";
        started_at: string;
        expires_at: string;
        ended_at: string | null;
        ended_reason: string | null;
      }>;
      support_tickets: Row<{
        id: string;
        restaurant_id: string | null;
        restaurant_name_snapshot: string | null;
        title: string;
        description: string | null;
        category: "access" | "billing" | "orders" | "cash" | "inventory" | "incident" | "other";
        priority: "low" | "medium" | "high" | "urgent";
        status: "open" | "in_progress" | "waiting_customer" | "resolved" | "closed";
        created_by: string | null;
        assigned_to: string | null;
        resolved_by: string | null;
        first_response_at: string | null;
        resolved_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      support_ticket_attachments: Row<{
        id: string;
        ticket_id: string;
        restaurant_id: string | null;
        file_url: string;
        file_name: string;
        file_size: number;
        uploaded_by: string | null;
        created_at: string;
      }>;
      support_ai_requests: Row<{
        id: string;
        restaurant_id: string;
        user_id: string;
        category: "access" | "billing" | "orders" | "cash" | "inventory" | "incident" | "other";
        question: string;
        answer: string | null;
        resolved_by_ai: boolean;
        ticket_id: string | null;
        created_at: string;
      }>;
      whatsapp_free_entry_windows: Row<{
        phone_number_id: string;
        customer_phone: string;
        restaurant_id: string | null;
        expires_at: string;
        message_id: string;
        updated_at: string;
      }>;
      whatsapp_messages: Row<{
        conversation_id: string | null;
        id: string;
        message_id: string;
        from_phone: string;
        to_phone_number_id: string | null;
        to_display_phone: string | null;
        contact_name: string | null;
        message_type: string;
        message_text: string | null;
        payload: Json;
        whatsapp_timestamp: string | null;
        received_at: string;
        created_at: string;
      }>;
      whatsapp_customers: Row<{
        id: string;
        phone: string;
        display_name: string | null;
        first_seen_at: string;
        last_seen_at: string;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_whatsapp_connections: Row<{
        restaurant_id: string;
        phone_number_id: string;
        waba_id: string;
        display_phone_number: string;
        verified_name: string | null;
        token_ciphertext: string | null;
        token_expires_at: string | null;
        status: 'pending' | 'connected' | 'disconnected' | 'needs_reconnect';
        coexistence: boolean;
        connected_by: string | null;
        connected_at: string | null;
        last_checked_at: string | null;
        last_error: string | null;
        created_at: string;
        updated_at: string;
      }>;
      whatsapp_onboarding_sessions: Row<{
        id: string;
        restaurant_id: string;
        user_id: string;
        expires_at: string;
        consumed_at: string | null;
        created_at: string;
      }>;
      whatsapp_order_channels: Row<{
        order_id: string;
        conversation_id: string;
        channel_key: string;
        restaurant_id: string;
      }>;
      whatsapp_conversations: Row<{
        id: string;
        channel_key: string;
        last_customer_message_at: string | null;
        customer_id: string;
        from_phone: string;
        restaurant_id: string | null;
        state: "idle" | "choosing_restaurant" | "browsing_menu" | "drafting_order" | "handoff";
        last_intent: string | null;
        last_message_id: string | null;
        last_message_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      whatsapp_order_drafts: Row<{
        id: string;
        conversation_id: string;
        customer_id: string;
        restaurant_id: string | null;
        status: "open" | "ready_to_confirm" | "converted" | "abandoned";
        items: Json;
        checkout_step: string;
        pending_item: Json | null;
        customer_name: string | null;
        customer_address: string | null;
        customer_address_detail: string | null;
        delivery_latitude: number | null;
        delivery_longitude: number | null;
        delivery_maps_url: string | null;
        delivery_distance_km: number | null;
        delivery_fee: number;
        requires_prepayment: boolean;
        requested_fulfillment_at: string | null;
        order_type: "delivery" | "pickup" | null;
        payment_method: "cash" | "qr" | null;
        payment_receipt_url: string | null;
        payment_receipt_media_id: string | null;
        invoice_required: boolean | null;
        invoice_document_type: string | null;
        invoice_document_number: string | null;
        invoice_name: string | null;
        notes: string | null;
        created_order_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      menu_import_ai_attempts: Row<{
        id: string;
        restaurant_id: string;
        user_id: string;
        file_name: string | null;
        file_type: string | null;
        file_size: number;
        status: "success" | "failed";
        error_code: string | null;
        created_at: string;
      }>;
      platform_incidents: Row<{
        id: string;
        affected_restaurant_id: string | null;
        affected_restaurant_snapshot: string | null;
        title: string;
        description: string | null;
        impact_area: "platform" | "public_menu" | "orders" | "cash" | "kitchen" | "inventory" | "storage" | "supabase" | "other";
        severity: "minor" | "major" | "critical";
        status: "investigating" | "identified" | "monitoring" | "resolved";
        reported_by: string | null;
        resolved_by: string | null;
        started_at: string;
        resolved_at: string | null;
        postmortem: string | null;
        created_at: string;
        updated_at: string;
      }>;
      restaurant_access_sessions: Row<{
        id: string;
        restaurant_id: string;
        user_id: string;
        role: Database["public"]["Enums"]["app_role"];
        ip_address: string | null;
        user_agent: string | null;
        status: "active" | "released" | "expired" | "blocked";
        opened_at: string;
        last_seen_at: string;
        expires_at: string;
        released_at: string | null;
        release_reason: string | null;
      }>;
      business_hours: Row<{
        id: string;
        restaurant_id: string;
        day_of_week: number;
        opens_at: string | null;
        closes_at: string | null;
        is_closed: boolean;
        created_at: string;
        updated_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      restaurant_deletion_shared_assets: { Args: { p_id: string; p_slug: string }; Returns: string[] };
      restaurant_deletion_preview: { Args: { p_id: string; p_actor: string }; Returns: Json };
      request_restaurant_deletion: { Args: { p_id: string; p_actor: string; p_slug: string; p_version: string; p_include_owner: boolean; p_immediate: boolean }; Returns: string };
      cancel_restaurant_deletion: { Args: { p_id: string; p_actor: string }; Returns: undefined };
      purge_restaurant_database: { Args: { p_request: string }; Returns: undefined };

      whatsapp_crm_month_acquisition: {
        Args: { p_restaurant: string; p_conversations: string[]; p_since: string };
        Returns: { conversation_id: string; received_at: string; payload: Json }[];
      };
      live_checkout_staff: { Args: { p_restaurant_id: string; p_manage?: boolean }; Returns: boolean };
      live_checkout_expiry: {
        Args: { p_settings: Database["public"]["Tables"]["live_checkout_settings"]["Row"]; p_now: string };
        Returns: string;
      };
      start_live_checkout: {
        Args: { p_restaurant_id: string; p_browser_hash: string; p_items: Json; p_total: number; p_name: string; p_code: string };
        Returns: Database["public"]["Tables"]["live_checkout_sessions"]["Row"];
      };
      reserve_live_checkout_payment: {
        Args: { p_restaurant_id: string; p_session_id: string; p_version: number };
        Returns: string;
      };
      scan_staff_table: { Args: { p_restaurant: string; p_table: string }; Returns: string | null };
      can_collect_waiter_table: { Args: { p_restaurant: string; p_table: string }; Returns: boolean };
      request_table_service: { Args: { p_restaurant: string; p_table: string; p_request: string }; Returns: Json };
      attend_table_service: { Args: { p_restaurant: string; p_call: string; p_actor: string }; Returns: boolean };
      release_baneco_group_ready: { Args: Record<string, never>; Returns: Json };
      reserve_baneco_group_bill: { Args: { p_session: string; p_secret: string; p_host: boolean; p_participant: string; p_restaurant: string; p_mode: string; p_paying_other: boolean }; Returns: Json };
      begin_bank_group_submission: { Args: { p_session: string; p_secret: string; p_token: string }; Returns: undefined };
      finalize_baneco_group: { Args: { p_session: string; p_secret: string; p_token: string; p_order: Json; p_stops: Json }; Returns: Json };
      claim_baneco_order_activation: { Args: { p_token: string }; Returns: Json };
      activate_baneco_paid_order: { Args: { p_request_id: string; p_token: string; p_uses_kitchen: boolean }; Returns: Json };
      finish_baneco_order_activation: { Args: { p_request_id: string; p_token: string; p_success: boolean }; Returns: undefined };
      queue_baneco_payment_notification: { Args: { p_qr_id: string }; Returns: string | null };
      reserve_baneco_order_qr: { Args: { p_order_id: string; p_tracking_token: string }; Returns: Json };
      resolve_baneco_collection: { Args: { p_restaurant: string }; Returns: string | null };
      prepare_baneco_staff_order: { Args: { p_restaurant: string; p_order: string; p_actor: string }; Returns: string };
      abandon_baneco_checkout: { Args: { p_order: string; p_token: string }; Returns: boolean };
      authorize_baneco_staff_order: { Args: { p_restaurant: string; p_order: string; p_actor: string }; Returns: undefined };
      post_waiting_baneco_payments: { Args: Record<string, never>; Returns: number };
      retry_baneco_order_payment: { Args: { p_request_id: string }; Returns: string };
      approve_prepaid_order_for_preparation: { Args: { p_restaurant_id: string; p_order_id: string }; Returns: string };
      claim_baneco_reconciliation: { Args: { p_token: string; p_id?: string; p_cancel?: boolean }; Returns: Json };
      finish_baneco_reconciliation: { Args: { p_id: string; p_token: string; p_status: string | null; p_transaction: string | null; p_error: string | null; p_details: Json }; Returns: boolean };
      reserve_baneco_test_qr: {
        Args: { p_id: string; p_connection_id: string; p_actor_id: string; p_amount: number; p_currency: string; p_due_date: string; p_description: string };
        Returns: Json;
      };
      resolve_owner_billing_promise: { Args: { p_cycle_id: string; p_actor_id: string; p_action: string; p_date: string | null; p_note: string | null }; Returns: Json };
      advance_multisite_delivery: { Args: { p_order_id: string; p_rider_user_id: string; p_action: string; p_child_id: string | null; p_code: string }; Returns: Json };
      update_multisite_customer_fee: { Args: { p_order_id: string; p_tracking_token: string; p_fee: number }; Returns: Json };
      manage_customer_address: {
        Args: { p_customer_id: string; p_action: string; p_address_id?: string; p_address?: Json };
        Returns: Database["public"]["Tables"]["customer_addresses"]["Row"][];
      };
      create_public_order_transaction: {
        Args: {
          p_items: Json;
          p_order: Json;
          p_request_id: string;
        };
        Returns: {
          id: string;
          tracking_token: string;
        }[];
      };
      claim_rider_delivery_order: {
        Args: {
          p_delivery_name?: string | null;
          p_delivery_phone?: string | null;
          p_delivery_token?: string | null;
          p_dispatch_source?: string;
          p_expires_at?: string | null;
          p_order_id: string;
          p_restaurant_id: string;
          p_restaurant_rider_id: string;
          p_rider_offer_id?: string | null;
        };
        Returns: {
          link_id: string | null;
          status: string;
        }[];
      };
      resolve_owner_branch_capacity_request: {
        Args: {
          p_approve: boolean;
          p_approved_limit?: number | null;
          p_request_id: string;
          p_resolution_notes?: string | null;
        };
        Returns: undefined;
      };
      consume_request_rate_limit: {
        Args: {
          p_block_seconds: number;
          p_identifier_hash: string;
          p_max_attempts: number;
          p_scope: string;
          p_window_seconds: number;
        };
        Returns: boolean;
      };
      clear_request_rate_limit: {
        Args: {
          p_identifier_hash: string;
          p_scope: string;
        };
        Returns: undefined;
      };
      cash_expected_amount: {
        Args: {
          p_cash_session_id: string;
        };
        Returns: number;
      };
      apply_order_inventory_usage: {
        Args: {
          p_order_id: string;
        };
        Returns: undefined;
      };
      approve_cash_order_for_preparation: {
        Args: {
          p_order_id: string;
          p_restaurant_id: string;
        };
        Returns: {
          changed_at: string;
          order_id: string;
          resulting_status: Database["public"]["Enums"]["order_status"];
          status_changed: boolean;
        }[];
      };
      approve_table_order_for_preparation: {
        Args: {
          p_order_id: string;
          p_restaurant_id: string;
        };
        Returns: {
          changed_at: string;
          order_id: string;
          resulting_status: Database["public"]["Enums"]["order_status"];
          status_changed: boolean;
        }[];
      };
      create_default_inventory_zone: {
        Args: {
          p_restaurant_id: string;
        };
        Returns: string;
      };
      charge_order_with_cash_movement: {
        Args: {
          p_order_id: string;
          p_payment_method: Database["public"]["Enums"]["payment_method_type"];
          p_receipt_reference?: string | null;
          p_receipt_url?: string | null;
          p_restaurant_id: string;
        };
        Returns: string;
      };
      settle_table_with_cash_movements: {
        Args: {
          p_payment_method: Database["public"]["Enums"]["payment_method_type"];
          p_receipt_reference?: string | null;
          p_receipt_url?: string | null;
          p_restaurant_id: string;
          p_table_id: string;
        };
        Returns: {
          charged_order_count: number;
          settled_order_count: number;
          table_id: string;
        }[];
      };
      claim_baneco_order_activation_for_request: { Args: { p_request_id: string; p_token: string }; Returns: Json };
      claim_pos_order_print: { Args: { p_restaurant_id: string; p_order_id: string; p_device_id: string; p_claim_token: string; p_since?: string | null; p_reprint?: boolean }; Returns: Json };
      finish_pos_order_print: { Args: { p_restaurant_id: string; p_order_id: string; p_device_id: string; p_claim_token: string; p_result: string }; Returns: boolean };
      close_table_account: {
        Args: { p_restaurant_id: string; p_table_id: string; p_visit_id: string; p_payment_method: Database["public"]["Enums"]["payment_method_type"]; p_cash_received?: number | null };
        Returns: { table_id: string; settled_order_count: number; charged_order_count: number }[];
      };
      settle_table_with_tender: {
        Args: {
          p_cash_received?: number | null;
          p_payment_method: Database["public"]["Enums"]["payment_method_type"];
          p_receipt_reference?: string | null;
          p_receipt_url?: string | null;
          p_restaurant_id: string;
          p_table_id: string;
        };
        Returns: {
          charged_order_count: number;
          settled_order_count: number;
          table_id: string;
        }[];
      };
      update_operational_order_status: {
        Args: {
          p_expected_status: Database["public"]["Enums"]["order_status"];
          p_next_status: Database["public"]["Enums"]["order_status"];
          p_order_id: string;
          p_restaurant_id: string;
        };
        Returns: {
          changed_at: string;
          order_id: string;
          resulting_order_type: "table" | "delivery" | "pickup" | "pos";
          resulting_status: Database["public"]["Enums"]["order_status"];
          status_changed: boolean;
        }[];
      };
      close_cash_session_atomic: {
        Args: {
          p_counted_amount: number;
          p_notes?: string | null;
          p_restaurant_id: string;
        };
        Returns: {
          session_id: string;
          expected_amount: number;
          counted_amount: number;
          difference_amount: number;
        }[];
      };
      close_inventory_count_atomic: {
        Args: {
          p_notes?: string | null;
          p_restaurant_id: string;
        };
        Returns: string;
      };
      create_pos_sale_with_cash_movement: {
        Args: {
          p_customer_phone?: string | null;
          p_customer_name?: string | null;
          p_items?: Json;
          p_order_origin?: Database["public"]["Enums"]["order_origin"];
          p_order_number: string;
          p_payment_method: Database["public"]["Enums"]["payment_method_type"];
          p_receipt_reference?: string | null;
          p_receipt_url?: string | null;
          p_restaurant_id: string;
        };
        Returns: string;
      };
      create_pos_sale_with_tender: {
        Args: {
          p_cash_received?: number | null;
          p_customer_name?: string | null;
          p_customer_phone?: string | null;
          p_items?: Json;
          p_order_origin?: Database["public"]["Enums"]["order_origin"];
          p_order_number: string;
          p_order_type?: "pos" | "pickup";
          p_payment_method?: Database["public"]["Enums"]["payment_method_type"];
          p_receipt_reference?: string | null;
          p_receipt_url?: string | null;
          p_restaurant_id: string;
        };
        Returns: string;
      };
      record_cash_payment_tender: {
        Args: {
          p_amount_due?: number;
          p_cash_received?: number | null;
          p_order_id?: string | null;
          p_payment_method?: Database["public"]["Enums"]["payment_method_type"];
          p_restaurant_id: string;
          p_table_id?: string | null;
        };
        Returns: string;
      };
      has_open_cash_session_public: {
        Args: {
          p_restaurant_id: string;
        };
        Returns: boolean;
      };
      open_cash_session_atomic: {
        Args: {
          p_notes?: string | null;
          p_opening_amount: number;
          p_restaurant_id: string;
        };
        Returns: string;
      };
      open_inventory_count_atomic: {
        Args: {
          p_notes?: string | null;
          p_restaurant_id: string;
        };
        Returns: string;
      };
      record_inventory_count_line_atomic: {
        Args: {
          p_counted_stock: number;
          p_inventory_item_id: string;
          p_notes?: string | null;
          p_restaurant_id: string;
        };
        Returns: string;
      };
      register_cash_movement_atomic: {
        Args: {
          p_amount: number;
          p_description: string;
          p_payment_method: Database["public"]["Enums"]["payment_method_type"];
          p_restaurant_id: string;
          p_type: Database["public"]["Enums"]["cash_movement_type"];
        };
        Returns: string;
      };
      register_inventory_movement_atomic: {
        Args: {
          p_from_zone_id?: string | null;
          p_inventory_item_id: string;
          p_lot_code?: string | null;
          p_expires_on?: string | null;
          p_quantity: number;
          p_reason: string;
          p_restaurant_id: string;
          p_supplier_id?: string | null;
          p_to_zone_id?: string | null;
          p_type: Database["public"]["Enums"]["inventory_movement_type"];
        };
        Returns: string;
      };
      reverse_order_inventory_usage: {
        Args: {
          p_order_id: string;
          p_reason?: string | null;
        };
        Returns: undefined;
      };
      transfer_inventory_zone_atomic: {
        Args: {
          p_from_zone_id: string;
          p_inventory_item_id: string;
          p_quantity: number;
          p_reason: string;
          p_restaurant_id: string;
          p_to_zone_id: string;
        };
        Returns: string;
      };
      refund_order_atomic: {
        Args: {
          p_order_id: string;
          p_reason: string;
          p_restaurant_id: string;
        };
        Returns: string;
      };
      transfer_inventory_branch_atomic: {
        Args: {
          p_from_inventory_item_id: string;
          p_from_restaurant_id: string;
          p_quantity: number;
          p_reason: string;
          p_to_inventory_item_id: string;
          p_to_restaurant_id: string;
        };
        Returns: string;
      };
      get_public_order: {
        Args: {
          p_order_id: string;
          p_tracking_token: string;
        };
        Returns: Json;
      };
      get_public_order_lookup: {
        Args: {
          p_customer_phone: string;
          p_order_number: string;
          p_restaurant_id: string;
        };
        Returns: Json;
      };
      get_public_order_queue_state: {
        Args: {
          p_order_id: string;
          p_tracking_token: string;
        };
        Returns: Json;
      };
      get_restaurant_dashboard_snapshot: {
        Args: { p_restaurant_id: string };
        Returns: Json;
      };
      get_delivery_order: {
        Args: {
          p_delivery_token: string;
        };
        Returns: Json;
      };
      mark_delivery_order_delivered: {
        Args: {
          p_confirmation_code: string;
          p_delivery_token: string;
        };
        Returns: Json;
      };
      mark_delivery_order_arrived: {
        Args: {
          p_confirmation_code: string;
          p_delivery_token: string;
        };
        Returns: Json;
      };
      archive_restaurant: {
        Args: {
          p_restaurant_id: string;
        };
        Returns: undefined;
      };
      restore_restaurant: {
        Args: {
          p_restaurant_id: string;
        };
        Returns: undefined;
      };
      set_restaurant_status: {
        Args: {
          p_restaurant_id: string;
          p_status: Database["public"]["Enums"]["restaurant_status"];
        };
        Returns: undefined;
      };
      permanently_delete_restaurant: {
        Args: {
          p_confirmation_slug: string;
          p_restaurant_id: string;
        };
        Returns: undefined;
      };
      write_admin_audit: {
        Args: {
          p_action: string;
          p_entity_id?: string | null;
          p_entity_type?: string;
          p_ip_address?: string | null;
          p_metadata?: Json;
          p_restaurant_id?: string | null;
          p_severity?: string;
          p_user_agent?: string | null;
        };
        Returns: string;
      };
      expire_stale_restaurant_access_sessions: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      claim_restaurant_access_session: {
        Args: {
          p_ip_address?: string | null;
          p_restaurant_id: string;
          p_user_agent?: string | null;
        };
        Returns: {
          allowed: boolean;
          session_id: string | null;
          restaurant_id: string;
          restaurant_name: string;
          active_restaurant_id: string | null;
          active_restaurant_name: string | null;
          active_ip_address: string | null;
          active_last_seen_at: string | null;
          message: string;
        }[];
      };
      release_restaurant_access_session: {
        Args: {
          p_reason?: string | null;
          p_restaurant_id: string;
        };
        Returns: undefined;
      };
      release_restaurant_access_session_by_id: {
        Args: {
          p_reason?: string | null;
          p_session_id: string;
        };
        Returns: undefined;
      };
      release_all_restaurant_access_sessions: {
        Args: {
          p_reason?: string | null;
        };
        Returns: undefined;
      };
      expire_old_delivery_links: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      create_public_multisite_order_transaction: {
        Args: {
          p_request_id: string;
          p_order: Json;
          p_children: Json;
        };
        Returns: { id: string; tracking_token: string }[];
      };
    };
    Enums: {
      app_role: "superadmin" | "restaurant_admin" | "cashier" | "kitchen" | "waiter";
      business_type: "food" | "fashion" | "footwear" | "pharmacy" | "market" | "beauty" | "home" | "electronics" | "services" | "other";
      restaurant_status: "active" | "inactive" | "suspended";
      order_origin: "pos_counter" | "table_qr" | "web_checkout" | "phone_whatsapp" | "external_platform";
      owner_change_request_status: "pending" | "approved" | "rejected" | "cancelled";
      order_status: "pending" | "accepted" | "preparing" | "ready" | "delivered" | "cancelled";
      payment_method_type: "cash" | "qr" | "bank_transfer" | "card" | "other";
      cash_session_status: "open" | "closed";
      cash_movement_type: "sale" | "expense" | "income" | "adjustment" | "opening" | "closing";
      inventory_movement_type: "in" | "out" | "adjustment" | "waste" | "sale_usage";
      subscription_status: "trialing" | "active" | "past_due" | "cancelled";
    };
  };
};
