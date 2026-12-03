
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
            "app_settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_name": string | null,"created_at": string,"details": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_name"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_name"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"contacts": {
                  Row: {
                    "category": string,"created_at": string,"email": string,"id": string,"name": string,"notes": string | null,"organization": string | null,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"created_at"?: string,"email": string,"id"?: string,"name": string,"notes"?: string | null,"organization"?: string | null,"phone"?: string | null
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"email"?: string,"id"?: string,"name"?: string,"notes"?: string | null,"organization"?: string | null,"phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"criticality_levels": {
                  Row: {
                    "code": string,"color": string,"created_at": string,"description": string | null,"emoji": string | null,"hidden": boolean,"id": string,"label": string,"position": number,"target_minutes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"color"?: string,"created_at"?: string,"description"?: string | null,"emoji"?: string | null,"hidden"?: boolean,"id"?: string,"label": string,"position"?: number,"target_minutes": number
                  }
                  Update: {
                    "code"?: string,"color"?: string,"created_at"?: string,"description"?: string | null,"emoji"?: string | null,"hidden"?: boolean,"id"?: string,"label"?: string,"position"?: number,"target_minutes"?: number
                  }
                  Relationships: [
                    
                  ]
                },"cut_brut_moves": {
                  Row: {
                    "created_at": string,"created_by": string | null,"created_by_name": string | null,"delta": number,"id": string,"reason": string,"section_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"created_by_name"?: string | null,"delta": number,"id"?: string,"reason": string,"section_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"created_by_name"?: string | null,"delta"?: number,"id"?: string,"reason"?: string,"section_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_brut_moves_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cut_brut_moves_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "cut_sections"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_chutes": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"length": number,"num": number,"section_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"length": number,"num": number,"section_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"length"?: number,"num"?: number,"section_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_chutes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cut_chutes_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "cut_sections"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_history": {
                  Row: {
                    "cuts": (number)[],"id": string,"kept": boolean,"kept_num": number | null,"operation_id": string,"position": number,"remainder": number,"section_id": string,"source": string,"source_length": number | null,"source_num": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cuts": (number)[],"id"?: string,"kept"?: boolean,"kept_num"?: number | null,"operation_id": string,"position"?: number,"remainder"?: number,"section_id": string,"source": string,"source_length"?: number | null,"source_num"?: number | null
                  }
                  Update: {
                    "cuts"?: (number)[],"id"?: string,"kept"?: boolean,"kept_num"?: number | null,"operation_id"?: string,"position"?: number,"remainder"?: number,"section_id"?: string,"source"?: string,"source_length"?: number | null,"source_num"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_history_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "cut_operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cut_history_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "cut_sections"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_machine_pieces": {
                  Row: {
                    "id": string,"length": number,"machine_id": string,"position": number,"qty": number,"section_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"length": number,"machine_id": string,"position"?: number,"qty": number,"section_id": string
                  }
                  Update: {
                    "id"?: string,"length"?: number,"machine_id"?: string,"position"?: number,"qty"?: number,"section_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_machine_pieces_machine_id_fkey"
      columns: ["machine_id"]
isOneToOne: false
      referencedRelation: "cut_machines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cut_machine_pieces_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "cut_sections"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_machines": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"image": string,"name": string,"photo_url": string | null,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"image"?: string,"name": string,"photo_url"?: string | null,"position"?: number
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"image"?: string,"name"?: string,"photo_url"?: string | null,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"cut_operations": {
                  Row: {
                    "cancelled_at": string | null,"cancelled_by": string | null,"created_at": string,"created_by": string | null,"created_by_name": string | null,"id": string,"kind": string,"ref": string | null,"seq": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"cancelled_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string | null,"id"?: string,"kind": string,"ref"?: string | null,"seq"?: never
                  }
                  Update: {
                    "cancelled_at"?: string | null,"cancelled_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string | null,"id"?: string,"kind"?: string,"ref"?: string | null,"seq"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_operations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_order_lines": {
                  Row: {
                    "id": string,"order_id": string,"qty": number,"section_id": string,"section_name": string,"supplier_ref": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"order_id": string,"qty": number,"section_id": string,"section_name": string,"supplier_ref"?: string,"unit_price"?: number
                  }
                  Update: {
                    "id"?: string,"order_id"?: string,"qty"?: number,"section_id"?: string,"section_name"?: string,"supplier_ref"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_order_lines_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "cut_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cut_order_lines_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "cut_sections"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_order_settings": {
                  Row: {
                    "contact_email": string,"contact_name": string,"delivery_address": string,"id": number,"late_days": number,"lead_weeks": number,"next_order_num": number,"notes": string,"order_prefix": string,"updated_at": string,"vat": number
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_email"?: string,"contact_name"?: string,"delivery_address"?: string,"id"?: number,"late_days"?: number,"lead_weeks"?: number,"next_order_num"?: number,"notes"?: string,"order_prefix"?: string,"updated_at"?: string,"vat"?: number
                  }
                  Update: {
                    "contact_email"?: string,"contact_name"?: string,"delivery_address"?: string,"id"?: number,"late_days"?: number,"lead_weeks"?: number,"next_order_num"?: number,"notes"?: string,"order_prefix"?: string,"updated_at"?: string,"vat"?: number
                  }
                  Relationships: [
                    
                  ]
                },"cut_orders": {
                  Row: {
                    "arrival_date": string | null,"contact_email": string,"contact_name": string,"created_at": string,"created_by": string | null,"created_by_name": string | null,"delivery_address": string,"id": string,"kind": string,"notes": string,"number": string,"payment_terms": string,"planning_id": string | null,"received_at": string | null,"received_by_name": string | null,"ref": string | null,"status": string,"supplier": string,"supplier_id": string | null,"supplier_name": string,"vat": number
                  }
                  ComputedFields: never
                  Insert: {
                    "arrival_date"?: string | null,"contact_email"?: string,"contact_name"?: string,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string | null,"delivery_address"?: string,"id"?: string,"kind": string,"notes"?: string,"number": string,"payment_terms"?: string,"planning_id"?: string | null,"received_at"?: string | null,"received_by_name"?: string | null,"ref"?: string | null,"status"?: string,"supplier"?: string,"supplier_id"?: string | null,"supplier_name"?: string,"vat"?: number
                  }
                  Update: {
                    "arrival_date"?: string | null,"contact_email"?: string,"contact_name"?: string,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string | null,"delivery_address"?: string,"id"?: string,"kind"?: string,"notes"?: string,"number"?: string,"payment_terms"?: string,"planning_id"?: string | null,"received_at"?: string | null,"received_by_name"?: string | null,"ref"?: string | null,"status"?: string,"supplier"?: string,"supplier_id"?: string | null,"supplier_name"?: string,"vat"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_orders_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cut_orders_planning_id_fkey"
      columns: ["planning_id"]
isOneToOne: false
      referencedRelation: "cut_planning"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cut_orders_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "cut_suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_planning": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"machine_id": string,"qty": number,"status": string,"week": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"machine_id": string,"qty": number,"status"?: string,"week": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"machine_id"?: string,"qty"?: number,"status"?: string,"week"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_planning_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cut_planning_machine_id_fkey"
      columns: ["machine_id"]
isOneToOne: false
      referencedRelation: "cut_machines"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_section_prices": {
                  Row: {
                    "section_id": string,"supplier_ref": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "section_id": string,"supplier_ref"?: string,"unit_price"?: number
                  }
                  Update: {
                    "section_id"?: string,"supplier_ref"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_section_prices_section_id_fkey"
      columns: ["section_id"]
isOneToOne: true
      referencedRelation: "cut_sections"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_sections": {
                  Row: {
                    "active": boolean,"alert_threshold": number | null,"bar_length": number | null,"brut_qty": number,"created_at": string,"family": string,"icon": string | null,"id": string,"lot_size": number,"min_keep": number | null,"name": string,"photo_url": string | null,"position": number,"supplier_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"alert_threshold"?: number | null,"bar_length"?: number | null,"brut_qty"?: number,"created_at"?: string,"family": string,"icon"?: string | null,"id"?: string,"lot_size"?: number,"min_keep"?: number | null,"name": string,"photo_url"?: string | null,"position"?: number,"supplier_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"alert_threshold"?: number | null,"bar_length"?: number | null,"brut_qty"?: number,"created_at"?: string,"family"?: string,"icon"?: string | null,"id"?: string,"lot_size"?: number,"min_keep"?: number | null,"name"?: string,"photo_url"?: string | null,"position"?: number,"supplier_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cut_sections_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "cut_suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"cut_settings": {
                  Row: {
                    "alert_threshold": number,"bar_length": number,"id": number,"kerf": number,"min_keep": number,"next_chute_num": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alert_threshold"?: number,"bar_length"?: number,"id"?: number,"kerf"?: number,"min_keep"?: number,"next_chute_num"?: number,"updated_at"?: string
                  }
                  Update: {
                    "alert_threshold"?: number,"bar_length"?: number,"id"?: number,"kerf"?: number,"min_keep"?: number,"next_chute_num"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cut_suppliers": {
                  Row: {
                    "active": boolean,"address": string,"contact": string,"created_at": string,"id": string,"name": string,"payment_terms": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"address"?: string,"contact"?: string,"created_at"?: string,"id"?: string,"name": string,"payment_terms"?: string,"position"?: number
                  }
                  Update: {
                    "active"?: boolean,"address"?: string,"contact"?: string,"created_at"?: string,"id"?: string,"name"?: string,"payment_terms"?: string,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"email_templates": {
                  Row: {
                    "body": string,"description": string | null,"enabled": boolean,"key": string,"label": string,"subject": string,"updated_at": string,"variables": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"description"?: string | null,"enabled"?: boolean,"key": string,"label": string,"subject": string,"updated_at"?: string,"variables"?: (string)[]
                  }
                  Update: {
                    "body"?: string,"description"?: string | null,"enabled"?: boolean,"key"?: string,"label"?: string,"subject"?: string,"updated_at"?: string,"variables"?: (string)[]
                  }
                  Relationships: [
                    
                  ]
                },"form_fields": {
                  Row: {
                    "applies_to": string,"created_at": string,"help_text": string | null,"id": string,"is_system": boolean,"key": string,"label": string,"locked": boolean,"options": NonNullable<Json>,"placeholder": string | null,"position": number,"required": boolean,"step": string,"type": Database["public"]['Enums']["field_type"],"visible": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "applies_to"?: string,"created_at"?: string,"help_text"?: string | null,"id"?: string,"is_system"?: boolean,"key": string,"label": string,"locked"?: boolean,"options"?: NonNullable<Json>,"placeholder"?: string | null,"position"?: number,"required"?: boolean,"step": string,"type": Database["public"]['Enums']["field_type"],"visible"?: boolean
                  }
                  Update: {
                    "applies_to"?: string,"created_at"?: string,"help_text"?: string | null,"id"?: string,"is_system"?: boolean,"key"?: string,"label"?: string,"locked"?: boolean,"options"?: NonNullable<Json>,"placeholder"?: string | null,"position"?: number,"required"?: boolean,"step"?: string,"type"?: Database["public"]['Enums']["field_type"],"visible"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"info_requests": {
                  Row: {
                    "answered_at": string | null,"created_at": string,"expires_at": string,"id": string,"max_uses": number,"message": string,"recipient_email": string,"recipient_name": string | null,"requested_by": string | null,"requested_by_name": string | null,"revoked": boolean,"ticket_id": string,"token_hash": string,"use_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"created_at"?: string,"expires_at": string,"id"?: string,"max_uses"?: number,"message": string,"recipient_email": string,"recipient_name"?: string | null,"requested_by"?: string | null,"requested_by_name"?: string | null,"revoked"?: boolean,"ticket_id": string,"token_hash": string,"use_count"?: number
                  }
                  Update: {
                    "answered_at"?: string | null,"created_at"?: string,"expires_at"?: string,"id"?: string,"max_uses"?: number,"message"?: string,"recipient_email"?: string,"recipient_name"?: string | null,"requested_by"?: string | null,"requested_by_name"?: string | null,"revoked"?: boolean,"ticket_id"?: string,"token_hash"?: string,"use_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "info_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "info_requests_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"machines": {
                  Row: {
                    "created_at": string,"hidden": boolean,"id": string,"name": string,"position": number,"workstation_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"name": string,"position"?: number,"workstation_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"name"?: string,"position"?: number,"workstation_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "machines_workstation_id_fkey"
      columns: ["workstation_id"]
isOneToOne: false
      referencedRelation: "workstations"
      referencedColumns: ["id"]
    }
                  ]
                },"method_documents": {
                  Row: {
                    "available_date": string | null,"comment": string | null,"created_at": string,"created_by": string | null,"designation": string | null,"id": string,"machine_id": string,"planned_date": string,"reference": string | null,"updated_at": string,"version_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "available_date"?: string | null,"comment"?: string | null,"created_at"?: string,"created_by"?: string | null,"designation"?: string | null,"id"?: string,"machine_id": string,"planned_date": string,"reference"?: string | null,"updated_at"?: string,"version_id"?: string | null
                  }
                  Update: {
                    "available_date"?: string | null,"comment"?: string | null,"created_at"?: string,"created_by"?: string | null,"designation"?: string | null,"id"?: string,"machine_id"?: string,"planned_date"?: string,"reference"?: string | null,"updated_at"?: string,"version_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "method_documents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "method_documents_machine_id_fkey"
      columns: ["machine_id"]
isOneToOne: false
      referencedRelation: "machines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "method_documents_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "ref_items"
      referencedColumns: ["id"]
    }
                  ]
                },"method_requests": {
                  Row: {
                    "closed_on": string | null,"comment": string | null,"created_at": string,"created_by": string | null,"id": string,"number": string | null,"requested_on": string,"service_id": string | null,"subject": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_on"?: string | null,"comment"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"number"?: string | null,"requested_on": string,"service_id"?: string | null,"subject"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "closed_on"?: string | null,"comment"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"number"?: string | null,"requested_on"?: string,"service_id"?: string | null,"subject"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "method_requests_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "method_requests_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "ref_items"
      referencedColumns: ["id"]
    }
                  ]
                },"nc_counters": {
                  Row: {
                    "last_value": number,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "last_value"?: number,"year": number
                  }
                  Update: {
                    "last_value"?: number,"year"?: number
                  }
                  Relationships: [
                    
                  ]
                },"nonconformities": {
                  Row: {
                    "action": string | null,"cause_id": string | null,"closed_on": string | null,"created_at": string,"created_by": string | null,"created_on": string,"description": string | null,"id": string,"machine_id": string,"number": string,"origin_id": string | null,"ticket_id": string | null,"updated_at": string,"version_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action"?: string | null,"cause_id"?: string | null,"closed_on"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_on": string,"description"?: string | null,"id"?: string,"machine_id": string,"number"?: string,"origin_id"?: string | null,"ticket_id"?: string | null,"updated_at"?: string,"version_id"?: string | null
                  }
                  Update: {
                    "action"?: string | null,"cause_id"?: string | null,"closed_on"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_on"?: string,"description"?: string | null,"id"?: string,"machine_id"?: string,"number"?: string,"origin_id"?: string | null,"ticket_id"?: string | null,"updated_at"?: string,"version_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "nonconformities_cause_id_fkey"
      columns: ["cause_id"]
isOneToOne: false
      referencedRelation: "ref_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nonconformities_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nonconformities_machine_id_fkey"
      columns: ["machine_id"]
isOneToOne: false
      referencedRelation: "machines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nonconformities_origin_id_fkey"
      columns: ["origin_id"]
isOneToOne: false
      referencedRelation: "ref_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nonconformities_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "tickets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nonconformities_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "ref_items"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_recipients": {
                  Row: {
                    "active": boolean,"created_at": string,"criticality_id": string | null,"email": string,"id": string,"name": string | null,"request_type_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"criticality_id"?: string | null,"email": string,"id"?: string,"name"?: string | null,"request_type_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"criticality_id"?: string | null,"email"?: string,"id"?: string,"name"?: string | null,"request_type_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_recipients_criticality_id_fkey"
      columns: ["criticality_id"]
isOneToOne: false
      referencedRelation: "criticality_levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_recipients_request_type_id_fkey"
      columns: ["request_type_id"]
isOneToOne: false
      referencedRelation: "request_types"
      referencedColumns: ["id"]
    }
                  ]
                },"permissions": {
                  Row: {
                    "code": string,"description": string | null,"label": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"description"?: string | null,"label": string,"position"?: number
                  }
                  Update: {
                    "code"?: string,"description"?: string | null,"label"?: string,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"can_manage_settings": boolean,"created_at": string,"email": string,"first_name": string,"id": string,"last_name": string,"role": Database["public"]['Enums']["user_role"],"updated_at": string,"workshop_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"can_manage_settings"?: boolean,"created_at"?: string,"email": string,"first_name"?: string,"id": string,"last_name"?: string,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"workshop_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"can_manage_settings"?: boolean,"created_at"?: string,"email"?: string,"first_name"?: string,"id"?: string,"last_name"?: string,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"workshop_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_workshop_id_fkey"
      columns: ["workshop_id"]
isOneToOne: false
      referencedRelation: "workshops"
      referencedColumns: ["id"]
    }
                  ]
                },"quality_controls": {
                  Row: {
                    "anomalies": NonNullable<Json>,"anomalies_total": number,"comment": string | null,"control_date": string | null,"controlled": number,"created_at": string,"created_by": string | null,"id": string,"machine_id": string,"updated_at": string,"version_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "anomalies"?: NonNullable<Json>,"anomalies_total"?: number,"comment"?: string | null,"control_date"?: string | null,"controlled": number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"machine_id": string,"updated_at"?: string,"version_id"?: string | null
                  }
                  Update: {
                    "anomalies"?: NonNullable<Json>,"anomalies_total"?: number,"comment"?: string | null,"control_date"?: string | null,"controlled"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"machine_id"?: string,"updated_at"?: string,"version_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quality_controls_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_controls_machine_id_fkey"
      columns: ["machine_id"]
isOneToOne: false
      referencedRelation: "machines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quality_controls_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "ref_items"
      referencedColumns: ["id"]
    }
                  ]
                },"ref_items": {
                  Row: {
                    "created_at": string,"hidden": boolean,"id": string,"label": string,"list": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"label": string,"list": string,"position"?: number
                  }
                  Update: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"label"?: string,"list"?: string,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"request_types": {
                  Row: {
                    "code": string,"color": string,"created_at": string,"description": string | null,"hidden": boolean,"icon": string,"id": string,"is_suggestion": boolean,"label": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"color"?: string,"created_at"?: string,"description"?: string | null,"hidden"?: boolean,"icon"?: string,"id"?: string,"is_suggestion"?: boolean,"label": string,"position"?: number
                  }
                  Update: {
                    "code"?: string,"color"?: string,"created_at"?: string,"description"?: string | null,"hidden"?: boolean,"icon"?: string,"id"?: string,"is_suggestion"?: boolean,"label"?: string,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"resolution_causes": {
                  Row: {
                    "created_at": string,"hidden": boolean,"id": string,"label": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"label": string,"position"?: number
                  }
                  Update: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"label"?: string,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"role_permissions": {
                  Row: {
                    "allowed": boolean,"permission": string,"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed"?: boolean,"permission": string,"role": Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "allowed"?: boolean,"permission"?: string,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_fkey"
      columns: ["permission"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["code"]
    }
                  ]
                },"ticket_attachments": {
                  Row: {
                    "created_at": string,"field_key": string | null,"file_name": string,"id": string,"mime_type": string | null,"size_bytes": number | null,"storage_path": string,"ticket_id": string,"uploaded_by": string | null,"uploaded_by_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"field_key"?: string | null,"file_name": string,"id"?: string,"mime_type"?: string | null,"size_bytes"?: number | null,"storage_path": string,"ticket_id": string,"uploaded_by"?: string | null,"uploaded_by_name"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"field_key"?: string | null,"file_name"?: string,"id"?: string,"mime_type"?: string | null,"size_bytes"?: number | null,"storage_path"?: string,"ticket_id"?: string,"uploaded_by"?: string | null,"uploaded_by_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_attachments_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "tickets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ticket_attachments_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ticket_comments": {
                  Row: {
                    "author_email": string | null,"author_id": string | null,"author_name": string | null,"body": string,"created_at": string,"id": string,"is_external": boolean,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_email"?: string | null,"author_id"?: string | null,"author_name"?: string | null,"body": string,"created_at"?: string,"id"?: string,"is_external"?: boolean,"ticket_id": string
                  }
                  Update: {
                    "author_email"?: string | null,"author_id"?: string | null,"author_name"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"is_external"?: boolean,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ticket_comments_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"ticket_counters": {
                  Row: {
                    "last_value": number,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "last_value"?: number,"year": number
                  }
                  Update: {
                    "last_value"?: number,"year"?: number
                  }
                  Relationships: [
                    
                  ]
                },"ticket_events": {
                  Row: {
                    "actor_id": string | null,"actor_name": string | null,"created_at": string,"data": NonNullable<Json>,"id": number,"ticket_id": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_name"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"ticket_id": string,"type": string
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_name"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"ticket_id"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ticket_events_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"tickets": {
                  Row: {
                    "archived": boolean,"assigned_to": string | null,"attempted_actions": string | null,"closed_at": string | null,"created_at": string,"created_by": string | null,"created_by_name": string | null,"criticality_id": string,"custom_fields": NonNullable<Json>,"description": string | null,"downtime_minutes": number | null,"due_at": string | null,"frequency": Database["public"]['Enums']["ticket_frequency"] | null,"id": string,"machine_id": string | null,"number": string,"part_reference": string | null,"parts_impacted": number | null,"parts_scrapped": number | null,"people_impacted": number | null,"production_stopped": boolean,"rejection_reason": string | null,"request_type_id": string,"requesting_service_id": string | null,"resolution_action": string | null,"resolution_cause_id": string | null,"resolved_at": string | null,"started_at": string | null,"status": Database["public"]['Enums']["ticket_status"],"suggestion_current": string | null,"suggestion_gain_details": string | null,"suggestion_gains": (string)[],"suggestion_proposal": string | null,"taken_at": string | null,"target_minutes": number | null,"time_spent_minutes": number | null,"title": string,"updated_at": string,"version_id": string | null,"workshop_id": string | null,"workstation_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"assigned_to"?: string | null,"attempted_actions"?: string | null,"closed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string | null,"criticality_id": string,"custom_fields"?: NonNullable<Json>,"description"?: string | null,"downtime_minutes"?: number | null,"due_at"?: string | null,"frequency"?: Database["public"]['Enums']["ticket_frequency"] | null,"id"?: string,"machine_id"?: string | null,"number"?: string,"part_reference"?: string | null,"parts_impacted"?: number | null,"parts_scrapped"?: number | null,"people_impacted"?: number | null,"production_stopped"?: boolean,"rejection_reason"?: string | null,"request_type_id": string,"requesting_service_id"?: string | null,"resolution_action"?: string | null,"resolution_cause_id"?: string | null,"resolved_at"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["ticket_status"],"suggestion_current"?: string | null,"suggestion_gain_details"?: string | null,"suggestion_gains"?: (string)[],"suggestion_proposal"?: string | null,"taken_at"?: string | null,"target_minutes"?: number | null,"time_spent_minutes"?: number | null,"title": string,"updated_at"?: string,"version_id"?: string | null,"workshop_id"?: string | null,"workstation_id"?: string | null
                  }
                  Update: {
                    "archived"?: boolean,"assigned_to"?: string | null,"attempted_actions"?: string | null,"closed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string | null,"criticality_id"?: string,"custom_fields"?: NonNullable<Json>,"description"?: string | null,"downtime_minutes"?: number | null,"due_at"?: string | null,"frequency"?: Database["public"]['Enums']["ticket_frequency"] | null,"id"?: string,"machine_id"?: string | null,"number"?: string,"part_reference"?: string | null,"parts_impacted"?: number | null,"parts_scrapped"?: number | null,"people_impacted"?: number | null,"production_stopped"?: boolean,"rejection_reason"?: string | null,"request_type_id"?: string,"requesting_service_id"?: string | null,"resolution_action"?: string | null,"resolution_cause_id"?: string | null,"resolved_at"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["ticket_status"],"suggestion_current"?: string | null,"suggestion_gain_details"?: string | null,"suggestion_gains"?: (string)[],"suggestion_proposal"?: string | null,"taken_at"?: string | null,"target_minutes"?: number | null,"time_spent_minutes"?: number | null,"title"?: string,"updated_at"?: string,"version_id"?: string | null,"workshop_id"?: string | null,"workstation_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tickets_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_criticality_id_fkey"
      columns: ["criticality_id"]
isOneToOne: false
      referencedRelation: "criticality_levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_machine_id_fkey"
      columns: ["machine_id"]
isOneToOne: false
      referencedRelation: "machines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_request_type_id_fkey"
      columns: ["request_type_id"]
isOneToOne: false
      referencedRelation: "request_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_requesting_service_id_fkey"
      columns: ["requesting_service_id"]
isOneToOne: false
      referencedRelation: "ref_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_resolution_cause_id_fkey"
      columns: ["resolution_cause_id"]
isOneToOne: false
      referencedRelation: "resolution_causes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "ref_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_workshop_id_fkey"
      columns: ["workshop_id"]
isOneToOne: false
      referencedRelation: "workshops"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_workstation_id_fkey"
      columns: ["workstation_id"]
isOneToOne: false
      referencedRelation: "workstations"
      referencedColumns: ["id"]
    }
                  ]
                },"workshops": {
                  Row: {
                    "created_at": string,"hidden": boolean,"id": string,"name": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"name": string,"position"?: number
                  }
                  Update: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"name"?: string,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"workstations": {
                  Row: {
                    "created_at": string,"hidden": boolean,"id": string,"name": string,"position": number,"workshop_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"name": string,"position"?: number,"workshop_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"hidden"?: boolean,"id"?: string,"name"?: string,"position"?: number,"workshop_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "workstations_workshop_id_fkey"
      columns: ["workshop_id"]
isOneToOne: false
      referencedRelation: "workshops"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "can_view_ticket":
{ Args: { "tid": string }; Returns: boolean
                           },
"current_actor_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"current_actor_name":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"cut_add_chutes":
{ Args: { "p_items": Json,"p_section": string }; Returns: Json
                           },
"cut_adjust_bruts":
{ Args: { "p_delta": number,"p_reason": string,"p_section": string }; Returns: number
                           },
"cut_apply_plan":
{ Args: { "p_bars": Json,"p_kind"?: string,"p_ref"?: string }; Returns: Json
                           },
"cut_cancel_order":
{ Args: { "p_order": string }; Returns: Json
                           },
"cut_create_order":
{ Args: { "p_arrival"?: string,"p_kind": string,"p_lines": Json,"p_planning"?: string,"p_ref"?: string }; Returns: Json
                           },
"cut_min_keep":
{ Args: { "p_section": string }; Returns: number
                           },
"cut_miscut":
{ Args: { "p_length": number,"p_section": string }; Returns: Json
                           },
"cut_move_bruts":
{ Args: { "p_delta": number,"p_reason": string,"p_section": string }; Returns: number
                           },
"cut_next_num":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"cut_receive_order":
{ Args: { "p_order": string }; Returns: Json
                           },
"cut_undo_last":
{ Args: { "p_operation": string }; Returns: Json
                           },
"cut_used_length":
{ Args: { "p_kerf": number,"p_pieces": (number)[],"p_total": number }; Returns: number
                           },
"has_permission":
{ Args: { "perm": string }; Returns: boolean
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_methode_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"storage_ticket_id":
{ Args: { "object_name": string }; Returns: string
                           },
"submit_info_response":
{ Args: { "p_body": string,"p_token_hash": string }; Returns: {
              "recipient_email": string,"recipient_name": string,"requested_by": string,"ticket_id": string,"ticket_number": string,"ticket_title": string
            }[]
                           }
          }
          Enums: {
            "field_type": "text"|"textarea"|"list"|"number"|"date"|"boolean"|"photo","ticket_frequency": "premiere_fois"|"occasionnel"|"recurrent"|"permanent","ticket_status": "nouveau"|"pris_en_charge"|"en_attente_infos"|"en_cours"|"resolu"|"cloture"|"rejete","user_role": "operateur"|"methode"|"admin"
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
            "field_type": ["text", "textarea", "list", "number", "date", "boolean", "photo"],"ticket_frequency": ["premiere_fois", "occasionnel", "recurrent", "permanent"],"ticket_status": ["nouveau", "pris_en_charge", "en_attente_infos", "en_cours", "resolu", "cloture", "rejete"],"user_role": ["operateur", "methode", "admin"]
          }
        }
} as const
