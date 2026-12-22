import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-5 left-5 z-40 inline-flex items-center gap-2 border border-[#1A1816] bg-[#1A1816] px-3.5 py-2 text-xs font-medium text-[#F7F3EC]"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#E0D8CB]" strokeWidth={1.6} />
      <span>Offline reading mode — showing cached edition</span>
    </div>
  );
};
