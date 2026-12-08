import React from 'react';
import { useTranslation } from 'react-i18next';
import './ResumePage.css';

type Row = { title: string; sub: string; years?: string };

type Props = { onClose: () => void };

export default function ResumePage({ onClose }: Props) {
  const { t } = useTranslation();
  const list = (key: string): Row[] =>
    t(key, { returnObjects: true }) as unknown as Row[];

  return (
    <div className="ef-resume" role="dialog" aria-modal="true" aria-label={t('resume.title')}>
      <div className="ef-resume-glow" aria-hidden="true" />
      <div className="ef-resume-sheet">
        <header className="ef-resume-head">
          <div>
            <span className="ef-resume-kicker">Partizone</span>
            <h2>{t('resume.title')}</h2>
          </div>
          <button type="button" className="ef-resume-close" onClick={onClose} aria-label={t('resume.close')}>
            {t('resume.close')} ×
          </button>
        </header>

        <div className="ef-resume-identity">
          <h3>پارسا آل محمود</h3>
          <span>{t('resume.role')}</span>
        </div>

        <div className="ef-resume-grid">
          <div className="ef-resume-main">
            <section>
              <h4>{t('resume.aboutTitle')}</h4>
              <p>{t('resume.about')}</p>
            </section>

            <section>
              <h4>{t('resume.experienceTitle')}</h4>
              <ul className="ef-resume-rows">
                {list('resume.experience').map((row, i) => (
                  <li key={i}>
                    <span className="ef-resume-row-title">{row.title}</span>
                    <span className="ef-resume-row-sub">{row.sub}</span>
                    {row.years && <span className="ef-resume-row-years">{row.years}</span>}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h4>{t('resume.educationTitle')}</h4>
              <ul className="ef-resume-rows">
                {list('resume.education').map((row, i) => (
                  <li key={i}>
                    <span className="ef-resume-row-title">{row.title}</span>
                    <span className="ef-resume-row-sub">{row.sub}</span>
                    <span className="ef-resume-row-years">{row.years}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <aside className="ef-resume-side">
            <section>
              <h4>{t('resume.skillsTitle')}</h4>
              <ul className="ef-resume-skills">
                {list('resume.skills').map((row, i) => (
                  <li key={i}>
                    <span>{row.title}</span>
                    <em>{row.sub}</em>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h4>{t('resume.brandsTitle')}</h4>
              <p className="ef-resume-small">{t('resume.brands')}</p>
            </section>

            <section>
              <h4>{t('resume.languageTitle')}</h4>
              <p className="ef-resume-small">{t('resume.languageValue')}</p>
            </section>
          </aside>
        </div>

        <footer className="ef-resume-foot">
          <a href="https://t.me/partizone" target="_blank" rel="noreferrer">Telegram</a>
          <a href="https://instagram.com/thepartizone" target="_blank" rel="noreferrer">Instagram</a>
          <a href="https://tizone.ir" target="_blank" rel="noreferrer">tizone.ir</a>
          <a className="ef-resume-download" href="/resume.pdf" target="_blank" rel="noreferrer">
            {t('resume.download')} ↓
          </a>
        </footer>
      </div>
    </div>
  );
}
