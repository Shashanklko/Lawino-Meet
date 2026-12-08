import React, { useState } from 'react';

const CONSENT_KEY = 'lawinomeet_cookie_consent';

export const CookieConsent = () => {
  const [choice, setChoice] = useState(() => localStorage.getItem(CONSENT_KEY));

  const saveChoice = (value) => {
    localStorage.setItem(CONSENT_KEY, value);
    setChoice(value);
  };

  if (choice) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Privacy and cookie preferences"
        className="max-h-[min(88vh,850px)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#EAE2D5] bg-[#FFFEFA] p-6 shadow-2xl sm:p-8"
      >
        <div className="text-sm leading-relaxed text-[#524B47]">
          <h2 className="mb-2 font-serif text-2xl font-semibold text-[#2E2A29]">Your privacy choices</h2>
          <p>
            We use cookies and similar technologies to keep the site working, remember your preferences, and improve your experience. Choose whether to accept or reject optional cookies.
          </p>
          <details className="mt-4">
            <summary className="w-fit cursor-pointer text-sm font-semibold text-[#831826] hover:underline">
              Read privacy and cookie details
            </summary>
            <div className="mt-4 space-y-4 text-xs leading-relaxed text-[#5D5651]">
              <section>
                <h3 className="mb-1 font-semibold text-[#2E2A29]">Information and technologies</h3>
                <p>
                  Cookies and similar browser technologies can remember settings, support essential site features, and help maintain reliability. Information may include browser or device details, general usage information, preferences, and information you choose to provide when using the site.
                </p>
              </section>

              <section>
                <h3 className="mb-1 font-semibold text-[#2E2A29]">How information is used</h3>
                <p>
                  Information may be used to provide requested features, remember choices, maintain and protect the site, respond to requests, and understand general site performance.
                </p>
              </section>

              <section>
                <h3 className="mb-1 font-semibold text-[#2E2A29]">Sharing and retention</h3>
                <p>
                  Information may be shared with service providers that help operate the site, with people you choose to communicate with, or when required by law. Information is kept for as long as needed for the purposes described above or as required by applicable requirements.
                </p>
              </section>

              <section>
                <h3 className="mb-1 font-semibold text-[#2E2A29]">Your choices and security</h3>
                <p>
                  You can reject optional cookies and manage or clear cookies through your browser settings. We take steps to protect information, though no online service can guarantee complete security. Contact us with questions or requests about your information.
                </p>
              </section>

              <p className="border-t border-[#EAE2D5] pt-3 text-[11px] text-[#736B65]">
                Your choice is saved in this browser. Essential technologies needed for the site to function may still be used if you reject optional cookies.
              </p>
            </div>
          </details>
        </div>

        <div className="mt-7 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => saveChoice('rejected')}
            className="rounded-full border border-[#DCD1C2] px-5 py-2.5 text-sm font-medium text-[#524B47] transition hover:bg-[#F5EFEB]"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => saveChoice('accepted')}
            className="rounded-full bg-[#831826] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#6F111E]"
          >
            Accept
          </button>
        </div>
      </aside>
    </div>
  );
};
