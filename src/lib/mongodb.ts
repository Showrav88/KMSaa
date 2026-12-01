import { Collection, Db, MongoClient } from "mongodb";
import type { KmsNodeDocument } from "@/types/taxonomy";

const DB_NAME = "apparel_kms";
const COLLECTION_NAME = "taxonomy_nodes";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

function getUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }
  return uri;
}

function getClientPromise(): Promise<MongoClient> {
  if (process.env.NODE_ENV === "development") {
    if (!global._mongoClientPromise) {
      const client = new MongoClient(getUri());
      global._mongoClientPromise = client.connect();
    }
    return global._mongoClientPromise;
  }
  const client = new MongoClient(getUri());
  return client.connect();
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  return client.db(DB_NAME);
}

export async function getKmsCollection(): Promise<Collection<KmsNodeDocument>> {
  const db = await getDb();
  return db.collection<KmsNodeDocument>(COLLECTION_NAME);
}