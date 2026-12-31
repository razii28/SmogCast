import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const StationContext = createContext(null);

export function StationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [stations, setStations] = useState([]);
  const [savedLocations, setSavedLocations] = useState([]);
  const [activeLocationId, setActiveLocationId] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadStations = useCallback(async () => {
    try {
      const data = await api.get('/locations');
      setStations(data.locations || []);
    } catch {
      // handled per page
    }
  }, []);

  const loadUserStations = useCallback(async () => {
    if (!isAuthenticated) {
      setSavedLocations([]);
      setUnreadCount(0);
      return;
    }
    try {
      const [savedRes, notifRes] = await Promise.all([
        api.get('/saved-locations'),
        api.get('/notifications?status=unread'),
      ]);
      const list = savedRes.savedLocations || [];
      setSavedLocations(list);
      setUnreadCount((notifRes.notifications || []).length);

      setActiveLocationId((prev) => {
        if (prev) return prev;
        const primary = list.find((s) => s.is_primary) || list[0];
        return primary?.location_id || user?.primary_location_id || 1;
      });
    } catch {
      // handled per page
    }
  }, [isAuthenticated, user?.primary_location_id]);

  useEffect(() => {
    loadStations();
  }, [loadStations]);

  useEffect(() => {
    if (isAuthenticated) {
      loadUserStations();
    } else {
      setActiveLocationId(null);
      setSavedLocations([]);
      setUnreadCount(0);
    }
  }, [isAuthenticated, loadUserStations]);

  return (
    <StationContext.Provider
      value={{
        stations,
        savedLocations,
        activeLocationId,
        setActiveLocationId,
        unreadCount,
        setUnreadCount,
        refreshStations: loadStations,
        refreshUserStations: loadUserStations,
      }}
    >
      {children}
    </StationContext.Provider>
  );
}

export function useStations() {
  const ctx = useContext(StationContext);
  if (!ctx) throw new Error('useStations must be used within StationProvider');
  return ctx;
}
