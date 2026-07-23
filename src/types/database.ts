// Auto-maintained type definitions for the Supabase schema.
// Keep in sync with supabase/migrations/001_initial_schema.sql and
// supabase/migrations/002_block_builder_and_group_assignments.sql.
//
// NOTE: each table below carries `Relationships: []`, and `public` carries
// `Views`/`Functions`, purely to satisfy postgrest-js's GenericSchema /
// GenericTable constraints (required since @supabase/postgrest-js 2.x) —
// without them the whole schema fails its generic bound and every
// `.from(...)` query silently resolves to `never`. This is type-level only
// and has no effect on runtime queries or embedded-resource selects.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string
          role: 'host' | 'admin'
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          display_name: string
          role?: 'host' | 'admin'
          created_at?: string
          updated_at?: string
        }
        Update: {
          display_name?: string
          role?: 'host' | 'admin'
          updated_at?: string
        }
        Relationships: []
      }
      lessons: {
        Row: {
          id: string
          owner_id: string
          title: string
          description: string | null
          language: string
          level: string | null
          status: 'draft' | 'published' | 'archived'
          cover_data: Json | null
          created_at: string
          updated_at: string
          archived_at: string | null
          deleted_at: string | null
        }
        Insert: {
          id?: string
          owner_id: string
          title: string
          description?: string | null
          language?: string
          level?: string | null
          status?: 'draft' | 'published' | 'archived'
          cover_data?: Json | null
          created_at?: string
          updated_at?: string
          archived_at?: string | null
          deleted_at?: string | null
        }
        Update: {
          title?: string
          description?: string | null
          language?: string
          level?: string | null
          status?: 'draft' | 'published' | 'archived'
          cover_data?: Json | null
          updated_at?: string
          archived_at?: string | null
          deleted_at?: string | null
        }
        Relationships: []
      }
      lesson_steps: {
        Row: {
          id: string
          lesson_id: string
          phase: 'prepare' | 'live' | 'homework'
          type: string
          title: string
          instructions: string
          content: Json
          position: number
          is_required: boolean
          created_at: string
          updated_at: string
          deleted_at: string | null
        }
        Insert: {
          id?: string
          lesson_id: string
          phase: 'prepare' | 'live' | 'homework'
          type: string
          title?: string
          instructions?: string
          content?: Json
          position?: number
          is_required?: boolean
          created_at?: string
          updated_at?: string
          deleted_at?: string | null
        }
        Update: {
          phase?: 'prepare' | 'live' | 'homework'
          type?: string
          title?: string
          instructions?: string
          content?: Json
          position?: number
          is_required?: boolean
          updated_at?: string
          deleted_at?: string | null
        }
        Relationships: [{
          foreignKeyName: 'lesson_steps_lesson_id_fkey'
          columns: ['lesson_id']
          isOneToOne: false
          referencedRelation: 'lessons'
          referencedColumns: ['id']
        }]
      }
      lesson_versions: {
        Row: {
          id: string
          lesson_id: string
          version_number: number
          snapshot: Json
          created_by: string
          created_at: string
          change_summary: string | null
        }
        Insert: {
          id?: string
          lesson_id: string
          version_number: number
          snapshot: Json
          created_by: string
          created_at?: string
          change_summary?: string | null
        }
        Update: Record<string, never>  // versions are immutable
        Relationships: []
      }
      sessions: {
        Row: {
          id: string
          lesson_id: string
          host_id: string
          join_code: string
          title: string | null
          status: 'scheduled' | 'lobby' | 'live' | 'homework' | 'completed' | 'cancelled'
          current_step_id: string | null
          started_at: string | null
          live_ended_at: string | null
          homework_opened_at: string | null
          completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          lesson_id: string
          host_id: string
          join_code: string
          title?: string | null
          status?: 'scheduled' | 'lobby' | 'live' | 'homework' | 'completed' | 'cancelled'
          current_step_id?: string | null
          started_at?: string | null
          live_ended_at?: string | null
          homework_opened_at?: string | null
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          title?: string | null
          status?: 'scheduled' | 'lobby' | 'live' | 'homework' | 'completed' | 'cancelled'
          current_step_id?: string | null
          started_at?: string | null
          live_ended_at?: string | null
          homework_opened_at?: string | null
          completed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      session_lesson_snapshots: {
        Row: {
          id: string
          session_id: string
          lesson_snapshot: Json
          created_at: string
        }
        Insert: {
          id?: string
          session_id: string
          lesson_snapshot: Json
          created_at?: string
        }
        Update: Record<string, never>  // snapshots are immutable
        Relationships: []
      }
      session_participants: {
        Row: {
          id: string
          session_id: string
          display_name: string
          participant_token_hash: string
          joined_at: string
          last_seen_at: string
          connection_status: 'active' | 'disconnected'
          prepare_completed_at: string | null
          homework_completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          session_id: string
          display_name: string
          participant_token_hash: string
          joined_at?: string
          last_seen_at?: string
          connection_status?: 'active' | 'disconnected'
          prepare_completed_at?: string | null
          homework_completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          display_name?: string
          participant_token_hash?: string
          last_seen_at?: string
          connection_status?: 'active' | 'disconnected'
          prepare_completed_at?: string | null
          homework_completed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      participant_responses: {
        Row: {
          id: string
          session_id: string
          participant_id: string
          lesson_step_id: string
          response: Json
          submitted_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          session_id: string
          participant_id: string
          lesson_step_id: string
          response: Json
          submitted_at?: string
          updated_at?: string
        }
        Update: {
          response?: Json
          updated_at?: string
        }
        Relationships: []
      }
      participant_progress: {
        Row: {
          id: string
          session_id: string
          participant_id: string
          lesson_step_id: string
          status: 'not_started' | 'viewed' | 'completed'
          completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          session_id: string
          participant_id: string
          lesson_step_id: string
          status?: 'not_started' | 'viewed' | 'completed'
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          status?: 'not_started' | 'viewed' | 'completed'
          completed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      session_words: {
        Row: {
          id: string
          session_id: string
          term: string
          translation: string | null
          example: string | null
          notes: string | null
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          session_id: string
          term: string
          translation?: string | null
          example?: string | null
          notes?: string | null
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          term?: string
          translation?: string | null
          example?: string | null
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      session_events: {
        Row: {
          id: string
          session_id: string
          event_type: string
          actor_type: 'host' | 'participant' | 'system'
          actor_id: string | null
          payload: Json
          created_at: string
        }
        Insert: {
          id?: string
          session_id: string
          event_type: string
          actor_type: 'host' | 'participant' | 'system'
          actor_id?: string | null
          payload?: Json
          created_at?: string
        }
        Update: Record<string, never>  // events are immutable
        Relationships: []
      }
      session_group_sets: {
        Row: {
          id: string
          session_id: string
          lesson_step_id: string
          assignment_type: 'pair_work' | 'group_work'
          target_group_size: number | null
          version_number: number
          is_active: boolean
          created_by: string
          created_at: string
        }
        Insert: {
          id?: string
          session_id: string
          lesson_step_id: string
          assignment_type: 'pair_work' | 'group_work'
          target_group_size?: number | null
          version_number: number
          is_active?: boolean
          created_by: string
          created_at?: string
        }
        Update: {
          is_active?: boolean
        }
        Relationships: []
      }
      session_groups: {
        Row: {
          id: string
          group_set_id: string
          label: string
          position: number
          created_at: string
        }
        Insert: {
          id?: string
          group_set_id: string
          label: string
          position?: number
          created_at?: string
        }
        Update: Record<string, never>
        Relationships: [{
          foreignKeyName: 'session_groups_group_set_id_fkey'
          columns: ['group_set_id']
          isOneToOne: false
          referencedRelation: 'session_group_sets'
          referencedColumns: ['id']
        }]
      }
      session_group_members: {
        Row: {
          id: string
          group_id: string
          participant_id: string
          created_at: string
        }
        Insert: {
          id?: string
          group_id: string
          participant_id: string
          created_at?: string
        }
        Update: Record<string, never>
        Relationships: [
          {
            foreignKeyName: 'session_group_members_group_id_fkey'
            columns: ['group_id']
            isOneToOne: false
            referencedRelation: 'session_groups'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'session_group_members_participant_id_fkey'
            columns: ['participant_id']
            isOneToOne: false
            referencedRelation: 'session_participants'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
