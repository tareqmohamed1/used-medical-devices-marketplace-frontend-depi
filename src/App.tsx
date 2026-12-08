// ReCare — top header + LEFT sidebar navigation + view router
// (no router library: one `view` state, role-aware links).
//
// NAVIGATION (user corrections):
// - NO bottom bar, NO flipped nav. The main navigation is a LEFT
//   sidebar, pinned to the LEFT in both Arabic and English
//   (physical `left: 0` in App.css, never a logical property).
// - The hamburger (☰) lives IN THE TOP NAVBAR, visible at all
//   times. Clicking it pins the sidebar open/closed; hovering it
//   peeks the sidebar open. The sidebar itself is ALWAYS a slim
//   64px icon strip on the left — its icons are never hidden — and
//   it expands to show full labels when hovered (pure CSS) or when
//   the navbar hamburger is clicked/hovered. On mobile the same
//   strip stays visible and expands into an overlay drawer.
// - Top header order (left to right): hamburger, ReCare logo,
//   then on the right: "Egypt - EGP", cart, language pill
//   (EN / ع), theme toggle (sun / moon), and the user chip at the
//   far right — clicking the user chip opens the Profile page.
//
// AUTH (user correction): NO role picker on Login or Register.
// The user types email + password, the app reads the role from the
// backend (JWT / GET /api/auth/me) and redirects straight to their
// own page: Admin → Admin dashboard, Reviewer → Reviewer workspace,
// User → Marketplace. Register always creates a normal User.
// A 401 from the API clears the token and fires
// `recare:unauthorized`, which sends the user back to sign-in.

import { useEffect, useState } from 'react'
import { hasRole, useAuth } from './lib/auth'
import { useCart } from './lib/cart'
import { useLang } from './lib/i18n'
import { useTheme } from './lib/theme'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import VerifyEmail from './pages/VerifyEmail'
import Marketplace from './pages/Marketplace'
import Profile from './pages/Profile'
import AddDevice from './pages/AddDevice'
import MyDevices from './pages/MyDevices'
import Cart from './pages/Cart'
import Dashboard from './pages/Dashboard'
import Donate from './pages/Donate'
import Deliveries from './pages/Deliveries'
import Disputes from './pages/Disputes'
import Messages from './pages/Messages'
import Notifications from './pages/Notifications'
import Reviews from './pages/Reviews'
import Reviewer from './pages/Reviewer'
import Admin from './pages/Admin'
import type { DeviceDto, UserDto } from './lib/types'
import './App.css'

type View =
  | 'marketplace'
  | 'login'
  | 'register'
  | 'forgot'
  | 'reset'
  | 'verify'
  | 'profile'
  | 'add-device'
  | 'my-devices'
  | 'cart'
  | 'dashboard'
  | 'donate'
  | 'deliveries'
  | 'deliveries-order'
  | 'deliveries-donation'
  | 'disputes'
  | 'messages'
  | 'notifications'
  | 'reviews'
  | 'reviewer'
  | 'admin'

interface NavItem {
  view: View
  icon: string
  labelKey: string
  // Which roles see it (undefined = any signed-in user).
  roles?: string[]
  count?: number
}

