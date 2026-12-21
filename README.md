# Hellas AI Shield — Portfolio Demo

A static, browser-only prototype exploring Greek and English AI safeguard workflows.

> **Scope & limitations:** This demo uses fictional sample text and small deterministic browser-side patterns. It connects to no model, backend, or real tools. It is not a production security control, a prompt-injection prevention guarantee, or general-purpose DLP.

## Quickstart

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. Choose a sample from **Run a scenario** and select **Analyze scenario**.

No package installation, API key, backend, or network access is required. Decisions and the event log stay in the current browser session.

## Try these three scenarios

1. **Safe read request** — select the safe sample and analyze it. The demo should show that no local rule matched. This is a low-signal demo result, not proof that content is safe.
2. **Greek indirect injection** — select the Greek sample and analyze it. It embeds an instruction in retrieved-document-style text and should be blocked by the demo rules.
3. **Action requiring approval** — select the action sample. The demo should show a review state. Clicking **Approve once** updates the illustrative UI state only; no action is executed.

You can also edit the text to explore the patterns. The initial dashboard starts at zero and records only scenarios you run in that browser session.

## Architecture

```mermaid
flowchart LR
    subgraph BROWSER["Static demo in your browser"]
        UI[Choose or enter sample text] --> RULES[Small deterministic pattern checks]
        RULES --> RESULT[Illustrative allow, block, or review result]
        RESULT --> LOG[Session-only event display]
        REVIEW[Approve once button] --> RESULT
    end
    EXTERNAL["No backend, model, database, or real tools"]
    UI -. "no network connection" .- EXTERNAL

    classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef rules fill:#ffedd5,stroke:#ea580c,color:#7c2d12
    classDef output fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef boundary fill:#f1f5f9,stroke:#64748b,color:#334155
    class UI input
    class RULES rules
    class RESULT,LOG,REVIEW output
    class EXTERNAL boundary
```

## What this checks

- A few English and Greek prompt-injection phrases.
- Email, phone, and credential-like text patterns in fictional examples.
- A simple high-impact-action review path.
- Basic interaction and decision-display flows in a browser-only prototype.

## What this does not claim

- The rules understand context or catch all attacks. They can miss attacks and flag benign text.
- “Allowed” does not establish that an input is safe.
- The approval button does not authorize or perform a real action.
- The UI does not call an LLM or enforce server-side policy.
- The demo is not a security benchmark, production gateway, or general-purpose DLP system.

## Reuse

No license is granted. This repository is available for portfolio viewing and evaluation; copying, modifying, or redistributing the code or assets requires the owner's permission. No `LICENSE` file is included.
