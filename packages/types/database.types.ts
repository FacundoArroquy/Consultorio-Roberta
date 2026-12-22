export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      anthropometry_assessments: {
        Row: {
          activity_level: string | null
          age_years_at_assessment: number | null
          archived_at: string | null
          assessed_on: string
          bmi: number | null
          calibration: string | null
          consultation_id: string | null
          created_at: string
          created_by: string
          equipment: string | null
          evaluation_number: number | null
          finalized_at: string | null
          finalized_by: string | null
          id: string
          measurer_name: string | null
          menstruation: string | null
          observations: string | null
          organization_id: string
          patient_id: string
          position: string | null
          recorder_name: string | null
          sport: string | null
          status: string
          subject_number: string | null
          sum_6_skinfolds_mm: number | null
          sum_8_skinfolds_mm: number | null
          technical_quality: string | null
          updated_at: string | null
          updated_by: string | null
          waist_hip_ratio: number | null
        }
        Insert: {
          activity_level?: string | null
          age_years_at_assessment?: number | null
          archived_at?: string | null
          assessed_on: string
          bmi?: number | null
          calibration?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          equipment?: string | null
          evaluation_number?: number | null
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          measurer_name?: string | null
          menstruation?: string | null
          observations?: string | null
          organization_id: string
          patient_id: string
          position?: string | null
          recorder_name?: string | null
          sport?: string | null
          status?: string
          subject_number?: string | null
          sum_6_skinfolds_mm?: number | null
          sum_8_skinfolds_mm?: number | null
          technical_quality?: string | null
          updated_at?: string | null
          updated_by?: string | null
          waist_hip_ratio?: number | null
        }
        Update: {
          activity_level?: string | null
          age_years_at_assessment?: number | null
          archived_at?: string | null
          assessed_on?: string
          bmi?: number | null
          calibration?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          equipment?: string | null
          evaluation_number?: number | null
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          measurer_name?: string | null
          menstruation?: string | null
          observations?: string | null
          organization_id?: string
          patient_id?: string
          position?: string | null
          recorder_name?: string | null
          sport?: string | null
          status?: string
          subject_number?: string | null
          sum_6_skinfolds_mm?: number | null
          sum_8_skinfolds_mm?: number | null
          technical_quality?: string | null
          updated_at?: string | null
          updated_by?: string | null
          waist_hip_ratio?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "anthropometry_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anthropometry_assessments_finalized_by_fkey"
            columns: ["finalized_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anthropometry_assessments_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_assessments_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_assessments_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_assessments_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "v_patient_evolution"
            referencedColumns: ["patient_id", "consultation_id"]
          },
          {
            foreignKeyName: "anthropometry_assessments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      anthropometry_measurements: {
        Row: {
          archived_at: string | null
          assessment_id: string
          created_at: string
          created_by: string
          final_value: number | null
          id: string
          measurement_kind: string | null
          organization_id: string
          patient_id: string
          selection_procedure: string | null
          site: string
          unit: string | null
          updated_at: string | null
          updated_by: string | null
          value_1: number | null
          value_2: number | null
          value_3: number | null
        }
        Insert: {
          archived_at?: string | null
          assessment_id: string
          created_at?: string
          created_by?: string
          final_value?: number | null
          id?: string
          measurement_kind?: string | null
          organization_id: string
          patient_id: string
          selection_procedure?: string | null
          site: string
          unit?: string | null
          updated_at?: string | null
          updated_by?: string | null
          value_1?: number | null
          value_2?: number | null
          value_3?: number | null
        }
        Update: {
          archived_at?: string | null
          assessment_id?: string
          created_at?: string
          created_by?: string
          final_value?: number | null
          id?: string
          measurement_kind?: string | null
          organization_id?: string
          patient_id?: string
          selection_procedure?: string | null
          site?: string
          unit?: string | null
          updated_at?: string | null
          updated_by?: string | null
          value_1?: number | null
          value_2?: number | null
          value_3?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "anthropometry_measurements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anthropometry_measurements_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_measurements_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_measurements_patient_id_assessment_id_fkey"
            columns: ["patient_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "anthropometry_assessments"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_measurements_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      anthropometry_report_versions: {
        Row: {
          assessment_id: string
          checksum_sha256: string
          created_at: string
          created_by: string
          id: string
          organization_id: string
          patient_id: string
          size_bytes: number
          snapshot: Json
          storage_bucket: string
          storage_path: string
          version_number: number
        }
        Insert: {
          assessment_id: string
          checksum_sha256: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id: string
          patient_id: string
          size_bytes: number
          snapshot: Json
          storage_bucket?: string
          storage_path: string
          version_number: number
        }
        Update: {
          assessment_id?: string
          checksum_sha256?: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string
          patient_id?: string
          size_bytes?: number
          snapshot?: Json
          storage_bucket?: string
          storage_path?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "anthropometry_report_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anthropometry_report_versions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_report_versions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_report_versions_patient_id_assessment_id_fkey"
            columns: ["patient_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "anthropometry_assessments"
            referencedColumns: ["patient_id", "id"]
          },
        ]
      }
      anthropometry_results: {
        Row: {
          archived_at: string | null
          assessment_id: string
          calculation_method_id: string | null
          created_at: string
          created_by: string
          id: string
          inputs_snapshot: Json | null
          method_name: string | null
          method_version: string
          observations: string | null
          organization_id: string
          origin: string
          patient_id: string
          result_type: string
          site: string | null
          source: string | null
          unit: string
          updated_at: string | null
          updated_by: string | null
          value: number
        }
        Insert: {
          archived_at?: string | null
          assessment_id: string
          calculation_method_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          inputs_snapshot?: Json | null
          method_name?: string | null
          method_version: string
          observations?: string | null
          organization_id: string
          origin: string
          patient_id: string
          result_type: string
          site?: string | null
          source?: string | null
          unit: string
          updated_at?: string | null
          updated_by?: string | null
          value: number
        }
        Update: {
          archived_at?: string | null
          assessment_id?: string
          calculation_method_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          inputs_snapshot?: Json | null
          method_name?: string | null
          method_version?: string
          observations?: string | null
          organization_id?: string
          origin?: string
          patient_id?: string
          result_type?: string
          site?: string | null
          source?: string | null
          unit?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "anthropometry_results_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anthropometry_results_method_fk"
            columns: ["calculation_method_id"]
            isOneToOne: false
            referencedRelation: "calculation_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anthropometry_results_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_results_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_results_patient_id_assessment_id_fkey"
            columns: ["patient_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "anthropometry_assessments"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "anthropometry_results_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_type: string
          archived_at: string | null
          created_at: string
          created_by: string
          ends_at: string
          id: string
          notes: string | null
          organization_id: string
          patient_id: string
          professional_id: string
          starts_at: string
          status: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          appointment_type: string
          archived_at?: string | null
          created_at?: string
          created_by?: string
          ends_at: string
          id?: string
          notes?: string | null
          organization_id: string
          patient_id: string
          professional_id: string
          starts_at: string
          status?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          appointment_type?: string
          archived_at?: string | null
          created_at?: string
          created_by?: string
          ends_at?: string
          id?: string
          notes?: string | null
          organization_id?: string
          patient_id?: string
          professional_id?: string
          starts_at?: string
          status?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "appointments_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "appointments_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          changed_columns: string[] | null
          id: string
          new_values: Json | null
          occurred_at: string
          old_values: Json | null
          organization_id: string
          patient_id: string | null
          reason: string | null
          record_id: string
          table_name: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          changed_columns?: string[] | null
          id?: string
          new_values?: Json | null
          occurred_at?: string
          old_values?: Json | null
          organization_id: string
          patient_id?: string | null
          reason?: string | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          changed_columns?: string[] | null
          id?: string
          new_values?: Json | null
          occurred_at?: string
          old_values?: Json | null
          organization_id?: string
          patient_id?: string | null
          reason?: string | null
          record_id?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_patient_fk"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "audit_logs_patient_fk"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      bioimpedance_assessments: {
        Row: {
          archived_at: string | null
          body_fat_pct: number | null
          consultation_id: string | null
          created_at: string
          created_by: string
          device_model: string
          fat_free_mass_kg: number | null
          fat_mass_kg: number | null
          id: string
          measured_on: string
          measurement_conditions: string | null
          muscle_mass_kg: number | null
          observations: string | null
          organization_id: string
          patient_id: string
          skeletal_muscle_pct: number | null
          updated_at: string | null
          updated_by: string | null
          visceral_fat_level: number | null
          weight_kg: number
        }
        Insert: {
          archived_at?: string | null
          body_fat_pct?: number | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          device_model: string
          fat_free_mass_kg?: number | null
          fat_mass_kg?: number | null
          id?: string
          measured_on: string
          measurement_conditions?: string | null
          muscle_mass_kg?: number | null
          observations?: string | null
          organization_id: string
          patient_id: string
          skeletal_muscle_pct?: number | null
          updated_at?: string | null
          updated_by?: string | null
          visceral_fat_level?: number | null
          weight_kg: number
        }
        Update: {
          archived_at?: string | null
          body_fat_pct?: number | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          device_model?: string
          fat_free_mass_kg?: number | null
          fat_mass_kg?: number | null
          id?: string
          measured_on?: string
          measurement_conditions?: string | null
          muscle_mass_kg?: number | null
          observations?: string | null
          organization_id?: string
          patient_id?: string
          skeletal_muscle_pct?: number | null
          updated_at?: string | null
          updated_by?: string | null
          visceral_fat_level?: number | null
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "bioimpedance_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bioimpedance_assessments_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "bioimpedance_assessments_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "bioimpedance_assessments_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "bioimpedance_assessments_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "v_patient_evolution"
            referencedColumns: ["patient_id", "consultation_id"]
          },
          {
            foreignKeyName: "bioimpedance_assessments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      body_measurements: {
        Row: {
          age_years_at_measurement: number | null
          archived_at: string | null
          bmi: number | null
          consultation_id: string | null
          created_at: string
          created_by: string
          diastolic_mmhg: number | null
          heart_rate_bpm: number | null
          height_cm: number | null
          hip_cm: number | null
          id: string
          measured_on: string
          observations: string | null
          organization_id: string
          patient_id: string
          systolic_mmhg: number | null
          updated_at: string | null
          updated_by: string | null
          waist_cm: number | null
          waist_hip_ratio: number | null
          weight_kg: number | null
        }
        Insert: {
          age_years_at_measurement?: number | null
          archived_at?: string | null
          bmi?: number | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          diastolic_mmhg?: number | null
          heart_rate_bpm?: number | null
          height_cm?: number | null
          hip_cm?: number | null
          id?: string
          measured_on?: string
          observations?: string | null
          organization_id: string
          patient_id: string
          systolic_mmhg?: number | null
          updated_at?: string | null
          updated_by?: string | null
          waist_cm?: number | null
          waist_hip_ratio?: number | null
          weight_kg?: number | null
        }
        Update: {
          age_years_at_measurement?: number | null
          archived_at?: string | null
          bmi?: number | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          diastolic_mmhg?: number | null
          heart_rate_bpm?: number | null
          height_cm?: number | null
          hip_cm?: number | null
          id?: string
          measured_on?: string
          observations?: string | null
          organization_id?: string
          patient_id?: string
          systolic_mmhg?: number | null
          updated_at?: string | null
          updated_by?: string | null
          waist_cm?: number | null
          waist_hip_ratio?: number | null
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "body_measurements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "body_measurements_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "body_measurements_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "body_measurements_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "body_measurements_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "v_patient_evolution"
            referencedColumns: ["patient_id", "consultation_id"]
          },
          {
            foreignKeyName: "body_measurements_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      calculation_methods: {
        Row: {
          approved_by: string | null
          approved_on: string | null
          archived_at: string | null
          author: string | null
          code: string
          coefficients: Json | null
          created_at: string
          created_by: string
          id: string
          name: string
          organization_id: string
          population: string | null
          precision_notes: string | null
          publication: string | null
          restrictions: string | null
          status: string
          units: Json | null
          updated_at: string | null
          updated_by: string | null
          variables: Json | null
          version: string
          year: number | null
        }
        Insert: {
          approved_by?: string | null
          approved_on?: string | null
          archived_at?: string | null
          author?: string | null
          code: string
          coefficients?: Json | null
          created_at?: string
          created_by?: string
          id?: string
          name: string
          organization_id: string
          population?: string | null
          precision_notes?: string | null
          publication?: string | null
          restrictions?: string | null
          status?: string
          units?: Json | null
          updated_at?: string | null
          updated_by?: string | null
          variables?: Json | null
          version: string
          year?: number | null
        }
        Update: {
          approved_by?: string | null
          approved_on?: string | null
          archived_at?: string | null
          author?: string | null
          code?: string
          coefficients?: Json | null
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          organization_id?: string
          population?: string | null
          precision_notes?: string | null
          publication?: string | null
          restrictions?: string | null
          status?: string
          units?: Json | null
          updated_at?: string | null
          updated_by?: string | null
          variables?: Json | null
          version?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "calculation_methods_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculation_methods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculation_methods_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculation_methods_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      carnet_versions: {
        Row: {
          checksum_sha256: string
          created_at: string
          created_by: string
          id: string
          organization_id: string
          patient_id: string
          size_bytes: number
          snapshot: Json
          storage_bucket: string
          storage_path: string
          version_number: number
        }
        Insert: {
          checksum_sha256: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id: string
          patient_id: string
          size_bytes: number
          snapshot: Json
          storage_bucket?: string
          storage_path: string
          version_number: number
        }
        Update: {
          checksum_sha256?: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string
          patient_id?: string
          size_bytes?: number
          snapshot?: Json
          storage_bucket?: string
          storage_path?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "carnet_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carnet_versions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "carnet_versions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      clinical_goals: {
        Row: {
          archived_at: string | null
          consultation_id: string | null
          context: string | null
          created_at: string
          created_by: string
          defined_on: string
          goal_kind: string
          id: string
          indicator: string
          observations: string | null
          organization_id: string
          patient_id: string
          priority: string | null
          qualitative_target: string | null
          status: string
          target_max: number | null
          target_min: number | null
          target_on: string | null
          target_value: number | null
          unit: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          consultation_id?: string | null
          context?: string | null
          created_at?: string
          created_by?: string
          defined_on: string
          goal_kind: string
          id?: string
          indicator: string
          observations?: string | null
          organization_id: string
          patient_id: string
          priority?: string | null
          qualitative_target?: string | null
          status?: string
          target_max?: number | null
          target_min?: number | null
          target_on?: string | null
          target_value?: number | null
          unit?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          consultation_id?: string | null
          context?: string | null
          created_at?: string
          created_by?: string
          defined_on?: string
          goal_kind?: string
          id?: string
          indicator?: string
          observations?: string | null
          organization_id?: string
          patient_id?: string
          priority?: string | null
          qualitative_target?: string | null
          status?: string
          target_max?: number | null
          target_min?: number | null
          target_on?: string | null
          target_value?: number | null
          unit?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clinical_goals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_goals_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "clinical_goals_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "clinical_goals_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "clinical_goals_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "v_patient_evolution"
            referencedColumns: ["patient_id", "consultation_id"]
          },
          {
            foreignKeyName: "clinical_goals_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clinical_histories: {
        Row: {
          evolucion: Json
          ficha: Json
          intercambios: Json
          laboratorio: Json
          archived_at: string | null
          consultation_reason: string | null
          created_at: string
          created_by: string
          expectations: string | null
          family_work_context: string | null
          id: string
          nutritional_diagnosis: string | null
          observations: string | null
          organization_id: string
          patient_goal: string | null
          patient_id: string
          priorities: string | null
          professional_objectives: string | null
          referral: string | null
          sex: string | null
          strategy: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          evolucion?: Json
          ficha?: Json
          intercambios?: Json
          laboratorio?: Json
          archived_at?: string | null
          consultation_reason?: string | null
          created_at?: string
          created_by?: string
          expectations?: string | null
          family_work_context?: string | null
          id?: string
          nutritional_diagnosis?: string | null
          observations?: string | null
          organization_id: string
          patient_goal?: string | null
          patient_id: string
          priorities?: string | null
          professional_objectives?: string | null
          referral?: string | null
          sex?: string | null
          strategy?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          evolucion?: Json
          ficha?: Json
          intercambios?: Json
          laboratorio?: Json
          archived_at?: string | null
          consultation_reason?: string | null
          created_at?: string
          created_by?: string
          expectations?: string | null
          family_work_context?: string | null
          id?: string
          nutritional_diagnosis?: string | null
          observations?: string | null
          organization_id?: string
          patient_goal?: string | null
          patient_id?: string
          priorities?: string | null
          professional_objectives?: string | null
          referral?: string | null
          sex?: string | null
          strategy?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clinical_histories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_histories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_histories_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "clinical_histories_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "clinical_histories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      consultations: {
        Row: {
          adherence: string | null
          age_years_at_consultation: number | null
          archived_at: string | null
          carbs_g_day: number | null
          carbs_g_per_kg: number | null
          carbs_pct_energy: number | null
          changes: string | null
          clinical_evolution: string | null
          consultation_at: string
          consultation_type: string
          created_at: string
          created_by: string
          difficulties: string | null
          energy_kcal_day: number | null
          fat_g_day: number | null
          fat_g_per_kg: number | null
          fat_pct_energy: number | null
          fiber_g_day: number | null
          finalized_at: string | null
          finalized_by: string | null
          hydration: string | null
          id: string
          indications: string | null
          next_control_on: string | null
          observations: string | null
          organization_id: string
          patient_id: string
          professional_id: string
          protein_g_day: number | null
          protein_g_per_kg: number | null
          protein_pct_energy: number | null
          reason: string | null
          reference_weight_kg: number | null
          requirements_notes: string | null
          status: string
          symptoms: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          adherence?: string | null
          age_years_at_consultation?: number | null
          archived_at?: string | null
          carbs_g_day?: number | null
          carbs_g_per_kg?: number | null
          carbs_pct_energy?: number | null
          changes?: string | null
          clinical_evolution?: string | null
          consultation_at: string
          consultation_type: string
          created_at?: string
          created_by?: string
          difficulties?: string | null
          energy_kcal_day?: number | null
          fat_g_day?: number | null
          fat_g_per_kg?: number | null
          fat_pct_energy?: number | null
          fiber_g_day?: number | null
          finalized_at?: string | null
          finalized_by?: string | null
          hydration?: string | null
          id?: string
          indications?: string | null
          next_control_on?: string | null
          observations?: string | null
          organization_id: string
          patient_id: string
          professional_id?: string
          protein_g_day?: number | null
          protein_g_per_kg?: number | null
          protein_pct_energy?: number | null
          reason?: string | null
          reference_weight_kg?: number | null
          requirements_notes?: string | null
          status?: string
          symptoms?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          adherence?: string | null
          age_years_at_consultation?: number | null
          archived_at?: string | null
          carbs_g_day?: number | null
          carbs_g_per_kg?: number | null
          carbs_pct_energy?: number | null
          changes?: string | null
          clinical_evolution?: string | null
          consultation_at?: string
          consultation_type?: string
          created_at?: string
          created_by?: string
          difficulties?: string | null
          energy_kcal_day?: number | null
          fat_g_day?: number | null
          fat_g_per_kg?: number | null
          fat_pct_energy?: number | null
          fiber_g_day?: number | null
          finalized_at?: string | null
          finalized_by?: string | null
          hydration?: string | null
          id?: string
          indications?: string | null
          next_control_on?: string | null
          observations?: string | null
          organization_id?: string
          patient_id?: string
          professional_id?: string
          protein_g_day?: number | null
          protein_g_per_kg?: number | null
          protein_pct_energy?: number | null
          reason?: string | null
          reference_weight_kg?: number | null
          requirements_notes?: string | null
          status?: string
          symptoms?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consultations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_finalized_by_fkey"
            columns: ["finalized_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "consultations_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "consultations_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dietary_assessments: {
        Row: {
          activity_duration: string | null
          activity_frequency: string | null
          activity_intensity: string | null
          activity_schedule: string | null
          afternoon_snack: string | null
          alcohol: string | null
          archived_at: string | null
          assessed_on: string
          barriers: string | null
          beverages: string | null
          breakfast: string | null
          cereals: string | null
          competitions: string | null
          consultation_id: string | null
          created_at: string
          created_by: string
          dairy: string | null
          dinner: string | null
          dislikes: string | null
          eating_out: string | null
          food_organization: string | null
          free_text: string | null
          fruits: string | null
          hydration: string | null
          id: string
          legumes: string | null
          lunch: string | null
          meal_schedule: string | null
          meals_per_day: number | null
          meats: string | null
          organization_id: string
          patient_id: string
          preferences: string | null
          recall_24h: string | null
          rest: string | null
          restrictions: string | null
          sleep: string | null
          smoking: string | null
          snacks: string | null
          sport: string | null
          sport_position: string | null
          stress: string | null
          updated_at: string | null
          updated_by: string | null
          vegetables: string | null
        }
        Insert: {
          activity_duration?: string | null
          activity_frequency?: string | null
          activity_intensity?: string | null
          activity_schedule?: string | null
          afternoon_snack?: string | null
          alcohol?: string | null
          archived_at?: string | null
          assessed_on?: string
          barriers?: string | null
          beverages?: string | null
          breakfast?: string | null
          cereals?: string | null
          competitions?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          dairy?: string | null
          dinner?: string | null
          dislikes?: string | null
          eating_out?: string | null
          food_organization?: string | null
          free_text?: string | null
          fruits?: string | null
          hydration?: string | null
          id?: string
          legumes?: string | null
          lunch?: string | null
          meal_schedule?: string | null
          meals_per_day?: number | null
          meats?: string | null
          organization_id: string
          patient_id: string
          preferences?: string | null
          recall_24h?: string | null
          rest?: string | null
          restrictions?: string | null
          sleep?: string | null
          smoking?: string | null
          snacks?: string | null
          sport?: string | null
          sport_position?: string | null
          stress?: string | null
          updated_at?: string | null
          updated_by?: string | null
          vegetables?: string | null
        }
        Update: {
          activity_duration?: string | null
          activity_frequency?: string | null
          activity_intensity?: string | null
          activity_schedule?: string | null
          afternoon_snack?: string | null
          alcohol?: string | null
          archived_at?: string | null
          assessed_on?: string
          barriers?: string | null
          beverages?: string | null
          breakfast?: string | null
          cereals?: string | null
          competitions?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          dairy?: string | null
          dinner?: string | null
          dislikes?: string | null
          eating_out?: string | null
          food_organization?: string | null
          free_text?: string | null
          fruits?: string | null
          hydration?: string | null
          id?: string
          legumes?: string | null
          lunch?: string | null
          meal_schedule?: string | null
          meals_per_day?: number | null
          meats?: string | null
          organization_id?: string
          patient_id?: string
          preferences?: string | null
          recall_24h?: string | null
          rest?: string | null
          restrictions?: string | null
          sleep?: string | null
          smoking?: string | null
          snacks?: string | null
          sport?: string | null
          sport_position?: string | null
          stress?: string | null
          updated_at?: string | null
          updated_by?: string | null
          vegetables?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dietary_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dietary_assessments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dietary_assessments_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "dietary_assessments_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "dietary_assessments_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "dietary_assessments_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "v_patient_evolution"
            referencedColumns: ["patient_id", "consultation_id"]
          },
          {
            foreignKeyName: "dietary_assessments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          archived_at: string | null
          confirmed_at: string | null
          consultation_id: string | null
          created_at: string
          created_by: string
          delivered_at: string | null
          document_date: string
          document_type: string
          id: string
          laboratory_study_id: string | null
          mime_type: string
          observations: string | null
          organization_id: string
          patient_id: string
          previous_version_id: string | null
          size_bytes: number
          storage_bucket: string
          storage_path: string
          title: string
          updated_at: string | null
          updated_by: string | null
          version_number: number
        }
        Insert: {
          archived_at?: string | null
          confirmed_at?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          delivered_at?: string | null
          document_date: string
          document_type?: string
          id?: string
          laboratory_study_id?: string | null
          mime_type: string
          observations?: string | null
          organization_id: string
          patient_id: string
          previous_version_id?: string | null
          size_bytes: number
          storage_bucket?: string
          storage_path: string
          title: string
          updated_at?: string | null
          updated_by?: string | null
          version_number?: number
        }
        Update: {
          archived_at?: string | null
          confirmed_at?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          delivered_at?: string | null
          document_date?: string
          document_type?: string
          id?: string
          laboratory_study_id?: string | null
          mime_type?: string
          observations?: string | null
          organization_id?: string
          patient_id?: string
          previous_version_id?: string | null
          size_bytes?: number
          storage_bucket?: string
          storage_path?: string
          title?: string
          updated_at?: string | null
          updated_by?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_laboratory_study_fkey"
            columns: ["patient_id", "laboratory_study_id"]
            isOneToOne: false
            referencedRelation: "laboratory_studies"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "documents_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "documents_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "documents_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "documents_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "v_patient_evolution"
            referencedColumns: ["patient_id", "consultation_id"]
          },
          {
            foreignKeyName: "documents_previous_version_id_fkey"
            columns: ["previous_version_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_histories: {
        Row: {
          archived_at: string | null
          category: string | null
          created_at: string
          created_by: string
          description: string
          id: string
          observations: string | null
          organization_id: string
          patient_id: string
          relationship: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          created_by?: string
          description: string
          id?: string
          observations?: string | null
          organization_id: string
          patient_id: string
          relationship?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          observations?: string | null
          organization_id?: string
          patient_id?: string
          relationship?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "family_histories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_histories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_histories_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "family_histories_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "family_histories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      laboratory_analytes: {
        Row: {
          archived_at: string | null
          calculation_method_id: string | null
          category: string | null
          code: string
          created_at: string
          created_by: string | null
          default_unit: string | null
          id: string
          is_custom: boolean
          is_derived: boolean
          name: string
          organization_id: string
          result_kind: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          calculation_method_id?: string | null
          category?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          default_unit?: string | null
          id?: string
          is_custom?: boolean
          is_derived?: boolean
          name: string
          organization_id: string
          result_kind: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          calculation_method_id?: string | null
          category?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          default_unit?: string | null
          id?: string
          is_custom?: boolean
          is_derived?: boolean
          name?: string
          organization_id?: string
          result_kind?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "laboratory_analytes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laboratory_analytes_method_fk"
            columns: ["calculation_method_id"]
            isOneToOne: false
            referencedRelation: "calculation_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laboratory_analytes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laboratory_analytes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      laboratory_results: {
        Row: {
          analyte_id: string
          analytical_method: string | null
          archived_at: string | null
          calculation_method_id: string | null
          comparator: string | null
          created_at: string
          created_by: string
          id: string
          numeric_value: number | null
          observations: string | null
          organization_id: string
          origin: string
          patient_id: string
          qualitative_value: string | null
          reference_high: number | null
          reference_low: number | null
          reference_text: string | null
          study_id: string
          unit: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          analyte_id: string
          analytical_method?: string | null
          archived_at?: string | null
          calculation_method_id?: string | null
          comparator?: string | null
          created_at?: string
          created_by?: string
          id?: string
          numeric_value?: number | null
          observations?: string | null
          organization_id: string
          origin?: string
          patient_id: string
          qualitative_value?: string | null
          reference_high?: number | null
          reference_low?: number | null
          reference_text?: string | null
          study_id: string
          unit?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          analyte_id?: string
          analytical_method?: string | null
          archived_at?: string | null
          calculation_method_id?: string | null
          comparator?: string | null
          created_at?: string
          created_by?: string
          id?: string
          numeric_value?: number | null
          observations?: string | null
          organization_id?: string
          origin?: string
          patient_id?: string
          qualitative_value?: string | null
          reference_high?: number | null
          reference_low?: number | null
          reference_text?: string | null
          study_id?: string
          unit?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "laboratory_results_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laboratory_results_organization_id_analyte_id_fkey"
            columns: ["organization_id", "analyte_id"]
            isOneToOne: false
            referencedRelation: "laboratory_analytes"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "laboratory_results_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "laboratory_results_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "laboratory_results_patient_id_study_id_fkey"
            columns: ["patient_id", "study_id"]
            isOneToOne: false
            referencedRelation: "laboratory_studies"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "laboratory_results_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      laboratory_studies: {
        Row: {
          archived_at: string | null
          consultation_id: string | null
          created_at: string
          created_by: string
          extracted_on: string
          id: string
          laboratory_name: string | null
          observations: string | null
          organization_id: string
          patient_id: string
          reported_on: string | null
          requesting_professional: string | null
          study_type: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          extracted_on: string
          id?: string
          laboratory_name?: string | null
          observations?: string | null
          organization_id: string
          patient_id: string
          reported_on?: string | null
          requesting_professional?: string | null
          study_type?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          extracted_on?: string
          id?: string
          laboratory_name?: string | null
          observations?: string | null
          organization_id?: string
          patient_id?: string
          reported_on?: string | null
          requesting_professional?: string | null
          study_type?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "laboratory_studies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laboratory_studies_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "laboratory_studies_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "laboratory_studies_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "laboratory_studies_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "v_patient_evolution"
            referencedColumns: ["patient_id", "consultation_id"]
          },
          {
            foreignKeyName: "laboratory_studies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_consultations: {
        Row: {
          consultation_date: string | null
          created_at: string
          data: Json
          id: string
          patient_id: string
          updated_at: string
        }
        Insert: {
          consultation_date?: string | null
          created_at?: string
          data?: Json
          id: string
          patient_id: string
          updated_at?: string
        }
        Update: {
          consultation_date?: string | null
          created_at?: string
          data?: Json
          id?: string
          patient_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "legacy_patients"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_events: {
        Row: {
          created_at: string
          description: string | null
          duration_minutes: number | null
          end_at: string | null
          id: string
          link: string | null
          patient_id: string | null
          start_at: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          end_at?: string | null
          id: string
          link?: string | null
          patient_id?: string | null
          start_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          end_at?: string | null
          id?: string
          link?: string | null
          patient_id?: string | null
          start_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "legacy_patients"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_evolution_rows: {
        Row: {
          created_at: string
          data: Json
          id: string
          patient_id: string
          row_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          data?: Json
          id: string
          patient_id: string
          row_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          patient_id?: string
          row_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "evolution_rows_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "legacy_patients"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_patients: {
        Row: {
          created_at: string
          ficha: Json
          ficha_base: Json
          id: string
          name: string
          plan: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          ficha?: Json
          ficha_base?: Json
          id: string
          name: string
          plan?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          ficha?: Json
          ficha_base?: Json
          id?: string
          name?: string
          plan?: Json
          updated_at?: string
        }
        Relationships: []
      }
      library_resources: {
        Row: {
          archived_at: string | null
          author: string | null
          category: string
          created_at: string
          created_by: string
          description: string | null
          external_url: string | null
          id: string
          license_notes: string | null
          no_patient_data_confirmed: boolean
          organization_id: string
          reference: string | null
          storage_path: string | null
          tags: string[]
          title: string
          updated_at: string | null
          updated_by: string | null
          year: number | null
        }
        Insert: {
          archived_at?: string | null
          author?: string | null
          category: string
          created_at?: string
          created_by?: string
          description?: string | null
          external_url?: string | null
          id?: string
          license_notes?: string | null
          no_patient_data_confirmed?: boolean
          organization_id: string
          reference?: string | null
          storage_path?: string | null
          tags?: string[]
          title: string
          updated_at?: string | null
          updated_by?: string | null
          year?: number | null
        }
        Update: {
          archived_at?: string | null
          author?: string | null
          category?: string
          created_at?: string
          created_by?: string
          description?: string | null
          external_url?: string | null
          id?: string
          license_notes?: string | null
          no_patient_data_confirmed?: boolean
          organization_id?: string
          reference?: string | null
          storage_path?: string | null
          tags?: string[]
          title?: string
          updated_at?: string | null
          updated_by?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "library_resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_resources_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_resources_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_templates: {
        Row: {
          archived_at: string | null
          category: string | null
          created_at: string
          created_by: string
          energy_kcal_day: number | null
          id: string
          name: string
          objective: string | null
          organization_id: string
          parent_template_id: string | null
          preferences: string | null
          restrictions: string | null
          storage_path: string | null
          tags: string[]
          updated_at: string | null
          updated_by: string | null
          version_number: number
        }
        Insert: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          created_by?: string
          energy_kcal_day?: number | null
          id?: string
          name: string
          objective?: string | null
          organization_id: string
          parent_template_id?: string | null
          preferences?: string | null
          restrictions?: string | null
          storage_path?: string | null
          tags?: string[]
          updated_at?: string | null
          updated_by?: string | null
          version_number?: number
        }
        Update: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          created_by?: string
          energy_kcal_day?: number | null
          id?: string
          name?: string
          objective?: string | null
          organization_id?: string
          parent_template_id?: string | null
          preferences?: string | null
          restrictions?: string | null
          storage_path?: string | null
          tags?: string[]
          updated_at?: string | null
          updated_by?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "meal_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_templates_organization_id_parent_template_id_fkey"
            columns: ["organization_id", "parent_template_id"]
            isOneToOne: false
            referencedRelation: "meal_templates"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "meal_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medications: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string
          dose: string | null
          ended_on: string | null
          frequency: string | null
          id: string
          indication: string | null
          name: string
          observations: string | null
          organization_id: string
          patient_id: string
          replaces_id: string | null
          started_on: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          dose?: string | null
          ended_on?: string | null
          frequency?: string | null
          id?: string
          indication?: string | null
          name: string
          observations?: string | null
          organization_id: string
          patient_id: string
          replaces_id?: string | null
          started_on?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          dose?: string | null
          ended_on?: string | null
          frequency?: string | null
          id?: string
          indication?: string | null
          name?: string
          observations?: string | null
          organization_id?: string
          patient_id?: string
          replaces_id?: string | null
          started_on?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medications_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "medications_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "medications_organization_id_patient_id_replaces_id_fkey"
            columns: ["organization_id", "patient_id", "replaces_id"]
            isOneToOne: false
            referencedRelation: "medications"
            referencedColumns: ["organization_id", "patient_id", "id"]
          },
          {
            foreignKeyName: "medications_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_plan_versions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          carbs_g_day: number | null
          complementary_menu: string | null
          created_at: string
          created_by: string
          delivered_at: string | null
          delivered_by: string | null
          delivered_document_id: string | null
          energy_kcal_day: number | null
          exchanges_distribution: string | null
          exchanges_document_id: string | null
          external_pdf_document_id: string | null
          fat_g_day: number | null
          food_guide: string | null
          id: string
          indications: string | null
          meal_template_id: string | null
          objective: string | null
          organization_id: string
          patient_id: string
          plan_date: string
          plan_id: string
          protein_g_day: number | null
          replaced_by_version_id: string | null
          status: string
          updated_at: string | null
          updated_by: string | null
          version_number: number
          weekly_menu_id: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          carbs_g_day?: number | null
          complementary_menu?: string | null
          created_at?: string
          created_by?: string
          delivered_at?: string | null
          delivered_by?: string | null
          delivered_document_id?: string | null
          energy_kcal_day?: number | null
          exchanges_distribution?: string | null
          exchanges_document_id?: string | null
          external_pdf_document_id?: string | null
          fat_g_day?: number | null
          food_guide?: string | null
          id?: string
          indications?: string | null
          meal_template_id?: string | null
          objective?: string | null
          organization_id: string
          patient_id: string
          plan_date: string
          plan_id: string
          protein_g_day?: number | null
          replaced_by_version_id?: string | null
          status?: string
          updated_at?: string | null
          updated_by?: string | null
          version_number?: number
          weekly_menu_id?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          carbs_g_day?: number | null
          complementary_menu?: string | null
          created_at?: string
          created_by?: string
          delivered_at?: string | null
          delivered_by?: string | null
          delivered_document_id?: string | null
          energy_kcal_day?: number | null
          exchanges_distribution?: string | null
          exchanges_document_id?: string | null
          external_pdf_document_id?: string | null
          fat_g_day?: number | null
          food_guide?: string | null
          id?: string
          indications?: string | null
          meal_template_id?: string | null
          objective?: string | null
          organization_id?: string
          patient_id?: string
          plan_date?: string
          plan_id?: string
          protein_g_day?: number | null
          replaced_by_version_id?: string | null
          status?: string
          updated_at?: string | null
          updated_by?: string | null
          version_number?: number
          weekly_menu_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nutrition_plan_versions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_delivered_by_fkey"
            columns: ["delivered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_patient_id_delivered_document_id_fkey"
            columns: ["patient_id", "delivered_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_patient_id_exchanges_document_id_fkey"
            columns: ["patient_id", "exchanges_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_patient_id_external_pdf_document_i_fkey"
            columns: ["patient_id", "external_pdf_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_patient_id_plan_id_fkey"
            columns: ["patient_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "nutrition_plans"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_replaced_by_version_id_fkey"
            columns: ["replaced_by_version_id"]
            isOneToOne: false
            referencedRelation: "nutrition_plan_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_template_fk"
            columns: ["meal_template_id"]
            isOneToOne: false
            referencedRelation: "meal_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nutrition_plan_versions_weekly_menu_fk"
            columns: ["weekly_menu_id"]
            isOneToOne: false
            referencedRelation: "weekly_menus"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_plans: {
        Row: {
          archived_at: string | null
          consultation_id: string | null
          created_at: string
          created_by: string
          id: string
          organization_id: string
          patient_id: string
          title: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          organization_id: string
          patient_id: string
          title: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string
          patient_id?: string
          title?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nutrition_plans_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nutrition_plans_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plans_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plans_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["patient_id", "id"]
          },
          {
            foreignKeyName: "nutrition_plans_patient_id_consultation_id_fkey"
            columns: ["patient_id", "consultation_id"]
            isOneToOne: false
            referencedRelation: "v_patient_evolution"
            referencedColumns: ["patient_id", "consultation_id"]
          },
          {
            foreignKeyName: "nutrition_plans_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string
          id: string
          organization_id: string
          role: string
          updated_at: string | null
          updated_by: string | null
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by: string
          id?: string
          organization_id: string
          role: string
          updated_at?: string | null
          updated_by?: string | null
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string
          role?: string
          updated_at?: string | null
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          archived_at: string | null
          bioimpedance_devices: Json | null
          created_at: string
          created_by: string
          default_appointment_minutes: number | null
          id: string
          logo_storage_path: string | null
          name: string
          report_header: Json | null
          timezone: string
          unit_preferences: Json | null
          updated_at: string | null
          updated_by: string | null
          working_hours: Json | null
        }
        Insert: {
          archived_at?: string | null
          bioimpedance_devices?: Json | null
          created_at?: string
          created_by: string
          default_appointment_minutes?: number | null
          id?: string
          logo_storage_path?: string | null
          name: string
          report_header?: Json | null
          timezone?: string
          unit_preferences?: Json | null
          updated_at?: string | null
          updated_by?: string | null
          working_hours?: Json | null
        }
        Update: {
          archived_at?: string | null
          bioimpedance_devices?: Json | null
          created_at?: string
          created_by?: string
          default_appointment_minutes?: number | null
          id?: string
          logo_storage_path?: string | null
          name?: string
          report_header?: Json | null
          timezone?: string
          unit_preferences?: Json | null
          updated_at?: string | null
          updated_by?: string | null
          working_hours?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_assignments: {
        Row: {
          archived_at: string | null
          assigned_at: string
          assigned_by: string
          created_at: string
          created_by: string
          id: string
          organization_id: string
          patient_id: string
          updated_at: string | null
          updated_by: string | null
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          assigned_at?: string
          assigned_by?: string
          created_at?: string
          created_by: string
          id?: string
          organization_id: string
          patient_id: string
          updated_at?: string | null
          updated_by?: string | null
          user_id: string
        }
        Update: {
          archived_at?: string | null
          assigned_at?: string
          assigned_by?: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string
          patient_id?: string
          updated_at?: string | null
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_assignments_patient_fk"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "patient_assignments_patient_fk"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "patient_assignments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_conditions: {
        Row: {
          archived_at: string | null
          category: string | null
          condition_type: string
          created_at: string
          created_by: string
          description: string
          event_on: string | null
          id: string
          is_active: boolean | null
          observations: string | null
          organization_id: string
          patient_id: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          category?: string | null
          condition_type: string
          created_at?: string
          created_by?: string
          description: string
          event_on?: string | null
          id?: string
          is_active?: boolean | null
          observations?: string | null
          organization_id: string
          patient_id: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          category?: string | null
          condition_type?: string
          created_at?: string
          created_by?: string
          description?: string
          event_on?: string | null
          id?: string
          is_active?: boolean | null
          observations?: string | null
          organization_id?: string
          patient_id?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_conditions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_conditions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_conditions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "patient_conditions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "patient_conditions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string | null
          admitted_on: string
          archived_at: string | null
          birth_date: string
          city: string | null
          created_at: string
          created_by: string
          email: string | null
          emergency_contact: string | null
          first_name: string
          health_insurance: string | null
          id: string
          last_name: string
          national_id: string | null
          occupation: string | null
          organization_id: string
          phone: string | null
          responsible_professional_id: string
          status: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          address?: string | null
          admitted_on?: string
          archived_at?: string | null
          birth_date: string
          city?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          emergency_contact?: string | null
          first_name: string
          health_insurance?: string | null
          id?: string
          last_name: string
          national_id?: string | null
          occupation?: string | null
          organization_id: string
          phone?: string | null
          responsible_professional_id: string
          status?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          address?: string | null
          admitted_on?: string
          archived_at?: string | null
          birth_date?: string
          city?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          emergency_contact?: string | null
          first_name?: string
          health_insurance?: string | null
          id?: string
          last_name?: string
          national_id?: string | null
          occupation?: string | null
          organization_id?: string
          phone?: string | null
          responsible_professional_id?: string
          status?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_responsible_professional_id_fkey"
            columns: ["responsible_professional_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string
          full_name: string
          id: string
          isak_level: string | null
          license_number: string | null
          professional_title: string | null
          signature_storage_path: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by: string
          full_name: string
          id: string
          isak_level?: string | null
          license_number?: string | null
          professional_title?: string | null
          signature_storage_path?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          full_name?: string
          id?: string
          isak_level?: string | null
          license_number?: string | null
          professional_title?: string | null
          signature_storage_path?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_ingredients: {
        Row: {
          id: string
          ingredient_name: string
          notes: string | null
          organization_id: string
          position: number
          quantity: number | null
          recipe_id: string
          unit: string | null
        }
        Insert: {
          id?: string
          ingredient_name: string
          notes?: string | null
          organization_id: string
          position: number
          quantity?: number | null
          recipe_id: string
          unit?: string | null
        }
        Update: {
          id?: string
          ingredient_name?: string
          notes?: string | null
          organization_id?: string
          position?: number
          quantity?: number | null
          recipe_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_organization_id_recipe_id_fkey"
            columns: ["organization_id", "recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      recipes: {
        Row: {
          allergens: string[]
          archived_at: string | null
          carbs_g_per_serving: number | null
          created_at: string
          created_by: string
          energy_kcal_per_serving: number | null
          fat_g_per_serving: number | null
          fiber_g_per_serving: number | null
          id: string
          name: string
          nutrition_source: string | null
          nutrition_validated: boolean
          organization_id: string
          photo_paths: string[]
          procedure: string | null
          protein_g_per_serving: number | null
          recipe_scope: string
          restrictions: string[]
          servings: number | null
          storage_instructions: string | null
          tags: string[]
          updated_at: string | null
          updated_by: string | null
          yield_quantity: number | null
          yield_unit: string | null
        }
        Insert: {
          allergens?: string[]
          archived_at?: string | null
          carbs_g_per_serving?: number | null
          created_at?: string
          created_by?: string
          energy_kcal_per_serving?: number | null
          fat_g_per_serving?: number | null
          fiber_g_per_serving?: number | null
          id?: string
          name: string
          nutrition_source?: string | null
          nutrition_validated?: boolean
          organization_id: string
          photo_paths?: string[]
          procedure?: string | null
          protein_g_per_serving?: number | null
          recipe_scope?: string
          restrictions?: string[]
          servings?: number | null
          storage_instructions?: string | null
          tags?: string[]
          updated_at?: string | null
          updated_by?: string | null
          yield_quantity?: number | null
          yield_unit?: string | null
        }
        Update: {
          allergens?: string[]
          archived_at?: string | null
          carbs_g_per_serving?: number | null
          created_at?: string
          created_by?: string
          energy_kcal_per_serving?: number | null
          fat_g_per_serving?: number | null
          fiber_g_per_serving?: number | null
          id?: string
          name?: string
          nutrition_source?: string | null
          nutrition_validated?: boolean
          organization_id?: string
          photo_paths?: string[]
          procedure?: string | null
          protein_g_per_serving?: number | null
          recipe_scope?: string
          restrictions?: string[]
          servings?: number | null
          storage_instructions?: string | null
          tags?: string[]
          updated_at?: string | null
          updated_by?: string | null
          yield_quantity?: number | null
          yield_unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_versions: {
        Row: {
          checksum_sha256: string
          created_at: string
          created_by: string
          id: string
          organization_id: string
          patient_id: string
          report_type: string
          size_bytes: number
          snapshot: Json
          storage_bucket: string
          storage_path: string
          version_number: number
        }
        Insert: {
          checksum_sha256: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id: string
          patient_id: string
          report_type: string
          size_bytes: number
          snapshot: Json
          storage_bucket?: string
          storage_path: string
          version_number: number
        }
        Update: {
          checksum_sha256?: string
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string
          patient_id?: string
          report_type?: string
          size_bytes?: number
          snapshot?: Json
          storage_bucket?: string
          storage_path?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "report_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_versions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "report_versions_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      supplements: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string
          dose: string | null
          ended_on: string | null
          frequency: string | null
          id: string
          indication: string | null
          name: string
          observations: string | null
          organization_id: string
          patient_id: string
          replaces_id: string | null
          started_on: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          dose?: string | null
          ended_on?: string | null
          frequency?: string | null
          id?: string
          indication?: string | null
          name: string
          observations?: string | null
          organization_id: string
          patient_id: string
          replaces_id?: string | null
          started_on?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          dose?: string | null
          ended_on?: string | null
          frequency?: string | null
          id?: string
          indication?: string | null
          name?: string
          observations?: string | null
          organization_id?: string
          patient_id?: string
          replaces_id?: string | null
          started_on?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplements_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "supplements_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "supplements_organization_id_patient_id_replaces_id_fkey"
            columns: ["organization_id", "patient_id", "replaces_id"]
            isOneToOne: false
            referencedRelation: "supplements"
            referencedColumns: ["organization_id", "patient_id", "id"]
          },
          {
            foreignKeyName: "supplements_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_menu_items: {
        Row: {
          created_at: string
          created_by: string
          day_of_week: number
          id: string
          ingredients: string | null
          meal_type: string
          notes: string | null
          organization_id: string
          preparation: string | null
          updated_at: string | null
          updated_by: string | null
          weekly_menu_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          day_of_week: number
          id?: string
          ingredients?: string | null
          meal_type: string
          notes?: string | null
          organization_id: string
          preparation?: string | null
          updated_at?: string | null
          updated_by?: string | null
          weekly_menu_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          day_of_week?: number
          id?: string
          ingredients?: string | null
          meal_type?: string
          notes?: string | null
          organization_id?: string
          preparation?: string | null
          updated_at?: string | null
          updated_by?: string | null
          weekly_menu_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_menu_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_menu_items_organization_id_weekly_menu_id_fkey"
            columns: ["organization_id", "weekly_menu_id"]
            isOneToOne: false
            referencedRelation: "weekly_menus"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "weekly_menu_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_menus: {
        Row: {
          archived_at: string | null
          category: string | null
          created_at: string
          created_by: string
          hide_quantities: boolean
          id: string
          name: string
          notes: string | null
          organization_id: string
          tags: string[]
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          created_by?: string
          hide_quantities?: boolean
          id?: string
          name: string
          notes?: string | null
          organization_id: string
          tags?: string[]
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          created_by?: string
          hide_quantities?: boolean
          id?: string
          name?: string
          notes?: string | null
          organization_id?: string
          tags?: string[]
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "weekly_menus_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_menus_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_menus_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      audit_log_summary: {
        Row: {
          action: string | null
          actor_id: string | null
          changed_columns: string[] | null
          id: string | null
          occurred_at: string | null
          organization_id: string | null
          patient_id: string | null
          reason: string | null
          record_id: string | null
          table_name: string | null
        }
        Insert: {
          action?: string | null
          actor_id?: string | null
          changed_columns?: string[] | null
          id?: string | null
          occurred_at?: string | null
          organization_id?: string | null
          patient_id?: string | null
          reason?: string | null
          record_id?: string | null
          table_name?: string | null
        }
        Update: {
          action?: string | null
          actor_id?: string | null
          changed_columns?: string[] | null
          id?: string | null
          occurred_at?: string | null
          organization_id?: string | null
          patient_id?: string | null
          reason?: string | null
          record_id?: string | null
          table_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_patient_fk"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "audit_logs_patient_fk"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      v_goal_progress: {
        Row: {
          distance: number | null
          id: string | null
          initial_value: number | null
          latest_on: string | null
          latest_value: number | null
          organization_id: string | null
          patient_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clinical_goals_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "clinical_goals_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      v_patient_evolution: {
        Row: {
          bmi: number | null
          body_fat_pct: number | null
          body_measured_on: string | null
          consultation_at: string | null
          consultation_id: string | null
          consultation_on: string | null
          consultation_type: string | null
          fat_free_mass_kg: number | null
          fat_mass_kg: number | null
          height_cm: number | null
          hip_cm: number | null
          observations: string | null
          omron_device_model: string | null
          omron_measured_on: string | null
          organization_id: string | null
          patient_id: string | null
          skeletal_muscle_pct: number | null
          status: string | null
          visceral_fat_level: number | null
          waist_cm: number | null
          waist_hip_ratio: number | null
          weight_kg: number | null
        }
        Relationships: [
          {
            foreignKeyName: "consultations_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "consultations_organization_id_patient_id_fkey"
            columns: ["organization_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "v_patient_list"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      v_patient_list: {
        Row: {
          age_years: number | null
          archived_at: string | null
          first_consultation_on: string | null
          first_name: string | null
          id: string | null
          last_consultation_on: string | null
          last_name: string | null
          next_appointment_at: string | null
          organization_id: string | null
          responsible_name: string | null
          responsible_professional_id: string | null
          status: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_responsible_professional_id_fkey"
            columns: ["responsible_professional_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      aprobar_metodo: { Args: { p_method_id: string }; Returns: string }
      buscar_duplicados_paciente: {
        Args: {
          p_birth_date: string
          p_first_name: string
          p_last_name: string
          p_national_id?: string
          p_organization_id: string
          p_patient_id?: string
        }
        Returns: {
          birth_date: string
          first_name: string
          id: string
          last_name: string
        }[]
      }
      cambiar_archivo_paciente: {
        Args: {
          p_archive: boolean
          p_expected_archived_at?: string
          p_organization_id: string
          p_patient_id: string
        }
        Returns: string
      }
      cambiar_estado_metodo: {
        Args: { p_method_id: string; p_status: string }
        Returns: string
      }
      cambiar_estado_plan: {
        Args: { p_status: string; p_version_id: string }
        Returns: string
      }
      cerrar_tratamiento: {
        Args: {
          p_ended_on: string
          p_organization_id: string
          p_patient_id: string
          p_record_id: string
          p_replacement?: Json
          p_table: string
        }
        Returns: string
      }
      confirmar_adjunto_consulta: {
        Args: { p_document_id: string }
        Returns: string
      }
      corregir_registro: {
        Args: {
          p_changes: Json
          p_reason: string
          p_record_id: string
          p_table: string
        }
        Returns: string
      }
      exportar_historia_clinica: {
        Args: { p_patient_id: string }
        Returns: Json
      }
      finalizar_antropometria: {
        Args: { p_assessment_id: string }
        Returns: string
      }
      finalizar_consulta: {
        Args: { p_consultation_id: string }
        Returns: string
      }
      guardar_consulta: {
        Args: {
          p_content: Json
          p_id: string
          p_measurements: Json
          p_organization_id: string
          p_patient_id: string
        }
        Returns: string
      }
      guardar_ingredientes_receta: {
        Args: { p_items: Json; p_recipe_id: string }
        Returns: number
      }
      listar_pacientes: {
        Args: {
          p_organization_id: string
          p_professional_id?: string
          p_search?: string
          p_status?: string
        }
        Returns: {
          age_years: number | null
          archived_at: string | null
          first_consultation_on: string | null
          first_name: string | null
          id: string | null
          last_consultation_on: string | null
          last_name: string | null
          next_appointment_at: string | null
          organization_id: string | null
          responsible_name: string | null
          responsible_professional_id: string | null
          status: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "v_patient_list"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      marcar_plan_entregado: {
        Args: { p_document_id: string; p_version_id: string }
        Returns: string
      }
      registrar_adjunto_consulta: {
        Args: {
          p_consultation_id: string
          p_id: string
          p_mime: string
          p_size: number
          p_title: string
        }
        Returns: string
      }
      registrar_adjunto_estudio: {
        Args: {
          p_id: string
          p_mime: string
          p_size: number
          p_study_id: string
          p_title: string
        }
        Returns: string
      }
      registrar_carnet: {
        Args: {
          p_checksum: string
          p_id: string
          p_patient_id: string
          p_size: number
          p_snapshot: Json
        }
        Returns: number
      }
      registrar_informe: {
        Args: {
          p_checksum: string
          p_id: string
          p_patient_id: string
          p_report_type: string
          p_size: number
          p_snapshot: Json
        }
        Returns: number
      }
      registrar_informe_antropometria: {
        Args: {
          p_assessment_id: string
          p_checksum: string
          p_id: string
          p_patient_id: string
          p_size: number
          p_snapshot: Json
        }
        Returns: number
      }
      registrar_version_documento: {
        Args: {
          p_consultation_id: string
          p_document_date: string
          p_document_type: string
          p_id: string
          p_mime: string
          p_observations: string
          p_patient_id: string
          p_previous_version_id: string
          p_size: number
          p_study_id: string
          p_title: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
