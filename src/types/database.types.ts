export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_settings: {
        Row: {
          user_id: string;
          timezone: string;
          max_new_per_day: number;
          max_reviews_per_day: number;
          workload_mode: 'standard' | 'light' | 'bare_minimum';
          desired_retention: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          timezone?: string;
          max_new_per_day?: number;
          max_reviews_per_day?: number;
          workload_mode?: 'standard' | 'light' | 'bare_minimum';
          desired_retention?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          timezone?: string;
          max_new_per_day?: number;
          max_reviews_per_day?: number;
          workload_mode?: 'standard' | 'light' | 'bare_minimum';
          desired_retention?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      questions: {
        Row: {
          id: string;
          platform: 'leetcode';
          external_id: string | null;
          slug: string | null;
          title: string;
          title_normalized: string;
          canonical_url: string | null;
          metadata_source: 'user_input' | 'licensed_dataset' | 'approved_provider';
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          platform?: 'leetcode';
          external_id?: string | null;
          slug?: string | null;
          title: string;
          canonical_url?: string | null;
          metadata_source?: 'user_input' | 'licensed_dataset' | 'approved_provider';
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          canonical_url?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      roadmaps: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          name_normalized: string;
          description: string | null;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          description?: string | null;
          is_archived?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      roadmap_topics: {
        Row: {
          id: string;
          roadmap_id: string;
          name: string;
          name_normalized: string;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          roadmap_id: string;
          name: string;
          position: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          position?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      roadmap_questions: {
        Row: {
          id: string;
          roadmap_id: string;
          topic_id: string;
          question_id: string;
          position: number;
          custom_title: string | null;
          custom_url: string | null;
          tags: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          roadmap_id: string;
          topic_id: string;
          question_id: string;
          position: number;
          custom_title?: string | null;
          custom_url?: string | null;
          tags?: string[];
          created_at?: string;
        };
        Update: {
          topic_id?: string;
          position?: number;
          custom_title?: string | null;
          custom_url?: string | null;
          tags?: string[];
        };
        Relationships: [];
      };
      user_question_progress: {
        Row: {
          id: string;
          user_id: string;
          question_id: string;
          status: 'active' | 'suspended';
          first_solved_at: string | null;
          last_review_at: string | null;
          due_at: string | null;
          reps: number;
          lapses: number;
          card_state: string | null;
          fsrs_state: Json;
          fsrs_lib_version: string;
          fsrs_model_version: string;
          state_version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: {
          status?: 'active' | 'suspended';
        };
        Relationships: [];
      };
      review_history: {
        Row: {
          id: string;
          user_id: string;
          progress_id: string;
          question_id: string;
          event_type: 'initial_solve' | 'review';
          rating: number;
          reviewed_at: string;
          due_at_after: string | null;
          scheduled_days: number | null;
          elapsed_seconds: number | null;
          used_hint: boolean;
          viewed_solution: boolean;
          notes: string | null;
          revlog: Json;
          idempotency_key: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      question_notes: {
        Row: {
          user_id: string;
          question_id: string;
          body: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          question_id: string;
          body?: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      save_imported_roadmap: {
        Args: {
          p_name: string;
          p_description: string | null;
          p_topics: Json;
        };
        Returns: string;
      };
      reorder_topics: {
        Args: {
          p_roadmap_id: string;
          p_topic_ids: string[];
        };
        Returns: undefined;
      };
      reorder_questions: {
        Args: {
          p_topic_id: string;
          p_question_ids: string[];
          p_target_topic_id?: string | null;
        };
        Returns: undefined;
      };
      reorder_roadmap_questions: {
        Args: {
          p_topic_id: string;
          p_membership_ids: string[];
          p_target_topic_id?: string | null;
        };
        Returns: undefined;
      };
      add_question_to_roadmap: {
        Args: {
          p_roadmap_id: string;
          p_topic_id: string;
          p_title: string;
          p_url?: string | null;
          p_external_id?: string | null;
        };
        Returns: string;
      };
      upgrade_private_question_to_shared: {
        Args: {
          p_question_id: string;
          p_slug: string | null;
          p_external_id: string | null;
          p_canonical_url: string | null;
        };
        Returns: string;
      };
      get_daily_queue: {
        Args: {
          p_local_date?: string | null;
        };
        Returns: Json;
      };
      get_analytics: {
        Args: {
          p_period?: string;
          p_roadmap_id?: string | null;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