function Shell() {
  const { user, loading, logout } = useAuth()
  const { count } = useCart()
  const { t, lang, setLang } = useLang()
  const { theme, toggleTheme } = useTheme()
  const [view, setView] = useState<View>('marketplace')
  const [paramId, setParamId] = useState<number | undefined>(undefined)
  const [paramKind, setParamKind] = useState<string | undefined>(undefined)
  const [donateDevice, setDonateDevice] = useState<DeviceDto | null>(null)
  const [messageUserId, setMessageUserId] = useState<number | undefined>(undefined)
  const [resetEmail, setResetEmail] = useState('')
  const [resetToken, setResetToken] = useState('')
  // Sidebar: pinned-open by clicking the navbar hamburger
  // (desktop + mobile); `sidebarPeek` opens it while the mouse is
  // over the hamburger. Hover-expand is pure CSS (.sidebar:hover).
  // The sidebar is ALWAYS visible as a slim 64px icon strip.
  const [sidebarPinned, setSidebarPinned] = useState(false)
  const [sidebarPeek, setSidebarPeek] = useState(false)
  // Navbar scroll fade: while the page is scrolling the header gets
  // a translucent frosted look (.scrolled); ~180ms after scrolling
  // stops it returns to its normal solid look.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      if (window.scrollY <= 8) {
        setScrolled(false)
        return
      }
      setScrolled(true)
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => setScrolled(false), 180)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (timer) clearTimeout(timer)
    }
  }, [])

  // Any 401 from the API means the session is gone: back to sign-in.
  useEffect(() => {
    const on401 = () => setView('login')
    window.addEventListener('recare:unauthorized', on401)
    return () => window.removeEventListener('recare:unauthorized', on401)
  }, [])

  // Role split (roles come from GET /api/auth/me, via useAuth):
  // - logged-out users may only see marketplace / login / register /
  //   forgot / reset / verify;
  // - the Reviewer dashboard needs the Reviewer role, the Admin
  //   dashboard needs the Admin role. Anything else bounces away.
  //   The backend still enforces authorization server-side — this
  //   only keeps the wrong screens from ever showing.
  const PUBLIC_VIEWS: View[] = ['marketplace', 'login', 'register', 'forgot', 'reset', 'verify']
  useEffect(() => {
    if (loading) return
    if (!user && !PUBLIC_VIEWS.includes(view)) setView('login')
    else if (view === 'reviewer' && (!user || !hasRole(user, 'Reviewer')))
      setView('marketplace')
    else if (view === 'admin' && (!user || !hasRole(user, 'Admin')))
      setView('marketplace')
  }, [view, user, loading])

  function go(v: View, id?: number, kind?: string) {
    setParamId(id)
    setParamKind(kind)
    setView(v)
    setSidebarPinned(false)
    setSidebarPeek(false)
  }

  // After login the role comes from the backend — redirect straight
  // to that role's own page (no picker was ever shown).
  function afterLogin(u: UserDto) {
    if (hasRole(u, 'Admin')) go('admin')
    else if (hasRole(u, 'Reviewer')) go('reviewer')
    else go('marketplace')
  }

  if (loading) return <main className="container">{t('loading')}</main>

  const navItems: NavItem[] = [
    { view: 'marketplace', icon: '⌂', labelKey: 'navMarketplace' },
    { view: 'add-device', icon: '＋', labelKey: 'navAddDevice' },
    { view: 'dashboard', icon: '▦', labelKey: 'myActivity' },
    { view: 'my-devices', icon: '▤', labelKey: 'navMyDevices' },
    { view: 'cart', icon: '▣', labelKey: 'navCart', count },
    { view: 'donate', icon: '♥', labelKey: 'donateNav' },
    { view: 'deliveries', icon: '➔', labelKey: 'navDeliveries' },
    { view: 'disputes', icon: '⚠', labelKey: 'navDisputes' },
    { view: 'messages', icon: '✉', labelKey: 'navMessages' },
    { view: 'notifications', icon: '✦', labelKey: 'navNotifications' },
    { view: 'reviews', icon: '★', labelKey: 'navReviews' },
    { view: 'reviewer', icon: '✓', labelKey: 'navReviewer', roles: ['Reviewer'] },
    { view: 'admin', icon: '⚙', labelKey: 'navAdmin', roles: ['Admin'] },
    { view: 'profile', icon: '◉', labelKey: 'navProfile' },
  ]
  const visibleNav = navItems.filter(
    (item) =>
      !item.roles || (user && item.roles.some((r) => hasRole(user, r))),
  )

  function goNav(item: NavItem) {
    // Donations are requested from a device card in the marketplace;
    // the sidebar Donate item goes there unless a device is selected.
    if (item.view === 'donate' && !donateDevice) {
      go('marketplace')
      return
    }
    go(item.view)
  }

  const initials = (user?.fullName ?? '?')
    .split(' ')
    .map((w) => w.charAt(0))
    .slice(0, 2)
    .join('')
  // Short name for the header pill: first name + last-name initial,
  // e.g. "Nour A." — never the full name.
  const shortName = (() => {
    const parts = (user?.fullName ?? '').split(' ').filter(Boolean)
    if (parts.length === 0) return ''
    if (parts.length === 1) return parts[0]
    return `${parts[0]} ${parts[parts.length - 1].charAt(0)}.`
  })()
  const isAuthView =
    (['login', 'register', 'forgot', 'reset', 'verify'] as View[]).includes(view) && !user

  // AUTH-ONLY SHELL: on login/register/forgot/reset/verify (signed
  // out) there is NO sidebar and NO global header — just a slim top
  // bar with the ReCare logo on the left and the opposite auth link
  // on the right, above a phone-width auth card.
  if (isAuthView) {
    return (
      <div className="auth-shell">
        <div className="auth-topbar">
          <div className="auth-topbar-inner">
            <button
              type="button"
              className="auth-brand"
              onClick={() => go('marketplace')}
              aria-label={t('appName')}
            >
              <span className="auth-logo-mark" aria-hidden="true">
                +
              </span>
              <span className="auth-brand-name">{t('appName')}</span>
            </button>
            <div className="auth-topbar-right">
              {view === 'register' ? (
                <span>
                  {t('alreadyMember')}{' '}
                  <button type="button" className="link-btn" onClick={() => go('login')}>
                    {t('navSignIn')}
                  </button>
                </span>
              ) : view === 'login' ? (
                <span>
                  {t('noAccount')}{' '}
                  <button type="button" className="link-btn" onClick={() => go('register')}>
                    {t('navRegister')}
                  </button>
                </span>
              ) : (
                <button type="button" className="link-btn" onClick={() => go('login')}>
                  ← {t('backToSignIn')}
                </button>
              )}
              <button
                type="button"
                className="lang-toggle"
                onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                title="Switch language / تغيير اللغة"
                aria-label="Switch language / تغيير اللغة"
              >
                {t('langToggle')}
              </button>
              <button
                type="button"
                className="theme-toggle"
                onClick={toggleTheme}
                title={theme === 'light' ? 'Dark mode' : 'Light mode'}
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              >
                {theme === 'light' ? '☀' : '☾'}
              </button>
            </div>
          </div>
        </div>
        <div className="auth-main">
          <main className="app-main">
            <div className="page-container">
              <div className="page-text" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                {view === 'login' && (
                  <Login onDone={afterLogin} onForgot={() => go('forgot')} onRegister={() => go('register')} />
                )}
                {view === 'register' && (
                  <Register onDone={() => go('marketplace')} onLogin={() => go('login')} />
                )}
                {view === 'forgot' && (
                  <ForgotPassword
                    onSent={(email, token) => {
                      setResetEmail(email)
                      setResetToken(token)
                      go('reset')
                    }}
                    onBack={() => go('login')}
                  />
                )}
                {view === 'reset' && (
                  <ResetPassword
                    email={resetEmail}
                    token={resetToken}
                    onBack={() => go('login')}
                    onResend={() => go('forgot')}
                  />
                )}
                {view === 'verify' && <VerifyEmail onBack={() => go('login')} />}
              </div>
            </div>
          </main>
          <footer className="footer">
            <div
              className="page-container footer-text row-between"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              style={{ borderBottom: 'none' }}
            >
              <span>
                <strong>{t('appName')}</strong> · {t('footerNext')}
              </span>
              <span>
                <button type="button" className="link-btn" onClick={() => setLang('en')}>
                  English
                </button>
                {' / '}
                <button type="button" className="link-btn" onClick={() => setLang('ar')}>
                  العربية
                </button>
              </span>
            </div>
          </footer>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className={`header app-header${scrolled ? ' scrolled' : ''}`}>
        <div className="container header-inner">
          <div className="brand-row">
            <div className="brand-left">
              {/* Hamburger lives in the TOP NAVBAR, always visible.
                  Click pins the sidebar open/closed; hovering peeks it. */}
              <button
                type="button"
                className="hamburger"
                aria-expanded={sidebarPinned}
                aria-label={sidebarPinned ? t('closeMenu') : t('menu')}
                title={t('menu')}
                onClick={() => setSidebarPinned((p) => !p)}
                onMouseEnter={() => setSidebarPeek(true)}
                onMouseLeave={() => setSidebarPeek(false)}
              >
                {sidebarPinned ? '✕' : '☰'}
              </button>
              <h1 onClick={() => go('marketplace')} style={{ cursor: 'pointer' }}>
                {t('appName')}
                <span className="logo-arrow"> ↗</span>
              </h1>
            </div>
            <div className="header-actions">
              <span className="locale-chip">{t('egyptEgp')}</span>
              {user && (
                <button
                  type="button"
                  className="cart-btn secondary"
                  onClick={() => go('cart')}
                  aria-label={t('navCart')}
                  title={t('navCart')}
                >
                  🛒
                  {count > 0 && <span className="cart-count">{count}</span>}
                </button>
              )}
              {/* Language pill next to the user chip: "EN" / "ع". */}
              <button
                type="button"
                className="lang-toggle"
                onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                title="Switch language / تغيير اللغة"
                aria-label="Switch language / تغيير اللغة"
              >
                {t('langToggle')}
              </button>
              {/* Theme toggle next to the user chip: sun / moon. */}
              <button
                type="button"
                className="theme-toggle"
                onClick={toggleTheme}
                title={theme === 'light' ? 'Dark mode' : 'Light mode'}
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              >
                {theme === 'light' ? '☀' : '☾'}
              </button>
              {/* User chip at the far right — clicking it opens Profile. */}
              {user && (
                <button
                  type="button"
                  className="user-chip user-chip-btn"
                  onClick={() => go('profile')}
                  title={t('navProfile')}
                  aria-label={t('navProfile')}
                >
                  <span className="avatar" aria-hidden="true">
                    {initials}
                  </span>
                  <span className="user-name">
                    {view === 'admin' ? t('administrator') : shortName} ⌄
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Geometry: navbar spans the FULL width on top; below it a
          flex row holds the left sidebar + the content column.
          The sidebar is fixed below the navbar (see App.css); the
          content column leaves room for its slim strip and centers
          the page inside the remaining width. */}
      <div className="body-wrap">
      {/* LEFT sidebar — a slim icon strip, always visible on the
          left; it expands on hover, on hamburger hover (peek) or
          when pinned by the navbar hamburger. No hamburger inside
          the sidebar itself. */}
      {sidebarPinned && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarPinned(false)}
          role="presentation"
        />
      )}
      <aside
        className={`sidebar${sidebarPinned || sidebarPeek ? ' expanded' : ''}`}
        aria-label={t('menu')}
      >
        <nav className="side-nav">
          {visibleNav.map((item) => (
            <button
              key={item.view}
              type="button"
              className={view === item.view ? 'active' : ''}
              onClick={() => goNav(item)}
            >
              <span className="side-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="side-label">{t(item.labelKey as never)}</span>
              {item.count !== undefined && item.count > 0 && (
                <span className="side-count">{item.count}</span>
              )}
            </button>
          ))}
          {user && (
            <button
              type="button"
              onClick={() => {
                logout()
                go('marketplace')
              }}
            >
              <span className="side-icon" aria-hidden="true">
                ↩
              </span>
              <span className="side-label">{t('navSignOut')}</span>
            </button>
          )}
          {!user && (
            <>
              <button type="button" onClick={() => go('login')}>
                <span className="side-icon" aria-hidden="true">
                  →
                </span>
                <span className="side-label">{t('navSignIn')}</span>
              </button>
              <button type="button" onClick={() => go('register')}>
                <span className="side-icon" aria-hidden="true">
                  ＋
                </span>
                <span className="side-label">{t('navRegister')}</span>
              </button>
            </>
          )}
        </nav>
      </aside>

      <div className="content-col">
      {/* Centered body: .page-container is a max-width column,
          centered in the width left after the sidebar. .page-text
          only flips TEXT direction/alignment per language (Arabic
          RTL, English LTR) — layout containers inside it are
          pinned LTR in App.css, so boxes never move. */}
      <main className="app-main">
        <div className="page-container">
          <div className="page-text" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        {view === 'marketplace' && (
          <Marketplace
            onDonate={(d) => {
              setDonateDevice(d)
              go('donate')
            }}
            onMessageSeller={(ownerId) => {
              if (!user) {
                go('login')
                return
              }
              setMessageUserId(ownerId)
              go('messages')
            }}
          />
        )}
        {view === 'login' && !user && (
          <Login onDone={afterLogin} onForgot={() => go('forgot')} onRegister={() => go('register')} />
        )}
        {view === 'login' && user && (
          <p className="muted">
            {t('signedInAs')} {user.fullName} ({user.email}).
          </p>
        )}
        {view === 'register' && !user && (
          <Register onDone={() => go('marketplace')} onLogin={() => go('login')} />
        )}
        {view === 'register' && user && <Profile />}
        {view === 'forgot' && !user && (
          <ForgotPassword
            onSent={(email, token) => {
              setResetEmail(email)
              setResetToken(token)
              go('reset')
            }}
            onBack={() => go('login')}
          />
        )}
        {view === 'reset' && !user && (
          <ResetPassword
            email={resetEmail}
            token={resetToken}
            onBack={() => go('login')}
            onResend={() => go('forgot')}
          />
        )}
        {view === 'verify' && !user && <VerifyEmail onBack={() => go('login')} />}
        {view === 'profile' && user && <Profile />}
        {view === 'add-device' && user && (
          <AddDevice onDone={() => go('my-devices')} onEditProfile={() => go('profile')} />
        )}
        {view === 'my-devices' && user && <MyDevices />}
        {view === 'cart' && user && (
          <Cart onShop={() => go('marketplace')} />
        )}
        {view === 'dashboard' && user && (
          <Dashboard
            go={(v, id, kind) => {
              if (v === 'deliveries-order') go('deliveries-order', id)
              else if (v === 'deliveries-donation') go('deliveries-donation', id)
              else go(v as View, id, kind)
            }}
          />
        )}
        {view === 'donate' && user && donateDevice && (
          <Donate device={donateDevice} onEditProfile={() => go('profile')} />
        )}
        {view === 'donate' && user && !donateDevice && (
          <p className="muted">{t('noResults')}</p>
        )}
        {view === 'deliveries' && user && <Deliveries />}
        {view === 'deliveries-order' && user && <Deliveries orderId={paramId} />}
        {view === 'deliveries-donation' && user && <Deliveries donationRequestId={paramId} />}
        {view === 'disputes' && user && <Disputes orderId={paramId} />}
        {view === 'messages' && user && <Messages startWithUserId={messageUserId} />}
        {view === 'notifications' && user && <Notifications />}
        {view === 'reviews' && user && (
          <Reviews
            orderId={paramKind === 'order' ? paramId : undefined}
            donationRequestId={paramKind === 'donation' ? paramId : undefined}
            kind={paramKind as 'order' | 'donation' | undefined}
          />
        )}
        {view === 'reviewer' && user && hasRole(user, 'Reviewer') && <Reviewer />}
        {view === 'admin' && user && hasRole(user, 'Admin') && <Admin />}
          </div>
        </div>
      </main>
      <footer className="footer">
        <div
          className="page-container footer-text row-between"
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          style={{ borderBottom: 'none' }}
        >
          <span>
            <strong>{t('appName')}</strong> · {t('footerNext')}
          </span>
          <span>
            <button type="button" className="link-btn" onClick={() => setLang('en')}>
              English
            </button>
            {' / '}
            <button type="button" className="link-btn" onClick={() => setLang('ar')}>
              العربية
            </button>
          </span>
        </div>
      </footer>
      </div>
      </div>
    </div>
  )
}

export default function App() {
  // Providers live in main.tsx (Theme + Language + Auth + Cart) so
  // Shell can use useAuth / useCart / useLang / useTheme directly.
  return <Shell />
}
