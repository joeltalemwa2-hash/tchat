import { useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUiStore } from '../stores/ui';

export function AppearanceControls() {
  const { i18n, t } = useTranslation();
  const { theme, setTheme } = useUiStore();

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      document.documentElement.classList.toggle(
        'dark',
        theme === 'dark' || (theme === 'system' && media.matches),
      );
    };
    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [theme]);

  const cycleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  return (
    <div className="flex items-center gap-2">
      <button
        className="icon-button"
        type="button"
        onClick={cycleTheme}
        aria-label={theme === 'dark' ? t('light') : t('dark')}
        title={theme === 'dark' ? t('light') : t('dark')}
      >
        {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      <label className="sr-only" htmlFor="language-choice">{t('language')}</label>
      <select
        id="language-choice"
        className="language-select"
        value={i18n.resolvedLanguage?.startsWith('es') ? 'es'
          : i18n.resolvedLanguage?.startsWith('fr') ? 'fr' : 'en'}
        onChange={(event) => {
          localStorage.setItem('tchat-language', event.target.value);
          void i18n.changeLanguage(event.target.value);
        }}
      >
        <option value="en">EN</option>
        <option value="fr">FR</option>
        <option value="es">ES</option>
      </select>
    </div>
  );
}
