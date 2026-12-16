# Storefront quality checks

Pull requests to main and pushes to main run the Storefront quality workflow.

- Build and isolated tests installs dependencies, builds the site and runs the existing suites without external network access.
- Mobile and desktop browser smoke starts a local Vite server and checks catalog navigation, horizontal overflow and bag navigation at 390px and 1280px.
- Failure screenshots and per-suite logs are available as Actions artifacts.
- The existing Cloudflare preview workflow remains in place.

## Current limitations

Several historical suites fail against the current code or require live Supabase, Razorpay or email services. They are reported as advisory in `test/run-ci-suites.cjs`. Their failures remain visible in the job summary and logs. The required checks cannot establish payment, account isolation, email delivery or full checkout correctness.

Replace live dependencies with deterministic fixtures and update obsolete assertions in separate changes. Remove each suite from the advisory list once it passes reliably in isolation. New suites default to blocking when added to the package test command.

The browser smoke check uses blocked external requests and reduced motion. It does not measure real device performance, animation stability, pixel differences or live integrations. Add targeted browser tests and reviewed screenshot baselines as coverage grows.

The new quality jobs use continue-on-error for informational reporting. Review failed steps and logs in GitHub Actions. These jobs do not block merges. No branch protection settings are changed. The separate existing Cloudflare workflow can still upload staging previews on pull request updates.
