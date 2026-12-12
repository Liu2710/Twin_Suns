# Push to GitHub

From zero to a live URL. Run everything from the repository folder
(`twinsuns/`).

## 0. Before you start

- `git` installed (`git --version`)
- a GitHub account
- Node.js 18+ (only for the local server and the CI check)

## 1. Create the empty repository on GitHub

GitHub → **New repository**

- Name: `twin-suns`
- Visibility: **Public** (the course requires the source to be available)
- **Do not** add a README, .gitignore or license — an empty repo avoids a merge
  conflict on the first push.

## 2. Set your identity (once per machine)

```bash
git config --global user.name  "Your Name"
git config --global user.email "you@example.com"
```

## 3. Initialise and commit

```bash
cd twinsuns
git init
git add .
git status          # check: no node_modules, no screenshots of your desktop
git commit -m "Initial skeleton: physics core, scene stubs, UI, docs"
git branch -M main
```

## 4. Connect and push

```bash
git remote add origin https://github.com/<your-account>/twin-suns.git
git push -u origin main
```

If GitHub asks for a password, it wants a **personal access token**, not your
account password: Settings → Developer settings → Personal access tokens →
Fine-grained token → repository access: this repo → Contents: Read and write.

## 5. Turn on Pages

Repository → **Settings** → **Pages**

- **Source: GitHub Actions** ← this is the one that matches
  `.github/workflows/deploy.yml`
- Do not pick "Deploy from a branch".

The workflow runs on every push to `main`:

1. `node --check` on every module
2. `node src/core/test.mjs` (physics regression)
3. upload the folder
4. deploy

First run takes about a minute. Check the **Actions** tab; a red X means the
build failed and the live site is still the previous version.

Your URL: `https://<your-account>.github.io/twin-suns/`

## 6. Everyday loop

```bash
git pull                 # before you start
git checkout -b render-1/scene-shell
# ... work ...
git add -A
git commit -m "scene: camera, lights, starfield"
git push -u origin render-1/scene-shell
```

Then open a **pull request**. Someone else reviews, the CI runs, merge to `main`,
Pages redeploys.

## 7. If something goes wrong

| symptom | cause | fix |
|---|---|---|
| `Updates were rejected` | repo was created with a README | `git pull --rebase origin main` then push |
| `Permission denied (publickey)` | SSH key not set up | use the HTTPS URL instead |
| Actions fails at `node --check` | a syntax error | run the same command locally |
| Actions fails at `test.mjs` | physics regression | do not merge until it passes |
| Pages shows 404 | Pages not set to GitHub Actions | Settings → Pages → Source |
| Page loads but is blank | console error (CDN blocked, missing import) | open devtools, read the first red line |

## 8. Before the demo

- **Vendor three.js**: download `three.module.js` and
  `examples/jsm/controls/OrbitControls.js` into `vendor/`, change the import map
  in `index.html` to the local paths, commit.
- Record a fallback video.
- Open the live URL in a private window and check the console is clean.
