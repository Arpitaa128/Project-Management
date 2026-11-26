import React from 'react';

interface AvatarProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  role?: string;
}

const colorPalette = [
  'bg-blue-600',
  'bg-purple-600',
  'bg-emerald-600',
  'bg-indigo-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-teal-600',
  'bg-cyan-600'
];

function getInitials(name: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getColor(name: string, role?: string): string {
  if (role === 'ADMIN') return 'bg-purple-600 text-white';
  if (role === 'PROJECT_MANAGER') return 'bg-blue-600 text-white';
  if (!name) return 'bg-slate-600 text-white';
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colorPalette.length;
  return `${colorPalette[index]} text-white`;
}

export const UserAvatar: React.FC<AvatarProps> = ({ name, size = 'sm', className = '', role }) => {
  const sizeClasses = {
    xs: 'w-5 h-5 text-[10px]',
    sm: 'w-7 h-7 text-xs',
    md: 'w-8 h-8 text-xs',
    lg: 'w-12 h-12 text-sm font-bold'
  };

  const initials = getInitials(name);
  const colorClass = getColor(name, role);

  return (
    <div
      title={name}
      className={`rounded-full flex items-center justify-center font-bold shrink-0 select-none shadow-2xs border border-white/20 ${sizeClasses[size]} ${colorClass} ${className}`}
    >
      {initials}
    </div>
  );
};
