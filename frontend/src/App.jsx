import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import React, { useEffect, useState, useRef } from "react";
import {
  Routes,
  Route,
  Navigate,
  NavLink,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Home,
  Building2,
  ChartNoAxesCombined,
  History,
  FileText,
  MessageCircle,
  LogOut,
  Menu,
  MapPin,
  Wallet,
  Users,
  Plus,
  Trash2,
  Download,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Search,
  SlidersHorizontal,
  BedDouble,
  Bath,
  Maximize,
  Heart,
  ArrowRight,
  ChevronDown,
  X,
  Phone,
  Mail,
  CheckCircle2,
  KeyRound,
  Camera,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import api from "./api";
import ThemeToggle from "./components/ThemeToggle";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

const money = (n) =>
  "₹" +
  Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  });

const backendBase = () =>
  (api.defaults.baseURL || "http://localhost:8000/api").replace(
    /\/api\/?$/,
    "",
  );

const getImageUrl = (path) => {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${backendBase()}${path.startsWith("/") ? "" : "/"}${path}`;
};

const publicPropertyParams = (filters = {}) => {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) {
      params[key] = value;
    }
  });
  return params;
};

const SESSION_TIMEOUT = 15 * 60 * 1000;
const LAST_ACTIVITY_KEY = "smartestate_last_activity";

function App() {
  const [token, setToken] = useState(
    sessionStorage.getItem("smartestate_token"),
  );

  const [user, setUser] = useState(null);

  const [authLoading, setAuthLoading] = useState(
    Boolean(sessionStorage.getItem("smartestate_token")),
  );

  const nav = useNavigate();
  const timerRef = useRef(null);

  // Remove any old persistent login token.
  useEffect(() => {
    localStorage.removeItem("smartestate_token");
  }, []);

  // Logout function
  function logout() {
    clearTimeout(timerRef.current);

    sessionStorage.removeItem("smartestate_token");
    sessionStorage.removeItem(LAST_ACTIVITY_KEY);

    localStorage.removeItem("smartestate_token");

    setToken(null);
    setUser(null);
    setAuthLoading(false);

    nav("/login", { replace: true });
  }

  // Login function
  function login(data) {
    sessionStorage.setItem("smartestate_token", data.access_token);

    sessionStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());

    setToken(data.access_token);
    setUser(data.user);

    nav("/", { replace: true });
  }

  // Restore authenticated user
  useEffect(() => {
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }

    let active = true;

    setAuthLoading(true);

    api
      .get("/auth/me")
      .then((r) => {
        if (active) {
          setUser(r.data);
        }
      })
      .catch(() => {
        if (active) {
          logout();
        }
      })
      .finally(() => {
        if (active) {
          setAuthLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  // Automatic inactivity logout
  useEffect(() => {
    if (!token) return;

    let active = true;

    function checkSession() {
      if (!active) return;

      const lastActivity = Number(sessionStorage.getItem(LAST_ACTIVITY_KEY));

      if (!lastActivity) {
        logout();
        return;
      }

      const elapsed = Date.now() - lastActivity;
      const remaining = SESSION_TIMEOUT - elapsed;

      if (remaining <= 0) {
        logout();
        return;
      }

      clearTimeout(timerRef.current);

      timerRef.current = setTimeout(checkSession, remaining);
    }

    function updateActivity() {
      if (!active) return;

      sessionStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());

      checkSession();
    }

    // Check existing session when app loads
    checkSession();

    const events = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    events.forEach((event) => {
      window.addEventListener(event, updateActivity, {
        passive: true,
      });
    });

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        checkSession();
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;

      clearTimeout(timerRef.current);

      events.forEach((event) => {
        window.removeEventListener(event, updateActivity);
      });

      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [token]);

  if (authLoading) {
    return <div className="loading">Loading SmartEstate AI…</div>;
  }

  const protectedPage = (element) =>
    token && user ? (
      <AppShell user={user} onLogout={logout}>
        {element}
      </AppShell>
    ) : (
      <Navigate to="/login" replace />
    );

  return (
    <Routes>
      {/* Public marketplace */}
      <Route
        path="/"
        element={
          token && user ? (
            <AppShell user={user} onLogout={logout}>
              <Dashboard user={user} />
            </AppShell>
          ) : (
            <HomePage />
          )
        }
      />

      <Route
        path="/browse"
        element={
          <MarketplaceLayout>
            <BrowsePage />
          </MarketplaceLayout>
        }
      />

      <Route
        path="/property/:id"
        element={
          <MarketplaceLayout>
            <PropertyDetailPage />
          </MarketplaceLayout>
        }
      />

      {/* Authentication */}
      <Route
        path="/login"
        element={
          token && user ? (
            <Navigate to="/" replace />
          ) : (
            <AuthPage onAuth={login} />
          )
        }
      />

      <Route
        path="/register"
        element={
          token && user ? (
            <Navigate to="/" replace />
          ) : (
            <AuthPage register onAuth={login} />
          )
        }
      />

      {/* Protected workspace */}
      <Route path="/predict" element={protectedPage(<PredictPage />)} />
      <Route
        path="/properties"
        element={
          token && user && user.role === "admin" ? (
            protectedPage(<PropertiesPage user={user} />)
          ) : (
            <Navigate to={token ? "/browse" : "/login"} replace />
          )
        }
      />
      <Route path="/investment" element={protectedPage(<InvestmentPage />)} />
      <Route path="/history" element={protectedPage(<HistoryPage />)} />
      <Route path="/assistant" element={protectedPage(<AssistantPage />)} />
      <Route path="/plans" element={protectedPage(<PlansPage />)} />

      <Route
        path="/admin"
        element={
          token && user && user.role === "admin" ? (
            <AppShell user={user} onLogout={logout}>
              <AdminPage />
            </AppShell>
          ) : (
            <Navigate to={token ? "/" : "/login"} replace />
          )
        }
      />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

/* =========================================================
   AUTHENTICATED APP SHELL
========================================================= */

function AppShell({ user, onLogout, children }) {
  const [collapsed, setCollapsed] = useState(false);

  const links = [
    ["Overview", Home, "/"],
    ["Property Analysis", ChartNoAxesCombined, "/predict"],
    ...(user.role === "admin"
      ? [["Manage Properties", Building2, "/properties"]]
      : []),
    ["Investment Analyzer", Wallet, "/investment"],
    ["Prediction History", History, "/history"],
    ["AI Assistant", MessageCircle, "/assistant"],
    ["Plans & Billing", Sparkles, "/plans"],
    ...(user.role === "admin"
      ? [["Admin Console", ShieldCheck, "/admin"]]
      : []),
  ];

  return (
    <div className="shell">
      <aside className={collapsed ? "sidebar collapsed" : "sidebar"}>
        <div className="brand">
          <div className="brand-icon">S</div>
          {!collapsed && (
            <div>
              <b>SmartEstate</b>
              <small>INTELLIGENCE PLATFORM</small>
            </div>
          )}
        </div>

        <div className="workspace">{!collapsed && "WORKSPACE"}</div>

        <nav>
          {links.map(([label, Icon, path]) => (
            <NavLink key={path} to={path} end={path === "/"} title={label}>
              <Icon size={18} />
              {!collapsed && label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-mini">
            <div className="avatar">{user.full_name?.[0]?.toUpperCase()}</div>
            {!collapsed && (
              <div>
                <b>{user.full_name}</b>
                <small>
                  {user.role} · {user.plan || "free"}
                </small>
              </div>
            )}
          </div>

          <button className="logout" onClick={onLogout}>
            <LogOut size={17} />
            {!collapsed && "Sign out"}
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button
            className="icon-btn"
            onClick={() => setCollapsed(!collapsed)}
            aria-label="Toggle sidebar"
          >
            <Menu />
          </button>

          <div className="crumb">
            Workspace <span>/</span> SmartEstate AI
          </div>

          <div className="top-right">
            <NavLink to="/browse" className="marketplace-top-link">
              Marketplace
            </NavLink>
            <ThemeToggle />
            <span className="status-dot" />
            System operational
            <div className="avatar">{user.full_name?.[0]?.toUpperCase()}</div>
          </div>
        </header>

        <div className="page">{children}</div>
      </main>
    </div>
  );
}

/* =========================================================
   PUBLIC MARKETPLACE LAYOUT
========================================================= */

function MarketplaceLayout({ children }) {
  return (
    <div className="marketplace">
      <header className="market-nav">
        <NavLink to="/" className="market-brand">
          <span className="market-brand-icon">S</span>
          <span>
            <b>SmartEstate</b>
            <small>AI REAL ESTATE</small>
          </span>
        </NavLink>

        <nav className="market-nav-links">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/browse">Buy / Rent</NavLink>
          <a href="/#how-it-works">How it works</a>
        </nav>

        <div className="market-nav-actions">
          <NavLink to="/login" className="market-login">
            Sign in
          </NavLink>
          <NavLink to="/register" className="market-register">
            Get started <ArrowUpRight size={15} />
          </NavLink>
        </div>
      </header>

      <main>{children}</main>

      <footer className="market-footer">
        <div className="market-footer-inner">
          <div>
            <NavLink to="/" className="market-brand footer-brand">
              <span className="market-brand-icon">S</span>
              <span>
                <b>SmartEstate</b>
                <small>AI REAL ESTATE</small>
              </span>
            </NavLink>
            <p>
              Discover properties and explore smarter real-estate insights with
              SmartEstate AI.
            </p>
          </div>

          <div className="footer-links">
            <b>Explore</b>
            <NavLink to="/">Home</NavLink>
            <NavLink to="/browse">Browse properties</NavLink>
            <NavLink to="/login">Sign in</NavLink>
            <NavLink to="/register">Create account</NavLink>
          </div>

          <div className="footer-links">
            <b>SmartEstate AI</b>
            <span>Property discovery</span>
            <span>AI-assisted valuation</span>
            <span>Investment analysis</span>
          </div>
        </div>

        <div className="market-footer-bottom">
          © {new Date().getFullYear()} SmartEstate AI. All rights reserved.
          <span>Property estimates are indicative only.</span>
        </div>
      </footer>
    </div>
  );
}

/* =========================================================
   PUBLIC HOME PAGE
========================================================= */

function HomePage() {
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [listingType, setListingType] = useState("Buy");
  const [location, setLocation] = useState("");

  useEffect(() => {
    api
      .get("/public/properties", {
        params: { limit: 6, sort: "newest" },
      })
      .then((r) => {
        const items = r.data?.items;
        setFeatured(Array.isArray(items) ? items : []);
      })
      .catch(() => setFeatured([]))
      .finally(() => setLoading(false));
  }, []);

  function searchProperties(e) {
    e.preventDefault();
    const params = new URLSearchParams();

    if (search.trim()) params.set("q", search.trim());
    if (listingType) params.set("listing_type", listingType);
    if (location.trim()) params.set("location", location.trim());

    window.location.href = `/browse?${params.toString()}`;
  }

  return (
    <>
      <section className="market-hero">
        <div className="market-hero-bg" />
        <div className="market-hero-content">
          <div className="market-hero-copy">
            <span className="market-eyebrow">
              <Sparkles size={14} /> REAL ESTATE, REIMAGINED
            </span>

            <h1>
              Find a place
              <br />
              <em>to call yours.</em>
            </h1>

            <p>
              Explore properties, compare your options and make more informed
              real-estate decisions with SmartEstate AI.
            </p>

            <div className="market-hero-points">
              <span>
                <CheckCircle2 size={16} /> Property discovery
              </span>
              <span>
                <CheckCircle2 size={16} /> AI-assisted insights
              </span>
              <span>
                <CheckCircle2 size={16} /> Investment tools
              </span>
            </div>
          </div>

          <div className="market-search-card">
            <div className="market-search-heading">
              <div>
                <span className="market-eyebrow">START YOUR SEARCH</span>
                <h3>Find your perfect property</h3>
              </div>
              <div className="search-heading-icon">
                <Search size={20} />
              </div>
            </div>

            <form onSubmit={searchProperties}>
              <div className="market-tabs">
                <button
                  type="button"
                  className={listingType === "Buy" ? "active" : ""}
                  onClick={() => setListingType("Buy")}
                >
                  Buy
                </button>
                <button
                  type="button"
                  className={listingType === "Rent" ? "active" : ""}
                  onClick={() => setListingType("Rent")}
                >
                  Rent
                </button>
              </div>

              <label className="market-field">
                <span>What are you looking for?</span>
                <div>
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Apartment, villa, 2 BHK..."
                  />
                </div>
              </label>

              <label className="market-field">
                <span>City or locality</span>
                <div>
                  <MapPin size={17} />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Pune, Baner, Wakad"
                  />
                </div>
              </label>

              <button className="market-search-submit">
                Search properties <ArrowRight size={17} />
              </button>
            </form>

            <p className="search-card-note">
              Browse published listings available on SmartEstate AI.
            </p>
          </div>
        </div>

        <div className="market-hero-bottom">
          <span>DISCOVER BETTER</span>
          <span className="hero-line" />
          <span>LIVE SMARTER</span>
        </div>
      </section>

      <section className="market-section">
        <div className="market-section-head">
          <div>
            <span className="market-eyebrow">EXPLORE LISTINGS</span>
            <h2>Featured properties</h2>
            <p>Explore properties published by their owners.</p>
          </div>

          <NavLink to="/browse" className="market-view-all">
            View all properties <ArrowRight size={16} />
          </NavLink>
        </div>

        {loading ? (
          <div className="market-loading">Loading properties...</div>
        ) : featured.length ? (
          <div className="market-property-grid">
            {featured.map((property) => (
              <PublicPropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <div className="market-empty">
            <Building2 size={36} />
            <h3>New properties are coming soon</h3>
            <p>
              There are no published listings available right now. Please check
              again later.
            </p>
            <NavLink to="/browse" className="market-outline-btn">
              Browse properties
            </NavLink>
          </div>
        )}
      </section>

      <section className="market-locations">
        <div className="market-section-head">
          <div>
            <span className="market-eyebrow">POPULAR DESTINATIONS</span>
            <h2>Explore by location</h2>
            <p>Start your property search in a city you love.</p>
          </div>
        </div>

        <div className="location-grid">
          {[
            ["Pune", "Maharashtra"],
            ["Mumbai", "Maharashtra"],
            ["Bengaluru", "Karnataka"],
            ["Hyderabad", "Telangana"],
          ].map(([city, state]) => (
            <NavLink
              key={city}
              to={`/browse?location=${encodeURIComponent(city)}`}
              className="location-tile"
            >
              <div className="location-tile-icon">
                <MapPin size={21} />
              </div>
              <div>
                <b>{city}</b>
                <span>{state}</span>
              </div>
              <ArrowUpRight size={18} />
            </NavLink>
          ))}
        </div>
      </section>

      <section className="market-how" id="how-it-works">
        <div className="market-section-head">
          <div>
            <span className="market-eyebrow">YOUR PROPERTY JOURNEY</span>
            <h2>A smarter way to explore real estate</h2>
            <p>Discover, evaluate and plan with one connected workspace.</p>
          </div>
        </div>

        <div className="how-grid">
          <div className="how-card">
            <span>01</span>
            <div className="how-icon">
              <Search size={23} />
            </div>
            <h3>Discover properties</h3>
            <p>Explore available listings and compare property details.</p>
          </div>
          <div className="how-card">
            <span>02</span>
            <div className="how-icon">
              <ChartNoAxesCombined size={23} />
            </div>
            <h3>Understand value</h3>
            <p>Use AI-assisted tools to estimate property value.</p>
          </div>
          <div className="how-card">
            <span>03</span>
            <div className="how-icon">
              <Wallet size={23} />
            </div>
            <h3>Plan investments</h3>
            <p>Explore rental yield and investment assumptions.</p>
          </div>
        </div>
      </section>

      <section className="market-cta">
        <div>
          <span className="market-eyebrow">YOUR NEXT MOVE STARTS HERE</span>
          <h2>Make your next property decision with more clarity.</h2>
          <p>
            Create an account to access your personal real-estate workspace.
          </p>
        </div>
        <NavLink to="/register" className="market-cta-btn">
          Create free account <ArrowUpRight size={17} />
        </NavLink>
      </section>
    </>
  );
}

/* =========================================================
   PUBLIC PROPERTY CARD
========================================================= */

function PublicPropertyCard({ property }) {
  const [imageError, setImageError] = useState(false);
  const image = getImageUrl(property.image_url);

  return (
    <article className="market-property-card">
      <NavLink
        to={`/property/${property.id}`}
        className="market-property-image"
      >
        {image && !imageError ? (
          <img
            src={image}
            alt={property.title || "Property"}
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="market-no-photo">
            <Building2 size={36} />
            <span>Property image unavailable</span>
          </div>
        )}

        <span className="market-listing-badge">
          {property.listing_type || "Buy"}
        </span>
        <span className="market-photo-count">
          <Camera size={13} /> Property
        </span>
      </NavLink>

      <div className="market-property-content">
        <div className="market-card-price">
          {money(property.price)}
          <small>{property.listing_type === "Rent" ? "/ month" : ""}</small>
        </div>

        <NavLink to={`/property/${property.id}`} className="market-card-title">
          {property.title || "Property listing"}
        </NavLink>

        <p className="market-card-location">
          <MapPin size={14} />
          {[property.locality, property.location].filter(Boolean).join(", ")}
        </p>

        <div className="market-card-specs">
          <span>
            <BedDouble size={15} /> {property.bedrooms ?? "—"} Beds
          </span>
          <span>
            <Bath size={15} /> {property.bathrooms ?? "—"} Baths
          </span>
          <span>
            <Maximize size={15} /> {property.area_sqft ?? "—"} sqft
          </span>
        </div>

        <div className="market-card-footer">
          <span>
            <ShieldCheck size={14} /> Listed on SmartEstate
          </span>
          <NavLink to={`/property/${property.id}`} aria-label="View property">
            <ArrowUpRight size={18} />
          </NavLink>
        </div>
      </div>
    </article>
  );
}

/* =========================================================
   BROWSE PROPERTIES PAGE
========================================================= */

function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filters, setFilters] = useState({
    q: searchParams.get("q") || "",
    listing_type: searchParams.get("listing_type") || "",
    property_type: searchParams.get("property_type") || "",
    location: searchParams.get("location") || "",
    min_price: searchParams.get("min_price") || "",
    max_price: searchParams.get("max_price") || "",
    bedrooms: searchParams.get("bedrooms") || "",
    sort: searchParams.get("sort") || "newest",
  });

  const [showFilters, setShowFilters] = useState(false);

  async function loadProperties(nextFilters = filters) {
    setLoading(true);
    setError("");

    try {
      const params = publicPropertyParams(nextFilters);

      const response = await api.get("/public/properties", {
        params,
      });

      // Backend returns { items, total, skip, limit }
      const rows = response.data?.items;

      setProperties(Array.isArray(rows) ? rows : []);
    } catch (err) {
      console.error("Browse properties error:", err);

      setError(
        err.response?.data?.detail ||
          "Unable to load properties. Please check the backend API.",
      );

      setProperties([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProperties(filters);
    // Initial page load only. Filters are applied by the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateFilter(key, value) {
    setFilters((old) => ({ ...old, [key]: value }));
  }

  function applyFilters(e) {
    e.preventDefault();

    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== "" && value !== null && value !== undefined) {
        params.set(key, value);
      }
    });

    setSearchParams(params);
    loadProperties(filters);
  }

  function clearFilters() {
    const cleared = {
      q: "",
      listing_type: "",
      property_type: "",
      location: "",
      min_price: "",
      max_price: "",
      bedrooms: "",
      sort: "newest",
    };

    setFilters(cleared);
    setSearchParams({});
    loadProperties(cleared);
  }

  return (
    <section className="browse-page">
      <div className="browse-heading">
        <div>
          <span className="market-eyebrow">SMART PROPERTY DISCOVERY</span>
          <h1>Explore properties</h1>
          <p>Find a property that matches your needs and budget.</p>
        </div>
        <div className="browse-heading-icon">
          <Building2 size={28} />
        </div>
      </div>

      <form className="browse-filter-panel" onSubmit={applyFilters}>
        <div className="browse-filter-top">
          <div className="browse-main-search">
            <Search size={19} />
            <input
              value={filters.q}
              onChange={(e) => updateFilter("q", e.target.value)}
              placeholder="Search by title, property type or keyword..."
            />
          </div>

          <button
            type="button"
            className="browse-filter-toggle"
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal size={17} />
            Filters
            <ChevronDown size={15} />
          </button>

          <button className="browse-search-btn">
            Search <ArrowRight size={16} />
          </button>
        </div>

        <div className="browse-quick-filters">
          <select
            value={filters.listing_type}
            onChange={(e) => updateFilter("listing_type", e.target.value)}
          >
            <option value="">Buy or Rent</option>
            <option value="Buy">Buy</option>
            <option value="Rent">Rent</option>
          </select>

          <select
            value={filters.property_type}
            onChange={(e) => updateFilter("property_type", e.target.value)}
          >
            <option value="">All property types</option>
            <option value="Apartment">Apartment</option>
            <option value="Villa">Villa</option>
            <option value="Independent House">Independent House</option>
          </select>

          <input
            value={filters.location}
            onChange={(e) => updateFilter("location", e.target.value)}
            placeholder="City or locality"
          />

          <select
            value={filters.sort}
            onChange={(e) => updateFilter("sort", e.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="price_low">Price: Low to high</option>
            <option value="price_high">Price: High to low</option>
          </select>
        </div>

        {showFilters && (
          <div className="browse-advanced-filters">
            <label>
              Minimum price (₹)
              <input
                type="number"
                min="0"
                value={filters.min_price}
                onChange={(e) => updateFilter("min_price", e.target.value)}
                placeholder="Min price"
              />
            </label>

            <label>
              Maximum price (₹)
              <input
                type="number"
                min="0"
                value={filters.max_price}
                onChange={(e) => updateFilter("max_price", e.target.value)}
                placeholder="Max price"
              />
            </label>

            <label>
              Bedrooms
              <select
                value={filters.bedrooms}
                onChange={(e) => updateFilter("bedrooms", e.target.value)}
              >
                <option value="">Any</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} BHK
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="browse-clear"
              onClick={clearFilters}
            >
              Clear all filters
            </button>
          </div>
        )}
      </form>

      <div className="browse-results-heading">
        <div>
          <h2>Available properties</h2>
          <p>
            {loading
              ? "Finding properties..."
              : `${properties.length} published listing(s) found`}
          </p>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="market-loading">Loading available properties...</div>
      ) : properties.length ? (
        <div className="market-property-grid browse-grid">
          {properties.map((property) => (
            <PublicPropertyCard key={property.id} property={property} />
          ))}
        </div>
      ) : (
        <div className="market-empty browse-empty">
          <Search size={38} />
          <h3>No matching properties found</h3>
          <p>
            Try changing your search keyword, location or filters. Only
            published listings appear here.
          </p>
          <button className="market-outline-btn" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
/* =========================================================
   PROPERTY DETAILS PAGE
========================================================= */

function PropertyDetailPage() {
  const { id } = useParams();
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    let active = true;

    api
      .get("/public/properties", {
        params: { limit: 100 },
      })

      .then((r) => {
        const rows = r.data?.items || [];

        const found = rows.find((item) => String(item.id) === String(id));

        if (active) {
          if (found) {
            setProperty(found);
          } else {
            setError("This property is not available or is not published.");
          }
        }
      })

      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.detail || "Unable to load property details.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="market-loading detail-loading">
        Loading property details...
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="market-empty detail-empty">
        <Building2 size={40} />
        <h2>Property unavailable</h2>
        <p>{error || "This property could not be found."}</p>
        <NavLink to="/browse" className="market-search-submit detail-back">
          Browse other properties <ArrowRight size={16} />
        </NavLink>
      </div>
    );
  }

  const image = getImageUrl(property.image_url);

  return (
    <section className="property-detail-page">
      <div className="detail-breadcrumb">
        <NavLink to="/">Home</NavLink>
        <span>/</span>
        <NavLink to="/browse">Properties</NavLink>
        <span>/</span>
        <span>{property.title}</span>
      </div>

      <div className="detail-title-row">
        <div>
          <span className="market-eyebrow">PROPERTY DETAILS</span>
          <h1>{property.title}</h1>
          <p>
            <MapPin size={16} />
            {[property.locality, property.location].filter(Boolean).join(", ")}
          </p>
        </div>
        <span className="detail-listing-type">
          {property.listing_type || "Buy"}
        </span>
      </div>

      <div className="detail-gallery">
        {image && !imageError ? (
          <img
            src={image}
            alt={property.title}
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="market-no-photo detail-no-photo">
            <Building2 size={55} />
            <span>Property image unavailable</span>
          </div>
        )}
      </div>

      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-price-panel">
            <div>
              <span className="market-eyebrow">LISTED PRICE</span>
              <h2>
                {money(property.price)}
                {property.listing_type === "Rent" && <small> / month</small>}
              </h2>
            </div>
            <span className="detail-listed-label">
              <CheckCircle2 size={15} /> Published listing
            </span>
          </div>

          <section className="detail-section">
            <h2>Property overview</h2>
            <div className="detail-spec-grid">
              <div>
                <Maximize size={20} />
                <span>Area</span>
                <b>{property.area_sqft || "—"} sqft</b>
              </div>
              <div>
                <BedDouble size={20} />
                <span>Bedrooms</span>
                <b>{property.bedrooms ?? "—"} BHK</b>
              </div>
              <div>
                <Bath size={20} />
                <span>Bathrooms</span>
                <b>{property.bathrooms ?? "—"}</b>
              </div>
              <div>
                <Building2 size={20} />
                <span>Property type</span>
                <b>{property.property_type || "—"}</b>
              </div>
            </div>
          </section>

          <section className="detail-section">
            <h2>Location</h2>
            <p className="detail-location-text">
              <MapPin size={17} />
              {[property.locality, property.location]
                .filter(Boolean)
                .join(", ")}
            </p>
            <div className="detail-map-placeholder">
              <MapPin size={28} />
              <b>Location information</b>
              <span>
                The listing provides the location text above. A map location has
                not been supplied for this property.
              </span>
            </div>
          </section>

          <section className="detail-section">
            <h2>About this listing</h2>
            <p>
              This property has been published on SmartEstate AI. Please review
              the property details and independently verify all information
              before making a purchase or rental decision.
            </p>
          </section>
        </div>

        <aside className="detail-sidebar">
          <div className="detail-contact-card">
            <span className="market-eyebrow">INTERESTED IN THIS PROPERTY?</span>
            <h3>Take the next step</h3>
            <p>
              Sign in to your SmartEstate account to continue exploring property
              tools and manage your property journey.
            </p>
            <NavLink to="/login" className="market-search-submit">
              Sign in to continue <ArrowRight size={16} />
            </NavLink>
            <NavLink to="/register" className="detail-create-account">
              Create a free account
            </NavLink>
          </div>

          <div className="detail-safety-note">
            <ShieldCheck size={20} />
            <div>
              <b>Before you decide</b>
              <p>
                Verify ownership, documents, pricing and property condition
                directly before any transaction.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

/* =========================================================
   AUTHENTICATION
========================================================= */

function AuthPage({ register = false, onAuth }) {
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const r = await api.post(
        register ? "/auth/register" : "/auth/login",
        form,
      );
      onAuth(r.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Could not connect to API. Check that backend is running.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-visual">
        <div className="auth-brand">
          <div className="brand-icon">S</div> SmartEstate AI
        </div>

        <div className="auth-copy">
          <span className="eyebrow">INTELLIGENCE FOR REAL ESTATE</span>
          <h1>
            See property value
            <br />
            <em>with clarity.</em>
          </h1>
          <p>
            One workspace for property valuation, investment analysis and
            smarter real-estate decisions.
          </p>
          <div className="auth-stats">
            <div>
              <b>AI</b>
              <small>Powered insights</small>
            </div>
            <div>
              <b>360°</b>
              <small>Property view</small>
            </div>
            <div>
              <b>Live</b>
              <small>Analysis workspace</small>
            </div>
          </div>
        </div>
      </div>

      <div className="auth-form">
        <div className="form-box">
          <span className="eyebrow">WELCOME TO SMARTER PROPERTY</span>
          <h2>{register ? "Create your account" : "Welcome back"}</h2>
          <p className="muted">
            {register
              ? "Start analyzing properties with SmartEstate AI."
              : "Sign in to continue to your workspace."}
          </p>

          <form onSubmit={submit}>
            {register && (
              <label>
                Full name
                <input
                  required
                  minLength="2"
                  value={form.full_name}
                  onChange={(e) =>
                    setForm({ ...form, full_name: e.target.value })
                  }
                  placeholder="Your name"
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                minLength="8"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="At least 8 characters"
              />
            </label>

            {error && <div className="error">{error}</div>}

            <button className="primary full" disabled={busy}>
              {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
              <ArrowUpRight size={17} />
            </button>
          </form>

          <p className="switch-auth">
            {register ? "Already have an account?" : "New to SmartEstate?"}{" "}
            <button onClick={() => nav(register ? "/login" : "/register")}>
              {register ? "Sign in" : "Create account"}
            </button>
          </p>

          <p className="switch-auth">
            <NavLink to="/">← Back to marketplace</NavLink>
          </p>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   COMMON COMPONENTS
========================================================= */

function PageHead({ eyebrow, title, desc, action }) {
  return (
    <div className="page-head">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {action}
    </div>
  );
}

function Metric({ label, value, sub, icon: Icon }) {
  return (
    <div className="metric">
      <div className="metric-top">
        <span>{label}</span>
        <div className="metric-icon">
          <Icon size={18} />
        </div>
      </div>
      <b>{value}</b>
      <small>{sub}</small>
    </div>
  );
}

function Empty({ title, desc }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Building2 />
      </div>
      <b>{title}</b>
      <p>{desc}</p>
    </div>
  );
}

/* =========================================================
   DASHBOARD
========================================================= */

function Dashboard({ user }) {
  const [history, setHistory] = useState([]);
  const [props, setProps] = useState([]);
  const [metrics, setMetrics] = useState([]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      const [historyResult, propertiesResult, modelsResult] =
        await Promise.allSettled([
          api.get("/predictions"),
          user?.role === "admin"
            ? api.get("/properties")
            : api.get("/public/properties", { params: { limit: 100 } }),
          api.get("/models"),
        ]);

      if (!active) return;

      if (historyResult.status === "fulfilled") {
        setHistory(
          Array.isArray(historyResult.value.data)
            ? historyResult.value.data
            : [],
        );
      }

      if (propertiesResult.status === "fulfilled") {
        const data = propertiesResult.value.data;
        const propertyRows = Array.isArray(data) ? data : data?.items;
        setProps(Array.isArray(propertyRows) ? propertyRows : []);
      }

      if (modelsResult.status === "fulfilled") {
        setMetrics(modelsResult.value.data?.models || []);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [user?.role]);

  const chart = history
    .slice(0, 7)
    .reverse()
    .map((x, i) => ({
      name: `#${i + 1}`,
      price: Math.round(x.estimated_price / 100000) / 10,
    }));

  return (
    <>
      <PageHead
        eyebrow="OVERVIEW / COMMAND CENTER"
        title={`Good ${
          new Date().getHours() < 12
            ? "morning"
            : new Date().getHours() < 17
              ? "afternoon"
              : "evening"
        }, ${(user.full_name || "there").split(" ")[0]}`}
        desc="Your real-estate intelligence workspace at a glance."
        action={
          <NavLink className="primary link-button" to="/predict">
            <Plus size={17} /> New valuation
          </NavLink>
        }
      />

      <div className="metrics-grid">
        <Metric
          label="Properties saved"
          value={props.length}
          sub="Your property portfolio"
          icon={Building2}
        />
        <Metric
          label="Predictions run"
          value={history.length}
          sub="Your valuation history"
          icon={ChartNoAxesCombined}
        />
        <Metric
          label="Latest valuation"
          value={history[0] ? money(history[0].estimated_price) : "—"}
          sub="Most recent estimate"
          icon={Wallet}
        />
        <Metric
          label="Current plan"
          value={(user.plan || "free").toUpperCase()}
          sub="Workspace access"
          icon={Sparkles}
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-head">
            <div>
              <h3>Valuation activity</h3>
              <p>Recent prediction estimates</p>
            </div>
            <span className="pill">INR · LAKHS</span>
          </div>

          {chart.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chart}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e8edf4"
                />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => `${v} lakh`} />
                <Line
                  type="monotone"
                  dataKey="price"
                  stroke="#3277d3"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <Empty
              title="No valuation activity yet"
              desc="Run your first property valuation to see insights here."
            />
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Model performance</h3>
              <p>Held-out demo test set</p>
            </div>
            <span className="pill green">TRAINED</span>
          </div>

          {metrics.map((m) => (
            <div className="model-row" key={m.model}>
              <div>
                <b>{m.model}</b>
                <small>R² score {m.r2}</small>
              </div>
              <strong>
                {money(m.mae)} <small>MAE</small>
              </strong>
            </div>
          ))}

          <p className="fine-print">
            Metrics reflect the included synthetic dataset, not live market
            accuracy.
          </p>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Recent valuations</h3>
            <p>Your latest property estimates</p>
          </div>
          <NavLink to="/history" className="text-link">
            View history <ArrowUpRight size={14} />
          </NavLink>
        </div>
        <HistoryTable rows={history.slice(0, 5)} />
      </section>
    </>
  );
}

