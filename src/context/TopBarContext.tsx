'use client';

import React, { createContext, useContext, useState } from 'react';

interface TopBarContextValue {
  actions: React.ReactNode | null;
  setActions: (node: React.ReactNode | null) => void;
}

const TopBarContext = createContext<TopBarContextValue>({
  actions: null,
  setActions: () => {},
});

export function TopBarProvider({ children }: { children: React.ReactNode }) {
  const [actions, setActions] = useState<React.ReactNode | null>(null);
  return (
    <TopBarContext.Provider value={{ actions, setActions }}>
      {children}
    </TopBarContext.Provider>
  );
}

export function useTopBar() {
  return useContext(TopBarContext);
}
