export const HERO_FALLBACK_IMAGE = '/src/assets/images/lumora_hero_cinema_1798002511129.jpg';

export const SEARCH_SUGGESTIONS = [
  'Dune',
  'Severance',
  'Interstellar',
  'Breaking Bad',
  'Frieren',
  'Attack on Titan',
  'Arrival',
  'Oppenheimer',
  'The Bear',
  'Spirited Away',
];

export interface LegalSection {
  heading?: string;
  paragraphs?: string[];
  orderedItems?: string[];
  items?: string[];
}

export interface LegalDocument {
  id: 'about' | 'contact' | 'privacy' | 'terms' | 'dmca';
  title: string;
  subtitle: string;
  lastUpdated?: string;
  paragraphs?: string[];
  sections?: LegalSection[];
  footerNote?: string;
}

export const LEGAL_DOCUMENTS: Record<LegalDocument['id'], LegalDocument> = {
  about: {
    id: 'about',
    title: 'About LUMORA',
    subtitle: 'Movies, TV series, and anime in one place.',
    paragraphs: [
      'LUMORA is a streaming discovery platform built for fast browsing, clean watchlists, and distraction-free playback across movies, TV series, and anime.',
      'All catalog metadata is retrieved through the LUMORA backend proxy from The Movie Database (TMDB). MyAnimeList identifiers for anime playback are resolved server-side via AniList and Jikan.',
      'Video streams are embedded directly through Vidly using its native controls. LUMORA does not host video files on its own servers.',
    ],
  },
  contact: {
    id: 'contact',
    title: 'Contact',
    subtitle: 'Feedback, bug reports, and rights notices.',
    paragraphs: [
      'For general feedback or technical bug reports regarding LUMORA, please reach out through the platform administrator or project repository.',
      'LUMORA does not store or host third-party video files. For copyright or DMCA requests regarding external streams, refer directly to the DMCA & Copyright Infringement Notice.',
      'Built by K Chakraborty 012009.',
    ],
  },
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    subtitle: 'Local-first storage by default.',
    paragraphs: [
      'LUMORA works in guest mode without requiring accounts or cloud tracking profiles. Your watchlist, continue watching pointers, and preferences stay in your browser using localStorage.',
      'Metadata requests pass through the LUMORA backend proxy so private API credentials remain on the server and responses are cached and rate-limited.',
      'When you play a title inside the embedded Vidly player or open a trailer preview, those external frames apply their own privacy policies. You can export or clear all local LUMORA data anytime from Preferences.',
    ],
  },
  terms: {
    id: 'terms',
    title: 'Terms of Use',
    subtitle: 'Guidelines for browsing and playback.',
    paragraphs: [
      'LUMORA provides movie, TV series, and anime discovery alongside embedded links to third-party playback infrastructure (Vidly). Stream, subtitle, and audio availability depend on upstream support.',
      'Metadata and artwork sourced via TMDB belong to their respective rights holders. This product uses the TMDB API but is not endorsed or certified by TMDB.',
      'LUMORA is provided as-is for personal discovery and viewing. You remain responsible for complying with applicable laws in your jurisdiction.',
    ],
  },
  dmca: {
    id: 'dmca',
    title: 'DMCA & Copyright Infringement Notice',
    subtitle: 'Intellectual property and copyright takedown procedures.',
    lastUpdated: 'December 26, 2026',
    paragraphs: [
      'LUMORA respects the intellectual property rights of creators, studios, distributors and copyright owners. We take copyright concerns seriously and are committed to responding to valid notices of alleged copyright infringement.',
    ],
    sections: [
      {
        heading: '1. Copyright Policy',
        paragraphs: [
          'LUMORA does not intend to infringe upon the copyrights or intellectual property rights of any individual or organization.',
          'If you believe that copyrighted material has been made accessible through LUMORA without proper authorization, you may submit a copyright infringement notice requesting its review and removal or disabling of access, where applicable.',
        ],
      },
      {
        heading: '2. Submitting a DMCA Notice',
        paragraphs: [
          'If you are a copyright owner or an authorized representative, please submit a written notice containing the following information:',
        ],
        orderedItems: [
          'Your full name and contact information.',
          'Identification of the copyrighted work you believe has been infringed.',
          'The exact URL or location of the allegedly infringing material on LUMORA.',
          'A statement explaining why you believe the use is unauthorized.',
          'A good-faith statement that you believe the disputed use is not authorized by the copyright owner, its agent or applicable law.',
          'A statement, under penalty of perjury where applicable, that the information provided is accurate and that you are authorized to act on behalf of the copyright owner.',
          'Your physical or electronic signature.',
        ],
      },
      {
        heading: '3. Where to Send Copyright Complaints',
        paragraphs: [
          'Please direct copyright-related requests to:',
          'Email: [YOUR COPYRIGHT CONTACT EMAIL]',
          'Subject: DMCA Takedown Request – LUMORA',
          'Please include the relevant URLs and supporting information to help us identify the material. Incomplete notices may require additional information before they can be processed.',
        ],
      },
      {
        heading: '4. Review and Response',
        paragraphs: [
          'Upon receiving a sufficiently detailed copyright complaint, LUMORA will:',
        ],
        items: [
          'Review the submitted notice.',
          'Assess whether the reported material is accessible through our platform.',
          'Take appropriate action where infringement is established or removal is otherwise required.',
          'Respond to the reporting party when appropriate.',
        ],
      },
      {
        heading: '5. Counter-Notification',
        paragraphs: [
          'We aim to process valid notices as promptly as reasonably possible. If you believe material was removed or disabled as a result of a mistake or misidentification, you may contact us with:',
        ],
        items: [
          'Your name and contact information.',
          'Identification of the material that was removed or disabled.',
          'Its previous location on the platform.',
          'An explanation of why you believe the removal was mistaken.',
          'Any applicable statements required by law.',
          'Your electronic or physical signature.',
        ],
      },
      {
        heading: '6. Third-Party Content and External Services',
        paragraphs: [
          'Counter-notifications will be reviewed in accordance with applicable law.',
          'LUMORA may reference or provide access to content and services operated by third parties. Where applicable, certain media, metadata, images or external links may be supplied or controlled by independent third-party services.',
          'LUMORA does not claim ownership of third-party copyrighted material merely because it is referenced or displayed on the platform. Copyright concerns involving independently operated third-party services may also need to be directed to the relevant service provider or rights holder.',
        ],
      },
      {
        heading: '7. Repeat Infringement',
        paragraphs: [
          'LUMORA reserves the right to restrict access to relevant material and take appropriate action against repeat infringement where applicable and legally justified.',
        ],
      },
      {
        heading: '8. Legal Disclaimer',
        paragraphs: [
          "This policy describes LUMORA's approach to copyright complaints. It does not constitute legal advice or guarantee that LUMORA qualifies for any particular statutory safe-harbour protection.",
          'Applicable copyright laws and procedures may differ depending on jurisdiction.',
        ],
      },
      {
        heading: '9. Contact',
        paragraphs: [
          'For copyright-related questions, complaints or requests, contact:',
          'LUMORA Copyright Team',
          'Email: [YOUR COPYRIGHT CONTACT EMAIL]',
          'Website: [YOUR LUMORA DOMAIN]',
        ],
      },
    ],
    footerNote: '© 2026 LUMORA. All rights reserved.',
  },
};
