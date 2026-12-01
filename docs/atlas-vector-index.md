# MongoDB Atlas Vector Search setup

1. Open **Atlas** → your cluster → **Search** → **Create Search Index**.
2. Choose **JSON Editor**, database `apparel_kms`, collection `taxonomy_nodes`.
3. Use this index definition (name must be `vector_index`):

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "source"
    },
    {
      "type": "filter",
      "path": "gender"
    }
  ]
}
```

4. After the index is **Active**, run locally (with `.env.local`):

```bash
npm run seed:taxonomy
npm run seed:dataset
```