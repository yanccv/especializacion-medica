export interface PrescriptionType {
  id: string;
  name: string;
  code: string; // COMMON, NARCOTIC, PSYCHOTROPIC
  requires_special_form: boolean;
  max_renewals: number;
  is_active: boolean;
  created_at: Date;
}

export interface PrescriptionTypeFilters {
  includeInactive?: boolean;
}
