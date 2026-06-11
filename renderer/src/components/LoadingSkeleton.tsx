import React from 'react';
import './LoadingSkeleton.css';

export const LoadingSkeleton: React.FC = () => {
  return (
    <div className="container-card glass-card skeleton" aria-hidden="true">
      <div className="skeleton-header">
        <div className="skeleton-circle" />
        <div className="skeleton-lines">
          <div className="skeleton-line skeleton-title" />
          <div className="skeleton-line skeleton-subtitle" />
        </div>
        <div className="skeleton-status" />
      </div>

      <div className="skeleton-uptime" />

      <div className="skeleton-metrics">
        <div className="skeleton-metric">
          <div className="skeleton-line skeleton-label" />
          <div className="skeleton-line skeleton-value" />
          <div className="skeleton-chart" />
        </div>
        <div className="skeleton-metric">
          <div className="skeleton-line skeleton-label" />
          <div className="skeleton-line skeleton-value" />
          <div className="skeleton-chart" />
        </div>
        <div className="skeleton-metric">
          <div className="skeleton-line skeleton-label" />
          <div className="skeleton-line skeleton-value" />
          <div className="skeleton-chart" />
        </div>
        <div className="skeleton-metric">
          <div className="skeleton-line skeleton-label" />
          <div className="skeleton-line skeleton-value" />
          <div className="skeleton-chart" />
        </div>
      </div>
    </div>
  );
};
