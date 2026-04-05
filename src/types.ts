export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image: string;
  stock: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  total: number;
  status: 'pending' | 'shipped' | 'delivered' | 'cancelled';
  shippingAddress: {
    fullName: string;
    address: string;
    city: string;
    zipCode: string;
    phone: string;
  };
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  role: 'admin' | 'user';
  displayName?: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  phone?: string;
}

export interface AppSettings {
  websiteName: string;
  logoUrl: string;
  currencySymbol: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  shippingInfo: string;
  supportInfo: string;
  returnPolicy: string;
  faqs: { question: string; answer: string }[];
}
