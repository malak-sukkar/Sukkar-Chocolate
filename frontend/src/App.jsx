import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, ClipboardList, Eye, EyeOff, Heart, House, Images, LogIn, LogOut, Mail, MapPin, Menu, Phone, ShoppingBag, Star, Trash2, UserPlus, UserRound, X } from 'lucide-react';
import { FaFacebookF, FaInstagram } from 'react-icons/fa';
import { cancelCustomerOrder, createRemoteOrder, deleteCustomerAccount, dismissFinalOrder, deleteRemoteGalleryItem, deleteRemoteOrder, deleteRemoteReview, deleteRemoteCategory, getAdminSession, getCustomerSession, listCustomerOrders, listRemoteOrders, loadAdminContent, loadPublicContent, registerCustomer, respondToPrice, savePublicReview, saveRemoteCategory, saveRemoteProductOverride, saveRemoteReview, saveRemoteSettings, sendSiteEmail, signInAdmin, signInCustomer, signOutAdmin, signOutCustomer, signedCustomerOrderPhoto, signedOrderPhoto, supabaseReady, updateAdminEmail, updateAdminPassword, updateCustomerEmail, updateCustomerPassword, updateRemoteGalleryItem, updateRemoteOrder, uploadRemoteGalleryPhotos } from './lib/supabase';
import { products } from './data/products';
import { reviews as initialReviews } from './data/reviews';
import { countryCallingCodes } from './data/countryCallingCodes';
import heroImage from './assets/hero.jpg';
import customImage from './assets/custom.jpg';
import aboutImage from './assets/about.jpg';
import ourStoryImage from './assets/our-story.jpg';
import logo from './assets/logo.png';
import './App.css';

const SUKKAR_MAP_PIN = '34.314331,36.924356';
const STORAGE = { orders: 'sukkar-orders', customerHiddenOrders: 'sukkar-customer-hidden-orders', adminHiddenOrders: 'sukkar-admin-hidden-orders', reviews: 'sukkar-reviews', settings: 'sukkar-settings', photos: 'sukkar-photos' };
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const normalizeOrderTimes = (orders) => orders.map((order) => ({ ...order, preferredPickupTime: order.preferredPickupTime || '', pickupDate: order.pickupDate || order.date || '', pickupTime: order.pickupTime || order.preferredPickupTime || '' }));
const categories = ['All treats', ...new Set(products.map((item) => item.category))];
const fileToDataUrl = (file) => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(file); });
const formatDate = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
const normalizeTimeValue = (value) => {
  const time = String(value || '').trim();
  const twelveHour = time.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (twelveHour) {
    let hours = Number(twelveHour[1]) % 12;
    if (twelveHour[3].toLowerCase() === 'pm') hours += 12;
    return `${String(hours).padStart(2, '0')}:${twelveHour[2]}`;
  }
  const twentyFourHour = time.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!twentyFourHour || Number(twentyFourHour[1]) > 23 || Number(twentyFourHour[2]) > 59) return '';
  return `${String(Number(twentyFourHour[1])).padStart(2, '0')}:${twentyFourHour[2]}`;
};
const formatCollectionTime = (value) => {
  const normalized = normalizeTimeValue(value);
  if (!normalized) return value || '';
  const [hour, minute] = normalized.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
};
const formatPrice = (value) => {
  const price = String(value || '').trim();
  if (!price) return '';
  return /\bSYP$/i.test(price) ? price : `${price} SYP`;
};
const currentOrderStatusLabel = (status, admin = false) => {
  if (admin) return status;
  return ({ 'Awaiting details': 'Request received', 'Awaiting price agreement': 'Price proposed' })[status] || status;
};

function CollectionTimePicker({ name, value = '', onChange, label = 'collection time', invalid = false }) {
  const rootRef = useRef(null);
  const normalized = normalizeTimeValue(value);
  const [parts, setParts] = useState(() => getTimeParts(normalized));
  const [selected, setSelected] = useState(Boolean(normalized));
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (normalized) {
      setParts(getTimeParts(normalized));
      setSelected(true);
    }
  }, [normalized]);
  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const updatePart = (part, nextValue) => {
    const next = { ...parts, [part]: nextValue };
    setParts(next);
    setSelected(true);
    onChange?.(makeTimeValue(next));
  };

  const hours = Array.from({ length: 12 }, (_, index) => String(index + 1));
  const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'));
  const shownTime = selected ? makeTimeValue(parts) : '';
  return <div className="preferred-time-picker" ref={rootRef}>
    <button className="preferred-time-trigger" type="button" aria-label={`Choose ${label}`} aria-haspopup="dialog" aria-expanded={open} aria-required="true" aria-invalid={invalid} aria-describedby={invalid ? 'preferred-time-error' : undefined} onClick={() => setOpen((current) => !current)}>
      {shownTime ? formatCollectionTime(shownTime) : 'Choose a time'} <ChevronDown size={15} />
    </button>
    {open && <div className="preferred-time-menu" role="dialog" aria-label={`Choose ${label}`}>
      <div className="preferred-time-wheels">
        <TimeWheelColumn label="Hour" options={hours} value={parts.hour} onChange={(next) => updatePart('hour', next)} />
        <TimeWheelColumn label="Minute" options={minutes} value={parts.minute} onChange={(next) => updatePart('minute', next)} />
        <TimeWheelColumn label="AM or PM" options={['AM', 'PM']} value={parts.period} onChange={(next) => updatePart('period', next)} />
        <div className="preferred-time-highlight" aria-hidden="true" />
      </div>
    </div>}
    <input type="hidden" name={name} value={shownTime} />
  </div>;
}

const getTimeParts = (value) => {
  if (!value) return { hour: '10', minute: '00', period: 'AM' };
  const [hours, minute] = value.split(':').map(Number);
  return { hour: String(hours % 12 || 12), minute: String(minute).padStart(2, '0'), period: hours >= 12 ? 'PM' : 'AM' };
};
const makeTimeValue = ({ hour, minute, period }) => {
  let hours = Number(hour) % 12;
  if (period === 'PM') hours += 12;
  return `${String(hours).padStart(2, '0')}:${minute}`;
};
function TimeWheelColumn({ label, options, value, onChange }) {
  const columnRef = useRef(null);
  const scrollTimer = useRef(null);
  const selectedIndex = Math.max(0, options.indexOf(value));
  useEffect(() => {
    if (columnRef.current) columnRef.current.scrollTop = selectedIndex * 24;
  }, [selectedIndex, options.join('|')]);
  const commitScroll = () => {
    if (!columnRef.current) return;
    const index = Math.min(options.length - 1, Math.max(0, Math.round(columnRef.current.scrollTop / 24)));
    if (options[index] !== value) onChange(options[index]);
  };
  return <div className="preferred-time-wheel" role="listbox" aria-label={label} tabIndex={0} ref={columnRef}
    onScroll={() => { clearTimeout(scrollTimer.current); scrollTimer.current = setTimeout(commitScroll, 110); }}
    onKeyDown={(event) => {
      const direction = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (!direction) return;
      event.preventDefault();
      const nextIndex = Math.min(options.length - 1, Math.max(0, selectedIndex + direction));
      onChange(options[nextIndex]);
    }}>
    <div className="preferred-time-spacer" />
    {options.map((option) => <div key={option} role="option" aria-selected={option === value} className={`preferred-time-option${option === value ? ' selected' : ''}`} onClick={() => onChange(option)}>{option}</div>)}
    <div className="preferred-time-spacer" />
  </div>;
}

function DatePickerDropdown({ name, minDate, required = false, value, onChange }) {
  const rootRef = useRef(null);
  const [selectedDate, setSelectedDate] = useState(value || '');
  const [open, setOpen] = useState(false);
  useEffect(() => { if (value !== undefined) setSelectedDate(value || ''); }, [value]);
  const minimumDate = minDate || '1970-01-01';
  const minimum = new Date(`${minimumDate}T12:00:00`);
  const [viewMonth, setViewMonth] = useState(() => new Date(minimum.getFullYear(), minimum.getMonth(), 1));
  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const monthName = viewMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const leadingDays = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells = [...Array(leadingDays).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  const minimumMonth = new Date(minimum.getFullYear(), minimum.getMonth(), 1);
  const selectedLabel = selectedDate
    ? new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
    : '';
  const dateValue = (day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return <div className="date-picker-dropdown" ref={rootRef}>
    <button className="date-picker-trigger" type="button" aria-haspopup="dialog" aria-expanded={open} aria-required={required} onClick={() => { if (!open) { const shownDate = selectedDate ? new Date(`${selectedDate}T12:00:00`) : minimum; setViewMonth(new Date(shownDate.getFullYear(), shownDate.getMonth(), 1)); } setOpen((current) => !current); }}>
      {selectedLabel || 'Choose a date'} <CalendarDays size={15} />
    </button>
    {open && <div className="date-picker-menu" role="dialog" aria-label="Choose collection date">
      <div className="date-picker-heading">
        <button type="button" aria-label="Previous month" disabled={viewMonth <= minimumMonth} onClick={() => setViewMonth(new Date(year, month - 1, 1))}><ChevronLeft size={16} /></button>
        <strong>{monthName}</strong>
        <button type="button" aria-label="Next month" onClick={() => setViewMonth(new Date(year, month + 1, 1))}><ChevronRight size={16} /></button>
      </div>
      <div className="date-picker-grid">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => <span key={`${day}-${index}`} className="date-picker-weekday">{day}</span>)}
        {calendarCells.map((day, index) => day === null
          ? <span className="date-picker-empty" key={`empty-${index}`} />
          : <button key={day} type="button" disabled={dateValue(day) < minimumDate} className={dateValue(day) === selectedDate ? 'selected' : ''} onClick={() => { const nextDate = dateValue(day); setSelectedDate(nextDate); onChange?.(nextDate); setOpen(false); }}>{day}</button>)}
      </div>
    </div>}
    <input type="hidden" name={name} value={selectedDate} />
  </div>;
}

function usePublicContent(session) {
  const [content, setContent] = useState(null);
  useEffect(() => {
    if (!supabaseReady) return undefined;
    let active = true;
    loadPublicContent(session).then((value) => { if (active) { write(STORAGE.settings, value.settings || {}); setContent(value); } }).catch((error) => console.error('Could not load shared site content:', error));
    return () => { active = false; };
  }, [session]);
  return content;
}

