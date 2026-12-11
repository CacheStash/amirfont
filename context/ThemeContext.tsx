import React, { createContext, useContext, useEffect, useState } from 'react';

interface ThemeContextType {
  dark: boolean;
  toggleTheme: () => void;
  setDark: (v: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  dark: true,
  toggleTheme: () => {},
  setDark: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dark, setDarkState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('subqi_theme');
      if (saved === 'light') return false;
      return true; // Default to editorial dark mode like amir-subqi-portfolio
    } catch (_) {
      return true;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    try {
      localStorage.setItem('subqi_theme', dark ? 'dark' : 'light');
    } catch (_) {}
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', dark ? '#0d0d0c' : '#f3f1eb');
    }
  }, [dark]);

  const toggleTheme = () => setDarkState((d) => !d);
  const setDark = (v: boolean) => setDarkState(v);

  return (
    <ThemeContext.Provider value={{ dark, toggleTheme, setDark }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