/* =========================================================
   PROPERTY PREDICTION
========================================================= */

const defaultForm = {
  area_sqft: 1200,
  bedrooms: 2,
  bathrooms: 2,
  location: "Pune",
  locality: "",
  property_type: "Apartment",
  property_age: 5,
  furnishing: "Semi-furnished",
  floor_number: 3,
  parking: true,
  amenities: [],
};

function PredictPage() {
  const [f, setF] = useState(defaultForm);
  const [result, setResult] = useState(null);
  const [comparison, setComparison] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));

  async function run(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const [r, c] = await Promise.all([
        api.post("/predictions", f),
        api.post("/predict/compare", f),
      ]);
      setResult(r.data);
      setComparison(c.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Prediction failed.");
    } finally {
      setBusy(false);
    }
  }

  async function report() {
    try {
      const r = await api.post(
        `/reports/${result.id}/pdf`,
        {},
        { responseType: "blob" },
      );
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `smartestate-report-${result.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not generate PDF report.");
    }
  }

  const amenities = [
    "Gym",
    "Swimming pool",
    "Lift",
    "Security",
    "Garden",
    "Clubhouse",
  ];

  return (
    <>
      <PageHead
        eyebrow="VALUATION ENGINE"
        title="Property analysis"
        desc="Build a detailed property profile and generate an AI-assisted market estimate."
      />

      <div className="analysis-layout">
        <form className="panel property-form" onSubmit={run}>
          <div className="panel-head">
            <div>
              <h3>Property details</h3>
              <p>Enter the property characteristics</p>
            </div>
            <span className="step-tag">01 / INPUT</span>
          </div>

          <div className="field-grid">
            <label className="span-2">
              Property title
              <input
                value={f.title || ""}
                onChange={(e) => set("title", e.target.value)}
                placeholder="e.g. 2 BHK apartment in Baner"
              />
            </label>

            <label>
              Property type
              <select
                value={f.property_type}
                onChange={(e) => set("property_type", e.target.value)}
              >
                {["Apartment", "Villa", "Independent House"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>

            <label>
              City
              <select
                value={f.location}
                onChange={(e) => set("location", e.target.value)}
              >
                {[
                  "Pune",
                  "Mumbai",
                  "Bengaluru",
                  "Hyderabad",
                  "Delhi",
                  "Chennai",
                  "Nagpur",
                  "Nashik",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>

            <label className="span-2">
              Locality
              <input
                value={f.locality}
                onChange={(e) => set("locality", e.target.value)}
                placeholder="e.g. Baner, Wakad, Hinjewadi"
              />
            </label>

            <label>
              Area (sq ft)
              <input
                type="number"
                min="101"
                value={f.area_sqft}
                onChange={(e) => set("area_sqft", +e.target.value)}
              />
            </label>
            <label>
              Property age (years)
              <input
                type="number"
                min="0"
                value={f.property_age}
                onChange={(e) => set("property_age", +e.target.value)}
              />
            </label>

            <label>
              Bedrooms
              <select
                value={f.bedrooms}
                onChange={(e) => set("bedrooms", +e.target.value)}
              >
                {[0, 1, 2, 3, 4, 5, 6].map((x) => (
                  <option key={x} value={x}>
                    {x} BHK
                  </option>
                ))}
              </select>
            </label>

            <label>
              Bathrooms
              <select
                value={f.bathrooms}
                onChange={(e) => set("bathrooms", +e.target.value)}
              >
                {[0, 1, 2, 3, 4, 5].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>

            <label>
              Furnishing
              <select
                value={f.furnishing}
                onChange={(e) => set("furnishing", e.target.value)}
              >
                {["Unfurnished", "Semi-furnished", "Fully-furnished"].map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </select>
            </label>

            <label>
              Floor number
              <input
                type="number"
                min="0"
                value={f.floor_number}
                onChange={(e) => set("floor_number", +e.target.value)}
              />
            </label>
          </div>

          <label className="check-line">
            <input
              type="checkbox"
              checked={f.parking}
              onChange={(e) => set("parking", e.target.checked)}
            />
            Dedicated parking available
          </label>

          <div className="amenity-box">
            <b>Amenities</b>
            <div className="amenity-list">
              {amenities.map((a) => (
                <label className="check-chip" key={a}>
                  <input
                    type="checkbox"
                    checked={f.amenities.includes(a)}
                    onChange={(e) =>
                      set(
                        "amenities",
                        e.target.checked
                          ? [...f.amenities, a]
                          : f.amenities.filter((x) => x !== a),
                      )
                    }
                  />
                  {a}
                </label>
              ))}
            </div>
          </div>

          {error && <div className="error">{error}</div>}

          <button className="primary full" disabled={busy}>
            {busy ? (
              "Analyzing property…"
            ) : (
              <>
                <Sparkles size={17} /> Generate valuation
              </>
            )}
          </button>
        </form>

        <div className="result-column">
          {result ? (
            <>
              <div className="result-card">
                <span className="eyebrow">ESTIMATED PROPERTY VALUE</span>
                <h2>{money(result.estimated_price)}</h2>
                <p>
                  Indicative range: {money(result.low_estimate)} –{" "}
                  {money(result.high_estimate)}
                </p>
                <div className="result-meta">
                  <span>
                    Model <b>{result.model_name}</b>
                  </span>
                  <span>
                    Estimate <b>Indicative</b>
                  </span>
                </div>
                <button className="secondary full" onClick={report}>
                  <Download size={16} /> Download valuation PDF
                </button>
              </div>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h3>Model comparison</h3>
                    <p>Estimates for the same property</p>
                  </div>
                </div>
                {comparison.map((x) => (
                  <div className="compare-row" key={x.model}>
                    <span>{x.model}</span>
                    <b>{money(x.estimated_price)}</b>
                  </div>
                ))}
              </section>
            </>
          ) : (
            <div className="panel result-placeholder">
              <div className="result-illustration">
                <Building2 size={42} />
                <Sparkles className="spark" size={20} />
              </div>
              <h3>Your valuation appears here</h3>
              <p>
                Complete the property profile to see its estimated value,
                indicative range and model comparison.
              </p>
              <div className="placeholder-points">
                <span>
                  <ShieldCheck size={16} /> ML-powered estimate
                </span>
                <span>
                  <ChartNoAxesCombined size={16} /> Multi-model comparison
                </span>
                <span>
                  <FileText size={16} /> Downloadable PDF report
                </span>
              </div>
            </div>
          )}

          <div className="notice">
            <b>Valuation disclaimer</b>
            <p>
              Predictions are estimates based on demo training data and user
              inputs. They are not certified appraisals or guaranteed
              transaction prices.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

/* =========================================================
   MY PROPERTIES
========================================================= */

function PropertiesPage({ user }) {
  const isAdmin = user?.role === "admin";
  const [rows, setRows] = useState([]);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({
    ...defaultForm,
    title: "",
    property_type: "Apartment",
    location: "Pune",
    locality: "",
    price: "",
    listing_type: "Buy",
  });
  const [error, setError] = useState("");
  const [uploadingId, setUploadingId] = useState(null);

  async function load() {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const response = await api.get("/properties");
      const data = response.data;
      const propertyRows = Array.isArray(data) ? data : data?.items;
      setRows(Array.isArray(propertyRows) ? propertyRows : []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isAdmin) return;
    load().catch((err) => {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string" ? detail : "Unable to load properties.",
      );
    });
    // Admin status is determined by the authenticated user supplied by App.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  function updateField(key, value) {
    setF((current) => ({ ...current, [key]: value }));
  }

  async function save(e) {
    e.preventDefault();
    if (!isAdmin) {
      setError("Only administrators can create property listings.");
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      title: f.title.trim(),
      property_type: f.property_type || "Apartment",
      area_sqft: Number(f.area_sqft),
      bedrooms: Number(f.bedrooms),
      bathrooms: Number(f.bathrooms),
      location: f.location.trim(),
      locality: (f.locality || "").trim(),
      property_age: Number(f.property_age || 0),
      furnishing: f.furnishing || "Unfurnished",
      floor_number: Number(f.floor_number || 0),
      parking: Boolean(f.parking),
      amenities: Array.isArray(f.amenities) ? f.amenities : [],
      price: Number(f.price),
      listing_type: f.listing_type || "Buy",
    };

    try {
      await api.post("/properties", payload);
      setShow(false);
      setF({
        ...defaultForm,
        title: "",
        property_type: "Apartment",
        location: "Pune",
        locality: "",
        price: "",
        listing_type: "Buy",
      });
      await load();
    } catch (err) {
      console.error("Create property error:", err.response?.data || err);
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail)) {
        setError(
          detail
            .map((item) => {
              const field = Array.isArray(item?.loc)
                ? item.loc.filter((part) => part !== "body").join(".")
                : "Field";
              return `${field}: ${item?.msg || "Invalid value"}`;
            })
            .join(" | "),
        );
      } else {
        setError(
          typeof detail === "string" ? detail : "Unable to save property.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function uploadImage(propertyId, file, input) {
    if (!isAdmin || !file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPG, PNG and WEBP images are allowed.");
      input.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.");
      input.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("image", file);
    setUploadingId(propertyId);
    setError("");

    try {
      await api.post(`/properties/${propertyId}/image`, formData);
      await load();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Image upload failed.");
    } finally {
      setUploadingId(null);
      input.value = "";
    }
  }

  async function del(id) {
    if (!isAdmin) return;
    if (
      !window.confirm(
        "Delete this property listing? This action cannot be undone.",
      )
    )
      return;

    setError("");
    try {
      await api.delete(`/properties/${id}`);
      await load();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Delete failed.");
    }
  }

  if (!isAdmin) {
    return <Navigate to="/browse" replace />;
  }

  const availableAmenities = [
    "Gym",
    "Swimming pool",
    "Lift",
    "Security",
    "Garden",
    "Clubhouse",
  ];

  return (
    <>
      <PageHead
        eyebrow="ADMIN / PROPERTY MANAGEMENT"
        title="Manage properties"
        desc="Create, publish, update photos and remove property listings shown in the public marketplace."
        action={
          <button
            className="primary"
            type="button"
            onClick={() => setShow((value) => !value)}
          >
            <Plus size={17} /> {show ? "Close form" : "Add property"}
          </button>
        }
      />

      {error && <div className="error">{error}</div>}

      {show && (
        <form className="panel inline-form" onSubmit={save}>
          <div className="panel-head">
            <div>
              <h3>New property listing</h3>
              <p>
                Complete the required details. The listing will be submitted to
                the backend.
              </p>
            </div>
            <button
              type="button"
              className="text-link"
              onClick={() => setShow(false)}
            >
              <X size={15} /> Close
            </button>
          </div>

          <div className="field-grid">
            <label className="span-2">
              Property title
              <input
                required
                minLength="2"
                maxLength="180"
                value={f.title}
                onChange={(e) => updateField("title", e.target.value)}
                placeholder="e.g. Premium 2 BHK apartment in Baner"
              />
            </label>

            <label>
              Property type
              <select
                value={f.property_type}
                onChange={(e) => updateField("property_type", e.target.value)}
              >
                <option>Apartment</option>
                <option>Villa</option>
                <option>Independent House</option>
                <option>Plot</option>
                <option>Commercial</option>
              </select>
            </label>

            <label>
              Listing type
              <select
                value={f.listing_type}
                onChange={(e) => updateField("listing_type", e.target.value)}
              >
                <option value="Buy">For Sale</option>
                <option value="Rent">For Rent</option>
              </select>
            </label>

            <label>
              City
              <input
                required
                value={f.location}
                onChange={(e) => updateField("location", e.target.value)}
                placeholder="Pune"
              />
            </label>

            <label>
              Locality
              <input
                value={f.locality}
                onChange={(e) => updateField("locality", e.target.value)}
                placeholder="Baner, Wakad, Hinjewadi"
              />
            </label>

            <label>
              Price (₹)
              <input
                required
                type="number"
                min="1"
                step="1"
                value={f.price}
                onChange={(e) => updateField("price", e.target.value)}
                placeholder="e.g. 7500000"
              />
            </label>

            <label>
              Area (sq ft)
              <input
                required
                type="number"
                min="101"
                max="50000"
                value={f.area_sqft}
                onChange={(e) => updateField("area_sqft", e.target.value)}
              />
            </label>

            <label>
              Bedrooms
              <input
                required
                type="number"
                min="0"
                max="20"
                value={f.bedrooms}
                onChange={(e) => updateField("bedrooms", e.target.value)}
              />
            </label>

            <label>
              Bathrooms
              <input
                required
                type="number"
                min="0"
                max="20"
                value={f.bathrooms}
                onChange={(e) => updateField("bathrooms", e.target.value)}
              />
            </label>

            <label>
              Property age (years)
              <input
                type="number"
                min="0"
                max="150"
                value={f.property_age}
                onChange={(e) => updateField("property_age", e.target.value)}
              />
            </label>

            <label>
              Furnishing
              <select
                value={f.furnishing}
                onChange={(e) => updateField("furnishing", e.target.value)}
              >
                <option>Unfurnished</option>
                <option>Semi-furnished</option>
                <option>Furnished</option>
              </select>
            </label>

            <label>
              Floor number
              <input
                type="number"
                min="0"
                max="200"
                value={f.floor_number}
                onChange={(e) => updateField("floor_number", e.target.value)}
              />
            </label>

            <label className="span-2">
              <span>Amenities</span>
              <div className="field-grid">
                {availableAmenities.map((amenity) => (
                  <label key={amenity} className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={f.amenities.includes(amenity)}
                      onChange={(e) =>
                        updateField(
                          "amenities",
                          e.target.checked
                            ? [...f.amenities, amenity]
                            : f.amenities.filter((item) => item !== amenity),
                        )
                      }
                    />
                    {amenity}
                  </label>
                ))}
              </div>
            </label>

            <label className="checkbox-label span-2">
              <input
                type="checkbox"
                checked={Boolean(f.parking)}
                onChange={(e) => updateField("parking", e.target.checked)}
              />
              Parking available
            </label>
          </div>

          <button className="primary" type="submit" disabled={saving}>
            {saving ? "Saving listing..." : "Save property listing"}
          </button>
        </form>
      )}

      <div className="panel-head property-list-heading">
        <div>
          <h3>All property listings</h3>
          <p>{rows.length} listing(s) in the property management panel</p>
        </div>
      </div>

      {loading ? (
        <div className="panel">
          <div className="market-loading">Loading properties...</div>
        </div>
      ) : rows.length ? (
        <div className="property-grid">
          {rows.map((property) => (
            <div className="panel property-card" key={property.id}>
              <div className="property-art">
                {property.image_url ? (
                  <img
                    src={getImageUrl(property.image_url)}
                    alt={property.title || "Property"}
                    className="property-photo"
                  />
                ) : (
                  <div className="property-no-image">
                    <Building2 size={38} />
                    <span>No property photo</span>
                  </div>
                )}
                <span className="property-type-badge">
                  {property.property_type || "Property"}
                </span>
              </div>

              <div className="property-card-body">
                <h3>{property.title}</h3>
                <p>
                  <MapPin size={14} />{" "}
                  {property.locality ? `${property.locality}, ` : ""}
                  {property.location}
                </p>
                <div className="property-spec">
                  <span>{money(property.price)}</span>
                  <span>{property.area_sqft} sqft</span>
                  <span>{property.bedrooms} bed</span>
                  <span>{property.bathrooms} bath</span>
                </div>
                <p className="muted">
                  {property.listing_type || "Buy"} ·{" "}
                  {property.is_published === false
                    ? "Unpublished"
                    : "Published"}
                </p>

                <label className="upload-image-btn">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    disabled={uploadingId === property.id}
                    onChange={(e) =>
                      uploadImage(property.id, e.target.files?.[0], e.target)
                    }
                  />
                  {uploadingId === property.id
                    ? "Uploading photo..."
                    : property.image_url
                      ? "Change property photo"
                      : "Upload property photo"}
                </label>

                <button
                  className="delete-btn"
                  type="button"
                  onClick={() => del(property.id)}
                >
                  <Trash2 size={15} /> Delete listing
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty
            title="No property listings yet"
            desc="Use Add property to publish the first property on the marketplace."
          />
        </div>
      )}
    </>
  );
}

/* =========================================================
   INVESTMENT ANALYZER
========================================================= */

function InvestmentPage() {
  const [f, setF] = useState({
    property_price: 7500000,
    monthly_rent: 25000,
    annual_expenses: 45000,
    down_payment_percent: 20,
  });
  const [r, setR] = useState(null);
  const [error, setError] = useState("");

  async function calc(e) {
    e.preventDefault();
    setError("");

    try {
      const x = await api.post("/investment/analyze", f);
      setR(x.data);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to calculate investment metrics.",
      );
    }
  }

  return (
    <>
      <PageHead
        eyebrow="INVESTMENT INTELLIGENCE"
        title="Investment analyzer"
        desc="Understand rental yield and estimate your initial capital requirement."
      />

      <div className="analysis-layout">
        <form className="panel property-form" onSubmit={calc}>
          <h3>Investment assumptions</h3>
          <div className="field-grid">
            <label className="span-2">
              Property price (₹)
              <input
                type="number"
                min="1"
                value={f.property_price}
                onChange={(e) =>
                  setF({ ...f, property_price: +e.target.value })
                }
              />
            </label>
            <label>
              Monthly rent (₹)
              <input
                type="number"
                min="0"
                value={f.monthly_rent}
                onChange={(e) => setF({ ...f, monthly_rent: +e.target.value })}
              />
            </label>
            <label>
              Annual expenses (₹)
              <input
                type="number"
                min="0"
                value={f.annual_expenses}
                onChange={(e) =>
                  setF({ ...f, annual_expenses: +e.target.value })
                }
              />
            </label>
            <label className="span-2">
              Down payment (%)
              <input
                type="number"
                min="1"
                max="100"
                value={f.down_payment_percent}
                onChange={(e) =>
                  setF({ ...f, down_payment_percent: +e.target.value })
                }
              />
            </label>
          </div>

          {error && <div className="error">{error}</div>}
          <button className="primary full">Calculate investment metrics</button>
        </form>

        <div className="panel investment-result">
          {r ? (
            <>
              <span className="eyebrow">INVESTMENT SUMMARY</span>
              <h2>
                {r.net_yield_percent}% <small>Net rental yield</small>
              </h2>
              <div className="invest-stat">
                <span>Gross rental yield</span>
                <b>{r.gross_yield_percent}%</b>
              </div>
              <div className="invest-stat">
                <span>Annual rental income</span>
                <b>{money(r.annual_rent)}</b>
              </div>
              <div className="invest-stat">
                <span>Estimated down payment</span>
                <b>{money(r.estimated_down_payment)}</b>
              </div>
              <div className="notice">{r.note}</div>
            </>
          ) : (
            <Empty
              title="Investment insights"
              desc="Enter your assumptions to calculate gross and net rental yield."
            />
          )}
        </div>
      </div>
    </>
  );
}

/* =========================================================
   PREDICTION HISTORY
========================================================= */

function HistoryTable({ rows }) {
  const download = async (id) => {
    try {
      const r = await api.post(
        `/reports/${id}/pdf`,
        {},
        { responseType: "blob" },
      );
      const u = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = u;
      a.download = `valuation-${id}.pdf`;
      a.click();
      URL.revokeObjectURL(u);
    } catch {
      alert("Unable to download this report.");
    }
  };

  return rows.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Valuation</th>
            <th>Estimated price</th>
            <th>Indicative range</th>
            <th>Model</th>
            <th>Report</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                #{r.id}
                <small>{new Date(r.created_at).toLocaleDateString()}</small>
              </td>
              <td>
                <b>{money(r.estimated_price)}</b>
              </td>
              <td>
                {money(r.low_estimate)} – {money(r.high_estimate)}
              </td>
              <td>
                <span className="pill">{r.model_name}</span>
              </td>
              <td>
                <button className="icon-btn" onClick={() => download(r.id)}>
                  <Download size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty
      title="No predictions yet"
      desc="Your completed valuations will appear here."
    />
  );
}

function HistoryPage() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    api
      .get("/predictions")
      .then((r) => setRows(r.data))
      .catch(() => {});
  }, []);

  return (
    <>
      <PageHead
        eyebrow="YOUR ACTIVITY"
        title="Prediction history"
        desc="Review previous property valuations and download their reports."
      />
      <section className="panel">
        <HistoryTable rows={rows} />
      </section>
    </>
  );
}

function AssistantPage() {
  const [message, setMessage] = useState("");
  const [chat, setChat] = useState([
    {
      role: "assistant",
      text: "Hello! I'm your SmartEstate AI property assistant. Ask me about property valuation, rental yield, real estate or investment calculations.",
    },
  ]);
  const [busy, setBusy] = useState(false);
  const messagesEndRef = useRef(null);

  // Automatically scroll to the latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [chat, busy]);

  async function send(e) {
    e.preventDefault();

    if (!message.trim() || busy) return;

    const m = message.trim();

    const history = chat.map(({ role, text }) => ({
      role,
      text,
    }));

    setMessage("");
    setChat((c) => [...c, { role: "user", text: m }]);
    setBusy(true);

    try {
      const r = await api.post("/assistant/chat", {
        message: m,
        history,
      });

      setChat((c) => [
        ...c,
        {
          role: "assistant",
          text: r.data.answer,
          notice: r.data.notice,
        },
      ]);
    } catch (err) {
      setChat((c) => [
        ...c,
        {
          role: "assistant",
          text:
            err.response?.data?.detail ||
            "Unable to connect to SmartEstate AI. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead
        eyebrow="SMART ASSISTANT"
        title="AI property assistant"
        desc="Ask anything about real estate, property valuation and investment."
      />

      <div className="chat-panel panel">
        <div className="chat-head">
          <div className="assistant-avatar">
            <Sparkles />
          </div>
          <div>
            <b>SmartEstate AI Assistant</b>
            <small>AI-powered property guidance</small>
          </div>
        </div>

        <div className="chat-messages">
          {chat.map((m, i) => (
            <div className={`chat-message ${m.role}`} key={i}>
              <div className="chat-markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {m.text || ""}
                </ReactMarkdown>
              </div>

              {m.notice && <small>{m.notice}</small>}
            </div>
          ))}

          {busy && <div className="chat-message assistant">Thinking...</div>}

          <div ref={messagesEndRef} />
        </div>

        <form className="chat-input" onSubmit={send}>
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask SmartEstate AI anything..."
          />

          <button className="primary" disabled={busy}>
            <ArrowUpRight />
          </button>
        </form>
      </div>
    </>
  );
}

/* =========================================================
   PLANS
========================================================= */

function PlansPage() {
  const [plans, setPlans] = useState([]);

  useEffect(() => {
    api
      .get("/plans")
      .then((r) => setPlans(r.data))
      .catch(() => {});
  }, []);

  return (
    <>
      <PageHead
        eyebrow="WORKSPACE ACCESS"
        title="Plans & billing"
        desc="Explore the planned subscription tiers for individual and business workflows."
      />

      <div className="plans-grid">
        {plans.map((p, i) => (
          <div
            className={`panel plan-card ${i === 1 ? "featured" : ""}`}
            key={p.name}
          >
            <span className="eyebrow">{p.name.toUpperCase()} PLAN</span>
            <h2>
              {p.price_inr === 0 ? "Free" : money(p.price_inr)}
              <small>{p.price_inr ? "/ month" : ""}</small>
            </h2>
            <p className="muted">
              {i === 0
                ? "For exploring property insights"
                : i === 1
                  ? "For active property researchers"
                  : "For real-estate teams"}
            </p>

            {p.features.map((x) => (
              <div className="plan-feature" key={x}>
                <ShieldCheck size={16} />
                {x}
              </div>
            ))}

            <div className="fine-print">
              Plan display only. Payment gateway and paid-plan activation are
              not connected in this starter build.
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/* =========================================================
   ADMIN CONSOLE
========================================================= */

function AdminPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get("/admin/overview")
      .then((r) => setData(r.data))
      .catch(() => {});
  }, []);

  return (
    <>
      <PageHead
        eyebrow="ADMINISTRATION"
        title="Admin console"
        desc="Platform-level overview for authorized administrators."
      />

      {data ? (
        <>
          <div className="metrics-grid">
            <Metric
              label="Registered users"
              value={data.users}
              sub="All accounts"
              icon={Users}
            />
            <Metric
              label="Saved properties"
              value={data.properties}
              sub="Across the platform"
              icon={Building2}
            />
            <Metric
              label="Predictions"
              value={data.predictions}
              sub="All-time platform usage"
              icon={ChartNoAxesCombined}
            />
            <Metric
              label="Service status"
              value="Online"
              sub="API responding"
              icon={ShieldCheck}
            />
          </div>

          <section className="panel">
            <h3>Recent users</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Plan</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_users.map((u) => (
                    <tr key={u.id || u.email}>
                      <td>{u.name}</td>
                      <td>{u.email}</td>
                      <td>{u.role}</td>
                      <td>{u.plan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <div className="panel">
          <Empty
            title="Admin access required"
            desc="Sign in with an administrator account to view platform metrics."
          />
        </div>
      )}
    </>
  );
}

export default App;
