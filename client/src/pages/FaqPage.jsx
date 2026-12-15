import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

const FAQ_GROUPS = [
  {
    title: 'Booking',
    icon: 'calendar_today',
    questions: [
      {
        question: 'How quickly can a LocalFix pro arrive?',
        answer:
          'Many providers offer same-day or next-morning appointments. You can see their available dates and time slots before you book.',
      },
      {
        question: 'Can I reschedule my appointment after booking?',
        answer:
          'Yes. Open My Bookings and choose Reschedule on an eligible booking to select a new date and available time slot.',
      },
      {
        question: 'Do I need to be home during the service visit?',
        answer:
          'Please arrange for someone to meet the provider, provide access to the work area, and explain the issue when they arrive.',
      },
    ],
  },
  {
    title: 'Payments',
    icon: 'payments',
    questions: [
      {
        question: 'What payment methods does LocalFix accept?',
        answer:
          'LocalFix does not collect payments in the app. Agree on the payment method and timing directly with your provider.',
      },
      {
        question: 'How do I ask about a payment or refund?',
        answer:
          'Contact your provider about payment arrangements. For a service concern, raise a complaint from My Bookings so LocalFix support can review it.',
      },
      {
        question: 'Are replacement parts included in the service price?',
        answer:
          'The provider should discuss any additional parts or materials with you before proceeding. Confirm the final cost with them before approving extra work.',
      },
    ],
  },
  {
    title: 'Cancellations and Refunds',
    icon: 'event_busy',
    questions: [
      {
        question: 'Is there a fee to cancel a booking?',
        answer:
          'Cancellation terms may depend on the booking. Review the booking details before confirming a cancellation, and contact support if you have questions.',
      },
      {
        question: 'How long do refunds take to appear?',
        answer:
          'Refund arrangements are handled directly with the provider. Contact LocalFix support through a booking complaint if you need help resolving an issue.',
      },
      {
        question: 'What if I am not satisfied with the completed job?',
        answer:
          'Open My Bookings and raise a complaint on the completed booking. The support team can review the details and record a resolution.',
      },
    ],
  },
  {
    title: 'Provider Verification',
    icon: 'verified_user',
    questions: [
      {
        question: 'What does the Verified badge mean?',
        answer:
          'A Verified badge means the provider’s submitted verification documents have been reviewed and approved by LocalFix.',
      },
      {
        question: 'How do customer ratings and reviews work?',
        answer:
          'After a booking is completed, signed-in customers can leave one rating and review for that booking. This helps other customers compare providers.',
      },
      {
        question: 'How can I check a provider’s experience?',
        answer:
          'Open a provider’s profile to review the services they offer, their profile information, and customer ratings before booking.',
      },
    ],
  },
];

export default function FaqPage() {
  const [query, setQuery] = useState('');
  const [openQuestions, setOpenQuestions] = useState(
    () => new Set(['Booking-How quickly can a LocalFix pro arrive?'])
  );
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const visibleGroups = useMemo(
    () =>
      FAQ_GROUPS.map((group) => ({
        ...group,
        questions: group.questions.filter(({ question, answer }) =>
          `${group.title} ${question} ${answer}`
            .toLocaleLowerCase()
            .includes(normalizedQuery)
        ),
      })).filter((group) => group.questions.length > 0),
    [normalizedQuery]
  );

  function toggleQuestion(questionId) {
    setOpenQuestions((current) => {
      const next = new Set(current);
      if (next.has(questionId)) {
        next.delete(questionId);
      } else {
        next.add(questionId);
      }
      return next;
    });
  }

  return (
    <div className="flex min-h-full flex-col">
      <section className="border-b border-light-outline-variant bg-deep-blue-tint px-gutter-md py-section sm:px-gutter-lg">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-gutter-md text-center">
          <h1 className="font-display text-display-lg-mobile text-deep-blue md:text-display-lg">
            Frequently Asked Questions
          </h1>
          <p className="font-body text-body-lg text-on-deep-blue-tint">
            Clear answers about booking a pro, pricing, cancellations, and how we verify every specialist.
          </p>
          <label className="relative mt-gutter-xs flex w-full max-w-xl items-center">
            <span className="sr-only">Search frequently asked questions</span>
            <span
              className="material-symbols-outlined pointer-events-none absolute left-gutter-md text-[20px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search frequently asked questions"
              className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-card py-gutter-sm pl-11 pr-gutter-md text-body-md text-light-on-surface shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] placeholder:text-light-outline focus:border-deep-blue focus:outline-none focus:ring-2 focus:ring-deep-blue-tint"
            />
          </label>
        </div>
      </section>

      <section className="flex-1 px-gutter-md py-section sm:px-gutter-lg">
        <div className="mx-auto flex max-w-3xl flex-col gap-gutter-xl">
          {visibleGroups.length > 0 ? (
            visibleGroups.map((group, groupIndex) => (
              <section key={group.title} className="flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="flex h-9 w-9 items-center justify-center rounded bg-deep-blue-tint text-deep-blue">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {group.icon}
                    </span>
                  </span>
                  <h2 className="font-headline text-headline-md text-deep-blue">
                    {group.title}
                  </h2>
                </div>

                <div className="divide-y divide-light-outline-variant overflow-hidden rounded-md border border-light-outline-variant bg-light-surface-card shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)]">
                  {group.questions.map(({ question, answer }, questionIndex) => {
                    const questionId = `${group.title}-${question}`;
                    const panelId = `faq-panel-${groupIndex}-${questionIndex}`;
                    const isOpen = openQuestions.has(questionId);

                    return (
                      <div key={question}>
                        <button
                          type="button"
                          id={`faq-question-${groupIndex}-${questionIndex}`}
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => toggleQuestion(questionId)}
                          className="flex w-full items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md text-left hover:bg-light-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-deep-blue"
                        >
                          <span className="font-title text-title-md text-light-on-surface">
                            {question}
                          </span>
                          <span
                            className="material-symbols-outlined shrink-0 text-[22px] text-deep-blue"
                            aria-hidden="true"
                          >
                            {isOpen ? 'expand_less' : 'expand_more'}
                          </span>
                        </button>
                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={`faq-question-${groupIndex}-${questionIndex}`}
                          hidden={!isOpen}
                          className="px-gutter-lg pb-gutter-md"
                        >
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {answer}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          ) : (
            <div
              role="status"
              className="flex flex-col items-center gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-xl text-center"
            >
              <span className="material-symbols-outlined text-[32px] text-light-on-surface-variant" aria-hidden="true">
                help_outline
              </span>
              <p className="font-title text-title-md text-light-on-surface">
                No matching questions found
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Try another keyword or reach out to our support team.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] sm:flex-row sm:items-center sm:justify-between sm:p-gutter-xl">
            <div className="flex items-start gap-gutter-md">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-accent-orange-tint text-on-accent-orange-tint">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  support_agent
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Still need help?
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Contact our support team if you need help with a booking.
                </p>
              </div>
            </div>
            <Link
              to="/contact"
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded bg-accent-orange px-gutter-lg py-gutter-sm text-on-accent-orange shadow-sm transition-colors duration-150 hover:bg-accent-orange-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-blue"
            >
              <span className="font-label text-label-lg">Contact us</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
