import React from 'react';

interface SafeLogLogoProps {
  size?: number;
}

export const SafeLogLogo: React.FC<SafeLogLogoProps> = ({ size = 40 }) => {
  return (
    <img
      src="/assets/aistudio/logo_f2dd4a9c.png"
      alt="SafeLog Logo"
      width={size}
      height={size}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        objectFit: 'cover',
        flexShrink: 0,
        display: 'block',
      }}
    />
  );
};
