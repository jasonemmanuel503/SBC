// Typed database schema matching supabase/migrations/001..003 (Phase 2).
// Replace with `supabase gen types typescript --project-id <ref> > src/types/supabase.ts`
// once connected to a live Supabase project.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      schools: {
        Row: {
          id: string;
          name: string;
          short_name: string;
          subtitle: string;
          abbreviation: string;
          motto: string;
          logo_path: string | null;
          palette: Json;
          header_fr: string;
          header_en: string;
          town: string;
          region: string;
          timezone: string;
          status: 'setup' | 'active' | 'suspended';
          settings: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          short_name?: string;
          subtitle?: string;
          abbreviation: string;
          motto?: string;
          logo_path?: string | null;
          palette?: Json;
          header_fr?: string;
          header_en?: string;
          town?: string;
          region?: string;
          timezone?: string;
          status?: 'setup' | 'active' | 'suspended';
          settings?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          short_name?: string;
          subtitle?: string;
          motto?: string;
          logo_path?: string | null;
          palette?: Json;
          header_fr?: string;
          header_en?: string;
          town?: string;
          region?: string;
          timezone?: string;
          status?: 'setup' | 'active' | 'suspended';
          settings?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          school_id: string;
          kind: 'staff' | 'parent' | 'sponsor' | 'platform';
          full_name: string;
          phone_e164: string;
          date_of_birth: string | null;
          photo_path: string | null;
          display_id: string;
          status: 'invited' | 'active' | 'locked' | 'disabled';
          failed_pin_attempts: number;
          locked_until: string | null;
          activated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          school_id: string;
          kind: 'staff' | 'parent' | 'sponsor' | 'platform';
          full_name: string;
          phone_e164: string;
          display_id: string;
          status?: 'invited' | 'active' | 'locked' | 'disabled';
        };
        Update: {
          full_name?: string;
          status?: 'invited' | 'active' | 'locked' | 'disabled';
          failed_pin_attempts?: number;
          locked_until?: string | null;
          activated_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      students: {
        Row: {
          id: string;
          school_id: string;
          section_id: string;
          class_id: string;
          display_id: string;
          gov_matricule: string | null;
          full_name: string;
          date_of_birth: string;
          place_of_birth: string;
          gender: 'M' | 'F' | null;
          previous_school: string | null;
          previous_average: number | null;
          registered_on: string;
          registered_by: string | null;
          status: 'active' | 'transferred' | 'graduated' | 'inactive';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          school_id: string;
          section_id: string;
          class_id: string;
          display_id: string;
          full_name: string;
          date_of_birth: string;
        };
        Update: {
          class_id?: string;
          full_name?: string;
          status?: 'active' | 'transferred' | 'graduated' | 'inactive';
          updated_at?: string;
        };
        Relationships: [];
      };
      marks: {
        Row: {
          id: string;
          school_id: string;
          student_id: string;
          class_id: string;
          subject_id: string;
          evaluation_id: string;
          ca: number | null;
          exam: number | null;
          exam_absent: boolean;
          entered_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          school_id: string;
          student_id: string;
          class_id: string;
          subject_id: string;
          evaluation_id: string;
          ca?: number | null;
          exam?: number | null;
          exam_absent?: boolean;
        };
        Update: {
          ca?: number | null;
          exam?: number | null;
          exam_absent?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      lessons: {
        Row: {
          id: string;
          school_id: string;
          teacher_id: string;
          class_id: string;
          subject_id: string;
          lesson_date: string;
          periods_taught: number;
          title: string;
          module: string;
          objectives: string;
          covered: Json;
          status: 'saved' | 'sent';
          sent_at: string | null;
          edited_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          school_id: string;
          teacher_id: string;
          class_id: string;
          subject_id: string;
          lesson_date: string;
          periods_taught: number;
          title: string;
          objectives?: string;
        };
        Update: {
          objectives?: string;
          covered?: Json;
          status?: 'saved' | 'sent';
          sent_at?: string | null;
          edited_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          school_id: string;
          student_id: string;
          payer_parent_id: string | null;
          amount: number;
          method: 'futura_pay' | 'mtn_momo' | 'orange_money' | 'afg_bank' | 'cash' | 'bank';
          provider_ref: string | null;
          proof_path: string | null;
          status: 'pending' | 'succeeded' | 'failed';
          recorded_by: string | null;
          receipt_no: string | null;
          paid_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          school_id: string;
          student_id: string;
          amount: number;
          method: 'futura_pay' | 'mtn_momo' | 'orange_money' | 'afg_bank' | 'cash' | 'bank';
          provider_ref?: string | null;
          proof_path?: string | null;
          status?: 'pending' | 'succeeded' | 'failed';
        };
        Update: {
          status?: 'pending' | 'succeeded' | 'failed';
          receipt_no?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      parent_preferences: {
        Row: {
          parent_id: string;
          school_id: string;
          language: 'en' | 'fr';
          whatsapp_opt_out: boolean;
          updated_at: string;
        };
        Insert: {
          parent_id: string;
          school_id: string;
          language?: 'en' | 'fr';
          whatsapp_opt_out?: boolean;
        };
        Update: {
          language?: 'en' | 'fr';
          whatsapp_opt_out?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      report_cards: {
        Row: {
          id: string;
          school_id: string;
          student_id: string;
          class_id: string;
          term_id: string | null;
          is_annual: boolean;
          report_no: string;
          status: 'generated' | 'reviewed' | 'with_class_master' | 'approved' | 'printed';
          term_avg: number | null;
          class_rank: number | null;
          combined_rank: number | null;
          snapshot: Json;
          template_snapshot: Json;
          class_master_observation: string;
          principal_observation: string;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          school_id: string;
          student_id: string;
          class_id: string;
          report_no: string;
        };
        Update: {
          status?: 'generated' | 'reviewed' | 'with_class_master' | 'approved' | 'printed';
          class_master_observation?: string;
          principal_observation?: string;
          published_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      absences_monthly: {
        Row: {
          school_id: string;
          student_id: string;
          student_name: string;
          class_id: string;
          month_start: string;
          absent_periods: number;
          absent_minutes: number;
          absent_hours: number;
          justified_periods: number;
          justified_hours: number;
          unjustified_periods: number;
          unjustified_hours: number;
          details: Json;
        };
        Relationships: [];
      };
      student_fee_balances: {
        Row: {
          school_id: string;
          student_id: string;
          total_due: number;
          total_paid: number;
          balance: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      next_display_id: {
        Args: { p_school_id: string; p_entity_type: string; p_year_suffix?: string };
        Returns: string;
      };
      get_sheet_averages: {
        Args: { p_class_id: string; p_subject_id: string; p_evaluation_id: string };
        Returns: {
          student_id: string;
          ca: number | null;
          exam: number | null;
          exam_absent: boolean;
          average: number | null;
          passed: boolean | null;
        }[];
      };
      lookup_parent_hint: {
        Args: { p_phone: string };
        Returns: Json;
      };
      register_student_with_parent: {
        Args: {
          p_full_name: string;
          p_dob: string;
          p_pob: string;
          p_gender: string;
          p_class_id: string;
          p_registered_on: string;
          p_gov_matricule: string;
          p_previous_school: string;
          p_previous_average: number | null;
          p_parent_name: string;
          p_parent_phone: string;
          p_address: string;
        };
        Returns: Json;
      };
      create_staff_member: {
        Args: {
          p_full_name: string;
          p_phone: string;
          p_education_level: string;
          p_employment_type: string;
          p_role_keys: string[];
          p_photo_path?: string | null;
          p_id_number?: string | null;
        };
        Returns: Json;
      };
      create_tenant_school: {
        Args: {
          p_name: string;
          p_abbr: string;
          p_town: string;
          p_region: string;
          p_principal_name: string;
          p_principal_phone: string;
          p_sections?: string[];
        };
        Returns: Json;
      };
      send_mark_sheet_snapshot: {
        Args: {
          p_class_id: string;
          p_subject_id: string;
          p_evaluation_id: string;
        };
        Returns: Json;
      };
      save_attendance_session_with_audit: {
        Args: {
          p_class_id: string;
          p_subject_id: string;
          p_session_date: string;
          p_period_id: string;
          p_records: Json;
        };
        Returns: Json;
      };
      submit_lessons_to_admin: {
        Args: {
          p_period_month: string;
        };
        Returns: Json;
      };
      forward_mark_sheet_to_principal: {
        Args: {
          p_sheet_id: string;
        };
        Returns: Json;
      };
      publish_mark_sheet_results: {
        Args: {
          p_class_id: string;
          p_evaluation_id?: string | null;
        };
        Returns: Json;
      };
      verify_lesson: {
        Args: {
          p_lesson_id: string;
          p_status: string;
          p_note?: string;
        };
        Returns: Json;
      };
      transition_payroll_status: {
        Args: {
          p_run_id: string;
          p_target_status: string;
        };
        Returns: Json;
      };
      record_manual_payment: {
        Args: {
          p_student_id: string;
          p_amount: number;
          p_method: 'futura_pay' | 'mtn_momo' | 'orange_money' | 'afg_bank' | 'cash' | 'bank';
          p_reference?: string | null;
          p_proof_path?: string | null;
        };
        Returns: Json;
      };
      reconcile_pending_payment: {
        Args: {
          p_payment_id: string;
          p_status: 'pending' | 'succeeded' | 'failed';
          p_reference?: string | null;
        };
        Returns: Json;
      };
      apply_webhook_payment_event: {
        Args: {
          p_provider: string;
          p_event_id: string;
          p_reference: string;
          p_status: 'pending' | 'succeeded' | 'failed';
          p_payload?: Json;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
