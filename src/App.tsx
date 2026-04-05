import { useState, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  ShoppingCart, 
  User, 
  Search, 
  Menu, 
  X, 
  ChevronRight, 
  Smartphone, 
  Headphones, 
  Zap, 
  Cable, 
  Battery,
  LogOut,
  Settings,
  Package,
  Plus,
  Trash2,
  Edit,
  CheckCircle,
  Clock,
  Truck,
  XCircle,
  ArrowLeft,
  ShoppingBag,
  MoreVertical
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from './firebase';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from 'firebase/auth';
import { 
  collection, 
  query, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  getDoc, 
  setDoc,
  serverTimestamp,
  where,
  orderBy
} from 'firebase/firestore';
import { Product, Order, UserProfile, OrderItem, AppSettings } from './types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Error Handling ---

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean, errorInfo: string | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorInfo: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, errorInfo: error.message };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let displayMessage = "Something went wrong.";
      try {
        const parsed = JSON.parse(this.state.errorInfo || "");
        if (parsed.error.includes("permission-denied")) {
          displayMessage = "You don't have permission to perform this action or view this data.";
        }
      } catch (e) {
        // Not a JSON error
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-xl text-center">
            <XCircle className="w-16 h-16 text-red-500 mx-auto mb-6" />
            <h1 className="text-2xl font-black text-indigo-950 mb-4">Oops!</h1>
            <p className="text-gray-600 mb-8">{displayMessage}</p>
            <button 
              onClick={() => window.location.href = '/'}
              className="px-8 py-3 bg-indigo-600 text-white font-bold rounded-full hover:bg-indigo-700 transition-all"
            >
              Back to Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// --- Components ---

const Navbar = ({ cartCount, user, searchQuery, setSearchQuery, settings }: { 
  cartCount: number, 
  user: UserProfile | null,
  searchQuery: string,
  setSearchQuery: (q: string) => void,
  settings: AppSettings
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  const categories = [
    { name: 'Mobile Covers', icon: Smartphone, path: '/category/mobile-covers' },
    { name: 'Earbuds', icon: Headphones, path: '/category/earbuds' },
    { name: 'Headphones', icon: Headphones, path: '/category/headphones' },
    { name: 'Chargers', icon: Zap, path: '/category/chargers' },
    { name: 'Cables', icon: Cable, path: '/category/cables' },
    { name: 'Power Banks', icon: Battery, path: '/category/power-banks' },
  ];

  const pages = [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/category/all' },
    { name: 'Contact', path: '/contact' },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center">
              {settings.logoUrl ? (
                <img src={settings.logoUrl} alt="Logo" className="w-6 h-6 object-contain invert" />
              ) : (
                <Zap className="text-white w-6 h-6" />
              )}
            </div>
            <span className="text-xl font-black tracking-tighter text-indigo-950 uppercase">{settings.websiteName}</span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center space-x-2">
            {pages.map((page) => (
              <Link 
                key={page.name} 
                to={page.path} 
                className={cn(
                  "px-4 py-2 text-sm font-bold rounded-full transition-all duration-300 border-2",
                  location.pathname === page.path 
                    ? "bg-indigo-600 text-white border-indigo-600" 
                    : "text-gray-600 border-transparent hover:border-indigo-600 hover:bg-gray-50"
                )}
              >
                {page.name}
              </Link>
            ))}
            <div className="h-6 w-px bg-gray-200 mx-4" />
            {categories.slice(0, 3).map((cat) => (
              <Link 
                key={cat.name} 
                to={cat.path} 
                className="px-4 py-2 text-sm font-bold text-gray-600 hover:text-indigo-600 hover:bg-gray-50 rounded-full transition-all border-2 border-transparent hover:border-indigo-600"
              >
                {cat.name}
              </Link>
            ))}
          </div>

          <div className="flex items-center space-x-2">
            <div className="relative flex items-center">
              <AnimatePresence>
                {isSearchOpen && (
                  <motion.div
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 240, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <input 
                      type="text"
                      placeholder="Search products..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        if (location.pathname !== '/category/all') navigate('/category/all');
                      }}
                      className="w-full px-4 py-2 text-sm border-2 border-indigo-600 rounded-full focus:outline-none"
                      autoFocus
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              <button 
                onClick={() => setIsSearchOpen(!isSearchOpen)}
                className="p-3 text-gray-600 hover:text-indigo-600 hover:bg-gray-50 rounded-full transition-all"
              >
                {isSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
              </button>
            </div>
            <Link to="/cart" className="p-3 text-gray-600 hover:text-indigo-600 hover:bg-gray-50 rounded-full transition-all relative">
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-2 right-2 bg-indigo-600 text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                  {cartCount}
                </span>
              )}
            </Link>
            {user ? (
              <div className="relative group">
                <button className="p-3 text-gray-600 hover:text-indigo-600 hover:bg-gray-50 rounded-full transition-all">
                  <User className="w-5 h-5" />
                </button>
                <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-100 rounded-2xl shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 py-3 z-50">
                  <div className="px-5 py-3 border-b border-gray-50 mb-2">
                    <p className="text-sm font-black text-indigo-950 truncate">{user.displayName || 'User'}</p>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  </div>
                  <Link to="/account" className="block px-5 py-2 text-sm font-bold text-gray-600 hover:bg-gray-50 hover:text-indigo-600">My Orders</Link>
                  {user.role === 'admin' && (
                    <Link to="/admin" className="block px-5 py-2 text-sm font-bold text-gray-600 hover:bg-gray-50 hover:text-indigo-600">Admin Panel</Link>
                  )}
                  <button 
                    onClick={handleLogout}
                    className="w-full text-left px-5 py-2 text-sm font-bold text-red-600 hover:bg-red-50 flex items-center"
                  >
                    <LogOut className="w-4 h-4 mr-2" /> Logout
                  </button>
                </div>
              </div>
            ) : (
              <Link to="/login" className="px-6 py-2 text-sm font-bold text-indigo-950 border-2 border-indigo-950 rounded-full hover:bg-indigo-950 hover:text-white transition-all">Login</Link>
            )}
            <button 
              className="md:hidden p-3 text-gray-600 hover:text-indigo-600 hover:bg-gray-50 rounded-full transition-all"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <MoreVertical className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {isMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMenuOpen(false)}
              className="fixed inset-0 bg-indigo-950/40 backdrop-blur-sm z-[60] md:hidden"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 w-[80%] max-w-xs bg-white z-[70] md:hidden shadow-2xl flex flex-col"
            >
              <div className="p-6 flex justify-between items-center border-b border-gray-100">
                <span className="text-xl font-black tracking-tighter">MENU</span>
                <button onClick={() => setIsMenuOpen(false)} className="p-2 hover:bg-gray-50 rounded-full">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                <div>
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-4">Pages</h3>
                  <div className="space-y-2">
                    {pages.map((page) => (
                      <Link 
                        key={page.name} 
                        to={page.path} 
                        className={cn(
                          "flex items-center px-4 py-3 text-lg font-bold rounded-2xl transition-all",
                          location.pathname === page.path ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-50"
                        )}
                        onClick={() => setIsMenuOpen(false)}
                      >
                        {page.name}
                      </Link>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-4">Categories</h3>
                  <div className="space-y-2">
                    {categories.map((cat) => (
                      <Link 
                        key={cat.name} 
                        to={cat.path} 
                        className="flex items-center px-4 py-3 text-lg font-bold text-gray-600 hover:text-indigo-600 hover:bg-gray-50 rounded-2xl transition-all"
                        onClick={() => setIsMenuOpen(false)}
                      >
                        <cat.icon className="w-5 h-5 mr-4" />
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
              <div className="p-6 border-t border-gray-100">
                {user ? (
                  <button 
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center px-6 py-4 bg-red-50 text-red-600 font-bold rounded-2xl hover:bg-red-100 transition-all"
                  >
                    <LogOut className="w-5 h-5 mr-2" /> Logout
                  </button>
                ) : (
                  <Link 
                    to="/login" 
                    className="block w-full text-center px-6 py-4 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 transition-all"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Login / Register
                  </Link>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </nav>
  );
};

const Footer = ({ settings }: { settings: AppSettings }) => (
  <footer className="bg-indigo-950 text-white py-12">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="col-span-1 md:col-span-2">
          <div className="flex items-center space-x-2 mb-4">
            <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center">
              {settings.logoUrl ? (
                <img src={settings.logoUrl} alt="Logo" className="w-5 h-5 object-contain invert" />
              ) : (
                <Zap className="text-white w-5 h-5" />
              )}
            </div>
            <span className="text-xl font-bold tracking-tighter uppercase">{settings.websiteName}</span>
          </div>
          <p className="text-gray-400 max-w-sm">
            Your one-stop destination for premium electronic accessories. We bring you the latest in tech style and protection.
          </p>
          <div className="mt-6 space-y-2 text-sm text-gray-400">
            <p>{settings.contactAddress}</p>
            <p>{settings.contactPhone}</p>
            <p>{settings.contactEmail}</p>
          </div>
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-widest mb-4">Shop</h4>
          <ul className="space-y-2 text-gray-400 text-sm">
            <li><Link to="/category/mobile-covers" className="hover:text-indigo-400 transition-colors">Mobile Covers</Link></li>
            <li><Link to="/category/earbuds" className="hover:text-indigo-400 transition-colors">Earbuds</Link></li>
            <li><Link to="/category/headphones" className="hover:text-indigo-400 transition-colors">Headphones</Link></li>
            <li><Link to="/category/chargers" className="hover:text-indigo-400 transition-colors">Chargers</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-widest mb-4">Support</h4>
          <ul className="space-y-2 text-gray-400 text-sm">
            <li><Link to="/contact" className="hover:text-indigo-400 transition-colors">Contact Us</Link></li>
            <li><Link to="/shipping" className="hover:text-indigo-400 transition-colors">Shipping Info</Link></li>
            <li><Link to="/returns" className="hover:text-indigo-400 transition-colors">Returns & Exchanges</Link></li>
            <li><Link to="/faq" className="hover:text-indigo-400 transition-colors">FAQ</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-indigo-900 mt-12 pt-8 text-center text-gray-500 text-xs">
        © {new Date().getFullYear()} {settings.websiteName}. All rights reserved.
      </div>
    </div>
  </footer>
);

// --- Pages ---

const CategoryCarousel = ({ title, products, path, settings }: { title: string, products: Product[], path: string, settings: AppSettings }) => {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex justify-between items-end mb-8">
        <div>
          <h2 className="text-3xl font-black text-indigo-950">{title}</h2>
          <p className="text-gray-500">Explore our latest {title.toLowerCase()}.</p>
        </div>
        <Link to={path} className="text-sm font-black text-indigo-950 flex items-center hover:underline">
          View All <ChevronRight className="ml-1 w-4 h-4" />
        </Link>
      </div>
      
      {/* Horizontal Scroll Container */}
      <div className="relative group">
        <div className="flex overflow-x-auto pb-8 gap-2 sm:gap-4 no-scrollbar snap-x snap-mandatory scroll-smooth">
          {products.map((product) => (
            <div 
              key={product.id} 
              className="flex-none w-[31%] sm:w-[30%] lg:w-[23%] snap-start"
            >
              <ProductCard product={product} settings={settings} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const Home = ({ products, settings }: { products: Product[], settings: AppSettings }) => {
  const categories = [
    { name: 'Mobile Covers', icon: Smartphone, color: 'bg-blue-50 text-blue-600', path: '/category/mobile-covers' },
    { name: 'Earbuds', icon: Headphones, color: 'bg-purple-50 text-purple-600', path: '/category/earbuds' },
    { name: 'Headphones', icon: Headphones, color: 'bg-orange-50 text-orange-600', path: '/category/headphones' },
    { name: 'Chargers', icon: Zap, color: 'bg-yellow-50 text-yellow-600', path: '/category/chargers' },
    { name: 'Cables', icon: Cable, color: 'bg-green-50 text-green-600', path: '/category/cables' },
    { name: 'Power Banks', icon: Battery, color: 'bg-red-50 text-red-600', path: '/category/power-banks' },
  ];

  const getProductsByCategory = (catName: string) => {
    return products.filter(p => p.category === catName);
  };

  return (
    <div className="space-y-24 pb-24 bg-white">
      {/* Hero Section */}
      <section className="relative h-[700px] bg-indigo-950 overflow-hidden flex items-center">
        <div className="absolute inset-0">
          <img 
            src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=2070" 
            alt="Hero" 
            className="w-full h-full object-cover opacity-60 scale-105"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-950 via-indigo-950/40 to-transparent" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-white">
          <motion.div 
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="max-w-2xl"
          >
            <span className="inline-block px-4 py-1 bg-indigo-600 text-white text-xs font-black uppercase tracking-widest rounded-full mb-6">
              New Collection 2026
            </span>
            <h1 className="text-6xl md:text-8xl font-black tracking-tighter mb-8 leading-[0.9]">
              UPGRADE YOUR <span className="text-indigo-600">TECH.</span>
            </h1>
            <p className="text-xl text-gray-300 mb-10 font-medium leading-relaxed">
              Premium electronic accessories designed for performance and style. Experience the next level of device protection and audio quality.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link 
                to="/category/all" 
                className="inline-flex items-center px-10 py-5 bg-white text-indigo-950 font-black rounded-full hover:bg-indigo-600 hover:text-white transition-all transform hover:scale-105 active:scale-95 shadow-2xl"
              >
                Shop Collection <ChevronRight className="ml-2 w-5 h-5" />
              </Link>
              <Link 
                to="/category/earbuds" 
                className="inline-flex items-center px-10 py-5 bg-transparent border-2 border-white/30 text-white font-black rounded-full hover:bg-white/10 transition-all backdrop-blur-sm"
              >
                Explore Audio
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Categories Grid - Enhanced */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-black text-indigo-950 mb-4 tracking-tight">Shop by Category</h2>
          <p className="text-gray-500 max-w-lg mx-auto">Discover our wide range of premium accessories tailored for your lifestyle.</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
          {categories.map((cat, idx) => (
            <motion.div
              key={cat.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
            >
              <Link 
                to={cat.path}
                className="group flex flex-col items-center p-8 bg-white border-2 border-gray-50 rounded-[2.5rem] hover:shadow-2xl hover:border-indigo-600 transition-all duration-500 text-center relative overflow-hidden"
              >
                <div className={cn("w-20 h-20 rounded-full flex items-center justify-center mb-6 transition-all duration-500 group-hover:scale-110 group-hover:rotate-6", cat.color)}>
                  <cat.icon className="w-10 h-10" />
                </div>
                <span className="font-black text-sm text-indigo-950 uppercase tracking-tight">{cat.name}</span>
                <div className="absolute bottom-0 left-0 w-full h-1 bg-indigo-600 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500" />
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Dynamic Category Carousels */}
      {categories.map((cat) => {
        const catProducts = getProductsByCategory(cat.name);
        if (catProducts.length === 0) return null;
        return (
          <CategoryCarousel 
            key={cat.name}
            title={cat.name}
            products={catProducts}
            path={cat.path}
            settings={settings}
          />
        );
      })}

      {/* Featured Products - Static Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-end mb-12">
          <div>
            <h2 className="text-4xl font-black text-indigo-950 tracking-tight">Best Sellers</h2>
            <p className="text-gray-500">The most loved items by our community.</p>
          </div>
          <Link to="/category/all" className="px-6 py-2 bg-gray-100 text-indigo-950 text-sm font-black rounded-full hover:bg-indigo-600 hover:text-white transition-all">
            View All
          </Link>
        </div>
        <div className="flex overflow-x-auto pb-8 gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-8 no-scrollbar snap-x snap-mandatory scroll-smooth">
          {products.slice(0, 4).map((product) => (
            <div key={product.id} className="flex-none w-[31%] sm:w-auto snap-start">
              <ProductCard product={product} settings={settings} />
            </div>
          ))}
        </div>
      </section>

      {/* Promo Section - Enhanced */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-indigo-950 rounded-[3rem] p-10 md:p-20 flex flex-col md:flex-row items-center justify-between overflow-hidden relative border-8 border-indigo-600">
          <div className="z-10 text-white max-w-xl">
            <span className="inline-block px-4 py-1 bg-white text-indigo-950 text-[10px] font-black uppercase tracking-widest rounded-full mb-8">
              Newsletter
            </span>
            <h2 className="text-5xl md:text-7xl font-black mb-8 leading-none tracking-tighter">JOIN THE <span className="text-indigo-600">ADDA.</span></h2>
            <p className="text-xl mb-10 text-gray-400 font-medium leading-relaxed">
              Subscribe to get exclusive early access to new drops, special offers, and 10% off your first order.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <input 
                type="email" 
                placeholder="Enter your email" 
                className="flex-1 px-8 py-5 rounded-full bg-white/10 text-white border-2 border-white/20 focus:border-indigo-600 focus:outline-none transition-all backdrop-blur-md"
              />
              <button className="px-10 py-5 bg-indigo-600 text-white font-black rounded-full hover:bg-white hover:text-indigo-950 transition-all transform hover:scale-105">
                Subscribe
              </button>
            </div>
          </div>
          <div className="mt-12 md:mt-0 relative hidden lg:block">
            <motion.div
              animate={{ 
                rotate: [0, 5, 0],
                y: [0, -10, 0]
              }}
              transition={{ 
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
              <img 
                src="https://images.unsplash.com/photo-1600086882484-c97219908ee3?auto=format&fit=crop&q=80&w=1000" 
                alt="Promo" 
                className="w-[400px] h-[400px] object-cover rounded-[3rem] shadow-2xl border-4 border-white/20"
                referrerPolicy="no-referrer"
              />
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
};

const ProductCard = ({ product, settings }: { product: Product, settings: AppSettings }) => {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="group bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-2xl transition-all"
    >
      <Link to={`/product/${product.id}`} className="block relative aspect-square overflow-hidden bg-gray-50">
        <img 
          src={product.image} 
          alt={product.name} 
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          referrerPolicy="no-referrer"
        />
        <div className="absolute top-4 left-4">
          <span className="bg-white/90 backdrop-blur-sm text-indigo-950 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full shadow-sm">
            {product.category}
          </span>
        </div>
      </Link>
      <div className="p-2 sm:p-6">
        <Link to={`/product/${product.id}`}>
          <h3 className="font-bold text-[10px] sm:text-lg text-indigo-950 mb-1 group-hover:text-indigo-600 transition-colors line-clamp-1">{product.name}</h3>
        </Link>
        <p className="hidden sm:block text-gray-500 text-sm mb-4 line-clamp-2">{product.description}</p>
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-xl font-black text-indigo-950">{settings.currencySymbol}{product.price.toFixed(2)}</span>
          <button 
            onClick={(e) => {
              e.preventDefault();
              // Add to cart logic will be handled globally
              window.dispatchEvent(new CustomEvent('add-to-cart', { detail: product }));
            }}
            className="p-1.5 sm:p-3 bg-indigo-950 text-white rounded-lg hover:bg-indigo-600 hover:text-white transition-all transform active:scale-95"
          >
            <Plus className="w-3 h-3 sm:w-5 h-5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const ProductList = ({ products, category, searchQuery, settings }: { products: Product[], category: string, searchQuery: string, settings: AppSettings }) => {
  const filteredProducts = products.filter(p => {
    const matchesCategory = category === 'all' || p.category.toLowerCase().replace(' ', '-') === category;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         p.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-screen">
      <div className="mb-12">
        <h1 className="text-4xl font-black text-indigo-950 capitalize mb-2">
          {category.replace('-', ' ')}
        </h1>
        <p className="text-gray-500">Showing {filteredProducts.length} products</p>
      </div>
      
      {filteredProducts.length > 0 ? (
        <div className="flex overflow-x-auto pb-8 gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-8 no-scrollbar snap-x snap-mandatory scroll-smooth">
          {filteredProducts.map((product) => (
            <div key={product.id} className="flex-none w-[31%] sm:w-auto snap-start">
              <ProductCard product={product} settings={settings} />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-6">
            <Search className="w-10 h-10 text-gray-400" />
          </div>
          <h2 className="text-2xl font-bold text-indigo-950 mb-2">No products found</h2>
          <p className="text-gray-500 mb-8">We couldn't find any products matching your criteria.</p>
          <Link to="/" className="px-8 py-3 bg-indigo-950 text-white font-bold rounded-full">
            Back to Home
          </Link>
        </div>
      )}
    </div>
  );
};

const Cart = ({ cart, updateQuantity, removeFromCart, settings }: { 
  cart: OrderItem[], 
  updateQuantity: (id: string, q: number) => void,
  removeFromCart: (id: string) => void,
  settings: AppSettings
}) => {
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (cart.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
        <div className="w-24 h-24 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-8">
          <ShoppingBag className="w-12 h-12 text-indigo-600" />
        </div>
        <h1 className="text-3xl font-black text-indigo-950 mb-4">Your cart is empty</h1>
        <p className="text-gray-500 mb-8 max-w-md mx-auto">
          Looks like you haven't added anything to your cart yet. Explore our collection and find something you love.
        </p>
        <Link to="/" className="inline-flex items-center px-8 py-4 bg-indigo-950 text-white font-bold rounded-full hover:bg-indigo-600 transition-all">
          Start Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-black text-indigo-950 mb-12">Shopping Cart</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2 space-y-6">
          {cart.map((item) => (
            <div key={item.productId} className="flex items-center p-6 bg-white border border-gray-100 rounded-2xl shadow-sm">
              <div className="w-24 h-24 rounded-xl overflow-hidden bg-gray-50 flex-shrink-0">
                <img src={item.image} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
              <div className="ml-6 flex-1">
                <h3 className="font-bold text-lg text-indigo-950">{item.name}</h3>
                <p className="text-gray-500 text-sm mb-4">{settings.currencySymbol}{item.price.toFixed(2)}</p>
                <div className="flex items-center space-x-4">
                  <div className="flex items-center border border-gray-200 rounded-full px-3 py-1">
                    <button onClick={() => updateQuantity(item.productId, item.quantity - 1)} className="p-1 hover:text-indigo-600"><X className="w-3 h-3" /></button>
                    <span className="w-8 text-center font-bold text-sm">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.productId, item.quantity + 1)} className="p-1 hover:text-indigo-600"><Plus className="w-3 h-3" /></button>
                  </div>
                  <button onClick={() => removeFromCart(item.productId)} className="text-red-500 hover:text-red-700 transition-colors">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="text-right ml-4">
                <p className="font-black text-lg text-indigo-950">{settings.currencySymbol}{(item.price * item.quantity).toFixed(2)}</p>
              </div>
            </div>
          ))}
        </div>
        
        <div className="lg:col-span-1">
          <div className="bg-gray-50 rounded-3xl p-8 sticky top-24">
            <h2 className="text-2xl font-black text-indigo-950 mb-6">Order Summary</h2>
            <div className="space-y-4 mb-8">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="font-bold text-indigo-950">{settings.currencySymbol}{total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span className="text-green-600 font-bold">FREE</span>
              </div>
              <div className="border-t border-gray-200 pt-4 flex justify-between text-xl font-black text-indigo-950">
                <span>Total</span>
                <span>{settings.currencySymbol}{total.toFixed(2)}</span>
              </div>
            </div>
            <Link to="/checkout" className="block w-full bg-indigo-950 text-white text-center font-bold py-4 rounded-full hover:bg-indigo-600 transition-all">
              Proceed to Checkout
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

const Checkout = ({ cart, user, onOrderComplete, settings }: { 
  cart: OrderItem[], 
  user: UserProfile | null,
  onOrderComplete: (order: Order) => void,
  settings: AppSettings
}) => {
  const [formData, setFormData] = useState({
    fullName: '',
    address: '',
    city: '',
    zipCode: '',
    phone: ''
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const navigate = useNavigate();
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    
    setIsProcessing(true);
    try {
      const orderData = {
        userId: user.id,
        items: cart,
        total,
        status: 'pending',
        shippingAddress: formData,
        createdAt: new Date().toISOString()
      };
      
      const docRef = await addDoc(collection(db, 'orders'), orderData);
      onOrderComplete({ id: docRef.id, ...orderData } as Order);
      navigate('/account');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'orders');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
        <div>
          <h1 className="text-4xl font-black text-indigo-950 mb-8">Shipping Details</h1>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Full Name</label>
              <input 
                required
                type="text" 
                className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0 transition-all"
                value={formData.fullName}
                onChange={(e) => setFormData({...formData, fullName: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Address</label>
              <input 
                required
                type="text" 
                className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0 transition-all"
                value={formData.address}
                onChange={(e) => setFormData({...formData, address: e.target.value})}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">City</label>
                <input 
                  required
                  type="text" 
                  className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0 transition-all"
                  value={formData.city}
                  onChange={(e) => setFormData({...formData, city: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Zip Code</label>
                <input 
                  required
                  type="text" 
                  className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0 transition-all"
                  value={formData.zipCode}
                  onChange={(e) => setFormData({...formData, zipCode: e.target.value})}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Phone Number</label>
              <input 
                required
                type="tel" 
                className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0 transition-all"
                value={formData.phone}
                onChange={(e) => setFormData({...formData, phone: e.target.value})}
              />
            </div>
            
            <div className="pt-8">
              <h2 className="text-2xl font-black text-indigo-950 mb-6">Payment Method</h2>
              <div className="p-6 border-2 border-indigo-950 rounded-2xl flex items-center justify-between">
                <div className="flex items-center">
                  <div className="w-6 h-6 border-4 border-indigo-950 rounded-full mr-4" />
                  <span className="font-bold text-indigo-950">Cash on Delivery</span>
                </div>
                <Truck className="w-6 h-6 text-gray-400" />
              </div>
            </div>
            
            <button 
              disabled={isProcessing}
              type="submit" 
              className="w-full bg-indigo-950 text-white font-bold py-5 rounded-full hover:bg-indigo-600 transition-all disabled:opacity-50"
            >
              {isProcessing ? 'Processing...' : `Confirm Order - ${settings.currencySymbol}${total.toFixed(2)}`}
            </button>
          </form>
        </div>
        
        <div className="bg-gray-50 rounded-3xl p-8 h-fit">
          <h2 className="text-2xl font-black text-indigo-950 mb-8">Order Summary</h2>
          <div className="space-y-6 mb-8">
            {cart.map((item) => (
              <div key={item.productId} className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-white mr-4 border border-gray-100">
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-indigo-950">{item.name}</p>
                    <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                  </div>
                </div>
                <span className="font-bold text-sm text-indigo-950">{settings.currencySymbol}{(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-200 pt-6 space-y-4">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span className="font-bold text-indigo-950">{settings.currencySymbol}{total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Shipping</span>
              <span className="text-green-600 font-bold">FREE</span>
            </div>
            <div className="border-t border-gray-200 pt-4 flex justify-between text-2xl font-black text-indigo-950">
              <span>Total</span>
              <span>{settings.currencySymbol}{total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminPanel = ({ products, orders, settings }: { products: Product[], orders: Order[], settings: AppSettings }) => {
  const [activeTab, setActiveTab] = useState<'products' | 'orders' | 'settings'>('products');
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [tempSettings, setTempSettings] = useState<AppSettings>(settings);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [newProduct, setNewProduct] = useState<Partial<Product>>({
    name: '',
    description: '',
    price: 0,
    category: 'Mobile Covers',
    image: '',
    stock: 10
  });

  useEffect(() => {
    setTempSettings(settings);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      await setDoc(doc(db, 'settings', 'general'), tempSettings);
      alert('Settings saved successfully!');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'settings/general');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'products'), newProduct);
      setIsAddingProduct(false);
      setNewProduct({ name: '', description: '', price: 0, category: 'Mobile Covers', image: '', stock: 10 });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'products');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this product?")) {
      try {
        await deleteDoc(doc(db, 'products', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
      }
    }
  };

  const updateOrderStatus = async (orderId: string, status: Order['status']) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-screen">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-12 gap-4">
        <div>
          <h1 className="text-4xl font-black text-indigo-950 mb-2">Admin Dashboard</h1>
          <p className="text-gray-500">Manage your store inventory, customer orders, and website settings.</p>
        </div>
        <div className="flex bg-gray-100 p-1 rounded-2xl">
          <button 
            onClick={() => setActiveTab('products')}
            className={cn("px-6 py-2 rounded-xl font-bold text-sm transition-all", activeTab === 'products' ? "bg-white text-indigo-950 shadow-sm" : "text-gray-500 hover:text-indigo-950")}
          >
            Products
          </button>
          <button 
            onClick={() => setActiveTab('orders')}
            className={cn("px-6 py-2 rounded-xl font-bold text-sm transition-all", activeTab === 'orders' ? "bg-white text-indigo-950 shadow-sm" : "text-gray-500 hover:text-indigo-950")}
          >
            Orders
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={cn("px-6 py-2 rounded-xl font-bold text-sm transition-all", activeTab === 'settings' ? "bg-white text-indigo-950 shadow-sm" : "text-gray-500 hover:text-indigo-950")}
          >
            Settings
          </button>
        </div>
      </div>

      {activeTab === 'products' && (
        <div className="space-y-8">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-black text-indigo-950">Inventory ({products.length})</h2>
            <button 
              onClick={() => setIsAddingProduct(true)}
              className="flex items-center px-6 py-3 bg-indigo-950 text-white font-bold rounded-full hover:bg-indigo-600 transition-all"
            >
              <Plus className="w-5 h-5 mr-2" /> Add Product
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => (
              <div key={product.id} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center">
                <img src={product.image} alt={product.name} className="w-20 h-20 rounded-2xl object-cover mr-6" referrerPolicy="no-referrer" />
                <div className="flex-1">
                  <h3 className="font-bold text-indigo-950 truncate">{product.name}</h3>
                  <p className="text-sm text-gray-500 mb-2">{settings.currencySymbol}{product.price}</p>
                  <div className="flex space-x-2">
                    <button className="p-2 text-gray-400 hover:text-indigo-600 transition-colors"><Edit className="w-4 h-4" /></button>
                    <button onClick={() => handleDeleteProduct(product.id)} className="p-2 text-gray-400 hover:text-red-600 transition-colors"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-8">
          <h2 className="text-2xl font-black text-indigo-950">Customer Orders ({orders.length})</h2>
          <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm">
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-gray-400">Order ID</th>
                  <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-gray-400">Customer</th>
                  <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-gray-400">Total</th>
                  <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-gray-400">Status</th>
                  <th className="px-6 py-4 text-xs font-black uppercase tracking-widest text-gray-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 text-sm font-bold text-indigo-950 font-mono">#{order.id.slice(-6)}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{order.shippingAddress.fullName}</td>
                    <td className="px-6 py-4 text-sm font-black text-indigo-950">{settings.currencySymbol}{order.total.toFixed(2)}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                        order.status === 'pending' && "bg-yellow-50 text-yellow-600",
                        order.status === 'shipped' && "bg-blue-50 text-blue-600",
                        order.status === 'delivered' && "bg-green-50 text-green-600",
                        order.status === 'cancelled' && "bg-red-50 text-red-600"
                      )}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <select 
                        value={order.status}
                        onChange={(e) => updateOrderStatus(order.id, e.target.value as any)}
                        className="text-xs font-bold border-gray-200 rounded-lg focus:ring-0 focus:border-indigo-600"
                      >
                        <option value="pending">Pending</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-8">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-black text-indigo-950">Website Settings</h2>
            <button 
              onClick={handleSaveSettings}
              disabled={isSavingSettings}
              className="flex items-center px-8 py-3 bg-indigo-600 text-white font-bold rounded-full hover:bg-indigo-700 transition-all disabled:opacity-50"
            >
              {isSavingSettings ? 'Saving...' : 'Save Changes'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* General Branding */}
            <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm space-y-6">
              <h3 className="text-lg font-bold text-indigo-950 flex items-center">
                <Settings className="w-5 h-5 mr-2" /> General Branding
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Website Name</label>
                  <input 
                    type="text" 
                    value={tempSettings.websiteName}
                    onChange={(e) => setTempSettings({...tempSettings, websiteName: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Logo URL</label>
                  <input 
                    type="text" 
                    value={tempSettings.logoUrl}
                    onChange={(e) => setTempSettings({...tempSettings, logoUrl: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Currency Symbol</label>
                  <input 
                    type="text" 
                    value={tempSettings.currencySymbol}
                    onChange={(e) => setTempSettings({...tempSettings, currencySymbol: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0"
                  />
                </div>
              </div>
            </div>

            {/* Contact Details */}
            <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm space-y-6">
              <h3 className="text-lg font-bold text-indigo-950 flex items-center">
                <User className="w-5 h-5 mr-2" /> Contact Details
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Contact Email</label>
                  <input 
                    type="email" 
                    value={tempSettings.contactEmail}
                    onChange={(e) => setTempSettings({...tempSettings, contactEmail: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Contact Phone</label>
                  <input 
                    type="text" 
                    value={tempSettings.contactPhone}
                    onChange={(e) => setTempSettings({...tempSettings, contactPhone: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Contact Address</label>
                  <textarea 
                    value={tempSettings.contactAddress}
                    onChange={(e) => setTempSettings({...tempSettings, contactAddress: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0 h-24"
                  />
                </div>
              </div>
            </div>

            {/* Policies */}
            <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm space-y-6 lg:col-span-2">
              <h3 className="text-lg font-bold text-indigo-950 flex items-center">
                <Package className="w-5 h-5 mr-2" /> Policies & Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Shipping Info</label>
                  <textarea 
                    value={tempSettings.shippingInfo}
                    onChange={(e) => setTempSettings({...tempSettings, shippingInfo: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0 h-48"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Support Info</label>
                  <textarea 
                    value={tempSettings.supportInfo}
                    onChange={(e) => setTempSettings({...tempSettings, supportInfo: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0 h-48"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Return Policy</label>
                  <textarea 
                    value={tempSettings.returnPolicy}
                    onChange={(e) => setTempSettings({...tempSettings, returnPolicy: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border-gray-200 focus:border-indigo-600 focus:ring-0 h-48"
                  />
                </div>
              </div>
            </div>

            {/* FAQ Management */}
            <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm space-y-6 lg:col-span-2">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-indigo-950 flex items-center">
                  <Edit className="w-5 h-5 mr-2" /> FAQ Management
                </h3>
                <button 
                  onClick={() => setTempSettings({...tempSettings, faqs: [...tempSettings.faqs, { question: '', answer: '' }]})}
                  className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                {tempSettings.faqs.map((faq, idx) => (
                  <div key={idx} className="p-6 bg-gray-50 rounded-2xl relative group">
                    <button 
                      onClick={() => {
                        const newFaqs = [...tempSettings.faqs];
                        newFaqs.splice(idx, 1);
                        setTempSettings({...tempSettings, faqs: newFaqs});
                      }}
                      className="absolute top-4 right-4 p-2 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Question</label>
                        <input 
                          type="text" 
                          value={faq.question}
                          onChange={(e) => {
                            const newFaqs = [...tempSettings.faqs];
                            newFaqs[idx].question = e.target.value;
                            setTempSettings({...tempSettings, faqs: newFaqs});
                          }}
                          className="w-full px-4 py-2 rounded-lg border-gray-200 focus:border-indigo-600 focus:ring-0"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Answer</label>
                        <textarea 
                          value={faq.answer}
                          onChange={(e) => {
                            const newFaqs = [...tempSettings.faqs];
                            newFaqs[idx].answer = e.target.value;
                            setTempSettings({...tempSettings, faqs: newFaqs});
                          }}
                          className="w-full px-4 py-2 rounded-lg border-gray-200 focus:border-indigo-600 focus:ring-0 h-20"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      <AnimatePresence>
        {isAddingProduct && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-indigo-950/60 backdrop-blur-sm"
              onClick={() => setIsAddingProduct(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-2xl rounded-3xl p-8 shadow-2xl overflow-y-auto max-h-[90vh]"
            >
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-black text-indigo-950">Add New Product</h2>
                <button onClick={() => setIsAddingProduct(false)} className="p-2 hover:bg-gray-100 rounded-full"><X /></button>
              </div>
              <form onSubmit={handleAddProduct} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Product Name</label>
                    <input required type="text" className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0" value={newProduct.name} onChange={(e) => setNewProduct({...newProduct, name: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Category</label>
                    <select className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0" value={newProduct.category} onChange={(e) => setNewProduct({...newProduct, category: e.target.value})}>
                      <option>Mobile Covers</option>
                      <option>Earbuds</option>
                      <option>Headphones</option>
                      <option>Chargers</option>
                      <option>Cables</option>
                      <option>Power Banks</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Description</label>
                  <textarea required rows={3} className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0" value={newProduct.description} onChange={(e) => setNewProduct({...newProduct, description: e.target.value})} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Price ({settings.currencySymbol})</label>
                    <input required type="number" step="0.01" className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0" value={newProduct.price} onChange={(e) => setNewProduct({...newProduct, price: parseFloat(e.target.value)})} />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Stock</label>
                    <input required type="number" className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0" value={newProduct.stock} onChange={(e) => setNewProduct({...newProduct, stock: parseInt(e.target.value)})} />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Image URL</label>
                    <input required type="url" className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:border-indigo-600 focus:ring-0" value={newProduct.image} onChange={(e) => setNewProduct({...newProduct, image: e.target.value})} />
                  </div>
                </div>
                <button type="submit" className="w-full bg-indigo-950 text-white font-bold py-5 rounded-full hover:bg-indigo-600 transition-all">
                  Create Product
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Login = ({ settings }: { settings: AppSettings }) => {
  const navigate = useNavigate();
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    gender: '',
    phone: ''
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    setError(null);
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        await setDoc(doc(db, 'users', user.uid), {
          email: user.email,
          role: 'user',
          displayName: user.displayName
        });
      }
      navigate('/');
    } catch (err: any) {
      if (err.code === 'auth/cancelled-popup-request') return;
      console.error("Google Login failed:", err);
      setError(err.code === 'auth/unauthorized-domain' 
        ? "This domain is not authorized in Firebase. Please add this URL to 'Authorized domains' in your Firebase Console."
        : "Login failed. Please try again.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isSignUp) {
        // Sign Up Logic
        if (formData.password !== formData.confirmPassword) {
          throw new Error("Passwords do not match");
        }
        if (!formData.firstName || !formData.lastName || !formData.gender || !formData.phone) {
          throw new Error("Please fill in all fields");
        }

        const result = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
        const user = result.user;

        await setDoc(doc(db, 'users', user.uid), {
          email: formData.email,
          role: 'user',
          firstName: formData.firstName,
          lastName: formData.lastName,
          gender: formData.gender,
          phone: formData.phone,
          displayName: `${formData.firstName} ${formData.lastName}`
        });
      } else {
        // Login Logic
        await signInWithEmailAndPassword(auth, formData.email, formData.password);
      }
      navigate('/');
    } catch (err: any) {
      console.error("Auth failed:", err);
      setError(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-indigo-50 px-4 py-12">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-3xl p-8 md:p-12 shadow-xl"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <Zap className="text-white w-10 h-10" />
          </div>
          <h1 className="text-3xl font-black text-indigo-950 mb-2">
            {isSignUp ? 'Create Account' : 'Welcome Back!'}
          </h1>
          <p className="text-gray-500">
            {isSignUp ? `Join ${settings.websiteName} today` : 'Sign in to manage your orders'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 text-red-600 text-sm font-bold rounded-2xl border border-red-100 flex items-start">
            <XCircle className="w-5 h-5 mr-2 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-1 ml-1">First Name</label>
                <input
                  type="text"
                  name="firstName"
                  required
                  value={formData.firstName}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 rounded-xl border border-gray-100 focus:border-indigo-600 focus:ring-0 transition-all outline-none"
                  placeholder="John"
                />
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-1 ml-1">Last Name</label>
                <input
                  type="text"
                  name="lastName"
                  required
                  value={formData.lastName}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 rounded-xl border border-gray-100 focus:border-indigo-600 focus:ring-0 transition-all outline-none"
                  placeholder="Doe"
                />
              </div>
            </div>
          )}

          {isSignUp && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-1 ml-1">Gender</label>
                <select
                  name="gender"
                  required
                  value={formData.gender}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 rounded-xl border border-gray-100 focus:border-indigo-600 focus:ring-0 transition-all outline-none bg-white"
                >
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-1 ml-1">Phone</label>
                <input
                  type="tel"
                  name="phone"
                  required
                  value={formData.phone}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 rounded-xl border border-gray-100 focus:border-indigo-600 focus:ring-0 transition-all outline-none"
                  placeholder="1234567890"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-1 ml-1">Email Address</label>
            <input
              type="email"
              name="email"
              required
              value={formData.email}
              onChange={handleInputChange}
              className="w-full px-4 py-3 rounded-xl border border-gray-100 focus:border-indigo-600 focus:ring-0 transition-all outline-none"
              placeholder="name@example.com"
            />
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-1 ml-1">Password</label>
            <input
              type="password"
              name="password"
              required
              value={formData.password}
              onChange={handleInputChange}
              className="w-full px-4 py-3 rounded-xl border border-gray-100 focus:border-indigo-600 focus:ring-0 transition-all outline-none"
              placeholder="••••••••"
            />
          </div>

          {isSignUp && (
            <div>
              <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-1 ml-1">Confirm Password</label>
              <input
                type="password"
                name="confirmPassword"
                required
                value={formData.confirmPassword}
                onChange={handleInputChange}
                className="w-full px-4 py-3 rounded-xl border border-gray-100 focus:border-indigo-600 focus:ring-0 transition-all outline-none"
                placeholder="••••••••"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 text-white py-4 rounded-full font-black uppercase tracking-widest hover:bg-indigo-700 transition-all disabled:opacity-50 mt-4"
          >
            {loading ? 'Processing...' : (isSignUp ? 'Create Account' : 'Sign In')}
          </button>
        </form>

        <div className="relative my-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-100"></div>
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-4 text-gray-400 font-bold">Or continue with</span>
          </div>
        </div>

        <button 
          onClick={handleGoogleLogin}
          type="button"
          className="w-full flex items-center justify-center space-x-3 px-8 py-4 border-2 border-gray-100 rounded-full hover:border-indigo-600 transition-all font-bold text-indigo-950 mb-8"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6" alt="Google" />
          <span>Google</span>
        </button>

        <p className="text-center text-sm text-gray-500">
          {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button 
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-indigo-600 font-black hover:underline"
          >
            {isSignUp ? 'Sign In' : 'Create One'}
          </button>
        </p>
      </motion.div>
    </div>
  );
};

const Account = ({ user, orders, settings }: { user: UserProfile | null, orders: Order[], settings: AppSettings }) => {
  const userOrders = orders.filter(o => o.userId === user?.id);

  if (!user) return <div className="min-h-screen flex items-center justify-center text-indigo-950 font-bold">Please login to view your account.</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-screen">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-12 gap-6">
        <div className="flex items-center">
          <div className="w-20 h-20 bg-indigo-600 rounded-full flex items-center justify-center text-3xl font-black text-white mr-6 overflow-hidden">
            {user.displayName?.[0] || user.email[0].toUpperCase()}
          </div>
          <div>
            <h1 className="text-4xl font-black text-indigo-950">{user.displayName || 'My Account'}</h1>
            <p className="text-gray-500">{user.email}</p>
            {user.phone && <p className="text-gray-400 text-sm mt-1">{user.phone}</p>}
          </div>
        </div>
        <div className="flex space-x-4">
          <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm text-center min-w-[120px]">
            <p className="text-xs font-black uppercase tracking-widest text-gray-400 mb-1">Orders</p>
            <p className="text-2xl font-black text-indigo-950">{userOrders.length}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm text-center min-w-[120px]">
            <p className="text-xs font-black uppercase tracking-widest text-gray-400 mb-1">Status</p>
            <p className="text-sm font-black text-green-600 uppercase">Active</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-1 space-y-8">
          <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm">
            <h2 className="text-xl font-black text-indigo-950 mb-6">Profile Details</h2>
            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Full Name</p>
                <p className="font-bold text-indigo-950">{user.firstName} {user.lastName}</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Gender</p>
                <p className="font-bold text-indigo-950 capitalize">{user.gender || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Phone Number</p>
                <p className="font-bold text-indigo-950">{user.phone || 'Not specified'}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-2xl font-black text-indigo-950 mb-8">Order History</h2>
          {userOrders.length > 0 ? (
            <div className="space-y-6">
              {userOrders.map((order) => (
                <div key={order.id} className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm">
                  <div className="p-6 border-b border-gray-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center space-x-6">
                      <div>
                        <p className="text-xs font-black uppercase tracking-widest text-gray-400">Order ID</p>
                        <p className="font-bold text-indigo-950 font-mono">#{order.id.slice(-6)}</p>
                      </div>
                      <div>
                        <p className="text-xs font-black uppercase tracking-widest text-gray-400">Placed On</p>
                        <p className="font-bold text-indigo-950">{new Date(order.createdAt).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <p className="text-xs font-black uppercase tracking-widest text-gray-400">Total</p>
                        <p className="font-bold text-indigo-950">{settings.currencySymbol}{order.total.toFixed(2)}</p>
                      </div>
                    </div>
                    <div className="flex items-center">
                      <span className={cn(
                        "px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest flex items-center",
                        order.status === 'pending' && "bg-yellow-50 text-yellow-600",
                        order.status === 'shipped' && "bg-indigo-50 text-indigo-600",
                        order.status === 'delivered' && "bg-green-50 text-green-600",
                        order.status === 'cancelled' && "bg-red-50 text-red-600"
                      )}>
                        {order.status === 'pending' && <Clock className="w-4 h-4 mr-2" />}
                        {order.status === 'shipped' && <Truck className="w-4 h-4 mr-2" />}
                        {order.status === 'delivered' && <CheckCircle className="w-4 h-4 mr-2" />}
                        {order.status === 'cancelled' && <XCircle className="w-4 h-4 mr-2" />}
                        {order.status}
                      </span>
                    </div>
                  </div>
                  <div className="p-6 bg-gray-50/50">
                    <div className="flex flex-wrap gap-4">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-center bg-white p-2 rounded-xl border border-gray-100">
                          <img src={item.image} alt={item.name} className="w-12 h-12 rounded-lg object-cover mr-3" referrerPolicy="no-referrer" />
                          <div>
                            <p className="text-xs font-bold text-indigo-950 truncate max-w-[100px]">{item.name}</p>
                            <p className="text-[10px] text-gray-500">Qty: {item.quantity}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center">
              <Package className="w-16 h-16 text-gray-200 mx-auto mb-6" />
              <h3 className="text-xl font-bold text-indigo-950 mb-2">No orders yet</h3>
              <p className="text-gray-500 mb-8">When you place an order, it will appear here.</p>
              <Link to="/" className="inline-flex items-center px-8 py-3 bg-indigo-600 text-white font-bold rounded-full hover:bg-indigo-700 transition-all">
                Start Shopping
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [settings, setSettings] = useState<AppSettings>({
    websiteName: 'ACCESSORISE ADDA',
    logoUrl: '',
    currencySymbol: '$',
    contactEmail: 'support@accessoriseadda.com',
    contactPhone: '+1 234 567 890',
    contactAddress: '123 Tech Avenue, Digital City',
    shippingInfo: 'We offer free express shipping on all orders over $50.',
    supportInfo: 'Our support team is available 24/7 to assist you.',
    returnPolicy: 'We accept returns within 30 days of purchase.',
    faqs: [
      { question: 'How long does shipping take?', answer: 'Shipping usually takes 3-5 business days.' },
      { question: 'Do you ship internationally?', answer: 'Yes, we ship to over 50 countries worldwide.' }
    ]
  });

  // Sync cart to Firestore
  const syncCartToFirestore = async (newCart: OrderItem[]) => {
    if (user) {
      try {
        await setDoc(doc(db, 'carts', user.id), { items: newCart });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `carts/${user.id}`);
      }
    }
  };

  useEffect(() => {
    // Settings Listener
    const unsubscribeSettings = onSnapshot(doc(db, 'settings', 'general'), (doc) => {
      if (doc.exists()) {
        setSettings(doc.data() as AppSettings);
      }
    }, (error) => {
      // Silently handle if settings don't exist yet
      if (!error.message.includes('permission-denied')) {
        console.error("Settings fetch failed:", error);
      }
    });

    // Auth Listener
    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            setUser({ id: firebaseUser.uid, ...userDoc.data() } as UserProfile);
          } else {
            // Fallback if doc doesn't exist yet
            const newUser: UserProfile = { id: firebaseUser.uid, email: firebaseUser.email!, role: 'user', displayName: firebaseUser.displayName || undefined };
            setUser(newUser);
            await setDoc(doc(db, 'users', firebaseUser.uid), {
              email: newUser.email,
              role: newUser.role,
              displayName: newUser.displayName
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      } else {
        setUser(null);
        setCart([]); // Clear cart on logout
      }
      setIsLoading(false);
    });

    // Products Listener
    const unsubscribeProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      const productData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(productData);
      
      // Seed initial products if empty
      if (productData.length === 0) {
        const initialProducts = [
          { name: 'Ultra-Thin Silicone Case', description: 'Premium soft-touch silicone case with microfiber lining.', price: 19.99, category: 'Mobile Covers', image: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&q=80&w=1000', stock: 50 },
          { name: 'Pro Earbuds X2', description: 'Active noise cancelling with 30-hour battery life.', price: 129.99, category: 'Earbuds', image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&q=80&w=1000', stock: 30 },
          { name: 'Studio Over-Ear Headphones', description: 'High-fidelity audio with deep bass and comfortable padding.', price: 199.99, category: 'Headphones', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=1000', stock: 20 },
          { name: '65W GaN Fast Charger', description: 'Compact power delivery charger for laptops and phones.', price: 45.99, category: 'Chargers', image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&q=80&w=1000', stock: 40 },
          { name: 'Braided USB-C Cable', description: 'Ultra-durable 6ft braided cable with reinforced connectors.', price: 14.99, category: 'Cables', image: 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&q=80&w=1000', stock: 100 },
          { name: '20,000mAh Power Bank', description: 'High-capacity portable charger with dual USB-C ports.', price: 59.99, category: 'Power Banks', image: 'https://images.unsplash.com/photo-1609091839311-d536801ff141?auto=format&fit=crop&q=80&w=1000', stock: 25 },
        ];
        initialProducts.forEach(p => addDoc(collection(db, 'products'), p).catch(e => handleFirestoreError(e, OperationType.CREATE, 'products')));
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'products');
    });

    // Cart Event Listener
    const handleAddToCart = (e: any) => {
      const product = e.detail as Product;
      setCart(prev => {
        let newCart: OrderItem[];
        const existing = prev.find(item => item.productId === product.id);
        if (existing) {
          newCart = prev.map(item => item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item);
        } else {
          newCart = [...prev, { productId: product.id, name: product.name, price: product.price, quantity: 1, image: product.image }];
        }
        syncCartToFirestore(newCart);
        return newCart;
      });
    };
    window.addEventListener('add-to-cart', handleAddToCart);

    return () => {
      unsubscribeSettings();
      unsubscribeAuth();
      unsubscribeProducts();
      window.removeEventListener('add-to-cart', handleAddToCart);
    };
  }, []);

  // Separate Effect for Orders and Cart to handle permissions correctly
  useEffect(() => {
    let unsubscribeOrders = () => {};
    let unsubscribeCart = () => {};

    if (user) {
      // Orders Listener - Simplified query to avoid index requirement
      const ordersQuery = user.role === 'admin' 
        ? query(collection(db, 'orders'))
        : query(collection(db, 'orders'), where('userId', '==', user.id));

      unsubscribeOrders = onSnapshot(ordersQuery, (snapshot) => {
        const orderData = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as Order))
          // Sort client-side to avoid composite index requirement
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setOrders(orderData);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'orders');
      });

      // Cart Listener
      unsubscribeCart = onSnapshot(doc(db, 'carts', user.id), (doc) => {
        if (doc.exists()) {
          setCart(doc.data().items || []);
        }
      }, (error) => {
        // Silently handle if cart doesn't exist yet or permission denied
        if (!error.message.includes('permission-denied')) {
          handleFirestoreError(error, OperationType.GET, `carts/${user.id}`);
        }
      });
    } else {
      setOrders([]);
      // Cart is already cleared on logout in auth listener
    }

    return () => {
      unsubscribeOrders();
      unsubscribeCart();
    };
  }, [user]);

  const updateQuantity = (id: string, q: number) => {
    let newCart: OrderItem[];
    if (q < 1) {
      newCart = cart.filter(item => item.productId !== id);
    } else {
      newCart = cart.map(item => item.productId === id ? { ...item, quantity: q } : item);
    }
    setCart(newCart);
    syncCartToFirestore(newCart);
  };

  const removeFromCart = (id: string) => {
    const newCart = cart.filter(item => item.productId !== id);
    setCart(newCart);
    syncCartToFirestore(newCart);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-indigo-950">
        <motion.div 
          animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="flex items-center space-x-3"
        >
          <Zap className="text-indigo-400 w-12 h-12" />
          <span className="text-white text-2xl font-black tracking-tighter">ACCESSORISE ADDA</span>
        </motion.div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Router>
        <div className="min-h-screen bg-white font-sans selection:bg-indigo-100 selection:text-indigo-900">
          <Navbar cartCount={cartCount} user={user} searchQuery={searchQuery} setSearchQuery={setSearchQuery} settings={settings} />
          <main>
            <Routes>
              <Route path="/" element={<Home products={products} settings={settings} />} />
              <Route path="/category/:category" element={<ProductListWrapper products={products} searchQuery={searchQuery} settings={settings} />} />
              <Route path="/product/:id" element={<ProductDetailWrapper products={products} addToCart={(p) => window.dispatchEvent(new CustomEvent('add-to-cart', { detail: p }))} settings={settings} />} />
              <Route path="/cart" element={<Cart cart={cart} updateQuantity={updateQuantity} removeFromCart={removeFromCart} settings={settings} />} />
              <Route path="/checkout" element={<Checkout cart={cart} user={user} onOrderComplete={() => setCart([])} settings={settings} />} />
              <Route path="/account" element={<Account user={user} orders={orders} settings={settings} />} />
              <Route path="/admin" element={user?.role === 'admin' ? <AdminPanel products={products} orders={orders} settings={settings} /> : <Home products={products} settings={settings} />} />
              <Route path="/login" element={<Login settings={settings} />} />
              <Route path="/shipping" element={<InfoPage title="Shipping Information" content={settings.shippingInfo} />} />
              <Route path="/returns" element={<InfoPage title="Returns & Exchanges" content={settings.returnPolicy} />} />
              <Route path="/faq" element={<FAQPage settings={settings} />} />
              <Route path="/contact" element={<ContactPage settings={settings} />} />
            </Routes>
          </main>
          <Footer settings={settings} />
        </div>
      </Router>
    </ErrorBoundary>
  );
}

const InfoPage = ({ title, content }: { title: string, content: string }) => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
    <h1 className="text-5xl font-black text-indigo-950 mb-12 tracking-tighter">{title}</h1>
    <div className="prose prose-indigo prose-lg max-w-none text-gray-600 leading-relaxed">
      {content.split('\n').map((para, i) => (
        <p key={i} className="mb-6">{para}</p>
      ))}
    </div>
  </div>
);

const FAQPage = ({ settings }: { settings: AppSettings }) => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
    <div className="text-center mb-16">
      <h1 className="text-5xl font-black text-indigo-950 mb-4 tracking-tighter">Frequently Asked Questions</h1>
      <p className="text-gray-500 text-lg">Everything you need to know about our products and services.</p>
    </div>
    <div className="space-y-6">
      {settings.faqs.map((faq, idx) => (
        <motion.div 
          key={idx}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.1 }}
          className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm hover:shadow-xl transition-all"
        >
          <h3 className="text-xl font-black text-indigo-950 mb-4 flex items-start">
            <span className="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center mr-4 shrink-0 text-sm">Q</span>
            {faq.question}
          </h3>
          <p className="text-gray-600 leading-relaxed pl-12">
            {faq.answer}
          </p>
        </motion.div>
      ))}
    </div>
  </div>
);

const ContactPage = ({ settings }: { settings: AppSettings }) => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
      <div>
        <h1 className="text-5xl font-black text-indigo-950 mb-8 tracking-tighter">Get in Touch</h1>
        <p className="text-xl text-gray-500 mb-12 leading-relaxed">
          Have a question or need support? We're here to help. Reach out to us through any of these channels.
        </p>
        
        <div className="space-y-8">
          <div className="flex items-start">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mr-6 shrink-0">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-indigo-950 uppercase tracking-widest text-xs mb-1">Email Us</h3>
              <p className="text-lg font-bold text-gray-600">{settings.contactEmail}</p>
            </div>
          </div>
          <div className="flex items-start">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mr-6 shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-indigo-950 uppercase tracking-widest text-xs mb-1">Call Us</h3>
              <p className="text-lg font-bold text-gray-600">{settings.contactPhone}</p>
            </div>
          </div>
          <div className="flex items-start">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mr-6 shrink-0">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-indigo-950 uppercase tracking-widest text-xs mb-1">Visit Us</h3>
              <p className="text-lg font-bold text-gray-600">{settings.contactAddress}</p>
            </div>
          </div>
        </div>
      </div>
      
      <div className="bg-white p-10 rounded-[3rem] border border-gray-100 shadow-2xl">
        <h2 className="text-2xl font-black text-indigo-950 mb-8">Send us a Message</h2>
        <form className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2 ml-1">Name</label>
              <input type="text" className="w-full px-6 py-4 rounded-2xl border border-gray-100 focus:border-indigo-600 focus:ring-0 outline-none transition-all" placeholder="Your name" />
            </div>
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2 ml-1">Email</label>
              <input type="email" className="w-full px-6 py-4 rounded-2xl border border-gray-100 focus:border-indigo-600 focus:ring-0 outline-none transition-all" placeholder="Your email" />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2 ml-1">Message</label>
            <textarea rows={5} className="w-full px-6 py-4 rounded-2xl border border-gray-100 focus:border-indigo-600 focus:ring-0 outline-none transition-all" placeholder="How can we help?"></textarea>
          </div>
          <button className="w-full py-5 bg-indigo-600 text-white font-black uppercase tracking-widest rounded-full hover:bg-indigo-700 transition-all transform hover:scale-[1.02] active:scale-95 shadow-xl">
            Send Message
          </button>
        </form>
      </div>
    </div>
  </div>
);

const ProductListWrapper = ({ products, searchQuery, settings }: { products: Product[], searchQuery: string, settings: AppSettings }) => {

  const { category } = useParams();
  return <ProductList products={products} category={category || 'all'} searchQuery={searchQuery} settings={settings} />;
};

const ProductDetailWrapper = ({ products, addToCart, settings }: { products: Product[], addToCart: (p: Product) => void, settings: AppSettings }) => {
  const { id } = useParams();
  const product = products.find(p => p.id === id);
  const [quantity, setQuantity] = useState(1);

  if (!product) return <div className="min-h-screen flex items-center justify-center text-indigo-950 font-bold">Loading...</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Link to="/" className="inline-flex items-center text-sm font-bold text-gray-500 hover:text-indigo-600 mb-8">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Shop
      </Link>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="aspect-square rounded-3xl overflow-hidden bg-gray-50 border border-gray-100"
        >
          <img 
            src={product.image} 
            alt={product.name} 
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </motion.div>
        
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex flex-col justify-center"
        >
          <span className="text-indigo-600 font-black uppercase tracking-widest text-xs mb-4">
            {product.category}
          </span>
          <h1 className="text-4xl md:text-5xl font-black text-indigo-950 mb-6">{product.name}</h1>
          <div className="flex items-center mb-8">
            <span className="text-3xl font-black text-indigo-950 mr-4">{settings.currencySymbol}{product.price.toFixed(2)}</span>
            <span className="px-3 py-1 bg-green-50 text-green-600 text-xs font-bold rounded-full">
              In Stock
            </span>
          </div>
          
          <p className="text-gray-600 text-lg mb-8 leading-relaxed">
            {product.description}
          </p>
          
          <div className="flex items-center space-x-4 mb-8">
            <div className="flex items-center border border-gray-200 rounded-full px-4 py-2">
              <button 
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="p-1 hover:text-indigo-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="w-12 text-center font-bold text-indigo-950">{quantity}</span>
              <button 
                onClick={() => setQuantity(quantity + 1)}
                className="p-1 hover:text-indigo-600 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <button 
              onClick={() => {
                for(let i=0; i<quantity; i++) addToCart(product);
              }}
              className="flex-1 bg-indigo-950 text-white font-bold py-4 rounded-full hover:bg-indigo-600 transition-all transform active:scale-95 flex items-center justify-center"
            >
              <ShoppingCart className="w-5 h-5 mr-2" /> Add to Cart
            </button>
          </div>
          
          <div className="grid grid-cols-2 gap-4 pt-8 border-t border-gray-100">
            <div className="flex items-center text-sm text-gray-500">
              <Truck className="w-5 h-5 mr-3 text-indigo-600" />
              Free Express Shipping
            </div>
            <div className="flex items-center text-sm text-gray-500">
              <CheckCircle className="w-5 h-5 mr-3 text-indigo-600" />
              1 Year Warranty
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
