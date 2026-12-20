# Hellas AI Shield

A local, model-independent prototype for demonstrating Greek and English AI safeguard workflows.

## Run the demo

Open `index.html` in a modern browser. No package installation, server, API key, or network connection is required.

Choose a sample from **Run a scenario** and analyze it. The demo applies simple browser-side pattern checks for prompt injection, email/phone/credential-like data, and high-impact actions. Review **Event log** for session outcomes or **Readiness checklist** for deployment discussion prompts.

## Scope and limitations

- This is a deterministic UI prototype, not a production security scanner.
- Pattern checks are intentionally small and can miss attacks or flag benign text. They do not understand context and must not be treated as a security boundary.
- No text is sent to a model or backend. The demo has no authentication, server-side policy enforcement, persistence, or real approval system.
- The sample data is fictional. “Approve once” demonstrates a reviewer decision in the interface only.

The prototype is intended to make a product concept and safeguard flow reviewable. Production use would require threat modeling, stronger classifiers and policy enforcement, tests against representative Greek and English corpora, audit and privacy controls, and independent review.
