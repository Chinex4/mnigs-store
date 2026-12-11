import { MongoClient, type Db } from "mongodb";

// Reuse one client across hot reloads (dev) and warm serverless invocations (Vercel).
const globalForMongo = globalThis as unknown as {
  _mongoClientPromise?: Promise<MongoClient>;
  _indexesReady?: Promise<void>;
};

function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add it to .env.local (locally) or the Vercel project settings.");
  }
  if (!globalForMongo._mongoClientPromise) {
    globalForMongo._mongoClientPromise = new MongoClient(uri, {
      maxPoolSize: 10,
      appName: "mnigs-store",
    }).connect();
    // Don't cache a failed connection: let the next request try again.
    globalForMongo._mongoClientPromise.catch(() => {
      globalForMongo._mongoClientPromise = undefined;
    });
  }
  return globalForMongo._mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  const db = client.db(process.env.MONGODB_DB || "mnigs_store");
  if (!globalForMongo._indexesReady) {
    globalForMongo._indexesReady = Promise.all([
      db.collection("items").createIndex({ name: 1 }),
      db.collection("items").createIndex({ category: 1 }),
      db.collection("items").createIndex({ code: 1 }, { unique: true }),
      db.collection("items").createIndex({ clientId: 1 }, { unique: true, sparse: true }),
      db.collection("activity").createIndex({ at: -1 }),
      db.collection("activity").createIndex({ itemId: 1, at: -1 }),
    ]).then(
      () => undefined,
      (e) => {
        globalForMongo._indexesReady = undefined;
        throw e;
      },
    );
  }
  await globalForMongo._indexesReady;
  return db;
}
