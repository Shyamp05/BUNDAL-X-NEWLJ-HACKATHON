# Changelog

All notable changes to **Restaurant Bundal OS** are documented in this file.
This project follows [Semantic Versioning](https://semver.org/) and [Keep a Changelog](https://keepachangelog.com/).

## [1.0.0] - 2026-12-28
### Added
- Proper Git, GitHub, and version control setup:
  - `.gitignore` to protect against leaked secrets, local caches, and scratch files
  - `.gitattributes` to normalize LF line endings across platforms and protect binary assets
  - Zero-dependency verification suite (`scripts/verify.mjs`) covering JS syntax, JSON validity, asset integrity, secret scanning, QR SVG encoding, monotonic counters, recipes, 86'd guards, and Hinglish/STT command parsing
  - GitHub Actions CI workflow (`.github/workflows/ci.yml`) running on pushes and pull requests to `main`
  - PR template and Bug/Feature issue templates under `.github/`
  - `CONTRIBUTING.md` documenting branching, Conventional Commits, and release tagging
  - `CHANGELOG.md` tracking project releases

### Changed
- Updated `README.md` to reflect `gemini-3.5-flash-lite` as the default model, CI status badge, and version control workflow

## [0.4.0] - 2026-12-27
### Added
- Role login experience and dark mode (`8f96c84`)
### Fixed
- Removed table references for Takeaway and Delivery orders (`8f96c84`)
- Fixed AI revenue button behavior (`8f96c84`)
- Improved recipe precision to 6 decimals and added snapshot-based deduct/restore

## [0.3.0] - 2026-12-26
### Added
- Continuous multi-item POS mic voice capture with keep-alive (`ce73052`, `c0e5b3f`)
- Span-consuming Hinglish/STT parser supporting swapped dish names (`"panner butter masala"`) and phonetic number words (`"to"`/`"too"`/`"tu"`)

## [0.2.0] - 2026-12-25
### Added
- Updated Google AI Studio Gemini default model to `gemini-3.5-flash-lite` with legacy `gemini-2.x` localStorage migration (`fd4c79d`)

## [0.1.0] - 2026-12-25
### Added
- Initial Restaurant Bundal OS release with 11 views, `#guest?table=T4` QR self-ordering, offline ISO/IEC 18004 QR generator (`qr.js`), `BroadcastChannel` multi-tab sync, multi-ingredient recipes, Khata ledger, Bill Scanner (10 checks + Gemini Vision OCR), Daily Z-Report, and merged `bundals.com-assets` (`4ac3d98`)
