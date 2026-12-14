# Faceswap demo backend

A small FastAPI server that implements the endpoint the web demo (`web/`) calls, and runs
Faceswap's `extract` and `convert` steps on a GPU machine. It is not deployed to Vercel;
run it on a GPU VM or GPU container host and point the web demo at it.

## Endpoints

| Method | Path      | Description                                              |
| ------ | --------- | -------------------------------------------------------- |
| POST   | `/swap`   | `multipart/form-data` with `source`, `target`, `model`. Returns `image/png`. |
| GET    | `/health` | Engine, installed models, and whether a job is running.  |

Errors are JSON: `{"error": "..."}` with status 400 (bad input), 401 (bad token),
422 (no face found), 429 (busy), 503 (model not installed), or 504 (timed out).

## Engines

- `faceswap` (default): writes the target image to a temp folder, runs
  `faceswap.py extract`, then `faceswap.py convert -m $FACESWAP_MODELS_DIR/<model>`, and returns
  the converted frame. Faceswap models are trained on one specific pair of identities, so the
  face that gets inserted is the one the installed model was trained on. The uploaded `source`
  image is validated but does not change the identity.
- `test`: returns the target image with a "TEST ENGINE" banner. No GPU or model needed. Use it
  to check the wiring between the web demo and this server.

## Setup on a GPU machine

```bash
git clone https://github.com/teefisher2k20/faceswap && cd faceswap
python setup.py                      # installs Faceswap's GPU requirements
pip install -r backend/requirements.txt

# Train a model with Faceswap (see USAGE.md), then copy it into a folder named after the model id:
#   models/original/   models/villain/   models/phaze_a/   models/dfl_sae/   models/lightweight/

export FACESWAP_BACKEND_TOKEN="$(openssl rand -hex 32)"
uvicorn backend.server:app --host 0.0.0.0 --port 8000
```

Put it behind HTTPS (a reverse proxy, or your host's TLS endpoint). The web demo only accepts
`https://` backend URLs, except `http://localhost` for local development.

## Connect the web demo

In the Vercel project, set:

- `FACESWAP_BACKEND_URL` to the server's HTTPS origin, for example `https://gpu.example.com`
- `FACESWAP_BACKEND_TOKEN` to the same token the server uses

Redeploy and the status badge changes from mock mode to connected.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `FACESWAP_BACKEND_TOKEN` | required | Bearer token callers must send. |
| `FACESWAP_ALLOW_UNAUTHENTICATED` | unset | Set to `1` to run without a token. Local testing only. |
| `FACESWAP_ENGINE` | `faceswap` | `faceswap` or `test`. |
| `FACESWAP_MODELS_DIR` | `./models` | Folder containing one trained model folder per model id. |
| `FACESWAP_PYTHON` | current interpreter | Python used to run `faceswap.py`. |
| `FACESWAP_JOB_TIMEOUT` | `50` | Seconds per swap. Keep below the web demo's 55 second proxy timeout. |
| `FACESWAP_MAX_QUEUE` | `2` | Running plus waiting jobs before returning 429. |

Each request starts Faceswap in a new process, so the first part of every job is model
loading. On slower GPUs that can approach the timeout; a production service would keep the
model loaded between requests.

## Try it locally without a GPU

```bash
pip install -r backend/requirements.txt
FACESWAP_ENGINE=test FACESWAP_ALLOW_UNAUTHENTICATED=1 uvicorn backend.server:app --port 8000
# In web/.env.local: FACESWAP_BACKEND_URL=http://localhost:8000
```
