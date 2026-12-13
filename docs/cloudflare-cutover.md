# Classer Cloudflare release

The public Pages demo remains available until the standalone Worker demo passes verification. The new demo Worker deploys from `classer-audit-followup`; it has its own D1 database and synthetic records. Production releases use `Deploy Classer Worker` manually from `main`. Supply the full SHA approved on the demo Worker. The workflow verifies a successful deployment of that SHA in `classer-staging` and checks out the exact approved code. It binds production D1 and never copies the demo data. Merging to `main` alone does not launch a production deployment.

| GitHub environment | Cloudflare Worker and D1 name | Origin |
| --- | --- | --- |
| `classer-staging` | `classer-staging` | `https://classer-staging.<account-subdomain>.workers.dev` |
| `classer-production` | `classer-production` | `https://classer.sabervanaki.ir` |

Set environment variables `CLASSER_D1_ID`, `CLASSER_ORIGIN`, and `CLOUDFLARE_ACCOUNT_ID` independently in GitHub. Set the deployment credential as the environment secret `CLOUDFLARE_API_TOKEN`. The release checks the generated Worker bindings against the two designated database UUIDs before deployment. The staging credential needs only Editor access to the existing `classer-staging` Worker, with no D1 or zone permissions. Configure and test the production GitHub environment before publishing the workflow to the demo branch. Restrict the production GitHub environment to `main` and enable reviewer approval where supported. Set `CLASSER_OWNER_ID` for production to the ID of a verified, active Classer administrator with a local login. Keep runtime credentials such as recovery mail settings in Worker secrets.

## Before the first production release

1. Provision staging D1. The Worker provisions its own SQLite-backed Durable Object for private files, which is separate from the production file namespace and does not use R2. Verify the 50 MiB file path and existing password login in the actual Cloudflare Free runtime before cutting over. On an empty D1, apply the SQL files in `drizzle/` in order. Confirm login, owner permissions, teacher and student workflows, and uploading and downloading files with synthetic records. Run the staging workflow and confirm that the Pages demo and the production hostname still serve their respective releases.
2. Secure a supported, complete export of the Sites production D1 database and all R2 objects. Validate an isolated restore using table counts, referential checks, file keys and metadata, and existing local account login. Avoid copying production data into the public staging Worker. Retain the snapshot privately.
3. Verify access for the production owner using an active local admin account and `CLASSER_OWNER_ID`. Link Sites-only teachers to local credentials while preserving their owner IDs and class associations. Confirm the actual owner signs in and that normal administrator privileges remain limited. Keep the original data and a route rollback available.
4. Pause writes on the old service for the final snapshot. Restore into the new production D1 and private file namespace and check counts and objects again. Do not reapply historical migrations over a complete restored database. Configure the new Worker secrets. Record the old DNS target and verify custom domain requirements.
5. Run `Deploy Classer Worker` on `main` with `production` and the approved demo commit SHA after approval. This is the step that assigns the production custom domain. Verify TLS, public routes, accounts, uploads, downloads, and recovery before reopening writes. If verification fails, restore the old DNS target and keep the two copies from accepting writes concurrently until they are reconciled.

## Google Meet links

Apply `drizzle/0020_online_class_links.sql` and `drizzle/0021_student_meet_links.sql` in order to `classer-staging` before deploying the online-class build. Apply the same migrations to `classer-production` only during an approved production release. The Pages demo stores its links in the current browser and is suitable for testing the two role views on one device. Use the Worker demo and separate synthetic teacher and learner accounts to verify the shared link and call on two devices. The teacher controls meeting admission in Google Meet.
