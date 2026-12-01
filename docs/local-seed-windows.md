# Seed KMS data on Windows (local)

## 1. Create `.env.local` in repo root

Path must be:

```text
D:\KMSaa\.env.local
```

Same level as `package.json` — **not** under `src\`.

Example (replace with your values):

```env
MONGODB_URI=mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=test
GOOGLE_GENERATIVE_AI_API_KEY=AIzaSy...
```

**Gemini key:** Create at [Google AI Studio](https://aistudio.google.com/apikey). Keys usually start with `AIzaSy`. If seed fails on auth, the key may be from the wrong Google product.

## 2. Pull latest `main` and install

```powershell
cd D:\KMSaa
git pull
npm install
```

## 3. Run seeds

```powershell
npm run seed:taxonomy
npm run seed:dataset
```

## 4. Check Atlas

Data Explorer → database **`test`** (or your `MONGODB_DB_NAME`) → collection **`taxonomy_nodes`**.

Vector index is only required for **classify**, not for seeing documents after seed.