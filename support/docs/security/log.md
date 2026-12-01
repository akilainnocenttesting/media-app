# Security log

Every secret finding, rotation and security-relevant incident, newest first. A finding is closed only by a rotation
(when real) or by a pinned `.gitleaksignore` entry with its reason (when not). Never by a blanket rule.

## 2026-11-30: gitleaks, 8 findings in history (CI `security` job)

Scanned with gitleaks 8.30.0 over the whole history (106 commits). Each match was read in full.

| Commit | File:line | Rule | What it is | Verdict |
|---|---|---|---|---|
| 8e6a1ea | backend/tests/test_subscriptions.py:27 | generic-api-key | `whsec_test_signing_key_0123456789`, the test's webhook key | Placeholder |
| 8e6a1ea | backend/tests/test_subscriptions.py:183 | generic-api-key | `snp_test_key_0123456789`, sent only to a mocked transport | Placeholder |
| 4bd35f1 | backend/newsplatform/integrations/providers/apple_signin.py:57 | private-key | Help text "from -----BEGIN PRIVATE KEY----- to the end"; no key | False positive |
| 4bd35f1 | support/docs/i18n/review.md:1304 | private-key | The same help text in the Swahili review list | False positive |
| 4bd35f1 | backend/tests/test_readers.py:159, 178, 191 | generic-api-key | `key-12345678`, a mocked Beem key | Placeholder |
| ed0e478 | backend/newsplatform/site_config/schemas.py:176 | generic-api-key | Swahili label next to `max_length=12` | False positive (the old ignore named commit eca76c94, which is not in this history) |

**Real secrets: none. Nothing to rotate.** Each line is pinned in `.gitleaksignore` with its reason.
