import React from 'react';

export function Sk({ className = '', style }) {
  return <span className={`sk ${className}`} style={style} aria-hidden="true"></span>;
}

export function SkCount({ className = '', width = 18 }) {
  return <Sk className={`sk-count ${className}`} style={{ width }} />;
}

export function ToolCardSkeleton({ index = 0, clone = false, hideActions = false }) {
  const delay = `${index * 70}ms`;
  return (
    <article
      className={`tool-card sk-card${clone ? ' tool-card-clone' : ''}`}
      style={{ '--skd': delay, animationDelay: delay }}
      aria-hidden="true"
    >
      <div className="tc-cover sk-cover">
        <div className="tc-badges">
          <Sk className="sk-pill" />
          <Sk className="sk-pill" />
        </div>
        <Sk className="sk-cover-ic" />
      </div>
      <div className="tc-body">
        <div className="tc-title">
          <Sk className="sk-mini" />
          <div className="sk-title-lines">
            <Sk className="sk-line" style={{ width: '62%', height: 18 }} />
            <Sk className="sk-line" style={{ width: '42%', height: 11 }} />
          </div>
        </div>
        <div className="sk-desc">
          <Sk className="sk-line" style={{ width: '100%' }} />
          <Sk className="sk-line" style={{ width: '94%' }} />
          <Sk className="sk-line" style={{ width: '68%' }} />
        </div>
        {!hideActions && (
          <div className="tc-actions">
            <Sk className="sk-btn" />
            <div className="tc-sec">
              <Sk className="sk-btn sk-btn-sm" />
              <Sk className="sk-btn sk-btn-sm" />
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

export function FeatureSkeleton() {
  return (
    <div className="feature sk-feature sk-sheen" aria-hidden="true">
      <div className="cover sk sk-block"></div>
      <div className="feature-body">
        <Sk className="sk-pill" style={{ width: 72 }} />
        <div className="sk-row">
          <Sk className="sk-pill" style={{ width: 88 }} />
          <Sk className="sk-pill" style={{ width: 70 }} />
          <Sk className="sk-line" style={{ width: 92, height: 11 }} />
        </div>
        <Sk className="sk-line" style={{ width: '86%', height: 26 }} />
        <Sk className="sk-line" style={{ width: '60%', height: 26 }} />
        <Sk className="sk-line" style={{ width: '100%' }} />
        <Sk className="sk-line" style={{ width: '92%' }} />
        <Sk className="sk-line" style={{ width: '54%' }} />
        <div className="sk-author">
          <Sk className="sk-avatar" />
          <div className="sk-author-lines">
            <Sk className="sk-line" style={{ width: 130, height: 11 }} />
            <Sk className="sk-line" style={{ width: 84, height: 11 }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function HistSkeleton({ index = 0 }) {
  return (
    <div
      className="hist sk-hist"
      style={{ '--skd': `${index * 90}ms` }}
      aria-hidden="true"
    >
      <div>
        <div className="sk-row">
          <Sk className="sk-pill" style={{ width: 88 }} />
          <Sk className="sk-pill" style={{ width: 64 }} />
          <Sk className="sk-line" style={{ width: 76, height: 11 }} />
        </div>
        <Sk className="sk-line" style={{ width: '68%', height: 20, marginBottom: 10 }} />
        <Sk className="sk-line" style={{ width: '95%' }} />
        <Sk className="sk-line" style={{ width: '58%', marginTop: 8 }} />
      </div>
      <div className="cover sk sk-thumb"></div>
    </div>
  );
}

export function ArticleSkeleton() {
  return (
    <div className="page">
      <div className="wrap">
        <div className="article" aria-busy="true">
          <span className="sr" role="status">
            Loading update…
          </span>
          <div className="sk-row" style={{ marginBottom: 22 }} aria-hidden="true">
            <Sk className="sk-btn sk-btn-inline" style={{ width: 140 }} />
            <Sk className="sk-btn sk-btn-inline" style={{ width: 44, borderRadius: '50%' }} />
          </div>
          <div aria-hidden="true">
            <div className="sk-row" style={{ marginBottom: 16 }}>
              <Sk className="sk-pill" style={{ width: 96 }} />
              <Sk className="sk-pill" style={{ width: 72 }} />
              <Sk className="sk-line" style={{ width: 92, height: 11 }} />
            </div>
            <Sk className="sk-line" style={{ width: '82%', height: 38, marginBottom: 12 }} />
            <Sk className="sk-line" style={{ width: '56%', height: 38, marginBottom: 16 }} />
            <Sk className="sk-line" style={{ width: '90%', height: 16, marginBottom: 10 }} />
            <Sk className="sk-line" style={{ width: '68%', height: 16, marginBottom: 22 }} />
            <div className="sk-author" style={{ marginBottom: 24 }}>
              <Sk className="sk-avatar" />
              <div className="sk-author-lines">
                <Sk className="sk-line" style={{ width: 140, height: 11 }} />
                <Sk className="sk-line" style={{ width: 96, height: 11 }} />
              </div>
            </div>
            <Sk className="sk-cover-block sk-sheen" style={{ marginBottom: 26 }} />
            <Sk className="sk-line" style={{ width: '100%', height: 16, marginBottom: 16 }} />
            <Sk className="sk-line" style={{ width: '97%', height: 16, marginBottom: 16 }} />
            <Sk className="sk-line" style={{ width: '88%', height: 16, marginBottom: 16 }} />
            <Sk className="sk-line" style={{ width: '100%', height: 16, marginBottom: 16 }} />
            <Sk className="sk-line" style={{ width: '72%', height: 16, marginBottom: 16 }} />
            <Sk className="sk-line" style={{ width: '44%', height: 16 }} />
          </div>
        </div>
      </div>
    </div>
  );
}