function Header() {
  const [open, setOpen] = useState(false);
  const [customer, setCustomer] = useState(getCustomerSession);
  const navRef = useRef(null);
  const toolsRef = useRef(null);
  useEffect(() => {
    const updateCustomer = () => setCustomer(getCustomerSession());
    window.addEventListener('sukkar-customer-auth', updateCustomer);
    return () => window.removeEventListener('sukkar-customer-auth', updateCustomer);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsidePress = (event) => {
      if (!navRef.current?.contains(event.target) && !toolsRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress);
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);
  const links = [['Home', '/', House], ['Our story', '/about', BookOpen], ['Gallery', '/gallery', Images], ['Reviews', '/reviews', Star], ['My order', '/my-orders', ClipboardList], ['Contact', '/contact', Mail]];
  return <header className="site-header"><Link to="/" className="brand" aria-label="Sukkar Chocolate home"><img src={logo} alt="Sukkar Chocolate" /></Link><nav ref={navRef} className={open ? 'main-nav nav-open' : 'main-nav'} onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>{links.map(([label, path, Icon]) => <NavLink key={path} to={path} end={path === '/'} onClick={() => setOpen(false)}><Icon className="nav-item-icon" size={16}/><span>{label}</span></NavLink>)}{customer ? <button className="customer-signout" onClick={() => { signOutCustomer(); setCustomer(null); setOpen(false); window.dispatchEvent(new Event('sukkar-customer-auth')); }}><LogOut className="nav-item-icon" size={16}/><span>Sign out</span></button> : <><NavLink to="/sign-in" onClick={() => setOpen(false)}><LogIn className="nav-item-icon" size={16}/><span>Sign in</span></NavLink><NavLink to="/register" onClick={() => setOpen(false)}><UserPlus className="nav-item-icon" size={16}/><span>Register</span></NavLink></>}<div className="nav-primary-actions">{customer && <NavLink className="account-nav-icon" to="/account" aria-label="Account settings" title="Account settings" onClick={() => setOpen(false)}><UserRound size={20}/></NavLink>}<Link className="nav-order" to="/custom" onClick={() => setOpen(false)}><ShoppingBag className="nav-item-icon" size={16}/><span>Make an order</span> <ArrowRight size={15}/></Link></div></nav><div className="header-tools" ref={toolsRef}>{customer && <NavLink className="account-nav-icon mobile-account-nav-icon" to="/account" aria-label="Account settings" title="Account settings" onClick={() => setOpen(false)}><UserRound size={20}/></NavLink>}<button className="menu-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button></div></header>;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname, hash]);
  return null;
}

function Footer() {
  const shared = usePublicContent();
  const settings = shared?.settings || read(STORAGE.settings, {});
  return <footer className="site-footer"><div className="footer-main"><div><img className="footer-brand" src={logo} alt="Sukkar Chocolate"/><p>Little handmade moments,<br/>made to be shared.</p></div><div><h3>Explore</h3><Link to="/gallery">The gallery</Link><Link to="/about">Our story</Link><Link to="/reviews">Kind words</Link><Link to="/my-orders">My order</Link></div><div><h3>Have a sweet idea?</h3><p>Tell us what you’re dreaming of.</p><Link className="footer-link" to="/custom"><span>Create a custom order</span><ArrowRight size={15}/></Link></div><div><h3>Find us</h3><p><Phone size={15}/> {settings.phone || '+963 982 769 168'}</p>{settings.email && <a className="social-link" href={`mailto:${settings.email}`}><Mail size={15}/> {settings.email}</a>}<Link className="social-link" to="/#location"><MapPin size={15}/> {settings.address || 'Sadad, Homs, Syria'}</Link><div className="footer-social-icons"><a href="https://www.instagram.com/sukkar_chocolate/" target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram"><FaInstagram size={19}/></a><a href="https://www.facebook.com/share/1B7mhzjcAi/" target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook"><FaFacebookF size={18}/></a></div></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Sukkar Chocolate</span><span>Handmade with love</span></div></footer>;
}

function ButtonLink({ to, children, className = '' }) { return <Link className={`button ${className}`} to={to}>{children}<ArrowRight size={16}/></Link>; }

function PageIntro({ eyebrow, title, text }) { return <section className="page-intro"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{text && <p>{text}</p>}</section>; }

function PhoneNumberField() {
  return <label>Phone number<span className="phone-number-fields"><select name="phoneCountryCode" defaultValue="+963" aria-label="Country calling code" required>{countryCallingCodes.map(([country, code]) => <option key={`${country}-${code}`} value={code}>{country} ({code})</option>)}</select><input name="phone" type="tel" required autoComplete="tel-national" inputMode="tel" placeholder="Phone number"/></span></label>;
}

const readPhone = (data) => `${data.get('phoneCountryCode')} ${data.get('phone')}`;

function PasswordInput({ id, ...props }) {
  const [visible, setVisible] = useState(false);
  return <span className="password-input-wrap"><input id={id} {...props} type={visible ? 'text' : 'password'} /><button className="password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} aria-controls={id} onClick={() => setVisible((value) => !value)}>{visible ? <EyeOff size={17} aria-hidden="true"/> : <Eye size={17} aria-hidden="true"/>}</button></span>;
}

function CustomerAuth({ register = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedNext = new URLSearchParams(location.search).get('next') || '/';
  const next = requestedNext.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/';
  const emailVerified = new URLSearchParams(location.search).get('verified') === '1';
  const accountDeleted = new URLSearchParams(location.search).get('deleted') === '1';
  const [error, setError] = useState('');
  const [message, setMessage] = useState(accountDeleted ? 'Your account, orders, and uploaded reference photos were permanently deleted.' : emailVerified ? 'Your email is verified. You can now sign in.' : '');
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [sending, setSending] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError('');
    setMessage('');
    setSending(true);
    try {
      if (register) {
        const fullName = `${data.get('firstName').trim()} ${data.get('lastName').trim()}`;
        const confirmationUrl = new URL(`${import.meta.env.BASE_URL}sign-in`, window.location.origin);
        confirmationUrl.searchParams.set('verified', '1');
        confirmationUrl.searchParams.set('next', next);
        const result = await registerCustomer(fullName, data.get('email'), data.get('password'), confirmationUrl.toString());
        const session = result.session || result;
        if (session.access_token) {
          localStorage.setItem('sukkar-customer-session', JSON.stringify(session));
          window.dispatchEvent(new Event('sukkar-customer-auth'));
          navigate(next);
        } else {
          setRegistrationComplete(true);
          setMessage('Your account was created successfully. We sent you a confirmation email. Verify your email address, then sign in.');
          form.reset();
        }
      } else {
        await signInCustomer(data.get('email'), data.get('password'));
        window.dispatchEvent(new Event('sukkar-customer-auth'));
        navigate(next);
      }
    } catch (cause) {
      setError(cause.message || 'We could not complete that request. Please try again.');
    } finally {
      setSending(false);
    }
  };
  return (
    <main className="inner-page account-page">
      <div className="account-layout">
        <section className="account-form-area">
          <section className="form-panel account-panel">
            <span className="eyebrow">{register ? 'A warm welcome to Sukkar' : 'Good to see you again'}</span>
            <h2>{register ? registrationComplete ? 'Check your email' : 'Create your account' : accountDeleted ? 'Account deleted' : 'Welcome back'}</h2>
            <p className="account-form-intro">{register ? registrationComplete ? 'Follow the confirmation link in your email. You’ll return here to sign in.' : 'A few details and you’ll be ready to order something sweet.' : accountDeleted ? 'You can create a new account whenever you’re ready.' : emailVerified ? 'Your email is confirmed. Sign in to continue.' : 'Sign in to see your orders and continue where you left off.'}</p>
            {!supabaseReady && <p className="account-notice">Preview account: saved only in this browser for testing. It is not a live account.</p>}
            {!registrationComplete && <form className="form-grid" onSubmit={submit}>
              {register && <>
                <label>First name<input name="firstName" required maxLength="40" autoComplete="given-name" placeholder="First name" /></label>
                <label>Last name<input name="lastName" required maxLength="40" autoComplete="family-name" placeholder="Last name" /></label>
              </>}
              <label className="full-field">Email address<input name="email" type="email" required autoComplete="email" placeholder="you@example.com" /></label>
              <label className="full-field">Password<PasswordInput id="customer-password" name="password" required minLength="8" autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'At least 8 characters' : 'Your password'} /></label>
              <button className="button account-submit" type="submit" disabled={sending}>{sending ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={15} /></button>
            </form>}
            {registrationComplete ? <Link className="button account-submit" to={`/sign-in?next=${encodeURIComponent(next)}`}>Go to sign in <ArrowRight size={15}/></Link> : <p className="account-switch">{register ? 'Already have an account?' : 'New to Sukkar?'} <Link to={`${register ? '/sign-in' : '/register'}?next=${encodeURIComponent(next)}`}>{register ? 'Sign in' : 'Create an account'}</Link></p>}
          </section>
          {message && <p className="success-message account-success-outside" role="status">{message}</p>}
          {error && <p className="error-message account-error-outside" role="alert">{error}</p>}
        </section>
      </div>
    </main>
  );
}

function OrderNote({ compact = false }) { return <div className={`order-note ${compact ? 'compact' : ''}`}><span className="note-icon"><Clock3 size={19}/></span><div><strong>Made just for you, with a little time</strong><p>Please place your order at least 3 days before collection. We’ll agree the price together by email before we begin, and you can pay when you collect.</p></div></div>; }

function AdminAccordionHeader({ id, eyebrow, title, description, open, onToggle, action, singleLineTitle = false }) {
  return <div className="admin-section-title"><div><span className="eyebrow">{eyebrow}</span><h2><button className={`admin-accordion-toggle${open ? ' open' : ''}${singleLineTitle ? ' single-line' : ''}`} type="button" aria-expanded={open} aria-controls={`${id}-content`} onClick={onToggle}><ChevronDown size={20}/><span>{title}</span></button></h2>{description && <p>{description}</p>}</div>{action && <div className="admin-section-action">{action}</div>}</div>;
}

function ReviewCarousel({ reviews }) {
  const [index, setIndex] = useState(0);
  if (!reviews.length) return <div className="empty-reviews review-home-card"><span>♡</span><p>We’re waiting for the first kind words. Have ordered from Sukkar? We’d love to hear from you.</p><Link to="/reviews">Leave a review <ArrowRight size={15}/></Link></div>;
  const review = reviews[index % reviews.length];
  return <div className="review-carousel-wrap"><div className="review-carousel review-home-card"><p className="review-by">{review.name}</p><ReviewStars rating={review.rating}/><blockquote>{review.quote}</blockquote><div className="carousel-controls"><button aria-label="Previous review" onClick={() => setIndex((index - 1 + reviews.length) % reviews.length)}><ChevronLeft/></button><button aria-label="Next review" onClick={() => setIndex((index + 1) % reviews.length)}><ChevronRight/></button></div></div><div className="review-carousel-dots" role="group" aria-label="Choose a review">{reviews.map((item, dotIndex)=><button key={item.id || `${item.name}-${dotIndex}`} type="button" className={dotIndex===index?'active':''} aria-label={`Show review ${dotIndex+1} of ${reviews.length}`} aria-pressed={dotIndex===index} onClick={()=>setIndex(dotIndex)}/>)}</div></div>;
}

function ReviewStars({ rating }) {
  const score = Number(rating) || 0;
  return <span className="review-stars" role="img" aria-label={score ? `${score} out of 5 stars` : 'No star rating provided'}>{Array.from({ length: 5 }, (_, index) => <span key={index} className={index < score ? 'filled' : ''}>★</span>)}</span>;
}

function OrderPhotos({ paths, previews, session, customer = false }) {
  const [links,setLinks]=useState([]); const [error,setError]=useState('');
  const [selectedPhoto,setSelectedPhoto]=useState('');
  useEffect(() => {
    let active = true;
    if (previews?.length || !paths?.length) { setLinks([]); return () => { active = false; }; }
    const photoSession = customer ? getCustomerSession() : session;
    const signPhoto = customer ? signedCustomerOrderPhoto : signedOrderPhoto;
    Promise.all(paths.map(path => signPhoto(path, photoSession)))
      .then(urls => { if (active) { setLinks(urls); setError(''); } })
      .catch(() => { if (active) setError('Could not load photo previews. Check Supabase Storage permissions.'); });
    return () => { active = false; };
  }, [paths, previews, session, customer]);
  useEffect(() => {
    if (!selectedPhoto) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') setSelectedPhoto(''); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedPhoto]);
  const photoUrls = previews?.length ? previews : links;
  if (!paths?.length && !photoUrls.length) return <span>None attached</span>;
  return <span className="order-photo-list">{error&&<small>{error}</small>}{photoUrls.length > 0 ? <span className="order-photo-previews">{photoUrls.map((url,index)=><button type="button" key={`${index}-${url.slice(0,32)}`} onClick={()=>setSelectedPhoto(url)} aria-label={`Enlarge reference photo ${index+1}`}><img src={url} alt={`Order reference ${index+1}`}/></button>)}</span> : <small>Loading photo previews…</small>}<small>{(paths?.length || photoUrls.length)} {(paths?.length || photoUrls.length)===1?'photo':'photos'} attached</small>{selectedPhoto&&<span className="lightbox order-photo-lightbox" role="dialog" aria-modal="true" aria-label="Order reference photo" onClick={()=>setSelectedPhoto('')}><button className="lightbox-close" type="button" aria-label="Close enlarged photo" onClick={()=>setSelectedPhoto('')}><X/></button><img src={selectedPhoto} alt="Enlarged order reference" onClick={(event)=>event.stopPropagation()}/></span>}</span>;
}

function Home() {
  const shared = usePublicContent();
  const localSettings = read(STORAGE.settings, {});
  const location = shared?.settings?.address || localSettings.address || 'Sadad, Homs, Syria';
  const mapLocation = shared?.settings?.mapLocation || localSettings.mapLocation || SUKKAR_MAP_PIN;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapLocation)}`;
  const homeProducts = products.map((item) => ({ ...item, image: shared?.overrides?.[item.id]?.image || item.image }));
  const reviewItems = shared?.reviews || read(STORAGE.reviews, initialReviews);
  return <main><section className="hero-section" style={{ '--hero-image': `url(${heroImage})` }}><div className="hero-copy"><h1>Make a moment<br/>a little <em>sweeter.</em></h1><p>Personalised chocolate and celebration treats, made by hand for the people and days you love.</p><div className="hero-actions"><ButtonLink to="/custom">Create a custom order</ButtonLink><Link className="button button-outline" to="/gallery">View gallery <ArrowDown size={15}/></Link></div></div></section>
    <section className="intro-band"><span className="eyebrow">Handmade with love</span><p>From a name spelled in chocolate to a whole celebration table, tell us what you have in mind. <em>We’ll make it yours.</em></p></section>
    <section className="story-strip"><div className="story-copy"><h2>Made by hand.<br/><em>Made for your moment.</em></h2><p>Every order begins with your idea. We shape, decorate and finish each piece with care, so it feels just right for the person receiving it.</p><ButtonLink to="/about" className="button-outline">My story</ButtonLink></div><div className="story-image"><img src={aboutImage} alt="Handmade chocolate treats prepared for a special occasion"/><span>Made with care, one order at a time</span></div></section>
    <section className="occasions-section" id="occasions"><div className="section-heading"><div><h2>Sweetness for <em>every occasion.</em></h2></div><Link className="text-link" to="/gallery">Explore all the treats <ArrowRight size={16}/></Link></div><div className="occasion-cards">{[{ label:'Birthdays', photo:homeProducts[0]?.image, sub:'A little extra happy'},{label:'Baby showers', photo:homeProducts[17]?.image, sub:'For the newest arrival'},{label:'Just because', photo:homeProducts[19]?.image, sub:'No reason needed'}].map((item, i)=><Link to="/gallery" className={`occasion-card occasion-${i+1}`} key={item.label}><img src={item.photo} alt=""/><div><span>{item.sub}</span><h3>{item.label}</h3></div><ArrowRight size={17}/></Link>)}</div></section>
    <section className="custom-feature"><div className="custom-photo"><img src={customImage} alt="Handmade chocolate gift boxes decorated for a baptism"/></div><div className="custom-feature-copy"><h2>Tell us what<br/>you’re <em>imagining.</em></h2><p>Send a description, a reference photo and your collection date. We’ll talk through the details and price together before anything is made.</p><ButtonLink to="/custom">Start a custom order</ButtonLink><span className="small-note">A few words or a full moodboard — either is lovely.</span></div></section>
    <section className="promise-section"><div className="promise-heading"><span className="eyebrow">Good to know</span><h2>A few things before<br/><em>your first taste.</em></h2></div><div className="promise-content"><OrderNote compact/><div className="faq-mini"><h3>What about allergies?</h3><p>Please include any allergies in your request. We’ll confirm the ingredients and whether we can accommodate them before you place your order.</p><Link to="/contact">Ask us a question <ArrowRight size={14}/></Link></div></div></section>
    <section className="reviews-section"><div className="reviews-heading"><span className="eyebrow">A few kind words</span><h2>From our table <em>to yours.</em></h2><Link to="/reviews" className="text-link">Read all reviews <ArrowRight size={15}/></Link></div><ReviewCarousel reviews={reviewItems.slice(0, 5)}/></section>
    <section className="home-location" id="location"><div className="home-location-copy"><span className="eyebrow">Find Sukkar</span><h2>A little sweetness,<br/><em>close to home.</em></h2><p>Visit us in person or open the map for directions to our location.</p><div className="home-location-address"><MapPin size={17}/><span>{location}</span></div><a className="button" href={directionsUrl} target="_blank" rel="noreferrer">Get directions <ArrowRight size={16}/></a></div><div className="home-location-map"><iframe title={`Map showing Sukkar Chocolate at ${location}`} src={`https://maps.google.com/maps?q=${encodeURIComponent(mapLocation)}&z=16&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen /></div></section>
    </main>;
}

function About() { return <main className="inner-page"><PageIntro eyebrow="The hands behind the chocolate" title={<>A little story,<br/><em>made with love.</em></>} text="Sukkar began with a love of chocolate and the happiness that comes with sharing something made just for you."/><section className="about-layout"><div className="about-photo"><img src={ourStoryImage} alt="Sukkar’s chocolatier preparing handmade chocolate in her workshop"/><span>Handmade with care at Sukkar</span></div><div className="about-copy"><span className="eyebrow">Our story</span><h2>Small beginnings.<br/><em>Sweet intentions.</em></h2><p>Sukkar grew from a simple thought: the best gifts feel personal. A favourite colour, a name, a tiny detail only you would know — those are the things that make a treat feel like it belongs to someone.</p><p>Today, each order is still made by hand. We listen to your idea, share the details and make your chocolate especially for the occasion.</p><p>Thank you for being part of our story. We’re glad you’re here.</p><ButtonLink to="/custom">Make something together</ButtonLink></div></section><OrderNote/></main>; }

function Gallery() {
  const shared = usePublicContent();
  const [active, setActive] = useState('All treats');
  const [selected, setSelected] = useState(null);
  const extra = read(STORAGE.photos, []);
  const overrides = shared?.overrides || read('sukkar-photo-categories', {});
  const descriptions = read('sukkar-photo-descriptions', {});
  const names = read('sukkar-photo-names', {});
  const removed = new Set(read('sukkar-removed-photos', []));
  const remoteExtra = shared?.gallery || [];
  const items = [...products, ...extra, ...remoteExtra].map((item) => {
    const override = overrides[item.id];
    return { ...item, name: override?.name ?? names[item.id] ?? item.name, category: override?.category || item.category, description: override?.description ?? descriptions[item.id] ?? item.description, image: override?.image || item.image, isVisible: override?.is_visible ?? !removed.has(item.id) };
  }).filter((item) => item.isVisible && !removed.has(item.id));
  const filters = ['All treats', ...(shared?.categories || read('sukkar-categories', categories).filter((item) => item !== 'All treats'))];
  const shown = active === 'All treats' ? items : items.filter((item) => item.category === active);
  return <main className="inner-page"><PageIntro eyebrow="Our chocolates" title={<>A gallery of <em>little joys.</em></>} text="Every piece is made to order, so colours and details can be tailored to your celebration."/><div className="filter-row" aria-label="Filter gallery">{filters.map((category) => <button key={category} className={active===category?'filter-chip active':'filter-chip'} onClick={()=>setActive(category)}>{category}</button>)}</div><div className="gallery-grid">{shown.map((item, i)=><button className={`gallery-item gallery-item-${i%6}`} key={item.id || item.name} onClick={()=>setSelected(item)}><img src={item.image} alt={item.name || 'Handmade Sukkar treat'}/><span className="gallery-caption"><span>{item.category}</span><strong>{item.name || 'A Sukkar creation'}</strong></span></button>)}</div>{shown.length===0&&<p className="empty-state">More treats are on the way. Choose another collection to explore.</p>}{selected&&<div className="lightbox" role="dialog" aria-modal="true" aria-label={selected.name} onClick={()=>setSelected(null)}><button className="lightbox-close" aria-label="Close"><X/></button><img src={selected.image} alt={selected.name}/><div><span className="eyebrow">{selected.category}</span><h2>{selected.name}</h2><Link className="button" to="/custom">Ask about a custom version <ArrowRight size={15}/></Link></div></div>}</main>;
}

function Reviews() {
  const shared = usePublicContent();
  const [items, setItems] = useState(()=>read(STORAGE.reviews, initialReviews));
  const [visibleCount, setVisibleCount] = useState(6);
  useEffect(() => { if (shared?.reviews) setItems(shared.reviews); }, [shared]);
  const [submitted, setSubmitted] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingError, setRatingError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [reviewRetryAfterSeconds, setReviewRetryAfterSeconds] = useState(null);
  useEffect(() => {
    if (reviewRetryAfterSeconds === null || reviewRetryAfterSeconds <= 0) return undefined;
    const countdown = window.setInterval(() => setReviewRetryAfterSeconds((remaining) => Math.max(0, remaining - 1)), 1000);
    return () => window.clearInterval(countdown);
  }, [reviewRetryAfterSeconds]);
  const retryTimeLabel = (seconds) => {
    const minutes = Math.max(1, Math.ceil(seconds / 60));
    if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}${remainingMinutes ? ` and ${remainingMinutes} ${remainingMinutes === 1 ? 'minute' : 'minutes'}` : ''}`;
  };
  const addReview = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitError('');
    setReviewRetryAfterSeconds(null);
    setSubmitted(false);
    if (!rating) { setRatingError('Please choose a star rating.'); return; }
    setRatingError('');
    const data = new FormData(form);
    const review = { id: crypto.randomUUID(), name: data.get('name'), quote: data.get('review'), rating, website: data.get('website') };
    try {
      if (supabaseReady) await savePublicReview(review);
      else { const next = [review, ...items]; write(STORAGE.reviews,next); setItems(next); }
      setSubmitted(true); setRating(0); setRatingError(''); form.reset();
    } catch (error) {
      if (error?.status === 429) {
        setSubmitError("You've reached the review limit. Please try again later.");
        setReviewRetryAfterSeconds(error.retryAfterSeconds);
      } else setSubmitError('We could not submit your review. Please try again.');
    }
  };
  const visibleItems = items.slice(0, visibleCount);
  const remainingReviews = items.length - visibleItems.length;
  const nextReviewCount = Math.min(6, remainingReviews);
  return <main className="inner-page"><PageIntro eyebrow="Notes from our customers" title={<>The sweetest <em>words.</em></>} text="A little note after a special day means the world to us."/><div className="reviews-list" id="customer-reviews">{items.length ? visibleItems.map((review)=><article className="review-card" key={review.id}><span className="review-by">{review.name}</span><ReviewStars rating={review.rating}/><p>{review.quote}</p></article>) : <div className="empty-state">No reviews yet. Be the first to share a little note.</div>}</div>{visibleCount > 6 || remainingReviews > 0 ? <div className="reviews-load-more">{visibleCount > 6 && <button className="button button-outline" type="button" aria-controls="customer-reviews" onClick={() => setVisibleCount(6)}>Show less</button>}{remainingReviews > 0 && <button className="button button-outline" type="button" aria-controls="customer-reviews" onClick={() => setVisibleCount((count) => count + 6)}>Show {nextReviewCount} more {nextReviewCount === 1 ? 'review' : 'reviews'}</button>}</div> : null}<section className="form-panel review-form-panel" id="write-review"><span className="eyebrow">Leave a little note</span><h2>How was your <em>Sukkar?</em></h2><form onSubmit={addReview} className="form-grid"><label className="email-honeypot" aria-hidden="true">Website<input name="website" tabIndex="-1" autoComplete="off"/></label><label>Your name<input name="name" required maxLength="60" placeholder="The name you’d like us to use"/></label><fieldset className="full-field review-rating-field"><legend>Your rating</legend><div className="rating-picker" role="group" aria-label="Choose a star rating">{[1,2,3,4,5].map((stars)=><button key={stars} type="button" className={stars <= rating ? 'rating-star selected' : 'rating-star'} aria-label={`${stars} ${stars===1?'star':'stars'}`} aria-pressed={rating===stars} onClick={()=>{setRating(stars);setRatingError('');}}>{stars <= rating ? '★' : '☆'}</button>)}</div>{ratingError&&<small className="error-message" role="alert">{ratingError}</small>}</fieldset><label className="full-field">Your review<textarea name="review" required maxLength="500" rows="4" placeholder="Tell us what made it special…"/></label><button className="button" type="submit">Share your review <ArrowRight size={16}/></button></form></section>{submitted&&<p className="success-message review-success-outside" role="status">{supabaseReady ? 'Thank you — your review has been sent for approval.' : 'Thank you — your kind words have been added.'}</p>}{submitError&&<p className="error-message review-error-outside" role="alert">{submitError}{reviewRetryAfterSeconds !== null && <><br/><span>{reviewRetryAfterSeconds > 0 ? `You can submit again in ${retryTimeLabel(reviewRetryAfterSeconds)}.` : 'You can try submitting again now.'}</span></>}</p>}</main>;
}

function CustomOrder() {
  const [done, setDone] = useState(null); const [error,setError]=useState(''); const [sending,setSending]=useState(false);
  const [preferredTimeError, setPreferredTimeError] = useState('');
  const [hasAllergies, setHasAllergies] = useState('no');
  const [customerSession, setCustomerSession] = useState(getCustomerSession);
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [photoSelectionError, setPhotoSelectionError] = useState('');
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);
  const [activeGalleryCategory, setActiveGalleryCategory] = useState('All treats');
  const [uploadPreviewUrls, setUploadPreviewUrls] = useState({});
  const shared = usePublicContent();
  const extraGalleryPhotos = read(STORAGE.photos, []);
  const galleryOverrides = shared?.overrides || read('sukkar-photo-categories', {});
  const galleryDescriptions = read('sukkar-photo-descriptions', {});
  const galleryNames = read('sukkar-photo-names', {});
  const removedGalleryPhotos = new Set(read('sukkar-removed-photos', []));
  const websiteGalleryPhotos = [...products, ...extraGalleryPhotos, ...(shared?.gallery || [])].map((item) => {
    const override = galleryOverrides[item.id];
    return { ...item, name: override?.name ?? galleryNames[item.id] ?? item.name, category: override?.category || item.category, description: override?.description ?? galleryDescriptions[item.id] ?? item.description, image: override?.image || item.image, isVisible: override?.is_visible ?? !removedGalleryPhotos.has(item.id) };
  }).filter((item) => item.isVisible && !removedGalleryPhotos.has(item.id));
  const galleryCategories = ['All treats', ...new Set(websiteGalleryPhotos.map((item) => item.category).filter(Boolean))];
  const visibleWebsiteGalleryPhotos = activeGalleryCategory === 'All treats' ? websiteGalleryPhotos : websiteGalleryPhotos.filter((item) => item.category === activeGalleryCategory);
  useEffect(() => {
    const previews = Object.fromEntries(selectedPhotos.filter((photo) => photo.kind === 'upload').map((photo) => [photo.id, URL.createObjectURL(photo.file)]));
    setUploadPreviewUrls(previews);
    return () => Object.values(previews).forEach((url) => URL.revokeObjectURL(url));
  }, [selectedPhotos]);
  useEffect(() => {
    if (!showPhotoGallery) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') setShowPhotoGallery(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showPhotoGallery]);
  useEffect(() => { const syncSession = () => setCustomerSession(getCustomerSession()); window.addEventListener('sukkar-customer-auth', syncSession); return () => window.removeEventListener('sukkar-customer-auth', syncSession); }, []);
  if (!customerSession?.access_token) return <main className="inner-page account-page"><PageIntro eyebrow="Before you order" title={<>Sign in to <em>make it yours.</em></>} text="Please sign in or register before sending a custom order request."/><section className="form-panel account-panel account-gate"><p>{supabaseReady ? 'Your order details will be submitted securely with your account.' : 'Preview mode: create a test account to try the order flow. Preview orders stay in this browser.'}</p><div className="account-gate-actions"><Link className="button" to="/sign-in?next=%2Fcustom">Sign in <ArrowRight size={15}/></Link><Link className="button button-outline" to="/register?next=%2Fcustom">Create account <ArrowRight size={15}/></Link></div></section></main>;
  const addDevicePhotos = (event) => {
    const incoming = [...(event.currentTarget.files || [])];
    if (!incoming.length) return;
    const availableSlots = Math.max(0, 5 - selectedPhotos.length);
    const accepted = incoming.slice(0, availableSlots).map((file) => ({ kind: 'upload', id: crypto.randomUUID(), name: file.name, file }));
    if (accepted.length) setSelectedPhotos((current) => [...current, ...accepted].slice(0, 5));
    setPhotoSelectionError(incoming.length > availableSlots ? `You can attach up to 5 photos. Only ${availableSlots} more could be added.` : '');
    event.currentTarget.value = '';
  };
  const toggleWebsiteGalleryPhoto = (item) => {
    const selected = selectedPhotos.some((photo) => photo.kind === 'website-gallery' && photo.id === item.id);
    if (selected) {
      setSelectedPhotos((current) => current.filter((photo) => !(photo.kind === 'website-gallery' && photo.id === item.id)));
      setPhotoSelectionError('');
    } else if (selectedPhotos.length >= 5) {
      setPhotoSelectionError('You can attach up to 5 photos. Remove one to choose another.');
    } else {
      setSelectedPhotos((current) => [...current, { kind: 'website-gallery', id: item.id, name: item.name || 'Sukkar gallery photo', image: item.image }]);
      setPhotoSelectionError('');
    }
  };
  const removeSelectedPhoto = (id) => {
    setSelectedPhotos((current) => current.filter((photo) => photo.id !== id));
    setPhotoSelectionError('');
  };
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const files = selectedPhotos;
    if (files.length > 5) return;
    const collectionDate = data.get('date');
    if (!collectionDate) { setError('Choose a collection date.'); return; }
    const preferredPickupTime = data.get('pickupTime');
    if (!preferredPickupTime) {
      setPreferredTimeError('Choose a preferred collection time.');
      return;
    }
    setPreferredTimeError('');
    setSending(true);
    setError('');
    const order = { id: `SK-${crypto.randomUUID().slice(0,8).toUpperCase()}`, firstName:data.get('firstName'), lastName:data.get('lastName'), name:[data.get('firstName'), data.get('lastName')].filter(Boolean).join(' '), phone:readPhone(data), email:data.get('email'), customerUserId:customerSession.user.id, description:data.get('description'), date:collectionDate, pickupDate:collectionDate, preferredPickupTime, allergies:hasAllergies === 'yes' ? data.get('allergies') : 'No', photoNames:files.map((photo)=>photo.kind === 'upload' ? photo.file.name : photo.name), status:'Awaiting details', cost:'', pickupTime:preferredPickupTime, createdAt:new Date().toISOString() };
    try {
      const uploadFiles = await Promise.all(files.map(async (photo) => {
        if (photo.kind === 'upload') return photo.file;
        const response = await fetch(photo.image);
        if (!response.ok) throw new Error(`Could not prepare “${photo.name}” from the Sukkar gallery. Please choose it again.`);
        const blob = await response.blob();
        const type = blob.type || 'image/jpeg';
        const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' }[type] || 'jpg';
        const safeName = photo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 42) || 'sukkar-gallery-photo';
        return new File([blob], `${safeName}.${extension}`, { type });
      }));
      const localPreviews = await Promise.all(files.map((photo) => photo.kind === 'website-gallery' ? photo.image : fileToDataUrl(photo.file)));
      const savedOrder = supabaseReady ? await createRemoteOrder(order, uploadFiles, customerSession) : { ...order, trackingToken: crypto.randomUUID(), photoPaths: [], photoPreviews: localPreviews };
      const saved=read(STORAGE.orders,[]);
      write(STORAGE.orders,[{...savedOrder,photoNames:order.photoNames},...saved]);
      let emailError = '';
      try { await sendSiteEmail('order_submitted', { orderId: order.id }, customerSession); }
      catch (cause) { emailError = cause.message || 'We could not email Sukkar. Please contact us using the email address on the site.'; }
      setDone({ ...order, emailError });
      form.reset();
      setHasAllergies('no');
      setSelectedPhotos([]);
      setPhotoSelectionError('');
      setShowPhotoGallery(false);
    } catch (cause) {
      setError(cause.message || 'We could not save your request. Please try again.');
    } finally { setSending(false); }
  };
  if (done) return <main className="inner-page order-success-page"><section className="order-success-card" role="status"><div className="order-success-icon"><Check size={31} strokeWidth={2.5}/></div><span className="eyebrow">Order request received</span><h1>Your idea is on its way to Sukkar.</h1><p>Thank you, {done.firstName}. We’ve received your custom order request. Sukkar will email you about the price before making your treat.</p><div className="order-success-reference"><span>Order reference</span><strong>{done.id}</strong></div>{done.emailError ? <p className="order-success-email-error" role="alert">Your request is saved, but the confirmation email could not be sent. You can still follow your order below.</p> : <p className="order-success-email-note">A confirmation email has been sent to you.</p>}<div className="order-success-actions"><Link className="button button-outline" to="/gallery">Continue shopping <ArrowRight size={16}/></Link><Link className="button" to="/my-orders">View my order <ArrowRight size={16}/></Link></div></section></main>;
  return <main className="inner-page order-page"><PageIntro eyebrow="A treat that starts with your idea" title={<>Let’s make it <em>yours.</em></>} text="Tell us what you’re picturing and when you’d like to collect it. Add up to five photos from your device or the Sukkar gallery."/><div className="order-layout"><section className="form-panel"><form onSubmit={submit} className="form-grid">
    <label>First name<input name="firstName" required autoComplete="given-name" defaultValue={customerSession.user?.user_metadata?.full_name?.split(' ')[0] || ''} placeholder="Your first name"/></label><label>Last name<input name="lastName" required autoComplete="family-name" defaultValue={customerSession.user?.user_metadata?.full_name?.split(' ').slice(1).join(' ') || ''} placeholder="Your last name"/></label><PhoneNumberField/><label>Email address<input name="email" type="email" required autoComplete="email" defaultValue={customerSession.user?.email || ''} placeholder="you@example.com"/></label>
    <div className="date-field-label"><span>Date you need your order by</span><DatePickerDropdown name="date" minDate={new Date(Date.now()+3*86400000).toISOString().slice(0,10)} required/></div><div className="time-field-label"><span>Time you need your order by</span><CollectionTimePicker name="pickupTime" label="time you need your order by" invalid={Boolean(preferredTimeError)} onChange={() => setPreferredTimeError('')}/>{preferredTimeError ? <small id="preferred-time-error" className="time-field-error" role="alert">{preferredTimeError}</small> : <small className="time-field-note">Choose when you'd like your order to be with you. We'll make sure it's ready before then.</small>}</div>
    <label className="full-field">Describe your idea<textarea name="description" required minLength="10" maxLength="1500" rows="5" placeholder="Chocolate and filling, colours, message, size or occasion — share anything that helps us imagine it…"/></label><fieldset className="full-field allergy-field"><legend>Any allergies or dietary requirements?</legend><select name="hasAllergies" value={hasAllergies} onChange={(event) => setHasAllergies(event.target.value)}><option value="no">No</option><option value="yes">Yes</option></select>{hasAllergies === 'yes' && <label className="allergy-details">Please tell us about any allergies or dietary requirements<input name="allergies" required placeholder="e.g. nuts, dairy, gluten"/></label>}</fieldset>
    <fieldset className="full-field photo-upload-field"><legend>Reference photos <span className="optional">({selectedPhotos.length} of 5 selected)</span></legend><div className="photo-source-actions"><label className={`button button-outline photo-source-label${selectedPhotos.length >= 5 ? ' disabled' : ''}`}>Choose from your device<input type="file" accept="image/*" multiple disabled={selectedPhotos.length >= 5} onChange={addDevicePhotos}/></label><label className={`button button-outline photo-source-label${selectedPhotos.length >= 5 ? ' disabled' : ''}`}>Take a photo<input type="file" accept="image/*" capture="environment" disabled={selectedPhotos.length >= 5} onChange={addDevicePhotos}/></label><button className="button button-outline" type="button" onClick={() => { setActiveGalleryCategory('All treats'); setShowPhotoGallery(true); }}>Choose from Sukkar gallery</button></div><small>{supabaseReady ? 'Device and gallery photos are uploaded privately with your request.' : 'Preview photos stay in this browser and are not uploaded.'}</small>{photoSelectionError && <small className="error-message" role="alert">{photoSelectionError}</small>}{!!selectedPhotos.length && <div className="photo-preview-grid">{selectedPhotos.map((photo) => <figure className="photo-preview-item" key={photo.id}><img src={photo.kind === 'website-gallery' ? photo.image : uploadPreviewUrls[photo.id]} alt={photo.name}/><button type="button" className="photo-remove-button" aria-label={`Remove ${photo.name}`} onClick={() => removeSelectedPhoto(photo.id)}><X size={15}/></button><figcaption title={photo.name}>{photo.name}</figcaption></figure>)}</div>}</fieldset>
    <button className="button" type="submit" disabled={sending}>{sending?'Sending request…':'Send order request'} <ArrowRight size={16}/></button><p className="form-footnote">{supabaseReady ? 'Your request and photos are saved securely. You’ll receive an email and Sukkar will email you about the price before starting.' : 'Preview order saved only in this browser. Email sending requires the connected website setup.'}</p></form>{error&&<p className="error-message">{error}</p>}{done&&<div className="success-card"><span>✓</span><div><strong>Your request was saved — thank you!</strong><p>Reference <b>{done.id}</b>. {done.emailError ? 'The order is saved, but its email could not be sent.' : 'A confirmation email has been sent to you, and Sukkar has received your request.'}</p>{done.emailError&&<p className="error-message" role="alert">{done.emailError}</p>}<Link to="/my-orders">View my order <ArrowRight size={15}/></Link></div></div>}</section><aside className="order-aside"><OrderNote/><div className="aside-steps"><span className="eyebrow">A lovely little process</span><ol><li><span>01</span><div><strong>Tell us what you love</strong><p>Share your idea, date and inspiration.</p></div></li><li><span>02</span><div><strong>Agree the details</strong><p>We’ll confirm the price together by email.</p></div></li><li><span>03</span><div><strong>Collect and enjoy</strong><p>Pay when you collect your finished order.</p></div></li></ol></div></aside></div>{showPhotoGallery && <div className="photo-gallery-overlay" role="dialog" aria-modal="true" aria-label="Choose photos from the Sukkar gallery" onClick={() => setShowPhotoGallery(false)}><section className="photo-gallery-dialog" onClick={(event) => event.stopPropagation()}><button type="button" className="lightbox-close photo-gallery-close" aria-label="Close gallery" onClick={() => setShowPhotoGallery(false)}><X/></button><span className="eyebrow">Add a reference</span><h2>Choose from the <em>Sukkar gallery.</em></h2><p>Select up to {5 - selectedPhotos.length} more photo{5 - selectedPhotos.length === 1 ? '' : 's'} from the website gallery.</p><div className="filter-row photo-gallery-filters">{galleryCategories.map((category) => <button key={category} type="button" className={activeGalleryCategory === category ? 'filter-chip active' : 'filter-chip'} onClick={() => setActiveGalleryCategory(category)}>{category}</button>)}</div><div className="photo-gallery-grid">{visibleWebsiteGalleryPhotos.map((item) => { const isSelected = selectedPhotos.some((photo) => photo.kind === 'website-gallery' && photo.id === item.id); const isFull = !isSelected && selectedPhotos.length >= 5; return <button key={item.id} type="button" className={`photo-gallery-option${isSelected ? ' selected' : ''}`} aria-pressed={isSelected} disabled={isFull} onClick={() => toggleWebsiteGalleryPhoto(item)}><img src={item.image} alt=""/><span>{item.name || 'Sukkar creation'}</span>{isSelected && <small>Selected</small>}</button>; })}</div><div className="photo-gallery-dialog-footer"><span>{selectedPhotos.length} of 5 photos selected</span><button type="button" className="button" onClick={() => setShowPhotoGallery(false)}>Done</button></div></section></div>}</main>;
}

function Contact() {
  const shared=usePublicContent(); const settings=shared?.settings || read(STORAGE.settings,{}); const [sent,setSent]=useState(false); const [error,setError]=useState(''); const [sending,setSending]=useState(false);
  const submit=async(event)=>{event.preventDefault();const form=event.currentTarget;const d=new FormData(form);setSending(true);setError('');setSent(false);try{await sendSiteEmail('contact',{name:d.get('name'),email:d.get('email'),message:d.get('message'),website:d.get('website')});setSent(true);form.reset();}catch(cause){setError(cause.message||'We could not send your email. Please try again.');}finally{setSending(false);}};
  return <main className="inner-page contact-page"><PageIntro eyebrow="We’re happy you’re here" title={<>Let’s have a <em>chat.</em></>} text="Questions, a special request or a little chocolate curiosity? Send us a note."/><div className="contact-layout"><section className="form-panel"><form onSubmit={submit} className="form-grid"><label>Your name<input name="name" required maxLength="100" placeholder="Your name"/></label><label>Email address<input name="email" type="email" required maxLength="254" placeholder="you@example.com"/></label><label className="full-field">Your message<textarea name="message" rows="5" required maxLength="4000" placeholder="How can we help?"/></label><label className="email-honeypot" aria-hidden="true">Website<input name="website" tabIndex="-1" autoComplete="off"/></label><button className="button" type="submit" disabled={sending}>{sending?'Sending email…':'Send email'} <ArrowRight size={16}/></button><small className="full-field">Your message will be sent to Sukkar by email.</small></form>{sent&&<p className="success-message" role="status">Your email has been sent. We look forward to chatting.</p>}{error&&<p className="error-message" role="alert">{error}</p>}</section><aside className="contact-details"><span className="eyebrow">Find Sukkar</span><h2>Let’s make<br/><em>something sweet.</em></h2>{settings.email&&<a href={`mailto:${settings.email}`}><Mail size={17}/>{settings.email}</a>}<p><MapPin size={17}/>{settings.address||'Sadad, Homs, Syria'}</p><a href="https://www.instagram.com/sukkar_chocolate/" target="_blank" rel="noreferrer"><FaInstagram size={17}/>Follow along on Instagram</a><a href="https://www.facebook.com/share/1B7mhzjcAi/" target="_blank" rel="noreferrer"><FaFacebookF size={17}/>Find us on Facebook</a><div className="contact-hours">Orders are made by request. Please allow at least 3 days before collection.</div></aside></div></main>;
}

function OrderStatusJourney({ status, admin = false, collectionTime = '' }) {
  if (status === 'Cancelled') return <p className="order-cancelled-status" role="status">{admin ? 'Cancelled by customer' : 'You cancelled this order'}</p>;
  if (status === 'Collected') return <p className="order-collected-status" role="status">Collected</p>;
  const declined = status === 'Price declined';
  const rejected = status === 'Rejected';
  const steps = admin ? ['Awaiting details', 'Accepted', 'Awaiting price agreement', 'Price agreed', 'Preparing', 'Ready for collection'] : ['Request received', 'Accepted', 'Price proposed', 'Price agreed', 'Preparing', 'Ready for collection'];
  const activeStep = {
    'Awaiting details': 0,
    Accepted: 1,
    'Awaiting price agreement': 2,
    'Price declined': 2,
    Preparing: 4,
    'Ready for collection': 5,
    Rejected: 1,
  }[status] ?? 0;
  return <ol className="order-journey" aria-label={`Order progress: ${status}`}>
    {steps.map((step, index) => {
      const done = index < activeStep;
      const current = index === activeStep;
      const failed = current && (declined || rejected);
      const label = failed ? (declined ? 'Price declined' : 'Rejected') : step;
      return <li key={step} className={`journey-step${done ? ' done' : ''}${current ? ' current' : ''}${failed ? ' failed' : ''}`} aria-current={current ? 'step' : undefined}>
        <span className="journey-marker" aria-hidden="true">{done ? '✓' : index + 1}</span>
        <span className="journey-label">{label}</span>
        {admin && current && status === 'Ready for collection' && collectionTime && <span className="journey-collection-time">{formatCollectionTime(collectionTime)}</span>}
      </li>;
    })}
  </ol>;
}

function CustomerAccount() {
  const navigate=useNavigate();
  const [session,setSession]=useState(getCustomerSession);
  const [accountDeleted,setAccountDeleted]=useState(false);
  const accountName=String(session?.user?.user_metadata?.full_name||'').trim()||String(session?.user?.email||'').split('@')[0]||'there';
  const [saving,setSaving]=useState(false);
  const [emailMessage,setEmailMessage]=useState('');
  const [emailError,setEmailError]=useState('');
  const [passwordMessage,setPasswordMessage]=useState('');
  const [passwordError,setPasswordError]=useState('');
  const [deleteDialogOpen,setDeleteDialogOpen]=useState(false);
  const [deletePassword,setDeletePassword]=useState('');
  const [deleteError,setDeleteError]=useState('');
  const [deleting,setDeleting]=useState(false);

  useEffect(()=>{
    const syncSession=()=>setSession(getCustomerSession());
    window.addEventListener('sukkar-customer-auth',syncSession);
    window.addEventListener('storage',syncSession);
    return()=>{window.removeEventListener('sukkar-customer-auth',syncSession);window.removeEventListener('storage',syncSession);};
  },[]);
  useEffect(()=>{
    if(!session&&!accountDeleted) navigate(`/sign-in?next=${encodeURIComponent('/account')}`,{replace:true});
  },[accountDeleted,navigate,session]);

  const saveEmail=async(event)=>{
    event.preventDefault();
    const form=event.currentTarget;
    const email=new FormData(form).get('customerEmail').trim();
    setEmailError('');setEmailMessage('');
    if(email.toLowerCase()===String(session?.user?.email||'').toLowerCase()){setEmailError('Enter a different email address.');return;}
    setSaving(true);
    try{
      const updatedUser=await updateCustomerEmail(email,session);
      setSession((current)=>current?{...current,user:updatedUser}:current);
      setEmailMessage(supabaseReady?'Email change requested. Check your current and new email inboxes for Supabase confirmation links.':'Email updated for this local preview account.');
      form.reset();
    }catch(cause){
      const message=cause.message||'';
      setEmailError(/already (been )?registered|email_exists/i.test(message)?'That email is already in use. Choose an unused email address.':message||'Could not change your email. Please try again.');
    }finally{setSaving(false);}
  };
  const savePassword=async(event)=>{
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    const password=data.get('newPassword');
    setPasswordError('');setPasswordMessage('');
    if(password!==data.get('confirmPassword')){setPasswordError('The passwords do not match.');return;}
    setSaving(true);
    try{
      await updateCustomerPassword(password,session);
      setPasswordMessage('Your password has been changed.');
      form.reset();
    }catch(cause){setPasswordError(cause.message||'Could not change your password. Please try again.');}
    finally{setSaving(false);}
  };

  const deleteAccount=async(event)=>{
    event.preventDefault();
    setDeleteError('');
    setDeleting(true);
    try{
      await deleteCustomerAccount(deletePassword,session);
      signOutCustomer();
      setAccountDeleted(true);
      setSession(null);
      navigate('/sign-in?deleted=1',{replace:true});
    }catch(cause){
      setDeleteError(cause.message||'Could not delete your account. Please try again.');
    }finally{setDeleting(false);}
  };

  return <main className="inner-page account-settings-page"><PageIntro eyebrow={session?`Welcome, ${accountName}`:'Your Sukkar account'} title={<>Account <em>settings.</em></>} text="Update the email address or password you use to sign in."/>{session&&<><section className="customer-account-settings"><div><span className="eyebrow">Account security</span><h2>Your sign-in details</h2><p>Keep your customer account details up to date.{!supabaseReady&&' Preview account changes are saved only in this browser.'}</p></div><div className="customer-account-forms"><form onSubmit={saveEmail} className="form-grid"><label className="full-field">Current email<input type="email" value={session.user?.email||''} readOnly /></label><label className="full-field">New email address<input name="customerEmail" type="email" required autoComplete="email" placeholder="new@example.com" /></label><button className="button" type="submit" disabled={saving}>{saving?'Saving…':'Change email'} <ArrowRight size={15}/></button>{emailMessage&&<p className="success-message full-field" role="status">{emailMessage}</p>}{emailError&&<p className="error-message full-field" role="alert">{emailError}</p>}</form><form onSubmit={savePassword} className="form-grid"><label className="full-field">New password<PasswordInput id="customer-new-password" name="newPassword" required minLength="8" autoComplete="new-password" placeholder="At least 8 characters" /></label><label className="full-field">Confirm new password<PasswordInput id="customer-confirm-password" name="confirmPassword" required minLength="8" autoComplete="new-password" placeholder="Enter the new password again" /></label><button className="button" type="submit" disabled={saving}>{saving?'Saving…':'Change password'} <ArrowRight size={15}/></button>{passwordMessage&&<p className="success-message full-field" role="status">{passwordMessage}</p>}{passwordError&&<p className="error-message full-field" role="alert">{passwordError}</p>}</form></div></section><section className="customer-account-delete"><div><span className="eyebrow">Account removal</span><h2>Delete your account</h2><p>This permanently deletes your account, all your orders, and uploaded order photos.</p></div><button className="customer-delete-trigger" type="button" onClick={()=>{setDeleteError('');setDeleteDialogOpen(true);}}>Delete account <Trash2 size={16}/></button></section>{deleteDialogOpen&&<div className="account-delete-overlay" role="presentation"><section className="account-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-account-title"><button className="lightbox-close" type="button" aria-label="Close" onClick={()=>setDeleteDialogOpen(false)}><X size={19}/></button><span className="eyebrow">This can’t be undone</span><h2 id="delete-account-title">Delete your account?</h2><p>Your account, orders, and reference photos will be permanently deleted. Enter your password to confirm.</p><form className="form-grid" onSubmit={deleteAccount}><label className="full-field">Your password<PasswordInput id="delete-account-password" name="password" required autoComplete="current-password" value={deletePassword} onChange={(event)=>setDeletePassword(event.target.value)} /></label>{deleteError&&<p className="error-message full-field" role="alert">{deleteError}</p>}<div className="account-delete-actions"><button className="button button-outline" type="button" disabled={deleting} onClick={()=>{setDeleteDialogOpen(false);setDeletePassword('');setDeleteError('');}}>Keep my account</button><button className="customer-delete-confirm" type="submit" disabled={deleting}>{deleting?'Deleting…':'Permanently delete'} <Trash2 size={15}/></button></div></form></section></div>}</>}</main>;
}

function MyOrders() {
  const navigate = useNavigate();
  const location = useLocation();
  const [orders,setOrders]=useState(()=>{const hidden=new Set(read(STORAGE.customerHiddenOrders,[]));return normalizeOrderTimes(read(STORAGE.orders,[]).filter((order)=>!hidden.has(order.id)));});
  const [respondingOrder,setRespondingOrder]=useState(null);
  const [cancellingOrder,setCancellingOrder]=useState(null);
  const [removingOrder,setRemovingOrder]=useState(null);
  const [responseError,setResponseError]=useState('');
  const [questionOrder,setQuestionOrder]=useState(null);
  const [questionMessage,setQuestionMessage]=useState('');
  const lastScrolledHash = useRef('');
  useEffect(()=>{
    if (supabaseReady && !getCustomerSession()) {
      const next = `${location.pathname}${location.hash}`;
      navigate(`/sign-in?next=${encodeURIComponent(next)}`, { replace: true });
    }
  },[location.hash, location.pathname, navigate]);
  useEffect(()=>{
    if (!location.hash.startsWith('#order-')) {
      lastScrolledHash.current = '';
      return;
    }
    if (lastScrolledHash.current === location.hash) return;
    const orderId = decodeURIComponent(location.hash.slice('#order-'.length));
    const target = document.getElementById(`order-${orderId}`);
    if (!target) return;
    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      lastScrolledHash.current = location.hash;
    });
    return () => window.cancelAnimationFrame(frame);
  },[location.hash, orders]);
  useEffect(()=>{
    let active = true;
    let refreshing = false;
    const refreshStatuses = async () => {
      if (supabaseReady && !getCustomerSession()) return;
      if (refreshing) return;
      refreshing = true;
      try {
        const cachedOrders = normalizeOrderTimes(read(STORAGE.orders, []));
        const customerSession = getCustomerSession();
        const hidden = new Set(read(STORAGE.customerHiddenOrders,[]));
        const next = supabaseReady && customerSession ? await listCustomerOrders(customerSession) : cachedOrders.filter((order)=>!hidden.has(order.id));
        if (active) {
          const cachedById = new Map(cachedOrders.map((order) => [order.id, order]));
          const visibleOrders = next.filter(Boolean).map((order) => ({ ...cachedById.get(order.id), ...order }));
          setOrders(visibleOrders);
        }
      } finally {
        refreshing = false;
      }
    };
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') refreshStatuses(); };
    refreshStatuses();
    const interval = window.setInterval(refreshWhenVisible, 10000);
    window.addEventListener('focus', refreshStatuses);
    window.addEventListener('storage', refreshStatuses);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshStatuses);
      window.removeEventListener('storage', refreshStatuses);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  },[]);
  const respond = async (order, accept) => {
    setRespondingOrder(order.id);
    setResponseError('');
    try {
      if (supabaseReady) await respondToPrice(order.id, accept, getCustomerSession());
      const next = orders.map((item) => item.id === order.id ? { ...item, status: accept ? 'Preparing' : 'Price declined' } : item);
      setOrders(next);
      write(STORAGE.orders, next);
      try { await sendSiteEmail('customer_price_response', { orderId: order.id, accepted: accept }, getCustomerSession()); }
      catch (cause) { setResponseError(`Your response was saved, but Sukkar could not be emailed: ${cause.message || 'please try again later.'}`); }
    } catch (cause) {
      setResponseError(cause.message || 'Could not save your response. Please try again.');
    } finally {
      setRespondingOrder(null);
    }
  };
  const cancel = async (order) => {
    if (!window.confirm('Are you sure you want to cancel this order? You can cancel only before Sukkar starts preparing it.')) return;
    setCancellingOrder(order.id);
    setResponseError('');
    try {
      if (supabaseReady) await cancelCustomerOrder(order.id, getCustomerSession());
      const next = orders.map((item) => item.id === order.id ? { ...item, status: 'Cancelled' } : item);
      setOrders(next);
      write(STORAGE.orders, next);
    } catch (cause) {
      setResponseError(cause.message || 'We could not cancel this order. Please try again.');
    } finally {
      setCancellingOrder(null);
    }
  };
  const removeFinalOrder = async (order) => {
    if (!window.confirm(`Remove this ${order.status.toLowerCase()} order from My orders? The Admin Dashboard will still show it.`)) return;
    setRemovingOrder(order.id);
    setResponseError('');
    try {
      if (supabaseReady) await dismissFinalOrder(order.id, getCustomerSession());
      else write(STORAGE.customerHiddenOrders, [...new Set([...read(STORAGE.customerHiddenOrders,[]), order.id])]);
      const next = orders.filter((item) => item.id !== order.id);
      setOrders(next);
    } catch (cause) {
      setResponseError(cause.message || 'We could not remove this cancelled order. Please try again.');
    } finally {
      setRemovingOrder(null);
    }
  };
  const askAboutOrder = async (order) => {
    if (!window.confirm('Are you sure you want to send an email to ask about your order?')) return;
    setQuestionOrder(order.id); setQuestionMessage(''); setResponseError('');
    try { await sendSiteEmail('order_question', { orderId: order.id }, getCustomerSession()); setQuestionMessage(`Your question about ${order.id} was emailed to Sukkar.`); }
    catch (cause) { setResponseError(cause.message || 'We could not email Sukkar. Please try again.'); }
    finally { setQuestionOrder(null); }
  };
  return (
    <main className="inner-page">
      <PageIntro eyebrow="Your sweet requests" title={<>A little order <em>update.</em></>} text={supabaseReady ? 'Track your orders and see the latest updates from Sukkar.' : 'Track your orders here. We’ll agree the price and details together by email.'} />
      {responseError && <p className="error-message" role="alert">{responseError}</p>}
      {questionMessage && <p className="success-message" role="status">{questionMessage}</p>}
      <div className="my-orders">
        {orders.length ? orders.map((order) => <article className="order-card" id={`order-${order.id}`} key={order.id}>
          <details className="order-details">
            <summary className="order-summary">
              <span className="order-summary-reference"><small>Order reference</small><strong>{order.id}</strong><small>Sent {new Date(order.createdAt || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</small></span>
              <span className="order-summary-side"><span className="order-summary-name">{order.name}</span><span className={`order-summary-status status-pill${order.status === 'Collected' ? ' collected' : order.status === 'Cancelled' || order.status === 'Rejected' ? ' cancelled' : ''}`}>{currentOrderStatusLabel(order.status)}</span><span className="order-summary-toggle"><span>Order details</span><ChevronDown size={16}/></span></span>
            </summary>
            <div className="order-details-body">
              {['Cancelled', 'Collected'].includes(order.status) && <div className="order-card-top"><button className="cancelled-order-delete" type="button" disabled={removingOrder === order.id} onClick={() => removeFinalOrder(order)} aria-label={`Remove ${order.status.toLowerCase()} order from My orders`} title={`Remove ${order.status.toLowerCase()} order from My orders`}>{removingOrder === order.id ? <span className="delete-spinner" aria-hidden="true">…</span> : <Trash2 size={17}/>}</button></div>}
              <p>{order.description}</p>
              <div className="order-meta"><span>Requested ready-by date<strong>{formatDate(order.date)}</strong></span><span>Requested ready-by time<strong>{formatCollectionTime(order.preferredPickupTime)}</strong></span><span>{order.status === 'Awaiting price agreement' || order.status === 'Accepted' ? 'Proposed price' : 'Agreed price'}<strong>{order.cost ? formatPrice(order.cost) : 'To be agreed'}</strong></span><span className="order-allergies-meta">Allergies<strong>{order.allergies || 'None noted'}</strong></span>{(order.photoPaths?.length || order.photoPreviews?.length) > 0 && <span className="order-photos-meta">Photos<strong><OrderPhotos paths={order.photoPaths} previews={order.photoPreviews} customer/></strong></span>}</div>
              {order.status !== 'Collected' && <OrderStatusJourney status={order.status} />}
              {['Ready for collection', 'Collected'].includes(order.status) && (order.pickupDate || order.pickupTime) && <div className="order-schedule-box"><span className="order-schedule-title">Collection schedule</span><span>Collection date<strong>{formatDate(order.pickupDate || order.date)}</strong></span><span>Collection time<strong>{formatCollectionTime(order.pickupTime) || 'Not set'}</strong></span></div>}
              {order.status === 'Collected' && <OrderStatusJourney status={order.status} />}
              {order.status === 'Awaiting price agreement' && <div className="customer-price-response"><p>Sukkar has proposed this price:</p><strong>{formatPrice(order.cost)}</strong><div><button className="button" type="button" disabled={respondingOrder === order.id} onClick={() => respond(order, true)}>Accept price <ArrowRight size={15}/></button><button className="collected-button" type="button" disabled={respondingOrder === order.id} onClick={() => respond(order, false)}>Reject price</button></div></div>}
              {order.status === 'Price declined' && <p className="price-response-note">You declined this price. Sukkar will review your order.</p>}
              <div className="customer-order-actions">
                {['Awaiting details', 'Accepted', 'Awaiting price agreement', 'Price declined'].includes(order.status) && <div className="customer-cancel-group"><button className="button button-outline" type="button" disabled={cancellingOrder === order.id} onClick={() => cancel(order)}>{cancellingOrder === order.id ? 'Cancelling…' : 'Cancel order'} <X size={15}/></button><small>You can cancel only before preparation begins.</small></div>}
                {order.status === 'Collected' ? <Link className="text-link" to="/reviews#write-review">Write a review <ArrowRight size={15}/></Link> : !['Cancelled', 'Rejected'].includes(order.status) && <button className="text-link" type="button" disabled={questionOrder === order.id} onClick={() => askAboutOrder(order)}>{questionOrder === order.id ? 'Sending email…' : 'Ask about this order'} <ArrowRight size={15}/></button>}
              </div>
            </div>
          </details>
        </article>) : <div className="empty-state">No orders on this device yet. <Link to="/custom">Tell us what you have in mind <ArrowRight size={15}/></Link></div>}
      </div>
    </main>
  );
}

function Admin() {
  const [session, setSession] = useState(getAdminSession);
  const shared = usePublicContent(session);
  const [orders, setOrders] = useState(() => { const hidden = new Set(read(STORAGE.adminHiddenOrders, [])); return normalizeOrderTimes(read(STORAGE.orders, []).filter((order) => !hidden.has(order.id))); });
  const [settings, setSettings] = useState(() => read(STORAGE.settings, {}));
  const [saved, setSaved] = useState(false);
  const [accountEmailMessage, setAccountEmailMessage] = useState('');
  const [accountEmailError, setAccountEmailError] = useState('');
  const [accountPasswordMessage, setAccountPasswordMessage] = useState('');
  const [accountPasswordError, setAccountPasswordError] = useState('');
  const [accountSaving, setAccountSaving] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [openAdminSection, setOpenAdminSection] = useState('orders');
  const [loading, setLoading] = useState(false);
  const [adminReviews, setAdminReviews] = useState([]);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [categoryList, setCategoryList] = useState(() => read('sukkar-categories', categories));
  const [extraPhotos, setExtraPhotos] = useState(() => read(STORAGE.photos, []));
  const [photoCategories, setPhotoCategories] = useState(() => read('sukkar-photo-categories', {}));
  const [photoDescriptions, setPhotoDescriptions] = useState(() => read('sukkar-photo-descriptions', {}));
  const [galleryPhotoNames, setGalleryPhotoNames] = useState(() => read('sukkar-photo-names', {}));
  const [photoVisibility, setPhotoVisibility] = useState({});
  const [removedPhotoIds, setRemovedPhotoIds] = useState(() => read('sukkar-removed-photos', []));
  const [selectedGalleryCategory, setSelectedGalleryCategory] = useState(() => read('sukkar-categories', categories).find((item) => item !== 'All treats') || 'Chocolate');
  const galleryCategories = categoryList.filter((item) => item !== 'All treats');
  const activeGalleryCategory = galleryCategories.includes(selectedGalleryCategory) ? selectedGalleryCategory : (galleryCategories[0] || 'Chocolate');
  const galleryItems = [...products, ...extraPhotos]
    .map((item) => ({ ...item, name: galleryPhotoNames[item.id] ?? shared?.overrides?.[item.id]?.name ?? item.name, category: photoCategories[item.id] || shared?.overrides?.[item.id]?.category || item.category, description: photoDescriptions[item.id] ?? shared?.overrides?.[item.id]?.description ?? item.description, image: shared?.overrides?.[item.id]?.image || item.image, isVisible: photoVisibility[item.id] ?? shared?.overrides?.[item.id]?.is_visible ?? !removedPhotoIds.includes(item.id) }))
    .concat((shared?.gallery || []).filter((remote) => !extraPhotos.some((photo) => photo.id === remote.id)))
    ;

  useEffect(() => {
    if (!shared) return;
    if (shared.categories?.length) setCategoryList(shared.categories);
    setExtraPhotos(shared.gallery || []);
    setSettings(shared.settings || {});
    setPhotoCategories(Object.fromEntries(Object.entries(shared.overrides || {}).map(([id, row]) => [id, row.category])));
    setPhotoDescriptions(Object.fromEntries(Object.entries(shared.overrides || {}).map(([id, row]) => [id, row.description])));
    setGalleryPhotoNames(Object.fromEntries(Object.entries(shared.overrides || {}).map(([id, row]) => [id, row.name])));
    setPhotoVisibility(Object.fromEntries(Object.entries(shared.overrides || {}).map(([id, row]) => [id, row.is_visible])));
    setRemovedPhotoIds(Object.entries(shared.overrides || {}).filter(([, row]) => !row.is_visible).map(([id]) => id));
  }, [shared]);

  useEffect(() => {
    if (!supabaseReady || !session) return undefined;
    let active = true;
    listRemoteOrders(session).then((rows) => { if (active) setOrders(rows); }).catch(() => {
      if (!active) return;
      setLoginError('Your admin session expired. Sign in again to load the orders.');
      signOutAdmin();
      setSession(null);
    });
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    if (!supabaseReady || !session) return undefined;
    let active = true;
    loadAdminContent(session).then((content) => {
      if (active) { setAdminReviews(content.reviews); setSettings(content.settings); }
    }).catch(() => { if (active) setLoginError('Could not load shared site content. Please sign in again.'); });
    return () => { active = false; };
  }, [session]);

  const update = (id, field, value, commit = false) => {
    const next = orders.map((order) => order.id === id ? { ...order, [field]: value } : order);
    setOrders(next);
    if (!supabaseReady) write(STORAGE.orders, next);
    else if (session && commit) updateRemoteOrder(id, { [field]: value }, session).catch(() => setLoginError('Could not save that change. Please try again.'));
  };

  const acceptOrder = async (order) => {
    try {
      if (supabaseReady && session) await updateRemoteOrder(order.id, { status: 'Accepted' }, session);
      update(order.id, 'status', 'Accepted');
    } catch {
      setLoginError('Could not accept the order. Please try again.');
    }
  };

  const rejectOrder = async (order) => {
    try {
      if (supabaseReady && session) await updateRemoteOrder(order.id, { status: 'Rejected' }, session);
      update(order.id, 'status', 'Rejected');
      try { await sendSiteEmail('admin_order_rejected', { orderId: order.id }, session); }
      catch (cause) { setLoginError(`Order rejected, but the customer email could not be sent: ${cause.message || 'please try again.'}`); }
    } catch (cause) {
      setLoginError(cause.message || 'Could not reject the order. Please try again.');
    }
  };

  const markReady = async (order) => {
    const collectionTime = normalizeTimeValue(order.pickupTime);
    const collectionDate = order.pickupDate || order.date;
    if (!order.cost || !collectionDate || !collectionTime) return;
    try {
      if (supabaseReady && session) await updateRemoteOrder(order.id, { status: 'Ready for collection', pickupDate: collectionDate, pickupTime: collectionTime }, session);
      const next = orders.map((item) => item.id === order.id ? { ...item, pickupDate: collectionDate, pickupTime: collectionTime, status: 'Ready for collection' } : item);
      setOrders(next);
      if (!supabaseReady) write(STORAGE.orders, next);
      try { await sendSiteEmail('admin_ready_collection', { orderId: order.id }, session); }
      catch (cause) { setLoginError(`Order updated, but the customer email could not be sent: ${cause.message || 'please try again.'}`); }
    } catch (cause) {
      setLoginError(cause.message || 'Could not update the order. Please try again.');
    }
  };

  const sendPriceProposal = async (order) => {
    if (!order.cost) return;
    try {
      if (supabaseReady && session) await updateRemoteOrder(order.id, { cost: order.cost, status: 'Awaiting price agreement' }, session);
      update(order.id, 'status', 'Awaiting price agreement');
      try { await sendSiteEmail('admin_price_proposal', { orderId: order.id }, session); }
      catch (cause) { setLoginError(`Price proposal saved, but the customer email could not be sent: ${cause.message || 'please try again.'}`); }
    } catch (cause) {
      setLoginError(cause.message || 'Could not save the price proposal. Please try again.');
    }
  };

  const deleteOrder = async (id) => {
    try {
      if (supabaseReady && session) await deleteRemoteOrder(id, session);
      const next = orders.filter((order) => order.id !== id);
      setOrders(next);
      if (!supabaseReady) write(STORAGE.orders, next);
    } catch {
      setLoginError('Could not delete the order. Please try again.');
    }
  };

  const markCollected = async (id) => {
    try {
      if (supabaseReady && session) await updateRemoteOrder(id, { status: 'Collected' }, session);
      update(id, 'status', 'Collected');
    } catch (cause) {
      setLoginError(cause.message || 'Could not mark the order as collected. Please try again.');
    }
  };

  const removeFinalOrder = async (id) => {
    const order = orders.find((item) => item.id === id);
    if (!order || !window.confirm(`Remove this ${order.status.toLowerCase()} order from the Admin Dashboard? The customer will still see it.`)) return;
    try {
      if (supabaseReady && session) await dismissFinalOrder(id, session);
      else write(STORAGE.adminHiddenOrders, [...new Set([...read(STORAGE.adminHiddenOrders, []), id])]);
      const next = orders.filter((order) => order.id !== id);
      setOrders(next);
    } catch (cause) {
      setLoginError(cause.message || 'Could not remove the order from the Admin Dashboard. Please try again.');
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = { phone: data.get('phone'), email: data.get('email').trim(), address: data.get('address').trim(), mapLocation: data.get('mapLocation').trim() || SUKKAR_MAP_PIN };
    try {
      if (supabaseReady && session) await saveRemoteSettings(next, session);
      write(STORAGE.settings, next);
      setSettings(next);
      setSaved(true);
    } catch { setLoginError('Could not save site details. Please try again.'); }
  };

  const saveAdminEmail = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = new FormData(form).get('adminEmail').trim();
    setAccountEmailError(''); setAccountEmailMessage(''); setAccountSaving(true);
    if (email.toLowerCase() === String(session.user?.email || '').toLowerCase()) { setAccountEmailError('Enter a different email address.'); setAccountSaving(false); return; }
    try {
      await updateAdminEmail(email, session);
      const nextSettings = { ...settings, email };
      try {
        if (supabaseReady && session) await saveRemoteSettings({ email }, session);
        write(STORAGE.settings, nextSettings);
        setSettings(nextSettings);
      } catch {
        setAccountEmailError('The sign-in email change was requested, but the website email could not be updated. Save it in Admin Dashboard → Site details, then reconnect EmailJS to send from the new address.');
        return;
      }
      setAccountEmailMessage('Email change requested. Check both inboxes for Supabase confirmation links. Website notifications and reply addresses now use this email. To also send from this mailbox, connect it in Email delivery below.');
      form.reset();
    } catch (cause) {
      const message = cause.message || '';
      setAccountEmailError(/already (been )?registered|email_exists/i.test(message)
        ? 'That email is already registered to another account. Your admin email has not changed; choose an unused email address.'
        : message || 'Could not change the admin email. Please try again.');
    }
    finally { setAccountSaving(false); }
  };

  const saveAdminPassword = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = data.get('newPassword');
    if (password !== data.get('confirmPassword')) { setAccountPasswordError('The passwords do not match.'); setAccountPasswordMessage(''); return; }
    setAccountPasswordError(''); setAccountPasswordMessage(''); setAccountSaving(true);
    try {
      await updateAdminPassword(password, session);
      setAccountPasswordMessage('Your admin password has been changed.');
      form.reset();
    } catch (cause) { setAccountPasswordError(cause.message || 'Could not change the admin password. Please try again.'); }
    finally { setAccountSaving(false); }
  };

  const addCategory = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = data.get('category').trim();
    const next = [...new Set([...categoryList, name])];
    try {
      if (supabaseReady && session) await saveRemoteCategory(name, next.length, session);
    } catch { setLoginError('Could not add that category. Please try again.'); return; }
    setCategoryList(next);
    write('sukkar-categories', next);
    event.currentTarget.reset();
    setSaved(true);
  };

  const deleteCategory = async (name) => {
    if (name === 'Chocolate' || name === 'All treats') return;
    const affectedItems = galleryItems.filter((item) => item.category === name);
    try {
      if (supabaseReady && session) {
        await Promise.all(affectedItems.filter((item) => products.some((product) => product.id === item.id)).map((item) => saveRemoteProductOverride({ ...item, category: 'Chocolate' }, session)));
        await deleteRemoteCategory(name, session);
      }
    }
    catch { setLoginError('Could not remove that category. Please try again.'); return; }
    const next = categoryList.filter((item) => item !== name);
    setCategoryList(next);
    write('sukkar-categories', next);
    const nextPhotoCategories = { ...photoCategories };
    for (const item of affectedItems) nextPhotoCategories[item.id] = 'Chocolate';
    setPhotoCategories(nextPhotoCategories);
    write('sukkar-photo-categories', nextPhotoCategories);
    const nextExtraPhotos = extraPhotos.map((item) => item.category === name ? { ...item, category: 'Chocolate' } : item);
    setExtraPhotos(nextExtraPhotos);
    write(STORAGE.photos, nextExtraPhotos);
    setSelectedGalleryCategory('Chocolate');
  };

  const addPhotos = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const selected = [...form.elements.photos.files];
    if (!selected.length) return;
    const photoName = data.get('photoName').trim();
    if (!photoName) { setLoginError('Enter a name for the gallery photo.'); return; }
    try {
      if (supabaseReady && session) {
        const added = await uploadRemoteGalleryPhotos(selected, { name: photoName, description: data.get('description')?.trim() || '', category: data.get('category') }, session);
        const next = [...extraPhotos, ...added];
        setExtraPhotos(next);
        setSaved(true);
        form.reset();
        return;
      }
      const added = await Promise.all(selected.map(async (file) => ({
        id: crypto.randomUUID(),
        name: photoName,
        description: data.get('description')?.trim() || '',
        category: data.get('category'),
        occasion: '',
        image: await fileToDataUrl(file),
      })));
      const next = [...extraPhotos, ...added];
      setExtraPhotos(next);
      write(STORAGE.photos, next);
      setSaved(true);
      form.reset();
    } catch {
      setLoginError('Could not add that photo. Please try again.');
    }
  };

  const changePhotoCategory = async (id, category) => {
    const item = galleryItems.find((photo) => photo.id === id);
    const next = { ...photoCategories, [id]: category };
    setPhotoCategories(next);
    write('sukkar-photo-categories', next);
    try {
      if (supabaseReady && session) {
        if (products.some((photo) => photo.id === id)) await saveRemoteProductOverride({ ...item, category }, session);
        else await updateRemoteGalleryItem(id, { category }, session);
      }
    } catch { setLoginError('Could not save the photo category. Please try again.'); }
  };

  const changePhotoDescription = (id, description) => {
    setPhotoDescriptions((current) => {
      const next = { ...current, [id]: description };
      write('sukkar-photo-descriptions', next);
      return next;
    });
  };

  const savePhotoDescription = async (id, description) => {
    const item = galleryItems.find((photo) => photo.id === id);
    try {
      if (supabaseReady && session) {
        if (products.some((photo) => photo.id === id)) await saveRemoteProductOverride({ ...item, description }, session);
        else await updateRemoteGalleryItem(id, { description }, session);
      }
    } catch { setLoginError('Could not save the photo description. Please try again.'); }
  };

  const changeGalleryPhotoName = (id, name) => {
    setGalleryPhotoNames((current) => {
      const next = { ...current, [id]: name };
      write('sukkar-photo-names', next);
      return next;
    });
  };

  const saveGalleryPhotoName = async (id, name) => {
    const item = galleryItems.find((photo) => photo.id === id);
    try {
      if (supabaseReady && session) {
        if (products.some((photo) => photo.id === id)) await saveRemoteProductOverride({ ...item, name }, session);
        else await updateRemoteGalleryItem(id, { name }, session);
      }
    } catch { setLoginError('Could not save the photo name. Please try again.'); }
  };

  const removePhoto = async (id) => {
    const item = galleryItems.find((photo) => photo.id === id);
    try {
      if (supabaseReady && session) {
        if (products.some((photo) => photo.id === id)) {
          const isVisible = !item.isVisible;
          await saveRemoteProductOverride({ ...item, isVisible }, session);
          setPhotoVisibility((current) => ({ ...current, [id]: isVisible }));
          const next = item.isVisible ? [...new Set([...removedPhotoIds, id])] : removedPhotoIds.filter((photoId) => photoId !== id);
          setRemovedPhotoIds(next);
        }
        else await deleteRemoteGalleryItem(item, session);
      }
    } catch { setLoginError('Could not remove that gallery photo. Please try again.'); return; }
    if (products.some((photo) => photo.id === id)) {
      const next = item.isVisible ? [...new Set([...removedPhotoIds, id])] : removedPhotoIds.filter((photoId) => photoId !== id);
      setRemovedPhotoIds(next);
      write('sukkar-removed-photos', next);
      return;
    }
    const next = extraPhotos.filter((photo) => photo.id !== id);
    setExtraPhotos(next);
    write(STORAGE.photos, next);
  };

  const moderateReview = async (review, isPublished) => {
    try {
      if (supabaseReady && session) await saveRemoteReview(review.id, isPublished, session);
      setAdminReviews((current) => current.map((item) => item.id === review.id ? { ...item, isPublished } : item));
    } catch { setLoginError('Could not update that review. Please try again.'); }
  };

  const removeReview = async (review) => {
    try {
      if (supabaseReady && session) await deleteRemoteReview(review.id, session);
      setAdminReviews((current) => current.filter((item) => item.id !== review.id));
    } catch { setLoginError('Could not delete that review. Please try again.'); }
  };

  const newReviews = adminReviews.filter((review) => !review.isPublished);
  const visibleReviews = showAllReviews ? adminReviews : newReviews;
  const toggleAdminSection = (section) => setOpenAdminSection((current) => current === section ? '' : section);

  const login = async (event) => {
    event.preventDefault();
    setLoading(true);
    setLoginError('');
    const data = new FormData(event.currentTarget);
    try {
      setSession(await signInAdmin(data.get('email'), data.get('password')));
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-page">
      <PageIntro eyebrow="Sukkar admin" title="Admin Dashboard" text="Manage customer requests and your public gallery details." />
      {supabaseReady ? (
        <div className="admin-banner">
          <strong>{session ? 'Supabase connected' : 'Admin sign-in'}</strong>
          <span>{session ? `Signed in as ${session.user?.email}` : 'Sign in with the owner account to view customer orders.'}
            {session && <button className="admin-signout" onClick={() => { signOutAdmin(); setSession(null); setOrders([]); }}><LogOut className="nav-item-icon" size={16}/><span>Sign out</span></button>}
          </span>
        </div>
      ) : (
        <div className="admin-banner"><strong>Local preview mode</strong><span>Set up Supabase using the included project guide to share data securely between customers and the dashboard.</span></div>
      )}
      {supabaseReady && !session ? (
        <form className="admin-login form-panel" onSubmit={login}>
          <label>Email address<input type="email" name="email" required autoComplete="username" /></label>
          <label>Password<PasswordInput id="admin-password" name="password" required autoComplete="current-password" /></label>
          <button className="button" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} /></button>
          {loginError && <p className="error-message">{loginError}</p>}
        </form>
      ) : (
        <>
          <section className="admin-section">
            <AdminAccordionHeader id="orders" eyebrow="Customer requests" title={<>Orders&nbsp;<span className="admin-count-badge">{orders.length}</span></>} open={openAdminSection === 'orders'} onToggle={() => toggleAdminSection('orders')} singleLineTitle />
            <div id="orders-content" className="admin-section-content" hidden={openAdminSection !== 'orders'}>
            {orders.length ? orders.map((order) => (
              <article className={`admin-order${['Cancelled', 'Collected'].includes(order.status) ? ' removable-admin-order' : ''}`} key={order.id}>
                <details className="admin-order-details">
                  <summary className="order-summary">
                    <span className="order-summary-reference"><small>Order reference</small><strong>{order.id}</strong><small>Sent {new Date(order.createdAt || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</small></span>
                    <span className="order-summary-side"><span className="order-summary-name">{order.name}</span><span className={`order-summary-status status-pill${order.status === 'Collected' ? ' collected' : order.status === 'Cancelled' || order.status === 'Rejected' ? ' cancelled' : ''}`}>{currentOrderStatusLabel(order.status, true)}</span><span className="order-summary-toggle"><span>Order details</span><ChevronDown size={16}/></span></span>
                  </summary>
                  <div className="admin-order-expanded">
                    <div className="admin-order-info">
                      {['Cancelled', 'Collected'].includes(order.status) && <div className="order-card-top"><button className="cancelled-order-delete" type="button" onClick={() => removeFinalOrder(order.id)} aria-label={`Remove ${order.status.toLowerCase()} order from Admin Dashboard`} title={`Remove ${order.status.toLowerCase()} order from Admin Dashboard`}><Trash2 size={17}/></button></div>}
                      <p>{order.description}</p>
                      <div className="order-meta">
                        <span>Phone<strong>{order.phone}</strong></span><span>Email<strong>{order.email}</strong></span>
                        <span>Customer requested ready-by date<strong>{formatDate(order.date)}</strong></span><span>Customer requested ready-by time<strong>{formatCollectionTime(order.preferredPickupTime) || 'Not provided'}</strong></span>
                        <span>{order.status === 'Awaiting price agreement' || order.status === 'Accepted' ? 'Proposed price' : 'Agreed price'}<strong>{order.cost ? formatPrice(order.cost) : 'To be agreed'}</strong></span><span className="order-allergies-meta">Allergies<strong>{order.allergies || 'None noted'}</strong></span>
                        <span className="admin-photo-meta">Photos<strong>{supabaseReady ? <OrderPhotos paths={order.photoPaths} previews={order.photoPreviews} session={session} /> : order.photoPreviews?.length ? <OrderPhotos previews={order.photoPreviews} /> : order.photoNames?.join(', ') || 'None attached'}</strong></span>
                      </div>
                      {order.status !== 'Collected' && <OrderStatusJourney status={order.status} admin />}
                      {['Ready for collection', 'Collected'].includes(order.status) && (order.pickupDate || order.pickupTime) && <div className="order-schedule-box"><span className="order-schedule-title">Collection schedule</span><span>Collection date<strong>{formatDate(order.pickupDate || order.date)}</strong></span><span>Collection time<strong>{formatCollectionTime(order.pickupTime) || 'Not set'}</strong></span></div>}
                      {order.status === 'Collected' && <OrderStatusJourney status={order.status} admin />}
                    </div>
                    <div className="admin-order-actions">
                      {order.status === 'Awaiting details' && <>
                        <button className="button" onClick={() => acceptOrder(order)}>Accept order <ArrowRight size={15} /></button>
                        <button className="collected-button" onClick={() => rejectOrder(order)}>Reject order</button>
                      </>}
                      {(order.status === 'Accepted' || order.status === 'Price declined') && <>
                        <label>Price to agree<div className="price-input-wrap"><input value={String(order.cost || '').replace(/\s*SYP$/i, '')} onChange={(event) => update(order.id, 'cost', event.target.value)} onBlur={(event) => update(order.id, 'cost', event.target.value, true)} placeholder="e.g. 25,000" /><span>SYP</span></div></label>
                        <button className="button" disabled={!order.cost} onClick={() => sendPriceProposal(order)}>Email price proposal <Mail size={15} /></button>
                        {order.status === 'Price declined' && <button className="collected-button" onClick={() => deleteOrder(order.id)}>Delete declined order <X size={14} /></button>}
                      </>}
                      {order.status === 'Awaiting price agreement' && <p className="admin-price-waiting">Waiting for customer response to <strong>{formatPrice(order.cost)}</strong>.</p>}
                      {order.status === 'Preparing' && <>
                        <div className="collection-time-field"><span>Collection date to send</span><DatePickerDropdown value={order.pickupDate || order.date} minDate={new Date().toISOString().slice(0,10)} onChange={(value) => update(order.id, 'pickupDate', value)} /></div>
                        <div className="collection-time-field"><span>Collection time to send</span><CollectionTimePicker value={order.pickupTime} onChange={(value) => update(order.id, 'pickupTime', value)} /></div>
                        <button className="button" disabled={!(order.pickupDate || order.date) || !normalizeTimeValue(order.pickupTime)} onClick={() => markReady(order)}>Ready to collect — email customer <Mail size={15} /></button>
                      </>}
                      {order.status === 'Ready for collection' && <button className="button" onClick={() => markCollected(order.id)}>Mark as collected <ArrowRight size={14} /></button>}
                      {order.status === 'Rejected' && <button className="collected-button" onClick={() => deleteOrder(order.id)}>Remove declined order <X size={14} /></button>}
                    </div>
                  </div>
                </details>
              </article>
            )) : <div className="empty-state">New customer requests will appear here.</div>}
            </div>
          </section>
          <section className="admin-section">
            <AdminAccordionHeader id="reviews" eyebrow="Customer notes" title={<>{showAllReviews ? 'All reviews' : 'New reviews'}&nbsp;<span className="admin-count-badge">{visibleReviews.length}</span></>} description={showAllReviews ? 'Review every submission and hide published reviews from the customer page when needed.' : 'New customer reviews stay hidden until you approve them.'} open={openAdminSection === 'reviews'} onToggle={() => toggleAdminSection('reviews')} singleLineTitle action={adminReviews.length > 0 && <button className="text-link" type="button" aria-expanded={showAllReviews} onClick={() => { setShowAllReviews((visible) => !visible); setOpenAdminSection('reviews'); }}>{showAllReviews ? 'Hide all reviews' : 'Show all reviews'} <ArrowRight size={15}/></button>} />
            <div id="reviews-content" className="admin-section-content" hidden={openAdminSection !== 'reviews'}>
            <div className="reviews-list">
              {visibleReviews.length ? visibleReviews.map((review) => <article className="review-card" key={review.id}><span className="review-by">{review.name} · {review.isPublished ? 'Published' : 'Pending approval'}</span><ReviewStars rating={review.rating}/><p>{review.quote}</p><div className="review-actions">{!review.isPublished && <button className="button" type="button" onClick={() => moderateReview(review, true)}>Publish review</button>}{review.isPublished && <button className="collected-button" type="button" onClick={() => moderateReview(review, false)}>Hide review</button>}<button className="collected-button" type="button" onClick={() => removeReview(review)}>Delete review</button></div></article>) : <p className="empty-state">{adminReviews.length ? 'No new reviews. Show all reviews to manage published ones.' : 'No customer reviews have been submitted yet.'}</p>}
            </div>
            </div>
          </section>
          {supabaseReady && session && <section className="admin-section admin-settings">
            <AdminAccordionHeader id="admin-account" eyebrow="Account security" title="Admin sign-in details" description="Change the email or password you use to sign in to the dashboard. Email changes need confirmation from Supabase." open={openAdminSection === 'admin-account'} onToggle={() => toggleAdminSection('admin-account')} />
            <div id="admin-account-content" className="admin-section-content" hidden={openAdminSection !== 'admin-account'}>
            <div className="admin-account-forms">
              <form onSubmit={saveAdminEmail} className="form-grid">
                <label className="full-field">Current email<input type="email" value={session.user?.email || ''} readOnly /></label>
                <label className="full-field">New email address<input name="adminEmail" type="email" required autoComplete="email" placeholder="new@example.com" /></label>
                <button className="button" type="submit" disabled={accountSaving}>{accountSaving ? 'Saving…' : 'Change email'} <ArrowRight size={15} /></button>
                {accountEmailMessage && <p className="success-message full-field" role="status">{accountEmailMessage}</p>}
                {accountEmailError && <p className="error-message full-field" role="alert">{accountEmailError}</p>}
              </form>
              <form onSubmit={saveAdminPassword} className="form-grid">
                <label className="full-field">New password<PasswordInput id="admin-new-password" name="newPassword" required minLength="8" autoComplete="new-password" placeholder="At least 8 characters" /></label>
                <label className="full-field">Confirm new password<PasswordInput id="admin-confirm-password" name="confirmPassword" required minLength="8" autoComplete="new-password" placeholder="Enter the new password again" /></label>
                <button className="button" type="submit" disabled={accountSaving}>{accountSaving ? 'Saving…' : 'Change password'} <ArrowRight size={15} /></button>
                {accountPasswordMessage && <p className="success-message full-field" role="status">{accountPasswordMessage}</p>}
                {accountPasswordError && <p className="error-message full-field" role="alert">{accountPasswordError}</p>}
              </form>
            </div>
            </div>
          </section>}
          <section className="admin-section admin-settings">
            <AdminAccordionHeader id="site-details" eyebrow="Public details" title="Keep in touch" description="Update the contact details and collection location shown on the site. The map location controls the home page pin and directions. Order and contact messages are sent to the email address." open={openAdminSection === 'site-details'} onToggle={() => toggleAdminSection('site-details')} />
            <div id="site-details-content" className="admin-section-content" hidden={openAdminSection !== 'site-details'}>
            <form key={shared ? JSON.stringify(settings) : 'settings-loading'} onSubmit={saveSettings} className="form-grid">
              <label>Sukkar email<input name="email" type="email" required defaultValue={settings.email || ''} placeholder="hello@example.com" /></label>
              <label>Phone number<input name="phone" defaultValue={settings.phone || '+963 982 769 168'} /></label>
              <label>Address<input name="address" defaultValue={settings.address || 'Sadad, Homs, Syria'} /></label>
              <label>Map location (address or coordinates)<input name="mapLocation" required defaultValue={settings.mapLocation || SUKKAR_MAP_PIN} placeholder="e.g. 34.314331, 36.924356" /></label>
              <small className="full-field">Enter a full address or coordinates from Google Maps. This updates the map pin and directions button on the home page.</small>
              <button className="button">Save details <ArrowRight size={15} /></button>
              {saved && <span className="success-message">{supabaseReady ? 'Saved to the shared site.' : 'Saved on this device.'}</span>}
            </form>
            </div>
          </section>
          <section className="admin-section admin-settings email-delivery-settings">
            <AdminAccordionHeader id="email-delivery" eyebrow="Email delivery" title="Sending account" description="The Sukkar email above controls where website messages arrive and where replies go. The connected Gmail account controls the sender address." open={openAdminSection === 'email-delivery'} onToggle={() => toggleAdminSection('email-delivery')} />
            <div id="email-delivery-content" className="admin-section-content" hidden={openAdminSection !== 'email-delivery'}>
            <div className="email-sender-panel">
              <p>When the sending mailbox changes, you can update it yourself in EmailJS. Edit the existing Gmail service, connect the new mailbox, then save the service. Keep its Service ID unchanged so the website continues sending normally.</p>
              <a className="button" href="https://dashboard.emailjs.com/admin" target="_blank" rel="noreferrer">Manage sending account <ArrowRight size={15} /></a>
            </div>
            </div>
          </section>
          <section className="admin-section admin-settings">
            <AdminAccordionHeader id="gallery-categories" eyebrow="Gallery collections" title="Categories" open={openAdminSection === 'gallery-categories'} onToggle={() => toggleAdminSection('gallery-categories')} />
            <div id="gallery-categories-content" className="admin-section-content" hidden={openAdminSection !== 'gallery-categories'}>
            <div>
              <div className="category-admin">{categoryList.map((category) => <span key={category}>{category}{category !== 'All treats' && category !== 'Chocolate' && <button aria-label={`Remove ${category}`} onClick={() => deleteCategory(category)}><X size={13} /></button>}</span>)}</div>
            </div>
            <form className="category-add" onSubmit={addCategory}>
              <label>Add a category<input name="category" required maxLength="40" placeholder="e.g. Graduation" /></label>
              <button className="button">Add category <ArrowRight size={15} /></button>
            </form>
            </div>
          </section>
          <section className="admin-section">
            <AdminAccordionHeader id="gallery-photos" eyebrow="Gallery images" title="Add a photo" description="Add a required name and category. A description is optional." open={openAdminSection === 'gallery-photos'} onToggle={() => toggleAdminSection('gallery-photos')} />
            <div id="gallery-photos-content" className="admin-section-content" hidden={openAdminSection !== 'gallery-photos'}>
            <div>
              <form className="admin-photo-form form-grid" onSubmit={addPhotos}>
                <label className="full-field">Photo name<input name="photoName" required maxLength="100" placeholder="e.g. Chocolate birthday box" /></label>
                <label className="photo-category-select">Photo category
                  <select name="category" value={activeGalleryCategory} onChange={(event) => setSelectedGalleryCategory(event.target.value)} required>
                    {galleryCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </label>
                <label className="full-field">Photo description (optional)<textarea name="description" maxLength="300" rows="3" placeholder="Describe the treat, colours, details or occasion…" /></label>
                <label className="full-field upload-field">Choose photos<input name="photos" type="file" accept="image/*" multiple required /></label>
                <button className="button" type="submit">Add to gallery <ArrowRight size={15} /></button>
              </form>
              <div className="gallery-admin-list">{galleryItems.map((item) => (
                <div key={item.id}>
                  <img src={item.image} alt={item.name} />
                  <label className="photo-name-edit">Photo name<input value={item.name || ''} maxLength="100" placeholder="Add a photo name" onChange={(event) => changeGalleryPhotoName(item.id, event.target.value)} onBlur={(event) => saveGalleryPhotoName(item.id, event.target.value)} /></label>
                  <label className="photo-description-edit">Description<textarea value={item.description || ''} maxLength="300" rows="3" placeholder="Add a short description" onChange={(event) => changePhotoDescription(item.id, event.target.value)} onBlur={(event) => savePhotoDescription(item.id, event.target.value)} /></label>
                  <label className="photo-category-select">Category
                    <select value={item.category} onChange={(event) => changePhotoCategory(item.id, event.target.value)}>
                      {galleryCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                  </label>
                  <button className="collected-button" onClick={() => removePhoto(item.id)}>{item.isVisible ? 'Remove photo' : 'Restore photo'}</button>
                </div>
              ))}</div>
            </div>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
function App() {
  return <BrowserRouter basename={import.meta.env.BASE_URL}><ScrollToTop/><Header/><Routes><Route path="/" element={<Home/>}/><Route path="/about" element={<About/>}/><Route path="/gallery" element={<Gallery/>}/><Route path="/reviews" element={<Reviews/>}/><Route path="/custom" element={<CustomOrder/>}/><Route path="/contact" element={<Contact/>}/><Route path="/my-orders" element={<MyOrders/>}/><Route path="/account" element={<CustomerAccount/>}/><Route path="/sign-in" element={<CustomerAuth/>}/><Route path="/register" element={<CustomerAuth register/>}/><Route path="/admin" element={<Admin/>}/><Route path="*" element={<Home/>}/></Routes><Footer/><Link className="floating-order" to="/custom"><Heart size={15} fill="currentColor"/> Make it yours</Link></BrowserRouter>;
}

export default App;







