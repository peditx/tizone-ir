import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import fa from './locales/fa.json';
import en from './locales/en.json';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // Persian is the default; English is only available through the switcher.
    lng: 'fa',
    resources: {
      fa: { translation: fa },
      en: { translation: en },
    },
    fallbackLng: 'fa',
    supportedLngs: ['fa', 'en'],
    load: 'languageOnly',
    defaultNS: 'translation',
    ns: ['translation'],
    interpolation: {
      escapeValue: false,
    },
    detection: {
      // Only a language the visitor explicitly picked is remembered.
      order: ['localStorage'],
      caches: ['localStorage'],
    },
    react: {
      useSuspense: false,
    },
  });

// Apply the detected language to the document before React renders,
// so the correct direction/fonts are used from the very first frame.
const initialLng = i18n.language.startsWith('fa') ? 'fa' : 'en';
document.documentElement.lang = initialLng;
document.documentElement.dir = initialLng === 'fa' ? 'rtl' : 'ltr';

export default i18n;