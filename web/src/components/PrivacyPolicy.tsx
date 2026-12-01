import type { ReactNode } from 'react';

/** In-app copy of PRIVACY.md (Google Play requires the policy inside the app too). Keep the two in sync. */
const H = ({ children }: { children: ReactNode }) => (
  <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', margin: '20px 0 6px' }}>{children}</h4>
);
const P = ({ children }: { children: ReactNode }) => (
  <p style={{ fontSize: '14px', lineHeight: 1.55, color: 'var(--text-secondary)', margin: '0 0 8px' }}>{children}</p>
);

export function PrivacyPolicy() {
  return (
    <div style={{ paddingBottom: '16px' }}>
      <P>Last updated: 1 December 2026</P>
      <P>Moto Diary is a motorcycle logbook made by Shivam Boda. This policy explains what happens to your information when you use the app.</P>

      <H>The short version</H>
      <P>Moto Diary does not collect, send or sell any of your information. There is no account, no ads, no analytics and no tracking. Everything you enter stays on your phone.</P>

      <H>What the app stores, and where</H>
      <P>Your bike details, fuel fill-ups, expenses, rides, reminder settings and gallery photos are stored only on your phone, inside the app's own storage.</P>

      <H>Camera and photos</H>
      <P>The camera is only used when you tap Scan receipt. Receipt photos are read on your phone by text recognition built into the app and are never uploaded. Photos and PDFs are picked with Android's own picker, so the app only sees the files you choose.</P>

      <H>Notifications</H>
      <P>Reminders such as chain lube and the monthly key switch are scheduled on your phone. No server is involved.</P>

      <H>Backups</H>
      <P>Back up now creates a file and hands it to Android's share menu. You decide where it goes, for example Google Drive or email, and that service's own privacy policy applies to the file. Moto Diary never receives a copy.</P>

      <H>Keeping and deleting your data</H>
      <P>Your data stays on your phone until you delete it. You can delete any entry or photo inside the app, and uninstalling the app deletes everything. Backup files you saved elsewhere are yours to delete.</P>

      <H>Data shared with others</H>
      <P>None. The app does not share any information with the developer or with anyone else.</P>

      <H>Children</H>
      <P>Moto Diary is meant for adult motorcycle owners and is not directed at children.</P>

      <H>Contact</H>
      <P>shivamboda@gmail.com</P>
    </div>
  );
}
