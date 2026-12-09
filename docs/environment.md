# CatalogLift: environment

## Toolchains
Installed by `.devcontainer/devcontainer.json` and `.devcontainer/post-create.sh`: python, node. Python 3.11 is always present because `./verify` and the guard need it.

## Start
1. Open the repository in a GitHub Codespace (Code, Codespaces, Create) or any devcontainer host. The free monthly Codespaces quota covers a 2-core machine.
2. The post-create step installs the toolchains, creates `.venv`, installs pinned dependencies once manifests exist, and copies `.env.example` to `.env`.
3. Run `./verify --fast`.

Local development on the laptop is optional; CI and the devcontainer are the reference environments.

## Variables
Every deploy-varying setting comes from these variables. Real values go in the git-ignored `.env` or in Codespaces/GitHub secrets, never in the repository. The application validates them at startup into one typed configuration object.

| Name | Status | Example | Purpose |
|---|---|---|---|
| `APP_ENV` | required | `development` | Select the execution environment. |
| `LOG_LEVEL` | required | `info` | Control retrieval and shopping-workflow diagnostics. |
| `RANDOM_SEED` | required | `1234` | Reproduce cold-start splits and benchmark samples. |
| `DATABASE_URL` | optional | `postgresql://postgres:postgres@localhost:5432/cataloglift` | Connect PostgreSQL when the optional PostgreSQL/pgvector storage path is selected. |
| `MODEL_ENDPOINT` | optional | (unset) | Connect permitted real-model shopping or ranking experiments. |
| `MODEL_API_KEY` | optional | (unset) | Authenticate the selected model service when needed. |
