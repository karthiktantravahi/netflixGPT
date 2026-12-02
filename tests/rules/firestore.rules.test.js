import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

const PROJECT_ID = "netflix-gpt-rules-test";
const [EMULATOR_HOST, EMULATOR_PORT_STR] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080"
).split(":");
const EMULATOR_PORT = Number(EMULATOR_PORT_STR) || 8080;

function isEmulatorReachable(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(600);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

const emulatorAvailable = await isEmulatorReachable(EMULATOR_HOST, EMULATOR_PORT);

if (!emulatorAvailable) {
  console.warn(
    `[RULES-TEST] Firestore Emulator not reachable at ${EMULATOR_HOST}:${EMULATOR_PORT}. ` +
      "Skipping real Firestore Emulator rules tests (requires Firebase CLI + Java 11+)."
  );
}

describe.skipIf(!emulatorAvailable)(
  "Firestore Security Rules (Real Emulator Integration)",
  () => {
    let testEnv;

    beforeAll(async () => {
      const rules = fs.readFileSync(
        path.resolve(process.cwd(), "firestore.rules"),
        "utf8"
      );
      testEnv = await initializeTestEnvironment({
        projectId: PROJECT_ID,
        firestore: {
          host: EMULATOR_HOST,
          port: EMULATOR_PORT,
          rules,
        },
      });
    });

    afterAll(async () => {
      if (testEnv) await testEnv.cleanup();
    });

    beforeEach(async () => {
      await testEnv.clearFirestore();
    });

    it("denies all unauthenticated reads and writes", async () => {
      const guestDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(guestDb, "users", "user-A")));
      await assertFails(
        setDoc(doc(guestDb, "users", "user-A"), {
          uid: "user-A",
          displayName: "Guest",
        })
      );
      await assertFails(getDoc(doc(guestDb, "publicMovies", "123")));
    });

    it("enforces strict User A vs User B isolation across profile and subcollections", async () => {
      const userADb = testEnv.authenticatedContext("user-A").firestore();
      const userBDb = testEnv.authenticatedContext("user-B").firestore();

      await assertSucceeds(
        setDoc(doc(userADb, "users", "user-A"), {
          uid: "user-A",
          displayName: "Alice",
          email: "alice@test.com",
          photoURL: "",
          createdAt: serverTimestamp(),
          preferences: { lang: "en", adultContent: false },
        })
      );

      await assertSucceeds(
        setDoc(doc(userADb, "users", "user-A", "watchlist", "157336"), {
          id: 157336,
          title: "Interstellar",
          poster_path: "/poster.jpg",
          vote_average: 8.6,
          addedAt: serverTimestamp(),
        })
      );

      // User B cannot read or write User A's profile or watchlist
      await assertFails(getDoc(doc(userBDb, "users", "user-A")));
      await assertFails(
        getDoc(doc(userBDb, "users", "user-A", "watchlist", "157336"))
      );
      await assertFails(
        deleteDoc(doc(userBDb, "users", "user-A", "watchlist", "157336"))
      );
    });

    it("rejects unauthorized field injection, uid tampering, and createdAt modification", async () => {
      const userADb = testEnv.authenticatedContext("user-A").firestore();

      // Reject unknown admin field
      await assertFails(
        setDoc(doc(userADb, "users", "user-A"), {
          uid: "user-A",
          isAdmin: true,
        })
      );

      // Create valid doc
      await assertSucceeds(
        setDoc(doc(userADb, "users", "user-A"), {
          uid: "user-A",
          displayName: "Alice",
          createdAt: serverTimestamp(),
          preferences: { lang: "en", adultContent: false },
        })
      );

      // Reject uid tampering on update
      await assertFails(
        updateDoc(doc(userADb, "users", "user-A"), {
          uid: "user-B",
        })
      );

      // Reject mismatched movieId in watchlist
      await assertFails(
        setDoc(doc(userADb, "users", "user-A", "watchlist", "999"), {
          id: 123,
          title: "Mismatch",
          addedAt: serverTimestamp(),
        })
      );
    });

    it("prevents authenticated owner from modifying immutable createdAt field", async () => {
      const userADb = testEnv.authenticatedContext("user-A").firestore();
      const userDocRef = doc(userADb, "users", "user-A");

      await assertSucceeds(
        setDoc(userDocRef, {
          uid: "user-A",
          displayName: "Alice",
          createdAt: serverTimestamp(),
          preferences: { lang: "en", adultContent: false },
        })
      );

      // Legitimate profile update without touching createdAt succeeds
      await assertSucceeds(
        updateDoc(userDocRef, {
          displayName: "Alice Updated",
        })
      );

      // Attempting to backdate or alter createdAt must fail even for the owner
      await assertFails(
        updateDoc(userDocRef, {
          createdAt: Timestamp.fromMillis(1577836800000),
        })
      );
    });

    it("preserves backward compatibility for legacy Phase 2/3 documents", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const adminDb = ctx.firestore();
        await setDoc(doc(adminDb, "users", "legacy-user"), {
          uid: "legacy-user",
          displayName: "Legacy User",
          email: "legacy@test.com",
          preferences: { lang: "en", adultContent: false },
        });
      });

      const legacyDb = testEnv.authenticatedContext("legacy-user").firestore();
      const snap = await assertSucceeds(
        getDoc(doc(legacyDb, "users", "legacy-user"))
      );
      expect(snap.exists()).toBe(true);

      // Updating with Phase 4 preferences succeeds cleanly
      await assertSucceeds(
        setDoc(
          doc(legacyDb, "users", "legacy-user"),
          {
            preferences: {
              lang: "en",
              adultContent: false,
              favoriteGenres: ["Sci-Fi"],
              preferredMoods: ["Mind-Bending"],
              preferredDecade: "2010s",
              preferredRuntime: "all",
              excludeGenres: [],
              usePersonalization: true,
            },
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        )
      );
    });
  }
);
