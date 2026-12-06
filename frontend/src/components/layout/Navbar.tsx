import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Shield, Search, Calendar, MapPin, Menu, X, Globe, ChevronDown, MoreHorizontal, FolderTree, Bell, BellRing, Flame, ChevronRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { categoryApi } from '../../api/categories';
import { articleApi } from '../../api/articles';
import { isPushSupported } from '../../api/push';
import { resolveMediaUrl } from '../../utils/mediaUrl';
import { useLanguage } from '../../context/LanguageContext';
import { Language } from '../../utils/translations';

const FALLBACK_CATEGORIES = [
  { id: '1', name: 'Maharashtra', slug: 'maharashtra' },
  { id: '2', name: 'Mumbai', slug: 'mumbai' },
  { id: '3', name: 'Thane', slug: 'thane' },
  { id: '4', name: 'Politics', slug: 'politics' },
  { id: '5', name: 'Crime', slug: 'crime' },
  { id: '6', name: 'Business', slug: 'business' },
  { id: '7', name: 'Sports', slug: 'sports' },
  { id: '8', name: 'Entertainment', slug: 'entertainment' },
  { id: '9', name: 'Technology', slug: 'technology' },
  { id: '10', name: 'World', slug: 'world' },
];

export const Navbar: React.FC = () => {
  const location = useLocation();
  const { language, setLanguage, t, translateCategory, translateArticle } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [seenNotifCount, setSeenNotifCount] = useState<number>(() => {
    const saved = sessionStorage.getItem('nirbhid_seen_notif_at');
    return saved ? Number(saved) : 0;
  });
  const [isPushActive, setIsPushActive] = useState<boolean>(() => {
    const pref = localStorage.getItem('nirbhid_push_alerts_pref');
    return (
      pref === 'inapp' ||
      (isPushSupported() && Notification.permission === 'granted' && pref === 'enabled')
    );
  });
  const moreMenuRef = useRef<HTMLLIElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncPushStatus = () => {
      const pref = localStorage.getItem('nirbhid_push_alerts_pref');
      setIsPushActive(
        pref === 'inapp' ||
          (isPushSupported() && Notification.permission === 'granted' && pref === 'enabled')
      );
    };
    window.addEventListener('nirbhid-push-status-changed', syncPushStatus);
    return () => window.removeEventListener('nirbhid-push-status-changed', syncPushStatus);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setLangMenuOpen(false);
    setNotifMenuOpen(false);
    setMoreMenuOpen(false);
  }, [location.pathname]);

  // Click outside to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target as Node)) {
        setNotifMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getLocaleDate = () => {
    const localeMap = { mr: 'mr-IN', en: 'en-IN', hi: 'hi-IN' };
    return new Date().toLocaleDateString(localeMap[language] || 'mr-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const { data: dynamicCategories } = useQuery({
    queryKey: ['public-categories'],
    queryFn: categoryApi.getPublicCategories,
    staleTime: 1000 * 60 * 10,
  });

  const { data: latestNotifData } = useQuery({
    queryKey: ['navbar-latest-notifications'],
    queryFn: () => articleApi.getPublicArticles({ limit: 5 }),
    staleTime: 1000 * 60,
    refetchInterval: 1000 * 60,
  });

  const latestNewsItems = (latestNotifData?.items || []).map(translateArticle);
  const unreadNotifCount = seenNotifCount > 0 ? 0 : latestNewsItems.length;

  const categories = dynamicCategories && dynamicCategories.length > 0
    ? dynamicCategories
    : FALLBACK_CATEGORIES;

  // Show top 7 categories in horizontal bar
  const visibleCategories = categories.slice(0, 7);

  const languages: { code: Language; label: string; nativeName: string }[] = [
    { code: 'mr', label: 'मराठी', nativeName: 'मराठी' },
    { code: 'en', label: 'English', nativeName: 'English' },
    { code: 'hi', label: 'हिंदी', nativeName: 'हिंदी' },
  ];

  return (
    <>
    <header style={{ position: 'relative', zIndex: 100 }}>
      {/* 1. Top Utility Bar */}
      <div className="top-bar">
        <div className="container top-bar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Calendar size={13} color="#fca5a5" /> {getLocaleDate()}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }} className="hide-mobile">
              <MapPin size={13} color="#fca5a5" /> {language === 'en' ? 'Maharashtra, India' : 'महाराष्ट्र, भारत'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            {/* Notification Bell + Live News Alerts Dropdown */}
            <div ref={notifMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  const nextOpen = !notifMenuOpen;
                  setNotifMenuOpen(nextOpen);
                  setLangMenuOpen(false);
                  if (nextOpen) {
                    const now = Date.now();
                    setSeenNotifCount(now);
                    sessionStorage.setItem('nirbhid_seen_notif_at', String(now));
                  }
                }}
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  backgroundColor: isPushActive ? 'rgba(34, 197, 94, 0.2)' : 'rgba(220, 38, 38, 0.28)',
                  border: isPushActive ? '1px solid rgba(74, 222, 128, 0.55)' : '1px solid rgba(252, 165, 165, 0.55)',
                  borderRadius: 'var(--radius-full)',
                  padding: '0.22rem 0.55rem',
                  color: '#ffffff',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'background 0.2s ease',
                }}
                title={isPushActive ? 'Latest News & Push Alerts Active' : 'Latest News & Enable Push Alerts'}
                aria-label="News Notifications"
              >
                {isPushActive ? (
                  <BellRing size={14} color="#4ade80" />
                ) : (
                  <Bell size={14} color="#fecaca" />
                )}
                <span className="hide-mobile">{language === 'mr' ? 'सूचना' : language === 'hi' ? 'अलर्ट' : 'Alerts'}</span>
                {unreadNotifCount > 0 && (
                  <span
                    style={{
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      fontSize: '0.625rem',
                      fontWeight: 800,
                      borderRadius: '999px',
                      minWidth: '16px',
                      height: '16px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 4px',
                      lineHeight: 1,
                    }}
                  >
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifMenuOpen && (
                <div
                  className="navbar-notif-dropdown"
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: '0 20px 35px -10px rgba(15, 23, 42, 0.35)',
                    border: '1px solid var(--color-border)',
                    overflow: 'hidden',
                    color: '#0f172a',
                  }}
                >
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                      color: '#ffffff',
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 800 }}>
                      <Flame size={14} color="#ef4444" />
                      <span>
                        {language === 'mr' ? 'ताज्या बातम्या सूचना' : language === 'hi' ? 'ताज़ा समाचार अलर्ट' : 'Latest News Alerts'}
                      </span>
                    </div>
                    {isPushActive ? (
                      <span style={{ fontSize: '0.68rem', color: '#4ade80', fontWeight: 700 }}>● Push On</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifMenuOpen(false);
                          window.dispatchEvent(new CustomEvent('nirbhid-open-push-popup'));
                        }}
                        style={{
                          backgroundColor: '#dc2626',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '999px',
                          padding: '0.2rem 0.55rem',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {language === 'mr' ? '+ फोन अलर्ट सुरू करा' : language === 'hi' ? '+ फोन अलर्ट चालू करें' : '+ Enable Phone Alerts'}
                      </button>
                    )}
                  </div>

                  <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                    {latestNewsItems.length === 0 ? (
                      <div style={{ padding: '1rem', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
                        No recent news alerts right now.
                      </div>
                    ) : (
                      latestNewsItems.map((item) => (
                        <Link
                          key={item.id}
                          to={`/news/${item.slug}`}
                          onClick={() => setNotifMenuOpen(false)}
                          style={{
                            display: 'flex',
                            gap: '0.6rem',
                            padding: '0.65rem 0.85rem',
                            borderBottom: '1px solid #f1f5f9',
                            textDecoration: 'none',
                            color: 'inherit',
                            alignItems: 'center',
                          }}
                        >
                          {item.featured_image_url && (
                            <img
                              src={resolveMediaUrl(item.featured_image_url)}
                              alt=""
                              style={{
                                width: '46px',
                                height: '46px',
                                borderRadius: '6px',
                                objectFit: 'cover',
                                flexShrink: 0,
                              }}
                            />
                          )}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            {item.is_breaking && (
                              <span
                                style={{
                                  display: 'inline-block',
                                  fontSize: '0.6rem',
                                  fontWeight: 800,
                                  color: '#dc2626',
                                  textTransform: 'uppercase',
                                  marginBottom: '2px',
                                }}
                              >
                                ● BREAKING
                              </span>
                            )}
                            <div
                              style={{
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: '#0f172a',
                                lineHeight: 1.3,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {item.title}
                            </div>
                          </div>
                          <ChevronRight size={14} color="#94a3b8" style={{ flexShrink: 0 }} />
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Language Switcher Dropdown (Desktop) */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setLangMenuOpen(!langMenuOpen)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.12)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  borderRadius: 'var(--radius-full)',
                  padding: '0.2rem 0.65rem',
                  color: '#ffffff',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'background 0.2s ease',
                }}
                aria-label="Select website language"
              >
                <Globe size={13} color="#38bdf8" />
                <span>{languages.find((l) => l.code === language)?.label || 'मराठी'}</span>
                <ChevronDown size={12} />
              </button>

              {langMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '120%',
                    right: 0,
                    backgroundColor: '#ffffff',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-lg)',
                    border: '1px solid var(--color-border)',
                    padding: '0.35rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.25rem',
                    minWidth: '120px',
                    zIndex: 150,
                  }}
                >
                  {languages.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        setLanguage(lang.code);
                        setLangMenuOpen(false);
                      }}
                      style={{
                        padding: '0.4rem 0.75rem',
                        fontSize: '0.8125rem',
                        fontWeight: language === lang.code ? 700 : 500,
                        backgroundColor: language === lang.code ? 'var(--color-primary-light)' : 'transparent',
                        color: language === lang.code ? 'var(--color-primary-dark)' : '#1e293b',
                        borderRadius: '4px',
                        border: 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span>{lang.nativeName}</span>
                      {language === lang.code && <span style={{ color: 'var(--color-primary)' }}>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link to="/about" style={{ color: '#cbd5e1' }} className="hide-mobile">
              {t.aboutUs}
            </Link>
            <Link to="/contact" style={{ color: '#cbd5e1' }} className="hide-mobile">
              {t.contactUs}
            </Link>
            <Link
              to="/admin/login"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                color: '#fca5a5',
                fontWeight: 600,
              }}
            >
              <Shield size={13} /> {t.adminLogin}
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Main Brand Header */}
      <div className="brand-header">
        <div className="container brand-header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {/* Mobile Hamburger Button */}
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              style={{
                display: 'none',
                background: 'transparent',
                border: 'none',
                padding: '0.5rem',
                color: 'var(--color-secondary)',
                cursor: 'pointer',
              }}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <img
                src="/assets/nirbhid-logo.png"
                alt="Nirbhid News Logo"
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  flexShrink: 0,
                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.15)',
                }}
              />
              <div>
                <div className="brand-logo-text">
                  NIRBHID <span>NEWS</span>
                </div>
                <div className="brand-tagline">
                  {t.brandTagline}
                </div>
              </div>
            </Link>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {/* Chief Editor Leadership Strip (Desktop) */}
            <div
              className="hide-mobile"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                backgroundColor: '#ffffff',
                border: '1.5px solid #e2e8f0',
                padding: '0.35rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <img
                src="/assets/editor-rahul-jogdand.png"
                alt={`${t.editorName} - ${t.editorTitle}`}
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  border: '2px solid #eab308',
                  objectFit: 'cover',
                  boxShadow: '0 0 8px rgba(234, 179, 8, 0.4)',
                }}
              />
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--color-secondary)', lineHeight: 1.1 }}>
                  {t.editorName}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#dc2626', fontWeight: 800, marginTop: '2px' }}>
                  {t.editorTitle} • 📞 {t.editorPhone}
                </div>
              </div>
            </div>

            <Link to="/search" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>
              <Search size={16} /> <span className="hide-mobile">{t.searchNews}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 3. Main Horizontal Navigation Bar (Desktop & Tablet) */}
      <nav className="main-nav">
        <div className="container" style={{ position: 'relative' }}>
          <ul className="nav-links" style={{ alignItems: 'center' }}>
            <li>
              <Link to="/" className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}>
                {t.home}
              </Link>
            </li>
            {visibleCategories.map((cat) => (
              <li key={cat.slug}>
                <Link
                  to={`/category/${cat.slug}`}
                  className={`nav-link ${location.pathname === `/category/${cat.slug}` ? 'active' : ''}`}
                >
                  {translateCategory(cat.slug, cat.name)}
                </Link>
              </li>
            ))}

            {/* Three Dots (••• More Categories) Button with Dropdown */}
            <li style={{ position: 'relative' }} ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(!moreMenuOpen)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.5rem 0.85rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: moreMenuOpen ? 'var(--color-primary-light)' : 'transparent',
                  color: moreMenuOpen ? 'var(--color-primary-dark)' : 'var(--color-secondary)',
                  border: 'none',
                  fontSize: '0.875rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                aria-label="More categories menu"
                title="View all news categories"
              >
                <MoreHorizontal size={18} />
                <span>{language === 'mr' ? 'अधिक' : language === 'hi' ? 'अन्य' : 'More'}</span>
                <ChevronDown size={14} style={{ transform: moreMenuOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
              </button>

              {/* Three Dots Categories Dropdown Menu */}
              {moreMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    width: '320px',
                    backgroundColor: '#ffffff',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                    border: '1.5px solid #e2e8f0',
                    padding: '1rem',
                    zIndex: 200,
                    animation: 'fadeIn 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      <FolderTree size={14} /> {t.categories}
                    </div>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{categories.length} विभाग</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                    {categories.map((cat) => {
                      const isActive = location.pathname === `/category/${cat.slug}`;
                      return (
                        <Link
                          key={cat.slug}
                          to={`/category/${cat.slug}`}
                          onClick={() => setMoreMenuOpen(false)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.5rem 0.65rem',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: '0.8125rem',
                            fontWeight: isActive ? 800 : 600,
                            color: isActive ? '#dc2626' : '#1e293b',
                            backgroundColor: isActive ? '#fee2e2' : '#f8fafc',
                            border: `1px solid ${isActive ? '#fca5a5' : '#e2e8f0'}`,
                            textDecoration: 'none',
                            transition: 'all 0.15s ease',
                          }}
                          className="category-dropdown-item"
                        >
                          <span style={{ color: '#dc2626', fontSize: '0.75rem' }}>•</span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {translateCategory(cat.slug, cat.name)}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </li>
          </ul>
        </div>
      </nav>

      {/* 3b. Mobile Quick Category Pill Strip (Smooth Touch Horizontal Scroll) */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderBottom: '1px solid var(--color-border)',
          padding: '0.4rem 0.75rem',
          position: 'sticky',
          top: 0,
          zIndex: 45,
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
        }}
        className="mobile-category-pill-strip"
      >
        <div className="category-pills-scroll">
          <Link
            to="/"
            className={`category-pill-item ${location.pathname === '/' ? 'active' : ''}`}
          >
            {t.home}
          </Link>
          {categories.map((cat) => {
            const isActive = location.pathname === `/category/${cat.slug}`;
            return (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                className={`category-pill-item ${isActive ? 'active' : ''}`}
              >
                {translateCategory(cat.slug, cat.name)}
              </Link>
            );
          })}
        </div>
      </div>

      <style>{`
        @media (min-width: 769px) {
          .mobile-category-pill-strip {
            display: none !important;
          }
        }
      `}</style>

      {/* 4. Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(4px)',
            zIndex: 200,
            display: 'flex',
          }}
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            style={{
              width: '84%',
              maxWidth: '340px',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              height: '100%',
              padding: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'var(--shadow-lg)',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <img
                  src="/assets/nirbhid-logo.png"
                  alt="Nirbhid News"
                  style={{ width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover' }}
                />
                <div className="brand-logo-text" style={{ fontSize: '1.3rem', color: '#ffffff' }}>
                  NIRBHID <span style={{ color: '#dc2626' }}>NEWS</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                aria-label="Close menu"
              >
                <X size={24} />
              </button>
            </div>

            {/* Mobile Chief Editor Spotlight Card */}
            <div
              style={{
                backgroundColor: '#1e293b',
                border: '1.5px solid rgba(234, 179, 8, 0.4)',
                borderRadius: 'var(--radius-md)',
                padding: '0.85rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <img
                src="/assets/editor-rahul-jogdand.png"
                alt="Rahul Jogdand"
                style={{ width: '44px', height: '44px', borderRadius: '50%', border: '2px solid #eab308', objectFit: 'cover' }}
              />
              <div>
                <span style={{ fontSize: '0.65rem', color: '#facc15', fontWeight: 800, textTransform: 'uppercase' }}>
                  {t.editorTitle}
                </span>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#f8fafc' }}>
                  {t.editorName}
                </div>
                <a href="tel:9922299027" style={{ fontSize: '0.75rem', color: '#f87171', fontWeight: 700, textDecoration: 'none' }}>
                  📞 {t.editorPhone}
                </a>
              </div>
            </div>

            {/* Mobile Language Switcher */}
            <div style={{ marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: '1px solid #334155' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.5px' }}>
                {t.selectLanguage}
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      setLanguage(lang.code);
                      setMobileMenuOpen(false);
                    }}
                    style={{
                      flex: 1,
                      padding: '0.45rem 0.5rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: language === lang.code ? '#dc2626' : '#334155',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      backgroundColor: language === lang.code ? '#dc2626' : '#1e293b',
                      color: '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Quick Action */}
            <div style={{ marginBottom: '1.25rem' }}>
              <Link
                to="/search"
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  padding: '0.65rem 1rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid #334155',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <Search size={16} color="#f87171" />
                <span>{t.searchNews}</span>
              </Link>
            </div>

            {/* Categories Heading */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 800, color: '#f87171', textTransform: 'uppercase', marginBottom: '0.75rem', letterSpacing: '0.5px' }}>
              <FolderTree size={14} /> {t.categories}
            </div>

            {/* Category Links List with High Contrast White & Red Text */}
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1, padding: 0, margin: 0 }}>
              <li>
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.65rem 0.85rem',
                    borderRadius: 'var(--radius-sm)',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    color: location.pathname === '/' ? '#ffffff' : '#f1f5f9',
                    backgroundColor: location.pathname === '/' ? '#dc2626' : '#1e293b',
                    border: '1px solid',
                    borderColor: location.pathname === '/' ? '#dc2626' : '#334155',
                    textDecoration: 'none',
                  }}
                >
                  <span>{t.home}</span>
                  {location.pathname === '/' && <span>●</span>}
                </Link>
              </li>
              {categories.map((cat) => {
                const isActive = location.pathname === `/category/${cat.slug}`;
                return (
                  <li key={cat.slug}>
                    <Link
                      to={`/category/${cat.slug}`}
                      onClick={() => setMobileMenuOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.65rem 0.85rem',
                        borderRadius: 'var(--radius-sm)',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        color: isActive ? '#ffffff' : '#f8fafc',
                        backgroundColor: isActive ? '#dc2626' : '#1e293b',
                        border: '1px solid',
                        borderColor: isActive ? '#dc2626' : '#334155',
                        textDecoration: 'none',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <span>{translateCategory(cat.slug, cat.name)}</span>
                      {isActive && <span>●</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Bottom Footer Links in Drawer */}
            <div style={{ borderTop: '1px solid #334155', paddingTop: '1.25rem', marginTop: '1.5rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.85rem' }}>
                <Link to="/about" onClick={() => setMobileMenuOpen(false)} style={{ color: '#cbd5e1', textDecoration: 'none' }}>{t.aboutUs}</Link>
                <Link to="/contact" onClick={() => setMobileMenuOpen(false)} style={{ color: '#cbd5e1', textDecoration: 'none' }}>{t.contactUs}</Link>
                <Link to="/privacy-policy" onClick={() => setMobileMenuOpen(false)} style={{ color: '#cbd5e1', textDecoration: 'none' }}>{t.privacyPolicy}</Link>
                <Link
                  to="/admin/login"
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    color: '#f87171',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    marginTop: '0.5rem',
                    padding: '0.5rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.15)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    textDecoration: 'none',
                  }}
                >
                  <Shield size={14} /> {t.editorialPortal}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>

      {/* 5. Mobile Bottom Navigation Dock (outside header stacking context) */}
      <nav className="mobile-bottom-dock" aria-label="Mobile Bottom Navigation">
        <Link to="/" className={`mobile-dock-item ${location.pathname === '/' ? 'active' : ''}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span>{t.home}</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="mobile-dock-item"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
        >
          <FolderTree size={20} />
          <span>{t.categories}</span>
        </button>
        <Link to="/search" className={`mobile-dock-item ${location.pathname === '/search' ? 'active' : ''}`}>
          <Search size={20} />
          <span>{t.searchNews}</span>
        </Link>
        <Link to="/admin/login" className={`mobile-dock-item ${location.pathname.startsWith('/admin') ? 'active' : ''}`}>
          <Shield size={20} />
          <span>{t.adminLogin}</span>
        </Link>
      </nav>
    </>
  );
};
