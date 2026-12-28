import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARROW,
  BACK,
  CHECK,
  DOC,
  EXT,
  GO,
  HOME,
  ICONS,
  LOCK,
  NEWS,
  PLAY,
  SPARK,
  BELL,
  MEGA,
} from './icons';
import { ILLO } from './illustrations';
import {
  HUB,
  LIVE,
  T,
  TOOLS,
  allUpdates,
  first,
  fmt,
  initials,
  isVideoMediaUrl,
  iso,
  monthKey,
  pd,
} from './data';
import { Raw } from './parts';
import {
  ArticleSkeleton,
  FeatureSkeleton,
  HistSkeleton,
  SkCount,
  ToolCardSkeleton,
} from './skeletons';

const reduce =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const finePointer =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(pointer:fine)').matches;

const coarsePointer =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(hover:none)').matches;

export function Cover({ update, className = '' }) {
  const t = T[update.tool] || HUB;
  return (
    <div className={`cover ${className}`} style={{ '--accent': t.accent }}>
      {update.cover ? (
        <img src={update.cover} alt="" />
      ) : (
        <Raw html={ILLO[t.iconKey || update.tool] || ILLO.hub} />
      )}
    </div>
  );
}

export function Tag({ id }) {
  const t = T[id] || HUB;
  return (
    <span className="tag" style={{ '--accent': t.accent }}>
      {t.name}
    </span>
  );
}

