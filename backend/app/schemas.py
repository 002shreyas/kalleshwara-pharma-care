from datetime import date
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class SupplierIn(BaseModel):
    company_name: str = Field(min_length=2, max_length=180)
    contact_person: str = ""
    phone: str = ""
    email: str = ""
    gstin: str = ""
    address: str = ""
    notes: str = ""


class SupplierUpdateIn(BaseModel):
    company_name: str | None = None
    contact_person: str | None = None
    phone: str | None = None
    email: str | None = None
    gstin: str | None = None
    address: str | None = None
    notes: str | None = None
    active: bool | None = None


class MedicineIn(BaseModel):
    product_code: str = Field(min_length=1, max_length=60)
    name: str = Field(min_length=2, max_length=180)
    brand: str = ""
    manufacturer: str = ""
    composition: str = ""
    dosage_form: str = ""
    strength: str = ""
    pack_size: str = ""
    unit: str = "Strip"
    category: str = "General"
    description: str = ""
    hsn_code: str = ""
    gst_rate: Decimal = Field(default=Decimal(0), ge=0, le=100)
    mrp: Decimal = Field(default=Decimal(0), ge=0)
    wholesale_price: Decimal = Field(default=Decimal(0), ge=0)
    reorder_level: int = Field(default=0, ge=0)
    min_order_qty: int = Field(default=1, ge=1)
    restricted: bool = False


class MedicineUpdateIn(BaseModel):
    name: str | None = None
    brand: str | None = None
    manufacturer: str | None = None
    composition: str | None = None
    dosage_form: str | None = None
    strength: str | None = None
    pack_size: str | None = None
    unit: str | None = None
    category: str | None = None
    description: str | None = None
    hsn_code: str | None = None
    gst_rate: Decimal | None = Field(default=None, ge=0, le=100)
    mrp: Decimal | None = Field(default=None, ge=0)
    wholesale_price: Decimal | None = Field(default=None, ge=0)
    reorder_level: int | None = Field(default=None, ge=0)
    min_order_qty: int | None = Field(default=None, ge=1)
    restricted: bool | None = None
    active: bool | None = None


class RetailerIn(BaseModel):
    store_name: str = Field(min_length=2, max_length=180)
    owner_name: str = ""
    phone: str = ""
    email: str
    password: str | None = Field(default=None, min_length=8, max_length=200)
    address: str = ""
    city: str = ""
    state: str = ""
    pincode: str = ""
    gstin: str = ""
    licence_number: str = Field(min_length=3)
    licence_type: str = "Retail Drug Licence (20/21)"
    licence_authority: str = ""
    licence_valid_until: date | None = None
    credit_limit: Decimal = Field(default=Decimal(0), ge=0)


class RetailerUpdateIn(BaseModel):
    store_name: str | None = None
    owner_name: str | None = None
    phone: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None
    gstin: str | None = None
    licence_number: str | None = None
    licence_type: str | None = None
    licence_authority: str | None = None
    licence_valid_until: date | None = None
    credit_limit: Decimal | None = Field(default=None, ge=0)
    active: bool | None = None


class RetailerRejectIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class RetailerPriceIn(BaseModel):
    medicine_id: int
    custom_price: Decimal = Field(ge=0)
    discount_percent: Decimal = Field(default=Decimal(0), ge=0, le=100)
    min_qty: int = Field(default=1, ge=1)
    valid_until: date | None = None


class RetailerAddressIn(BaseModel):
    label: str = "Branch"
    address: str = Field(min_length=3)
    city: str = ""
    state: str = ""
    pincode: str = ""
    is_default: bool = False


class PurchaseLineIn(BaseModel):
    medicine_id: int
    batch_number: str = Field(min_length=1)
    manufacturing_date: date | None = None
    expiry_date: date
    purchase_rate: Decimal = Field(ge=0)
    mrp: Decimal = Field(ge=0)
    wholesale_rate: Decimal = Field(ge=0)
    quantity: int = Field(gt=0)
    free_quantity: int = Field(default=0, ge=0)
    discount_percent: Decimal = Field(default=Decimal(0), ge=0, le=100)
    warehouse: str = "Main"


class PurchaseIn(BaseModel):
    supplier_id: int
    supplier_invoice: str = Field(min_length=1)
    invoice_date: date | None = None
    notes: str = ""
    lines: list[PurchaseLineIn] = Field(min_length=1)


class StockAdjustmentIn(BaseModel):
    batch_id: int
    movement_type: Literal["ADJUSTMENT", "DAMAGE", "EXPIRED", "PURCHASE_RETURN"]
    quantity_delta: int
    reason: str = Field(min_length=3, max_length=400)


class CartItemIn(BaseModel):
    medicine_id: int
    quantity: int = Field(gt=0)


class CartLineIn(BaseModel):
    medicine_id: int
    quantity: int = Field(gt=0)


class OrderIn(BaseModel):
    retailer_id: int | None = None
    source: Literal["PORTAL", "ONLINE_PORTAL", "STAFF", "STAFF_ENTRY", "PHONE", "WHATSAPP"] = "PORTAL"
    delivery_address: str = ""
    notes: str = ""
    whatsapp_ref: str = ""
    lines: list[CartLineIn] = Field(min_length=1)


class DispatchUpdateIn(BaseModel):
    delivery_person: str = ""
    delivery_phone: str = ""
    transport_details: str = ""
    delivery_address: str = ""
    status: Literal[
        "READY_TO_PACK",
        "PACKING",
        "READY_TO_DISPATCH",
        "DISPATCHED",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "DELIVERY_FAILED",
    ] = "DISPATCHED"
    notes: str = ""


class InvoiceReconcileIn(BaseModel):
    external_ref: str = Field(min_length=1, max_length=100)
    billing_source: str = "EXTERNAL_BILLING"
    notes: str = ""


class PaymentIn(BaseModel):
    retailer_id: int
    order_id: int | None = None
    invoice_id: int | None = None
    amount: Decimal = Field(gt=0)
    method: Literal["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"] = "BANK_TRANSFER"
    reference: str = ""
    notes: str = ""


class SalesReturnIn(BaseModel):
    order_id: int | None = None
    retailer_id: int
    medicine_id: int
    batch_id: int
    quantity: int = Field(gt=0)
    reason: str = Field(min_length=3, max_length=500)


class ReturnInspectIn(BaseModel):
    inspection_status: Literal["APPROVED_RESTOCK", "DAMAGED_WRITE_OFF", "EXPIRED_WRITE_OFF"]


class SettingsUpdateIn(BaseModel):
    settings: dict[str, str]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)
