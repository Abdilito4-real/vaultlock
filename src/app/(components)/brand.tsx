// Brand marks — thin wrappers around the hand-authored SVGs in /public
// (sourced from Main-Logo.svg / header.svg). Plain <img> rather than
// inlined markup: both assets are self-contained (fixed palette, not
// theme-tinted via currentColor) so there's no benefit to inlining them,
// and this keeps them cacheable and out of the JS bundle.

interface LogoMarkProps {
  className?: string;
}

export function LogoMark({ className }: LogoMarkProps) {
  return (
    <img
      src="/logo.svg"
      alt="VaultLock"
      className={className}
      width={200}
      height={200}
    />
  );
}

interface WordmarkProps {
  className?: string;
}

export function Wordmark({ className }: WordmarkProps) {
  return (
    <img
      src="/wordmark.svg"
      alt="VaultLock"
      className={className}
      width={600}
      height={150}
    />
  );
}