function ToolCoverMedia({ src }) {
  const mediaRef = useRef(null);
  const [active, setActive] = useState(false);
  const isVideo = isVideoMediaUrl(src);

  useEffect(() => {
    if (!isVideo || active) return undefined;
    const node = mediaRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setActive(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setActive(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [active, isVideo]);

  useEffect(() => {
    if (active && !reduce) {
      mediaRef.current?.play().catch(() => {});
    }
  }, [active]);

  if (!isVideo) {
    return <img className="tc-cover-img" src={src} alt="" loading="lazy" decoding="async" />;
  }

  return (
    <video
      ref={mediaRef}
      className="tc-cover-img"
      src={active ? src : undefined}
      autoPlay={active && !reduce}
      muted
      loop
      playsInline
      preload={active ? 'auto' : 'none'}
      aria-hidden="true"
    />
  );
}

export function ToolCard({
  tool,
  user,
  notify,
  onOpen,
  onNotify,
  onRes,
  onLaunch,
  clone,
  index = 0,
}) {
  const t = tool;
  const access = !!user && !t.soon && !t.inactive;
  const notifyOn = notify.has(t.id);
  const hideActions = !!user && !user.isAdmin;

  let cls = '';
  let status;
  let primary;
  if (t.inactive) {
    cls = 'inactive';
    status = (
      <span className="status muted">
        <i></i>Inactive
      </span>
    );
    primary = (
      <button className="btn" disabled tabIndex={clone ? -1 : undefined}>
        <Raw html={LOCK} />
        <span className="btn-txt">Unavailable</span>
      </button>
    );
  } else if (t.soon) {
    cls = 'soon';
    status = (
      <span className="status muted">
        <i></i>Coming soon
      </span>
    );
    primary = (
      <button
        className={`btn${notifyOn ? '' : ' accent'}`}
        tabIndex={clone ? -1 : undefined}
        onClick={() => onNotify(t.id)}
      >
        <Raw html={notifyOn ? CHECK : BELL} />
        <span className="btn-txt">{notifyOn ? 'Launch alert on' : 'Notify me at launch'}</span>
      </button>
    );
  } else if (!user) {
    status = (
      <span className="status">
        <i></i>Live
      </span>
    );
    primary = (
      <button
        className="btn accent"
        tabIndex={clone ? -1 : undefined}
        onClick={() => onOpen(t.id)}
      >
        <Raw html={LOCK} />
        <span className="btn-txt">Employee login to open</span>
      </button>
    );
  } else if (access) {
    status = (
      <span className="status">
        <i></i>Ready
      </span>
    );
    primary = (
      <a
        className="btn accent"
        tabIndex={clone ? -1 : undefined}
        href={t.url}
        onClick={(event) => {
          event.preventDefault();
          onLaunch(t.id);
        }}
      >
        <span className="btn-txt">Open {t.name.split(' ')[0]}</span>
        <Raw html={EXT} />
      </a>
    );
  } else {
    cls = 'locked';
    status = (
      <span className="status muted">
        <Raw html={LOCK} />
        No access
      </span>
    );
    primary = (
      <button
        className="btn"
        tabIndex={clone ? -1 : undefined}
        onClick={() => onOpen(t.id)}
      >
        <Raw html={LOCK} />
        <span className="btn-txt">Request access</span>
      </button>
    );
  }

  const sec = t.soon || t.inactive ? (
    <>
      <button className="btn sm" disabled tabIndex={clone ? -1 : undefined}>
        <Raw html={DOC} />
        <span className="btn-txt">User guide</span>
      </button>
      <button className="btn sm" disabled tabIndex={clone ? -1 : undefined}>
        <Raw html={PLAY} />
        <span className="btn-txt">Video URL</span>
      </button>
    </>
  ) : (
    <>
      <a
        className="btn sm"
        tabIndex={clone ? -1 : undefined}
        href={t.manual}
        target="_blank"
        rel="noopener"
        onClick={() => onRes(`${t.name} user guide`)}
      >
        <Raw html={DOC} />
        <span className="btn-txt">User guide</span>
      </a>
      <a
        className="btn sm"
        tabIndex={clone ? -1 : undefined}
        href={t.videoUrl}
        target="_blank"
        rel="noopener"
        onClick={() => onRes(`${t.name} demo`)}
      >
        <Raw html={PLAY} />
        <span className="btn-txt">Video URL</span>
      </a>
    </>
  );

  return (
    <article
      className={`tool-card ${cls}${hideActions ? ' card-clickable' : ''}${clone ? ' tool-card-clone' : ''}`}
      style={{
        '--accent': t.accent,
        animationDelay: `${clone ? 0 : index * 70}ms`,
        cursor: t.inactive ? undefined : 'pointer',
      }}
      aria-hidden={clone ? 'true' : undefined}
      role={hideActions && access && !clone ? 'button' : undefined}
      tabIndex={hideActions && access && !clone ? 0 : undefined}
      onKeyDown={
        hideActions && access
          ? (event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              onLaunch(t.id);
            }
          : undefined
      }
      onClick={(event) => {
        if (event.target.closest('a, button, input, select, textarea')) return;
        if (access) onLaunch(t.id);
        else onOpen(t.id);
      }}
      onPointerMove={(e) => {
        if (reduce || !finePointer || e.buttons) return;
        if (e.currentTarget.closest('.car-viewport')?.classList.contains('dragging')) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        e.currentTarget.style.setProperty('--mx', `${x * 100}%`);
        e.currentTarget.style.setProperty('--my', `${y * 100}%`);
        e.currentTarget.style.transform = `perspective(1000px) rotateX(${
          (0.5 - y) * 4
        }deg) rotateY(${(x - 0.5) * 6}deg) translateY(-6px)`;
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.transform = '';
      }}
    >
      <div className="tc-cover">
        {t.imageUrl ? (
          <ToolCoverMedia src={t.imageUrl} />
        ) : (
          <Raw html={ILLO[t.iconKey || t.id] || ILLO.hub} />
        )}
        <div className="tc-badges">
          {t.isNew ? (
            <span className="new-badge">
              <Raw html={SPARK} />
              New
            </span>
          ) : (
            <span></span>
          )}
          {status}
        </div>
        <span className="lock-overlay">
          <Raw html={LOCK} />
        </span>
      </div>
      <div className="tc-body">
        <div className="tc-title">
          <span className="tc-mini">
            <Raw html={ICONS[t.iconKey] || ICONS.hub} />
          </span>
          <div>
            <h3>{t.name}</h3>
            <span className="tc-sub">{t.sub}</span>
          </div>
        </div>
        <p className="tc-desc">{t.desc}</p>
        {t.isNew ? <p className="tc-new">New: {t.isNew}</p> : null}
        <ul className="tc-feat">
          {t.features.map((f) => (
            <li key={f}>
              <Raw html={CHECK} />
              {f}
            </li>
          ))}
        </ul>
        {!hideActions && (
          <div className="tc-actions">
            {primary}
            <div className="tc-sec">{sec}</div>
          </div>
        )}
      </div>
    </article>
  );
}

function useCarousel() {
  const vpRef = useRef(null);
  const api = useRef({ nav: () => {} });

  useEffect(() => {
    const vp = vpRef.current;
    if (!vp) return;
    const s = {
      pos: 0,
      hover: false,
      navigating: false,
      dragging: false,
      moved: false,
      sx: 0,
      sl: 0,
      autoSet: false,
      vel: 0,
      lastX: 0,
      lastT: 0,
      inertia: 0,
    };
    const half = () => (vp.firstElementChild ? vp.firstElementChild.scrollWidth / 2 : 0);
    const updateLayout = () => {
      const track = vp.firstElementChild;
      const cards = track
        ? [...track.querySelectorAll('.tool-card:not(.tool-card-clone)')]
        : [];
      const cardRowWidth =
        cards.length > 0
          ? cards[cards.length - 1].getBoundingClientRect().right -
            cards[0].getBoundingClientRect().left
          : 0;
      const isStatic =
        window.innerWidth > 720 && cards.length > 0 && cardRowWidth <= vp.clientWidth;

      vp.parentElement?.classList.toggle('static', isStatic);
      if (isStatic) {
        s.pos = 0;
        s.inertia = 0;
        vp.scrollLeft = 0;
      }
    };
    const wrap = () => {
      const h = half();
      if (!h) return;
      if (s.pos >= h) s.pos -= h;
      if (s.pos < 0) s.pos += h;
    };
    const onScroll = () => {
      if (vp.parentElement?.classList.contains('static')) return;
      if (s.autoSet) {
        s.autoSet = false;
        return;
      }
      s.pos = vp.scrollLeft;
      wrap();
    };
    const onEnter = () => (s.hover = true);
    const onLeave = () => (s.hover = false);
    const onFocusIn = () => (s.hover = true);
    const onFocusOut = () => (s.hover = false);
    const onPointerDown = (e) => {
      if (
        vp.parentElement?.classList.contains('static') ||
        e.pointerType !== 'mouse' ||
        e.button !== 0
      ) {
        return;
      }
      s.dragging = true;
      s.moved = false;
      s.sx = e.clientX;
      s.sl = s.pos;
      s.lastX = e.clientX;
      s.lastT = performance.now();
      s.vel = 0;
      s.inertia = 0;
    };
    const onClickCapture = (e) => {
      if (s.moved) {
        e.stopPropagation();
        e.preventDefault();
        s.moved = false;
      }
    };
    const onWheel = (e) => {
      if (vp.parentElement?.classList.contains('static')) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        e.preventDefault();
        s.pos += e.shiftKey ? e.deltaY : e.deltaX;
        wrap();
        s.autoSet = true;
        vp.scrollLeft = s.pos;
      }
    };
    const onMove = (e) => {
      if (!s.dragging) return;
      const dx = e.clientX - s.sx;
      if (Math.abs(dx) > 5) {
        s.moved = true;
        vp.classList.add('dragging');
      }
      s.pos = s.sl - dx;
      wrap();
      s.autoSet = true;
      vp.scrollLeft = s.pos;
      const now = performance.now();
      s.vel = ((s.lastX - e.clientX) / Math.max(1, now - s.lastT)) * 16;
      s.lastX = e.clientX;
      s.lastT = now;
    };
    const onUp = () => {
      if (!s.dragging) return;
      s.dragging = false;
      vp.classList.remove('dragging');
      if (s.moved) s.inertia = Math.max(-40, Math.min(40, s.vel));
    };

    vp.addEventListener('scroll', onScroll);
    vp.addEventListener('mouseenter', onEnter);
    vp.addEventListener('mouseleave', onLeave);
    vp.addEventListener('focusin', onFocusIn);
    vp.addEventListener('focusout', onFocusOut);
    vp.addEventListener('pointerdown', onPointerDown);
    vp.addEventListener('click', onClickCapture, true);
    vp.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('resize', updateLayout);

    const resizeObserver = new ResizeObserver(updateLayout);
    resizeObserver.observe(vp);
    if (vp.firstElementChild) resizeObserver.observe(vp.firstElementChild);
    updateLayout();

    api.current.nav = (dir) => {
      if (vp.parentElement?.classList.contains('static')) return;
      s.hover = true;
      s.navigating = true;
      const c = vp.querySelector('.tool-card');
      const w = (c ? c.getBoundingClientRect().width : 300) + 24;
      s.pos += dir * w;
      wrap();
      s.autoSet = true;
      s.inertia = 0;
      vp.scrollTo({ left: s.pos, behavior: reduce ? 'auto' : 'smooth' });
      setTimeout(() => {
        s.navigating = false;
        s.pos = vp.scrollLeft;
        wrap();
        s.hover = vp.matches(':hover');
      }, 900);
    };

    let raf;
    const loop = () => {
      if (
        vp.isConnected &&
        !vp.parentElement?.classList.contains('static') &&
        !s.navigating &&
        !s.dragging &&
        !document.querySelector('.backdrop.open')
      ) {
        if (Math.abs(s.inertia) > 0.2) {
          s.pos += s.inertia;
          s.inertia *= 0.94;
        } else if (
          (!s.hover || window.innerWidth <= 1180) &&
          !reduce &&
          !coarsePointer &&
          window.innerWidth > 720
        ) {
          s.pos += 0.5;
        }
        wrap();
        s.autoSet = true;
        vp.scrollLeft = s.pos;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateLayout);
      vp.removeEventListener('scroll', onScroll);
      vp.removeEventListener('mouseenter', onEnter);
      vp.removeEventListener('mouseleave', onLeave);
      vp.removeEventListener('focusin', onFocusIn);
      vp.removeEventListener('focusout', onFocusOut);
      vp.removeEventListener('pointerdown', onPointerDown);
      vp.removeEventListener('click', onClickCapture, true);
      vp.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  return { vpRef, nav: (dir) => api.current.nav(dir) };
}

const QUICK_ACTIONS = [
  {
    id: 'leave',
    label: 'Apply leave',
    subtitle: '12 days balance left',
    accent: '#0F9A6C',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path></svg>',
    redirectPath: '/leave-apply',
    targetTool:'teamsphere',
    enabled: true,
  },
  {
    id: 'kra',
    label: 'KRA',
    subtitle: 'Add or update your goals',
    accent: '#D86C0A',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1"></circle></svg>',
    redirectPath: '/kras',
    targetTool: 'performance',
    enabled: true,
  },
  {
    id: 'slots',
    label: 'Book interview slots',
    subtitle: "Publish next week's availability",
    accent: '#0A8FC4',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="3"></rect><path d="M8 2.5v4M16 2.5v4M3 10h18M12 13v5M9.5 15.5h5"></path></svg>',
    href: null,
    enabled: false,
  },
  {
    id: 'rate',
    label: 'Fill rating',
    subtitle: 'Quarterly cycle is open',
    accent: '#D86C0A',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.3 9.4l6-.9z"></path></svg>',
    redirectPath: '/my-review',
    targetTool: 'performance',
    enabled: true,
  },
  {
    id: 'time-entry',
    label: 'Time entry',
    subtitle: 'Track weekly timesheet',
    accent: '#0F9A6C',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>',
    redirectPath: '/time-entry',
    targetTool: 'teamsphere',
    enabled: true,
  },
];

function QuickActions({ onQuickAction, disabled = false }) {
  return (
    <section className="hq" aria-labelledby="hqH">
      <div className="hq-head">
        <h2 id="hqH">Quick actions</h2>
      </div>
      <div className="hq-row">
        {QUICK_ACTIONS.map((action) => (
          <button
            type="button"
            key={action.id}
            className="hq-tile"
            data-hq={action.id}
            style={{ '--accent': action.accent }}
            disabled={disabled || !action.enabled}
            onClick={() => {
              if (!disabled && action.enabled) {
                if (onQuickAction) onQuickAction(action);
              }
            }}
            aria-label={action.label}
          >
            <span className="hq-ic"><Raw html={action.icon} /></span>
            <span className="hq-t">
              <b>{action.label}</b>
              <small>{action.subtitle}</small>
            </span>
            <span className="hq-go"><Raw html={GO} /></span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function HomeView({
  user,
  updates,
  toolsLoading = false,
  announcementsLoading = false,
  notify,
  onOpen,
  onNotify,
  onRes,
  onLaunch,
  onQuickAction,
  onPost,
  toolTab,
  setToolTab,
  onNavigate,
}) {
  const { vpRef, nav } = useCarousel();
  const now = new Date();

  if (!user) {
    return (
      <div className="home-view">
        <section className="glance" id="tools">
          <div className="wrap glance-head">
            <div>
              <p className="hello">Built for every team at Highspring</p>
              <h1>
                Empowering teams through <span className="hl">intelligent technology.</span>
              </h1>
              <p className="g-sub">
                Connecting people, processes and technology across Highspring.
              </p>
            </div>
          </div>
          <div className="tools-head">
            <h2
              style={{
                fontFamily: 'var(--display)',
                fontSize: 'clamp(22px,2.4vw,28px)',
                fontWeight: 700,
                margin: 0,
                background: 'var(--primary-bg)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              Our tools
            </h2>
            <div style={{ display: 'flex', gap: 8 }}>
              <span className="g-chip ok">
                <b>{toolsLoading ? <SkCount /> : LIVE.length}</b>Live tools
              </span>
              <span className="g-chip">
                <b>{toolsLoading ? <SkCount /> : TOOLS.length - LIVE.length}</b>Coming soon
              </span>
            </div>
          </div>
          <div className="car-wrap">
            <button
              type="button"
              className="car-nav prev"
              onClick={() => nav(-1)}
              aria-label="Scroll tools left"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <div
              className="car-viewport"
              id="carViewport"
              ref={vpRef}
              role="region"
              aria-label="Highspring tools. Drag or scroll sideways to browse."
              aria-busy={toolsLoading || undefined}
            >
              <div className="car-track" id="carTrack">
                {toolsLoading ? (
                  <>
                    <span className="sr" role="status">
                      Loading tools…
                    </span>
                    {Array.from({ length: 6 }, (_, i) => (
                      <ToolCardSkeleton key={`sk-${i}`} index={i} />
                    ))}
                    {Array.from({ length: 6 }, (_, i) => (
                      <ToolCardSkeleton key={`sk-clone-${i}`} index={i} clone />
                    ))}
                  </>
                ) : (
                  <>
                    {TOOLS.map((t, i) => (
                  <ToolCard
                    key={t.id}
                    tool={t}
                    index={i}
                    user={user}
                    notify={notify}
                    onOpen={onOpen}
                    onNotify={onNotify}
                    onRes={onRes}
                    onLaunch={onLaunch}
                  />
                ))}
                {TOOLS.map((t, i) => (
                  <ToolCard
                    key={`clone-${t.id}`}
                    tool={t}
                    index={i}
                    clone
                    user={user}
                    notify={notify}
                    onOpen={onOpen}
                    onNotify={onNotify}
                    onRes={onRes}
                    onLaunch={onLaunch}
                  />
                ))}
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              className="car-nav next"
              onClick={() => nav(1)}
              aria-label="Scroll tools right"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const ready = TOOLS.filter((t) => !t.soon && !t.inactive).length;
  const locked = 0;
  const monthUps = updates.filter((u) => u.date.slice(0, 7) === iso(now).slice(0, 7)).length;
  const buckets = {
    ready: TOOLS.filter((t) => !t.soon && !t.inactive),
    locked: [],
    soon: TOOLS.filter((t) => t.soon),
    inactive: TOOLS.filter((t) => t.inactive),
  };
  const list = buckets[toolTab] || [];
  const greeting = () => {
    const h = now.getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  };

  return (
    <div className="home-view">
      <section className="wrap">
        <div className="welcome">
          <div>
            <p className="w-date">
              {now.toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            <h1>
              {greeting()}, <span className="nm">{first(user.name)}</span>{' '}
              <span className="wave" aria-hidden="true">
                👋
              </span>
            </h1>
            <p className="w-sub">Here’s everything you can open today.</p>
            {String(user?.rawRole || '').toUpperCase() === 'DEMO_USER' && (
              <p className="demo-warning-text"><b>You are currently a demo user, so you can only view demo application links.</b></p>
            )}
            <div className="w-meta">
              <span className="w-pill">{user.role}</span>
              <span className="w-pill">
                <b>{toolsLoading ? <SkCount className="on-dark" /> : ready}</b> of{' '}
                {toolsLoading ? '—' : LIVE.length} tools ready
              </span>
              {locked ? (
                <span className="w-pill">
                  <b>{locked}</b> locked
                </span>
              ) : null}
              <span className="w-pill">
                <b>{announcementsLoading ? <SkCount className="on-dark" /> : monthUps}</b> updates
                this month
              </span>
            </div>
          </div>
          <div className="w-actions">
            {user.canPost && (
              <button className="btn w-cta" onClick={onPost}>
                <Raw html={MEGA} />
                <span>Post an update</span>
              </button>
            )}
          </div>
        </div>
      </section>
      <div className="wrap">
        <QuickActions
          disabled={String(user?.rawRole || '').toUpperCase() === 'DEMO_USER'}
          onQuickAction={onQuickAction}
        />
      </div>
      <section className="section" id="tools" style={{ paddingTop: 28 }}>
        <div className="wrap">
          <div className="sec-head">
            <div>
              <h2>Your tools</h2>
              <p>
                {user && !user.isAdmin
                  ? 'Click any tool card to open it.'
                  : 'Each tool opens in its own tab. Manuals and demos are on every card.'}
              </p>
            </div>
            <div className="seg" id="toolTabs" role="tablist" aria-label="Filter your tools">
              <button
                type="button"
                role="tab"
                aria-selected={toolTab === 'ready'}
                onClick={() => setToolTab('ready')}
              >
                Ready<b>{toolsLoading ? <SkCount /> : buckets.ready.length}</b>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={toolTab === 'locked'}
                onClick={() => setToolTab('locked')}
              >
                Locked<b>{toolsLoading ? <SkCount /> : buckets.locked.length}</b>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={toolTab === 'soon'}
                onClick={() => setToolTab('soon')}
              >
                Coming soon<b>{toolsLoading ? <SkCount /> : buckets.soon.length}</b>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={toolTab === 'inactive'}
                onClick={() => setToolTab('inactive')}
              >
                Inactive<b>{toolsLoading ? <SkCount /> : buckets.inactive.length}</b>
              </button>
            </div>
          </div>
          <div className="tools-grid" id="toolsGrid" aria-busy={toolsLoading || undefined}>
            {toolsLoading ? (
              <>
                <span className="sr" role="status">
                  Loading tools…
                </span>
                {Array.from({ length: 6 }, (_, i) => (
                  <ToolCardSkeleton
                    key={`sk-${i}`}
                    index={i}
                    hideActions={!!user && !user.isAdmin}
                  />
                ))}
              </>
            ) : list.length ? (
              list.map((t, i) => (
                <ToolCard
                  key={t.id}
                  tool={t}
                  index={i}
                  user={user}
                  notify={notify}
                  onOpen={onOpen}
                  onNotify={onNotify}
                  onRes={onRes}
                  onLaunch={onLaunch}
                />
              ))
            ) : (
              <div className="empty">
                <b>Nothing here yet</b>No tools in this category.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export function NewsPage({
  updates,
  user,
  error,
  loading = false,
  filters,
  setFilters,
  onPost,
  onNavigate,
}) {
  const top = updates[0];
  const toolsF = [{ id: 'all', name: 'All', accent: '#4A5E78' }, ...TOOLS, HUB];
  const filtering = filters.tool !== 'all' || filters.from || filters.to;
  const list = updates.filter(
    (u) =>
      (filters.tool === 'all' || u.tool === filters.tool) &&
      (!filters.from || u.date >= filters.from) &&
      (!filters.to || u.date <= filters.to)
  );

  const range = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    setFilters({ ...filters, from: iso(d), to: iso(new Date()) });
  };

  return (
    <div className="page">
      <div className="wrap">
        <div className="page-top">
          <a className="btn icon-only" href="#top" aria-label="Back to home" title="Back to home">
            <Raw html={HOME} />
          </a>
          <div>
            <p className="crumb">
              <a href="#top">Home</a> / What’s new
            </p>
            <h1>What’s new</h1>
          </div>
          {user && user.canPost && (
            <button className="btn primary page-post" style={{ marginLeft: 'auto' }} onClick={onPost}>
              <Raw html={MEGA} />
              Post an update
            </button>
          )}
        </div>

        {loading && (
          <div aria-busy="true">
            <span className="sr" role="status">
              Loading updates…
            </span>
            <FeatureSkeleton />
          </div>
        )}

        {top && !loading && (
          <a className="feature" href={`#update-${top.id}`}>
            <Cover update={top} />
            <div className="feature-body">
              <span className="latest-flag">
                <Raw html={SPARK} />
                Latest
              </span>
              <div className="meta">
                <Tag id={top.tool} />
                <span className="type">{top.type}</span>
                <span>{fmt(top.date)}</span>
              </div>
              <h2>{top.title}</h2>
              <p>{top.summary}</p>
              <div className="author">
                <span className="avatar">{initials(top.author)}</span>
                <span>
                  {top.author}
                  <small>{top.role || 'Highspring'}</small>
                </span>
              </div>
            </div>
          </a>
        )}

        <div className="filters">
          <h2>History</h2>
          <div className="fgroup">
            <span className="lbl" style={{ margin: 0 }}>
              Tool
            </span>
            <div className="fchips" id="fTools">
              {toolsF.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="fchip-btn"
                  style={{ '--accent': t.accent }}
                  aria-pressed={filters.tool === t.id}
                  onClick={() => setFilters({ ...filters, tool: t.id })}
                >
                  {t.id !== 'all' && <i></i>}
                  {t.name}
                </button>
              ))}
            </div>
          </div>
          <div className="fgroup">
            <span className="lbl" style={{ margin: 0 }}>
              Date
            </span>
            <div className="daterow">
              <label htmlFor="fFrom">From</label>
              <input
                type="date"
                id="fFrom"
                value={filters.from}
                onChange={(e) => setFilters({ ...filters, from: e.target.value })}
              />
              <label htmlFor="fTo">To</label>
              <input
                type="date"
                id="fTo"
                value={filters.to}
                onChange={(e) => setFilters({ ...filters, to: e.target.value })}
              />
              <div className="fchips">
                <button type="button" className="fchip-btn" onClick={() => range(30)}>
                  Last 30 days
                </button>
                <button type="button" className="fchip-btn" onClick={() => range(90)}>
                  Last 90 days
                </button>
                <button
                  type="button"
                  className="fchip-btn"
                  onClick={() => setFilters({ tool: 'all', from: '', to: '' })}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>

        {error && <p className="result-count" role="alert">{error}</p>}
        {!loading && (
          <p className="result-count" aria-live="polite">
            {filtering
              ? `${list.length} update${list.length === 1 ? '' : 's'} match your filters`
              : `${list.length} earlier update${list.length === 1 ? '' : 's'}`}
          </p>
        )}

        <div>
          {loading ? (
            <div aria-busy="true" aria-hidden="true">
              {Array.from({ length: 4 }, (_, i) => (
                <HistSkeleton key={i} index={i} />
              ))}
            </div>
          ) : list.length === 0 ? (
            <div className="empty">
              <b>No updates match</b>Try another tool or a wider date range.
            </div>
          ) : (
            (() => {
              let month = '';
              return list.map((u, i) => {
                const k = monthKey(u.date);
                const heading = k !== month;
                month = k;
                return (
                  <React.Fragment key={u.id}>
                    {heading && <div className="month">{k}</div>}
                    <a
                      className="hist"
                      href={`#update-${u.id}`}
                      style={{ animationDelay: `${Math.min(i, 10) * 50}ms` }}
                    >
                      <div>
                        <div className="meta">
                          <Tag id={u.tool} />
                          <span className="type">{u.type}</span>
                          <span>{fmt(u.date)}</span>
                        </div>
                        <h3>{u.title}</h3>
                        <p>{u.summary}</p>
                      </div>
                      <Cover update={u} />
                    </a>
                  </React.Fragment>
                );
              });
            })()
          )}
        </div>
      </div>
    </div>
  );
}

export function ArticlePage({ update, updates, loading = false, canManageUpdate, onEdit, onDelete, onOpenTool }) {
  if (!update) {
    if (loading) return <ArticleSkeleton />;
    return (
      <div className="page">
        <div className="wrap">
          <div className="empty">
            <b>That update isn’t here</b>
            <a className="btn" href="#whats-new" style={{ marginTop: 12 }}>
              <Raw html={BACK} />
              All updates
            </a>
          </div>
        </div>
      </div>
    );
  }

  const more = updates
    .filter((x) => x.id !== update.id)
    .sort((a, b) => (b.tool === update.tool) - (a.tool === update.tool))
    .slice(0, 3);
  const tool = T[update.tool];

  return (
    <div className="page">
      <div className="wrap">
        <article className="article">
          <div className="page-top">
            <a className="btn" href="#whats-new">
              <Raw html={BACK} />
              All updates
            </a>
            {canManageUpdate && (
              <div className="page-actions">
                <button className="btn" type="button" onClick={onEdit}>Edit update</button>
                <button className="btn" type="button" onClick={onDelete}>Delete update</button>
              </div>
            )}
            <a className="btn icon-only" href="#top" aria-label="Back to home" title="Back to home">
              <Raw html={HOME} />
            </a>
          </div>
          <div className="meta">
            <Tag id={update.tool} />
            <span className="type">{update.type}</span>
            <span>{fmt(update.date)}</span>
          </div>
          <h1>{update.title}</h1>
          <p className="dek">{update.summary}</p>
          <div className="author">
            <span className="avatar">{initials(update.author)}</span>
            <span>
              {update.author}
              <small>
                {update.role ? `${update.role}, ` : ''}
                {fmt(update.date)}
              </small>
            </span>
          </div>
          <Cover update={update} className="" />
          <div className="prose">
            {update.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          {update.doc && (
            <div className="attach">
              <span className="ai">
                <Raw html={DOC} />
              </span>
              <span>
                {update.doc.name}
                <small>{update.doc.size}</small>
              </span>
              {update.docURL ? (
                <a className="btn sm" href={update.docURL} target="_blank" rel="noopener">
                  Download
                </a>
              ) : null}
            </div>
          )}
          {tool && !tool.soon && update.tool !== 'hub' && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                className="btn accent"
                style={{
                  '--accent': tool.accent,
                  '--acc-strong': `color-mix(in srgb,${tool.accent} 78%,#000)`,
                }}
                onClick={() => onOpenTool(update.tool)}
              >
                Open {tool.name}
                <Raw html={EXT} />
              </button>
              <a className="btn" href={tool.manual} target="_blank" rel="noopener">
                <Raw html={DOC} />
                <span className="btn-txt">User guide</span>
              </a>
            </div>
          )}
          <div className="more-list">
            <h2>More updates</h2>
            {more.map((x, i) => (
              <a
                className="hist"
                href={`#update-${x.id}`}
                key={x.id}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div>
                  <div className="meta">
                    <Tag id={x.tool} />
                    <span>{fmt(x.date)}</span>
                  </div>
                  <h3>{x.title}</h3>
                  <p>{x.summary}</p>
                </div>
                <Cover update={x} />
              </a>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
