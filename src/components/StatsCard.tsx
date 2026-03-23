/**
 * StatsCard - Reusable stats card component
 * Consistent styling for dashboard metrics
 */

interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    value: string;
    direction: 'up' | 'down' | 'neutral';
  };
  color?: 'default' | 'terracotta' | 'sage' | 'gold' | 'purple';
  size?: 'sm' | 'md' | 'lg';
}

const colorClasses = {
  default: 'text-[#2d2926]',
  terracotta: 'text-[#e67e5a]',
  sage: 'text-[#3d6b59]',
  gold: 'text-[#c4a77d]',
  purple: 'text-[#7a5a8a]',
};

const sizeClasses = {
  sm: 'text-2xl',
  md: 'text-3xl',
  lg: 'text-4xl',
};

export default function StatsCard({
  title,
  value,
  subtitle,
  trend,
  color = 'default',
  size = 'md',
}: StatsCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-[#e8e3dc] p-6 hover:shadow-sm transition-shadow">
      <div className="text-sm text-[#2d2926]/50 mb-1">{title}</div>
      <div className={`${sizeClasses[size]} font-bold ${colorClasses[color]}`}>
        {value}
      </div>
      {(subtitle || trend) && (
        <div className="flex items-center gap-2 mt-1">
          {subtitle && (
            <span className="text-xs text-[#2d2926]/40">{subtitle}</span>
          )}
          {trend && (
            <span className={`text-xs font-medium ${
              trend.direction === 'up' ? 'text-[#e67e5a]' : 
              trend.direction === 'down' ? 'text-[#3d6b59]' : 
              'text-[#2d2926]/50'
            }`}>
              {trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→'} {trend.value}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
