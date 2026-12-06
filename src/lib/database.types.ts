
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id"?: string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "created_at": string,"created_by": string | null,"department_code": string,"id": string,"merged_into": string | null,"number": string,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"department_code": string,"id"?: string,"merged_into"?: string | null,"number": string,"title"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"department_code"?: string,"id"?: string,"merged_into"?: string | null,"number"?: string,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_department_code_fkey"
      columns: ["department_code"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "courses_merged_into_fkey"
      columns: ["merged_into"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"merged_into": string | null,"name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"merged_into"?: string | null,"name"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"merged_into"?: string | null,"name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "departments_merged_into_fkey"
      columns: ["merged_into"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["code"]
    }
                  ]
                },"locations": {
                  Row: {
                    "id": string,"lat": number,"lng": number,"place_id": string,"validated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"lat": number,"lng": number,"place_id": string,"validated_at"?: string
                  }
                  Update: {
                    "id"?: string,"lat"?: number,"lng"?: number,"place_id"?: string,"validated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profile_courses": {
                  Row: {
                    "added_at": string,"course_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"course_id": string,"user_id"?: string
                  }
                  Update: {
                    "added_at"?: string,"course_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_courses_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_courses_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "class_year": Database["public"]['Enums']["class_year"] | null,"created_at": string,"display_name": string | null,"id": string,"last_seen_sessions_at": string,"major": string | null,"minor": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "class_year"?: Database["public"]['Enums']["class_year"] | null,"created_at"?: string,"display_name"?: string | null,"id": string,"last_seen_sessions_at"?: string,"major"?: string | null,"minor"?: string | null
                  }
                  Update: {
                    "class_year"?: Database["public"]['Enums']["class_year"] | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"last_seen_sessions_at"?: string,"major"?: string | null,"minor"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"id": string,"message_id": string | null,"note": string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id": string | null,"reporter_id": string | null,"session_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"message_id"?: string | null,"note"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string | null,"session_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"message_id"?: string | null,"note"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string | null,"session_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "session_messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"session_attendees": {
                  Row: {
                    "joined_at": string,"session_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "joined_at"?: string,"session_id": string,"user_id": string
                  }
                  Update: {
                    "joined_at"?: string,"session_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_attendees_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_attendees_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"session_messages": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"session_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"session_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"session_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_messages_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"session_reminders": {
                  Row: {
                    "session_id": string,"shown_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "session_id": string,"shown_at"?: string,"user_id": string
                  }
                  Update: {
                    "session_id"?: string,"shown_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_reminders_session_id_user_id_fkey"
      columns: ["session_id","user_id"]
isOneToOne: true
      referencedRelation: "session_attendees"
      referencedColumns: ["session_id","user_id"]
    }
                  ]
                },"session_removals": {
                  Row: {
                    "removed_at": string,"removed_by": string,"session_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "removed_at"?: string,"removed_by": string,"session_id": string,"user_id": string
                  }
                  Update: {
                    "removed_at"?: string,"removed_by"?: string,"session_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_removals_removed_by_fkey"
      columns: ["removed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_removals_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_removals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sessions": {
                  Row: {
                    "capacity": number,"course_id": string,"created_at": string,"ends_at": string,"host_id": string | null,"id": string,"location_id": string,"location_label": string,"room": string | null,"starts_at": string,"status": Database["public"]['Enums']["session_status"],"topic": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity": number,"course_id": string,"created_at"?: string,"ends_at": string,"host_id"?: string | null,"id"?: string,"location_id": string,"location_label": string,"room"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["session_status"],"topic": string
                  }
                  Update: {
                    "capacity"?: number,"course_id"?: string,"created_at"?: string,"ends_at"?: string,"host_id"?: string | null,"id"?: string,"location_id"?: string,"location_label"?: string,"room"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["session_status"],"topic"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sessions_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sessions_host_id_fkey"
      columns: ["host_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sessions_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"study_requests": {
                  Row: {
                    "author_id": string,"course_id": string,"created_at": string,"expires_at": string,"id": string,"note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"course_id": string,"created_at"?: string,"expires_at"?: string,"id"?: string,"note"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"course_id"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_requests_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "study_requests_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "cancel_session":
{ Args: { "p_session_id": string }; Returns: {
              "capacity": number,
"course_id": string,
"created_at": string,
"ends_at": string,
"host_id": string | null,
"id": string,
"location_id": string,
"location_label": string,
"room": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["session_status"],
"topic": string
            }
                          SetofOptions: {
        from: "*"
        to: "sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"consume_rate_limit":
{ Args: { "p_bucket": string }; Returns: number
                           },
"count_due_session_reminders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"count_new_sessions_in_my_courses":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"create_session":
{ Args: { "capacity": number,"course_id": string,"ends_at": string,"location_id": string,"location_label": string,"room": string,"starts_at": string,"topic": string }; Returns: {
              "capacity": number,
"course_id": string,
"created_at": string,
"ends_at": string,
"host_id": string | null,
"id": string,
"location_id": string,
"location_label": string,
"room": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["session_status"],
"topic": string
            }
                          SetofOptions: {
        from: "*"
        to: "sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_sessions_weekly":
{ Args: { "p_capacity": number,"p_course_id": string,"p_ends_at": string,"p_location_id": string,"p_location_label": string,"p_room": string,"p_starts_at": string,"p_topic": string,"p_weeks": number }; Returns: {
              "capacity": number,
"course_id": string,
"created_at": string,
"ends_at": string,
"host_id": string | null,
"id": string,
"location_id": string,
"location_label": string,
"room": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["session_status"],
"topic": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "sessions"
        isOneToOne: false
        isSetofReturn: true
      } },
"due_session_reminders":
{ Args: Record<PropertyKey, never>; Returns: {
              "ends_at": string,"location_label": string,"session_id": string,"starts_at": string,"topic": string
            }[]
                           },
"get_or_create_course":
{ Args: { "p_course_number": string,"p_department_code": string }; Returns: string
                           },
"health_check":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"join_session":
{ Args: { "session_id": string }; Returns: {
              "joined_at": string,
"session_id": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "session_attendees"
        isOneToOne: true
        isSetofReturn: false
      } },
"leave_session":
{ Args: { "session_id": string }; Returns: undefined
                           },
"list_session_removals":
{ Args: { "p_session_id": string }; Returns: {
              "display_name": string,"removed_at": string,"user_id": string
            }[]
                           },
"mark_sessions_seen":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"new_sessions_in_my_courses":
{ Args: Record<PropertyKey, never>; Returns: {
              "course_number": string,"course_title": string,"department_code": string,"ends_at": string,"id": string,"location_label": string,"starts_at": string,"topic": string
            }[]
                           },
"normalize_course_number":
{ Args: { "raw": string }; Returns: string
                           },
"normalize_department_code":
{ Args: { "raw": string }; Returns: string
                           },
"remove_attendee":
{ Args: { "p_session_id": string,"p_user_id": string }; Returns: undefined
                           },
"restore_attendee":
{ Args: { "p_session_id": string,"p_user_id": string }; Returns: undefined
                           },
"update_session":
{ Args: { "p_capacity": number,"p_course_id": string,"p_ends_at": string,"p_location_id": string,"p_location_label": string,"p_room": string,"p_session_id": string,"p_starts_at": string,"p_topic": string }; Returns: {
              "capacity": number,
"course_id": string,
"created_at": string,
"ends_at": string,
"host_id": string | null,
"id": string,
"location_id": string,
"location_label": string,
"room": string | null,
"starts_at": string,
"status": Database["public"]['Enums']["session_status"],
"topic": string
            }
                          SetofOptions: {
        from: "*"
        to: "sessions"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "class_year": "first_year"|"sophomore"|"junior"|"senior"|"graduate","report_reason": "harassment"|"spam"|"safety"|"other","session_status": "open"|"cancelled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "class_year": ["first_year", "sophomore", "junior", "senior", "graduate"],"report_reason": ["harassment", "spam", "safety", "other"],"session_status": ["open", "cancelled"]
          }
        }
} as const
