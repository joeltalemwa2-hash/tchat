import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';

interface UiState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
}

export const useUiStore = create<UiState>((set) => ({
  theme: (localStorage.getItem('tchat-theme') as ThemePreference | null) ?? 'system',
  setTheme: (theme) => {
    localStorage.setItem('tchat-theme', theme);
    set({ theme });
  },
}));
