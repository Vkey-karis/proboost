
import React, { createContext, useContext, useState, useEffect } from 'react';
import { Language, Theme } from '../types.ts';
import { translations } from '../translations.ts';
import { User } from '@supabase/supabase-js';
import { AuthService } from '../services/authService.ts';

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  theme: Theme;
  toggleTheme: () => void;
  t: (key: string) => string;
  user: User | null;
  authResolved: boolean;
  credits: number | null;
  setCredits: React.Dispatch<React.SetStateAction<number | null>>;
  tier: string;
  setTier: React.Dispatch<React.SetStateAction<string>>;
  tierLoaded: boolean;
  setTierLoaded: React.Dispatch<React.SetStateAction<boolean>>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('proboost-lang') as Language) || 'en';
  });

  const [theme, setThemeState] = useState<Theme>(() => {
    return (localStorage.getItem('proboost-theme') as Theme) || 'light';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('proboost-theme', theme);
  }, [theme]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('proboost-lang', lang);
  };

  const toggleTheme = () => {
    setThemeState(prev => prev === 'light' ? 'dark' : 'light');
  };

  const t = (key: string) => {
    return translations[language][key] || key;
  };

  const [user, setUser] = useState<User | null>(null);
  const [authResolved, setAuthResolved] = useState<boolean>(false);
  const [credits, setCredits] = useState<number | null>(null);
  const [tier, setTier] = useState<string>('free');
  const [tierLoaded, setTierLoaded] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    // Check current session
    AuthService.getCurrentUser().then((currentUser) => {
      if (!active) return;
      setUser(currentUser);
      setAuthResolved(true);
      if (!currentUser) {
        setCredits(null);
        setTier('free');
        setTierLoaded(false);
      }
    });

    // Subscribe to changes
    const { data: { subscription } } = AuthService.onAuthStateChange((nextUser) => {
      setUser(nextUser);
      setAuthResolved(true);
      if (!nextUser) {
        setCredits(null);
        setTier('free');
        setTierLoaded(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        theme,
        toggleTheme,
        t,
        user,
        authResolved,
        credits,
        setCredits,
        tier,
        setTier,
        tierLoaded,
        setTierLoaded,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
};
