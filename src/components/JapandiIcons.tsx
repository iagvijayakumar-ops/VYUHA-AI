import React from 'react';

interface SvgProps {
  className?: string;
}

/**
 * Minimal Japandi Enso + Graph Motif
 * Thin 1.25px charcoal & sage strokes symbolizing calm orchestration.
 */
export function BrandEnsoGraphSvg({ className = 'w-6 h-6' }: SvgProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M25.5 16a9.5 9.5 0 1 1-2.8-6.7"
        stroke="#23211E"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.2" stroke="#A35D43" strokeWidth="1.25" />
      <circle cx="24.5" cy="9.5" r="1.6" fill="#5B7065" />
      <line x1="17.8" y1="14.6" x2="23.1" y2="10.6" stroke="#5B7065" strokeWidth="1" />
    </svg>
  );
}

/**
 * RAG Scroll & Layered Document Chunks
 */
export function RagScrollSvg({ className = 'w-8 h-8' }: SvgProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="5" width="18" height="24" rx="2" stroke="#23211E" strokeWidth="1.2" />
      <path d="M12 29v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V11a2 2 0 0 0-2-2h-4" stroke="#8A8378" strokeWidth="1.1" />
      <line x1="10" y1="12" x2="20" y2="12" stroke="#5B7065" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="10" y1="17" x2="20" y2="17" stroke="#23211E" strokeWidth="1.1" strokeLinecap="round" />
      <line x1="10" y1="22" x2="16" y2="22" stroke="#A35D43" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Multi-Agent Triad + Optional Study Planner Node
 */
export function AgentTriadSvg({ className = 'w-8 h-8' }: SvgProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <circle cx="18" cy="8" r="3.2" stroke="#23211E" strokeWidth="1.2" />
      <circle cx="9" cy="24" r="3.2" stroke="#5B7065" strokeWidth="1.2" />
      <circle cx="27" cy="24" r="3.2" stroke="#A35D43" strokeWidth="1.2" />
      <line x1="16.2" y1="10.8" x2="10.8" y2="21.1" stroke="#8A8378" strokeWidth="1.1" />
      <line x1="19.8" y1="10.8" x2="25.2" y2="21.1" stroke="#8A8378" strokeWidth="1.1" />
      <line x1="12.2" y1="24" x2="23.8" y2="24" stroke="#23211E" strokeWidth="1.1" strokeDasharray="2 2" />
    </svg>
  );
}

/**
 * Separate-Process A2A Protocol Bridge (Port 3000/8000 <-> Port 9000)
 */
export function A2ABridgeSvg({ className = 'w-8 h-8' }: SvgProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="10" width="10" height="16" rx="1.5" stroke="#23211E" strokeWidth="1.2" />
      <rect x="22" y="10" width="10" height="16" rx="1.5" stroke="#5B7065" strokeWidth="1.2" />
      <path d="M14 15.5h8" stroke="#A35D43" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M19.5 13.5L22 15.5l-2.5 2" stroke="#A35D43" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 20.5h-8" stroke="#5B7065" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M16.5 18.5L14 20.5l2.5 2" stroke="#5B7065" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Minimalist Academic Approval Hanko / Seal
 */
export function ApprovalSealSvg({ className = 'w-8 h-8' }: SvgProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="6" width="24" height="24" rx="4" stroke="#A35D43" strokeWidth="1.25" />
      <rect x="9.5" y="9.5" width="17" height="17" rx="2" stroke="#E2DDD5" strokeWidth="1" />
      <path d="M13.5 18.5l3 3 6-6.5" stroke="#5B7065" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Spaced-Repetition Active Recall Retention Curve
 */
export function RetentionCurveSvg({ className = 'w-8 h-8' }: SvgProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <path d="M6 28h24" stroke="#8A8378" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M6 28V8" stroke="#8A8378" strokeWidth="1.1" strokeLinecap="round" />
      <path
        d="M8 12c2.5 7 4.5 9 6 10V11c3 5 5.5 6.5 7.5 7.5V10.5c3.5 2.5 6 3.5 8.5 4"
        stroke="#5B7065"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="11" r="1.4" fill="#A35D43" />
      <circle cx="21.5" cy="10.5" r="1.4" fill="#A35D43" />
    </svg>
  );
}

/**
 * Contradiction & Diff Comparison Prism
 */
export function ComparisonScaleSvg({ className = 'w-8 h-8' }: SvgProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <line x1="18" y1="6" x2="18" y2="30" stroke="#8A8378" strokeWidth="1.1" strokeDasharray="2 2" />
      <rect x="5" y="10" width="9" height="16" rx="1.5" stroke="#9E4239" strokeWidth="1.2" />
      <rect x="22" y="10" width="9" height="16" rx="1.5" stroke="#5B7065" strokeWidth="1.2" />
      <line x1="7.5" y1="15" x2="11.5" y2="15" stroke="#9E4239" strokeWidth="1.1" />
      <line x1="24.5" y1="15" x2="28.5" y2="15" stroke="#5B7065" strokeWidth="1.1" />
    </svg>
  );
}
