import { ArticleType, OrderStatus, PricingType, MessageStatus, Role } from "@prisma/client";

export type { ArticleType, OrderStatus, PricingType, MessageStatus, Role };

export interface Store {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  websiteUrl: string;
  category: string;
  description: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExchangeRate {
  id: string;
  name: string;
  rate: number;
  currencyFrom: string;
  currencyTo: string;
  description: string | null;
  isActive: boolean;
  updatedAt: Date;
  createdAt: Date;
}

export interface ShippingRate {
  id: string;
  name: string;
  pricingType: PricingType;
  price: number | null;
  percentage: number | null;
  description: string | null;
  estimatedDelivery: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  id: string;
  trackingNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  storeName: string | null;
  storeOrderNumber: string | null;
  amount: number | null;
  packageCount: number | null;
  weight: number | null;
  weightAddedAt: Date | null;
  articleType: ArticleType;
  kgRate: number | null;
  luxePercent: number | null;
  destinationCity: string;
  destinationCountry: string;
  internalNotes: string | null;
  status: OrderStatus;
  orderDate: Date;
  carrierId: string | null;
  carrier?: { name: string } | null;
  clientPaid: boolean;
  carrierPaid: boolean;
  trackingEvents: TrackingEvent[];
  createdAt: Date;
  updatedAt: Date;
}

export type CarrierType = "COMPANY" | "PERSON";

export const CARRIER_TYPE_LABELS: Record<CarrierType, string> = {
  COMPANY: "Entreprise",
  PERSON: "Particulier",
};

export interface Carrier {
  id: string;
  name: string;
  type: CarrierType;
  phone: string | null;
  servesAbidjan: boolean;
  servesDakar: boolean;
  notes: string | null;
  isActive: boolean;
  _count: { orders: number };
}

export interface TrackingEvent {
  id: string;
  orderId: string;
  status: OrderStatus;
  title: string;
  description: string | null;
  location: string | null;
  eventDate: Date;
  displayOrder: number;
  createdAt: Date;
}

export interface Testimonial {
  id: string;
  name: string;
  photo: string | null;
  rating: number;
  comment: string;
  isPublished: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FAQ {
  id: string;
  question: string;
  answer: string;
  isPublished: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ContactMessage {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  subject: string;
  message: string;
  status: MessageStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SiteSettings {
  site_name: string;
  site_slogan: string;
  whatsapp_number: string;
  whatsapp_link: string;
  phone_ci: string;
  address_paris: string;
  address_abidjan: string;
  facebook_url: string;
  instagram_url: string;
  hero_eyebrow: string;
  hero_title_before: string;
  hero_title_highlight: string;
  hero_title_after: string;
  hero_tagline: string;
  hero_subtitle_text: string;
  hero_cta_primary: string;
  hero_cta_secondary: string;
  hero_image: string;
  meta_description: string;
  [key: string]: string;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "En attente",
  PURCHASED: "Commande effectuée",
  SHIPPED_PARIS: "Expédié vers Paris",
  RECEIVED_PARIS: "Reçu à Paris",
  SHIPPED_DESTINATION: "Expédié vers la destination",
  ARRIVED_DESTINATION: "Arrivé à destination",
  DELIVERED: "Livré au client",
  CANCELLED: "Annulé",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING: "text-yellow-600 bg-yellow-50",
  PURCHASED: "text-blue-600 bg-blue-50",
  SHIPPED_PARIS: "text-orange-600 bg-orange-50",
  RECEIVED_PARIS: "text-purple-600 bg-purple-50",
  SHIPPED_DESTINATION: "text-pink-600 bg-pink-50",
  ARRIVED_DESTINATION: "text-teal-600 bg-teal-50",
  DELIVERED: "text-green-600 bg-green-50",
  CANCELLED: "text-red-600 bg-red-50",
};

export const ARTICLE_TYPE_LABELS: Record<ArticleType, string> = {
  STANDARD: "Standard",
  LUXE: "Luxe",
};

export const STORE_CATEGORIES = [
  "Tous",
  "Mode",
  "Beauté",
  "High-Tech",
  "Sport",
  "Maison",
  "Marketplace",
  "Luxe",
];
