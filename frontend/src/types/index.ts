export type Role = 'owner' | 'staff' | 'retailer'

export interface AuthUser {
  id: number
  email: string
  full_name: string
  phone: string
  role: Role
  retailer_id: number | null
  permissions: string[]
  mfa_enabled: boolean
}

export interface Medicine {
  id: number
  product_code: string
  name: string
  brand: string
  manufacturer: string
  composition: string
  dosage_form: string
  strength: string
  pack_size: string
  unit: string
  category: string
  description: string
  hsn_code: string
  gst_rate: number
  mrp: number
  wholesale_price: number
  reorder_level: number
  min_order_qty: number
  restricted: boolean
  active: boolean
  available: number
}

export interface Supplier {
  id: number
  company_name: string
  contact_person: string
  phone: string
  email: string
  gstin: string
  address: string
  notes: string
  active: boolean
}

export interface Retailer {
  id: number
  store_name: string
  owner_name: string
  phone: string
  email: string
  address?: string
  city: string
  state: string
  pincode?: string
  gstin: string
  licence_number: string
  licence_type: string
  licence_authority?: string
  licence_valid_until: string | null
  has_licence_doc: boolean
  verification_status: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejection_reason?: string
  credit_limit: number
  active: boolean
}

export interface Batch {
  id: number
  medicine_id: number
  medicine: string
  product_code: string
  supplier: string
  batch_number: string
  manufacturing_date: string | null
  expiry_date: string
  mrp: number
  wholesale_rate: number
  purchase_rate?: number
  quantity_received: number
  free_quantity: number
  available: number
  reserved: number
  warehouse: string
  status: string
}

export interface OrderSummary {
  id: number
  order_number: string
  retailer_id: number
  retailer: string
  retailer_phone: string
  source: string
  status: string
  subtotal: number
  tax_amount: number
  total: number
  created_by: string
  created_at: string
  dispatched_at: string | null
}
