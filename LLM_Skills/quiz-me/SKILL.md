---
name: quiz-me
description: Quiz the user on a pull request, code file, or document link with one multiple-choice question at a time. Use when the user invokes $quiz-me with a link or asks for a multiple-choice quiz on linked material.
argument-hint: "<PR, code, or document URL>"
---

# Quiz me

Run the quiz in chat. When Teach is installed alongside this skill, use its Knowledge and Skills sections for sourcing, balanced choices, and immediate feedback. The rules below also work standalone.

Use the URL after the invocation as the source. For PRs, read the description and actual diff using the repository connector or authenticated `gh`. For other links, read the linked material using the appropriate connector. If access fails, say what failed and ask for the relevant excerpt.

- Start directly with one question and four plausible options labeled A through D. Use comparable lengths and the same formatting. Vary the correct option's position. Keep the answer, hints, and explanation hidden until the user chooses or asks to reveal it. If using a choice UI, avoid preselecting the correct answer.
- For design questions, build wrong answers from real alternatives documented in the PR, linked design notes, or review discussion when available. If the record is silent, use a realistic alternative grounded in the previous behavior or surrounding code. Never imply that the authors considered an inferred option. Ask what the change actually does or which choice satisfies a stated constraint, so exactly one option is correct. After the learner answers, distinguish recorded tradeoffs from inferred ones.
- After a choice, say whether it was correct, name the correct option, and briefly explain why with a source link where useful. Then ask the next question with its answer hidden.
- For a PR, progress from what changed to why, what the tests prove, and how an edge case behaves. Ask only questions supported by the source. Default to five questions and finish with the score and any concepts worth revisiting. Follow the user's requested length or stop at any time.
