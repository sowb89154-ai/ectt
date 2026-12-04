export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          archived: boolean
          attachment_name: string | null
          attachment_path: string | null
          attachment_type: string | null
          content: string
          created_at: string
          id: string
          published_by: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          content?: string
          created_at?: string
          id?: string
          published_by?: string | null
          title: string
        }
        Update: {
          archived?: boolean
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          content?: string
          created_at?: string
          id?: string
          published_by?: string | null
          title?: string
        }
        Relationships: []
      }
      attendance: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          member_id: string
          session_date: string
          session_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          member_id: string
          session_date?: string
          session_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          member_id?: string
          session_date?: string
          session_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          module: string
          new_value: string | null
          old_value: string | null
          target: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          module?: string
          new_value?: string | null
          old_value?: string | null
          target?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          module?: string
          new_value?: string | null
          old_value?: string | null
          target?: string
        }
        Relationships: []
      }
      board_dues_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          member_id: string | null
          montant: number
          periode: string
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          member_id?: string | null
          montant?: number
          periode: string
          transaction_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          member_id?: string | null
          montant?: number
          periode?: string
          transaction_id?: string | null
        }
        Relationships: []
      }
      board_dues_reminders: {
        Row: {
          created_at: string
          id: string
          member_id: string
          periode: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          periode: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          periode?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_dues_reminders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      board_members: {
        Row: {
          active: boolean
          created_at: string
          date_nomination: string
          department_id: string | null
          email: string
          fonction: string
          id: string
          nom: string
          photo_url: string | null
          prenom: string
          telephone: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          date_nomination?: string
          department_id?: string | null
          email?: string
          fonction?: string
          id?: string
          nom?: string
          photo_url?: string | null
          prenom?: string
          telephone?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          date_nomination?: string
          department_id?: string | null
          email?: string
          fonction?: string
          id?: string
          nom?: string
          photo_url?: string | null
          prenom?: string
          telephone?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "board_members_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      candidates: {
        Row: {
          election_id: string
          id: string
          nom: string
          votes: number
        }
        ComputedFields: never
        Insert: {
          election_id: string
          id?: string
          nom: string
          votes?: number
        }
        Update: {
          election_id?: string
          id?: string
          nom?: string
          votes?: number
        }
        Relationships: [
          {
            foreignKeyName: "candidates_election_id_fkey"
            columns: ["election_id"]
            isOneToOne: false
            referencedRelation: "elections"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          active: boolean
          created_at: string
          description: string
          id: string
          liens_externes: NonNullable<Json>
          nom: string
          objectifs: string
          responsable_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          liens_externes?: NonNullable<Json>
          nom: string
          objectifs?: string
          responsable_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          liens_externes?: NonNullable<Json>
          nom?: string
          objectifs?: string
          responsable_id?: string | null
        }
        Relationships: []
      }
      elections: {
        Row: {
          active: boolean
          created_at: string
          id: string
          titre: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          titre?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          titre?: string
        }
        Relationships: []
      }
      message_reactions: {
        Row: {
          active: boolean
          emoji: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          emoji: string
          message_id: string
          user_id: string
        }
        Update: {
          active?: boolean
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reads: {
        Row: {
          created_at: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          board_only: boolean
          contenu: string
          created_at: string
          department_id: string | null
          id: string
          media_url: string | null
          recipient_id: string | null
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          board_only?: boolean
          contenu: string
          created_at?: string
          department_id?: string | null
          id?: string
          media_url?: string | null
          recipient_id?: string | null
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          board_only?: boolean
          contenu?: string
          created_at?: string
          department_id?: string | null
          id?: string
          media_url?: string | null
          recipient_id?: string | null
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          contenu: string
          created_at: string
          id: string
          link: string | null
          lu: boolean
          titre: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contenu?: string
          created_at?: string
          id?: string
          link?: string | null
          lu?: boolean
          titre: string
          user_id: string
        }
        Update: {
          contenu?: string
          created_at?: string
          id?: string
          link?: string | null
          lu?: boolean
          titre?: string
          user_id?: string
        }
        Relationships: []
      }
      point_events: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          member_id: string
          points: number
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          member_id: string
          points?: number
          reason?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          member_id?: string
          points?: number
          reason?: string
        }
        Relationships: []
      }
      profile_contacts: {
        Row: {
          email: string
          telephone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email?: string
          telephone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          email?: string
          telephone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active: boolean
          badge: string
          created_at: string
          department_id: string | null
          fonction: string
          id: string
          is_board: boolean
          nom: string
          photo_url: string | null
          points: number
          pole: string
          prenom: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          badge?: string
          created_at?: string
          department_id?: string | null
          fonction?: string
          id: string
          is_board?: boolean
          nom?: string
          photo_url?: string | null
          points?: number
          pole?: string
          prenom?: string
        }
        Update: {
          active?: boolean
          badge?: string
          created_at?: string
          department_id?: string | null
          fonction?: string
          id?: string
          is_board?: boolean
          nom?: string
          photo_url?: string | null
          points?: number
          pole?: string
          prenom?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          attachment_type: string | null
          categorie: string
          created_at: string
          created_by: string | null
          description: string
          format: string
          id: string
          titre: string
          url: string
          validated: boolean
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          categorie?: string
          created_at?: string
          created_by?: string | null
          description?: string
          format?: string
          id?: string
          titre: string
          url?: string
          validated?: boolean
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          categorie?: string
          created_at?: string
          created_by?: string | null
          description?: string
          format?: string
          id?: string
          titre?: string
          url?: string
          validated?: boolean
        }
        Relationships: []
      }
      sessions: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          lieu: string
          session_date: string
          titre: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          lieu?: string
          session_date?: string
          titre: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          lieu?: string
          session_date?: string
          titre?: string
        }
        Relationships: []
      }
      stories: {
        Row: {
          author_id: string
          created_at: string
          expires_at: string
          id: string
          media_url: string | null
          texte: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          expires_at?: string
          id?: string
          media_url?: string | null
          texte?: string
        }
        Update: {
          author_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          media_url?: string | null
          texte?: string
        }
        Relationships: []
      }
      story_comments: {
        Row: {
          author_id: string
          contenu: string
          created_at: string
          id: string
          story_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          contenu: string
          created_at?: string
          id?: string
          story_id: string
        }
        Update: {
          author_id?: string
          contenu?: string
          created_at?: string
          id?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_comments_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_views: {
        Row: {
          created_at: string
          id: string
          story_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          story_id: string
          viewer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          story_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_views_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          categorie: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          member_id: string | null
          montant: number
          periode: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          categorie?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          member_id?: string | null
          montant?: number
          periode?: string | null
          type?: string
        }
        Update: {
          categorie?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          member_id?: string | null
          montant?: number
          periode?: string | null
          type?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      votes: {
        Row: {
          candidate_id: string
          created_at: string
          election_id: string
          id: string
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          election_id: string
          id?: string
          voter_id: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          election_id?: string
          id?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_election_id_fkey"
            columns: ["election_id"]
            isOneToOne: false
            referencedRelation: "elections"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      club_cash_balance: { Args: Record<PropertyKey, never>; Returns: number }
      send_board_dues_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "bureau" | "membre" | "president"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "bureau", "membre", "president"],
    },
  },
} as const
