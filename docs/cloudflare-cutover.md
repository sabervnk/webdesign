# Classer Cloudflare release

The existing demo runs from the GitHub branch configured in the Classer Pages project. Production releases use `Deploy Classer Worker` manually from `main`. A push to the demo branch does not trigger that release. Staging is a separate Worker for exercising the real backend on synthetic records.

| GitHub environment | Cloudflare Worker, D1 name, private R2 bucket | Origin |
| --- | --- | --- |
| `classer-staging` | `classer-staging` | `https://classer-staging.<account-subdomain>.workers.dev` |
| `classer-production` | `classer-production` | `https://classer.sabervanaki.ir` |

Set environment variables `CLASSER_D1_ID`, `CLASSER_ORIGIN`, and `CLOUDFLARE_ACCOUNT_ID` independently in GitHub. Set the deployment credential as the environment secret `CLOUDFLARE_API_TOKEN`. Restrict the production GitHub environment to `main` and enable reviewer approval where supported. Set `CLASSER_OWNER_ID` for production to the ID of a verified, active Classer administrator with a local login. Keep runtime credentials such as recovery mail settings in Worker secrets.

## Before the first production release

1. Provision staging D1 and a private R2 bucket. On an empty D1, apply the SQL files in `drizzle/` in order. Confirm login, owner permissions, teacher and student workflows, and uploading and downloading files with synthetic records. Run the staging workflow and confirm that the Pages demo and the production hostname still serve their respective releases.
2. Secure a supported, complete export of the Sites production D1 database and all R2 objects. Validate an isolated restore using table counts, referential checks, file keys and metadata, and existing local account login. Avoid copying production data into the public staging Worker. Retain the snapshot privately.
3. Verify access for the production owner using an active local admin account and `CLASSER_OWNER_ID`. Link Sites-only teachers to local credentials while preserving their owner IDs and class associations. Confirm the actual owner signs in and that normal administrator privileges remain limited. Keep the original data and a route rollback available.
4. Pause writes on the old service for the final snapshot. Restore into the new production D1 and R2 and check counts and objects again. Do not reapply historical migrations over a complete restored database. Configure the new Worker secrets. Record the old DNS target and verify custom domain requirements.
5. Run `Deploy Classer Worker` on `main` with `production` after approval. This is the step that assigns the production custom domain. Verify TLS, public routes, accounts, uploads, downloads, and recovery before reopening writes. If verification fails, restore the old DNS target and keep the two copies from accepting writes concurrently until they are reconciled.
