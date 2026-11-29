import React, { useState, useEffect } from 'react';
import { BellRing, X, CheckCircle2, Smartphone, Zap, Loader2, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { isPushSupported, pushApi, registerAndSubscribePush } from '../../api/push';

export const NewsAlertsToast: React.FC = () => {
  const { language, t } = useLanguage();
  const [isVisible, setIsVisible] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'subscribed' | 'denied' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    const pref = localStorage.getItem('nirbhid_push_alerts_pref');
    const dismissedSession = sessionStorage.getItem('nirbhid_dismiss_alerts_session');

    // If already granted & subscribed, silently keep service worker updated & synced
    if (isPushSupported() && Notification.permission === 'granted' && pref === 'enabled') {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(async (reg) => {
          await reg.update().catch(() => {});
          return reg.pushManager.getSubscription();
        })
        .then((sub) => {
          if (sub) {
            pushApi.subscribeToServer(sub, language).catch(() => {});
          }
        })
        .catch(() => {});
      return;
    }

    if (pref === 'enabled' || dismissedSession === 'true') return;
    if (isPushSupported() && Notification.permission === 'denied') return;

    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 2500);

    return () => clearTimeout(timer);
  }, [language]);

  useEffect(() => {
    const handleOpenPopup = () => {
      setStatus('idle');
      setErrorMsg('');
      setIsVisible(true);
    };
    window.addEventListener('nirbhid-open-push-popup', handleOpenPopup);
    return () => window.removeEventListener('nirbhid-open-push-popup', handleOpenPopup);
  }, []);

  const handleEnable = async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const result = await registerAndSubscribePush(language);
      if (result === 'subscribed') {
        setStatus('subscribed');
        localStorage.setItem('nirbhid_push_alerts_pref', 'enabled');
        window.dispatchEvent(new CustomEvent('nirbhid-push-status-changed'));
        setTimeout(() => {
          setIsVisible(false);
        }, 2200);
      } else if (result === 'denied') {
        setStatus('denied');
        setErrorMsg(
          language === 'mr'
            ? 'ब्राउझरमध्ये नोटिफिकेशन परवानगी नाकारली आहे. कृपया साइट सेटिंग्जमधून Allow करा.'
            : language === 'hi'
            ? 'ब्राउज़र में नोटिफिकेशन अनुमति अस्वीकृत है। कृपया साइट सेटिंग्स से Allow करें।'
            : 'Notification permission was blocked. Please allow notifications in your browser settings.'
        );
      } else {
        setStatus('error');
        setErrorMsg('Push notifications are not supported in this browser.');
      }
    } catch (err: any) {
      setStatus('error');
      setErrorMsg(err?.message || 'Could not enable notifications right now.');
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    sessionStorage.setItem('nirbhid_dismiss_alerts_session', 'true');
  };

  if (!isVisible) return null;

  const perk1 =
    language === 'mr'
      ? 'ताज्या ब्रेकिंग न्यूजचे थेट अलर्ट'
      : language === 'hi'
      ? 'ताज़ा ब्रेकिंग न्यूज़ के तुरंत अलर्ट'
      : 'Instant breaking news alerts';
  const perk2 =
    language === 'mr'
      ? 'तुम्ही वेबसाइटवर नसतानाही फोन व स्क्रीनवर सूचना'
      : language === 'hi'
      ? 'वेबसाइट बंद होने पर भी फोन और स्क्रीन पर अलर्ट'
      : 'Alerts on your phone & screen even when away';

  return (
    <div className="news-alerts-popup-backdrop" role="dialog" aria-modal="true" aria-label={t.pushAlertsTitle}>
      <div className="news-alerts-toast-container">
        {/* Top Gradient Banner */}
        <div className="news-alerts-hero">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div className="news-alerts-bell-badge">
              <BellRing size={18} />
            </div>
            <div>
              <span className="news-alerts-live-pill">LIVE ALERTS</span>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#ffffff', lineHeight: 1.25 }}>
                {t.pushAlertsTitle}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t.close}
            className="news-alerts-close-btn"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '1rem 1.15rem 1.1rem' }}>
          <p style={{ fontSize: '0.84rem', color: '#334155', lineHeight: 1.5, margin: '0 0 0.75rem 0' }}>
            {t.pushAlertsDesc}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.95rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: '#475569', fontWeight: 500 }}>
              <Zap size={14} color="#dc2626" />
              <span>{perk1}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: '#475569', fontWeight: 500 }}>
              <Smartphone size={14} color="#dc2626" />
              <span>{perk2}</span>
            </div>
          </div>

          {status === 'subscribed' ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                backgroundColor: '#f0fdf4',
                border: '1px solid #bbf7d0',
                color: '#15803d',
                borderRadius: 'var(--radius-md)',
                padding: '0.65rem',
                fontSize: '0.85rem',
                fontWeight: 700,
              }}
            >
              <CheckCircle2 size={18} />
              <span>
                {language === 'mr'
                  ? 'सबस्क्राईब झाले! आता तुम्हाला ताज्या बातम्यांचे अलर्ट मिळतील.'
                  : language === 'hi'
                  ? 'सब्सक्राइब हो गया! अब आपको ताज़ा खबरों के अलर्ट मिलेंगे।'
                  : 'Subscribed! You will now receive live news alerts.'}
              </span>
            </div>
          ) : (
            <>
              {(status === 'denied' || status === 'error') && errorMsg && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.4rem',
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.5rem 0.65rem',
                    fontSize: '0.75rem',
                    marginBottom: '0.75rem',
                  }}
                >
                  <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.55rem' }}>
                <button
                  type="button"
                  onClick={handleEnable}
                  disabled={status === 'loading'}
                  className="btn btn-primary news-alerts-subscribe-btn"
                >
                  {status === 'loading' ? (
                    <>
                      <Loader2 size={15} className="spin" />
                      <span>Enabling...</span>
                    </>
                  ) : (
                    <>
                      <BellRing size={15} />
                      <span>{t.enableAlerts}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="news-alerts-later-btn"
                >
                  {t.maybeLater}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
