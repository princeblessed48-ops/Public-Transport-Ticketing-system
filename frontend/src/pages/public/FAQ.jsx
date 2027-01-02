import { useState } from "react";
import { Link } from "react-router-dom";

const lastUpdated = "2 January 2027";

const questions = [
  {
    question: "How do I find a trip?",
    searchText: "Find a trip origin destination travel date",
    answer: <>After signing in, open <Link to="/trips">Find a trip</Link>. Search by origin, destination, and travel date, then review the available trip details.</>,
  },
  {
    question: "When is my ticket confirmed?",
    answer: "A booking starts as a pending reservation. The ticket becomes active after payment is verified. Unpaid reservations expire after the configured reservation period.",
  },
  {
    question: "Where can I find my boarding QR code?",
    answer: "Open the ticket details page. A boarding QR code is shown after payment is confirmed. Keep the ticket reference and QR code private.",
  },
  {
    question: "What is the booking ID?",
    answer: "The booking ID identifies tickets reserved together. Each ticket also has its own ticket reference.",
  },
  {
    question: "What happens if I cancel a ticket?",
    searchText: "Passenger cancellation before departure configured cutoff Refund Policy",
    answer: <>Passenger cancellation is available only before departure and earlier than the current configured cutoff. The current cutoff and refund calculation are described in the <Link to="/refund-policy">Refund Policy</Link>.</>,
  },
  {
    question: "When will a refund reach my account?",
    answer: "Refund requests are sent to Paystack. The bank or card provider controls when an accepted refund appears; Routely does not promise a settlement date.",
  },
  {
    question: "Are missed departures refundable?",
    searchText: "no-show refund exception",
    answer: <>The app currently warns that missed departures are not eligible for a refund. <strong>[OWNER TO CONFIRM: no-show refund rule and any exceptions]</strong></>,
  },
  {
    question: "How can I contact support?",
    answer: <strong>[OWNER TO CONFIRM: support contact details]</strong>,
  },
  {
    question: "Who can use Routely?",
    answer: <strong>[OWNER TO CONFIRM: intended minimum age and any guardian-consent requirements]</strong>,
  },
];

export default function FAQ() {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleQuestions = questions.filter(({ question, answer, searchText = "" }) =>
    `${question} ${typeof answer === "string" ? answer : searchText}`.toLocaleLowerCase().includes(normalizedQuery),
  );

  return (
    <main className="page-shell narrow legal-page faq-page">
      <p className="eyebrow">HELP · ROUTELY</p>
      <h1>Frequently asked questions</h1>
      <p className="legal-meta">Last updated {lastUpdated}</p>
      <label className="field faq-search">
        <span>Search FAQs</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a topic" />
      </label>
      <div className="faq-list">
        {visibleQuestions.length ? visibleQuestions.map(({ question, answer }) => (
          <details className="faq-item" key={question}>
            <summary>{question}</summary>
            <div className="faq-answer">{answer}</div>
          </details>
        )) : <p role="status">No questions match your search.</p>}
      </div>
    </main>
  );
}