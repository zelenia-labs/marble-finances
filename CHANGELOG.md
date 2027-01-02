# Changelog

## [2.3.0](https://github.com/zelenia-labs/marble-finances/compare/v2.2.0...v2.3.0) (2027-01-02)


### Features

* **deploy:** migrate hosting from GitHub Pages to Cloudflare Workers Static Assets ([#41](https://github.com/zelenia-labs/marble-finances/issues/41)) ([4dc199f](https://github.com/zelenia-labs/marble-finances/commit/4dc199ff4abdca3921bc83aadfda35de361e0356))
* modernize dependencies, accessibility, signal forms, and architecture ([#46](https://github.com/zelenia-labs/marble-finances/issues/46)) ([92e85a0](https://github.com/zelenia-labs/marble-finances/commit/92e85a0dd2338ea9258e9e911324ce963bafc589))

## [2.2.0](https://github.com/zelenia-labs/marble-finances/compare/v2.1.0...v2.2.0) (2026-12-07)


### Features

* add github pages deployment, update readme, and refresh 2026 demo data ([#33](https://github.com/zelenia-labs/marble-finances/issues/33)) ([cd740f6](https://github.com/zelenia-labs/marble-finances/commit/cd740f6f4f9e7739484a84282ef3f35d78362aeb))

## [2.1.0](https://github.com/zelenia-labs/marble-finances/compare/v2.0.1...v2.1.0) (2026-12-07)


### Features

* **pages:** add github pages deployment and update readme ([#31](https://github.com/zelenia-labs/marble-finances/issues/31)) ([f36ceeb](https://github.com/zelenia-labs/marble-finances/commit/f36ceeba900140fcb5e50b5065491e736bbdbc83))

## [2.0.1](https://github.com/zelenia-labs/marble-finances/compare/v2.0.0...v2.0.1) (2026-12-07)


### Bug Fixes

* **charts:** mark inactive analysis view inert and remove unused scrollbar css ([#28](https://github.com/zelenia-labs/marble-finances/issues/28)) ([e539341](https://github.com/zelenia-labs/marble-finances/commit/e53934101e2922dd8af554d250a877892a7e0ba9))

## [2.0.0](https://github.com/zelenia-labs/marble-finances/compare/v1.1.2...v2.0.0) (2026-12-07)


### ⚠ BREAKING CHANGES

* redesign portfolio analysis, lock past months, and unify navigation ([#25](https://github.com/zelenia-labs/marble-finances/issues/25))

### Features

* redesign portfolio analysis, lock past months, and unify navigation ([#25](https://github.com/zelenia-labs/marble-finances/issues/25)) ([8e2ced7](https://github.com/zelenia-labs/marble-finances/commit/8e2ced7d975f34c5c48ca983645ea6bd9015364c))

## [1.1.2](https://github.com/zelenia-labs/marble-finances/compare/v1.1.1...v1.1.2) (2026-12-06)


### Bug Fixes

* **canvas:** eliminate initial CLS, fix framing and focus zoom, and display full English month names ([#23](https://github.com/zelenia-labs/marble-finances/issues/23)) ([f6eebfb](https://github.com/zelenia-labs/marble-finances/commit/f6eebfb382ba04fd9af38113577cc5e74b2fdd2c))

## [1.1.1](https://github.com/zelenia-labs/marble-finances/compare/v1.1.0...v1.1.1) (2026-12-05)


### Bug Fixes

* **audit:** resolve angular reactivity, memory leak, and accessibility issues ([#21](https://github.com/zelenia-labs/marble-finances/issues/21)) ([0a5519d](https://github.com/zelenia-labs/marble-finances/commit/0a5519d9d22b5d54e6c189ef53b0c616d91f8425))

## [1.1.0](https://github.com/zelenia-labs/marble-finances/compare/v1.0.0...v1.1.0) (2026-12-05)


### Features

* **export:** prefix exported backup filenames with YYYYMMDD ([#17](https://github.com/zelenia-labs/marble-finances/issues/17)) ([9acb3f4](https://github.com/zelenia-labs/marble-finances/commit/9acb3f4b9e72464d170970d687b0f6b56a10ce2f))

## 1.0.0 (2026-12-05)


### Features

* add maxTier input to marble-stack to restrict hierarchy and enforce single-column layout for top-tier blocks ([8e778e4](https://github.com/zelenia-labs/marble-finances/commit/8e778e4f7542959b67618421699ae45213ff6c89))
* add schema validation for imported portfolio data in persistence service and include unit tests ([13b256d](https://github.com/zelenia-labs/marble-finances/commit/13b256d64ee1c1eb1be5863f71b226da2d3479f8))
* add simulated growth scripts and update UI components with refined styling and demo data generation ([d92f303](https://github.com/zelenia-labs/marble-finances/commit/d92f303b7f7bc1f79bc3202ca64077eaf15d40d1))
* add subtasks to backlog for decomposing main app component into smaller modules ([37b5b09](https://github.com/zelenia-labs/marble-finances/commit/37b5b09119451b6ba1f2d6fcb1168e1a5283ce0b))
* add threshold rounding to marble stacks and update cash flow UI components ([e16abef](https://github.com/zelenia-labs/marble-finances/commit/e16abef7e84c735aa8bacf2ab7e62c4968f4dd19))
* consolidate secondary actions into a new overflow menu and promote undo to a primary button ([d550611](https://github.com/zelenia-labs/marble-finances/commit/d550611a8a5ce4339dfb725d682d32c32ab26e3e))
* enable autoCsp security configuration in angular.json ([39a373c](https://github.com/zelenia-labs/marble-finances/commit/39a373cb423a034bdd88a6fc4d139d2f3142e31c))
* hide navigation when empty and update month skeleton styling ([69a0fbc](https://github.com/zelenia-labs/marble-finances/commit/69a0fbca91b07a71cf1c1d585137078cf071b647))
* implement changelog and undo functionality with revert confirmation modal ([350a9bf](https://github.com/zelenia-labs/marble-finances/commit/350a9bf7d18c551be73b33111e5f175f1295e779))
* implement finance services for data calculation, state mutation, and persistence logic ([3bab508](https://github.com/zelenia-labs/marble-finances/commit/3bab5086713a54ce2b5a9788b43b2c3eba999c58))
* implement gapless timeline connector lines and update history panel layout and alignment ([a767d0d](https://github.com/zelenia-labs/marble-finances/commit/a767d0d07d481ebc3d36a99955ac035f26d23765))
* implement hierarchical marble stacking system with Viginti, Deca, and Penta block types ([2c36eb4](https://github.com/zelenia-labs/marble-finances/commit/2c36eb4aff666e446744f0dbf929b806671f875c))
* implement interactive zoom controls with auto-hide behavior and unit tests ([0f4dea0](https://github.com/zelenia-labs/marble-finances/commit/0f4dea02a24260a1d9c484249de3f06f38492ec0))
* improve settings modal accessibility and update legend typography and layout styling ([979910c](https://github.com/zelenia-labs/marble-finances/commit/979910c9fbe77080b64c05f56dc51d6ca2ed767e))
* make marble stack grid size configurable via store and update layout logic ([0878f37](https://github.com/zelenia-labs/marble-finances/commit/0878f37048a44b3dab7cb6786cee98dbc51372fd))
* migrate marble stack rendering from DOM nodes to SVG to improve rendering performance ([2642f18](https://github.com/zelenia-labs/marble-finances/commit/2642f189733e845030b751a945e3fb6d21336c5c))
* **portfolio:** confirm backup download for unsaved changes on unload ([bca80f0](https://github.com/zelenia-labs/marble-finances/commit/bca80f0dc8bb662d3740c67b1294d82c236bed99))
* replace default chart tooltips with a custom HTML implementation for improved styling and positioning ([5d8b509](https://github.com/zelenia-labs/marble-finances/commit/5d8b509391060efaba7a6cce1e2fa10360f3a523))


### Bug Fixes

* add storage availability checks to persistence service and mock dependency in unit tests, and update backlog with component extraction tasks ([7117fc5](https://github.com/zelenia-labs/marble-finances/commit/7117fc5716dc0d590cb7e629c0fadd87fa70caae))
