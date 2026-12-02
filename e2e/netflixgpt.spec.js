import { test, expect } from "@playwright/test";

/**
 * Deterministic mock TMDB & AI fixtures for isolated browser E2E testing.
 * External services (TMDB, Gemini backend /api/ai/search, Firebase Auth REST)
 * are intercepted via page.route so E2E tests run deterministically without
 * production credentials or mutating production databases.
 */
const MOCK_MOVIES = {
  now_playing: [
    {
      id: 157336,
      title: "Interstellar",
      original_title: "Interstellar",
      overview:
        "The adventures of a group of explorers who make use of a newly discovered wormhole to surpass the limitations on human space travel.",
      poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
      backdrop_path: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
      release_date: "2014-11-05",
      vote_average: 8.6,
      genre_ids: [878, 18],
    },
    {
      id: 27205,
      title: "Inception",
      original_title: "Inception",
      overview:
        "Cobb, a skilled thief who commits corporate espionage by infiltrating the subconscious of his targets, is offered a chance to regain his old life.",
      poster_path: "/edv5CZvWj09upOsy2Y6IwDhK8bt.jpg",
      backdrop_path: "/s3TBrRGB1iav7gFOCNx3H31MoES.jpg",
      release_date: "2010-07-15",
      vote_average: 8.4,
      genre_ids: [28, 878],
    },
  ],
  popular: [
    {
      id: 329865,
      title: "Arrival",
      original_title: "Arrival",
      overview:
        "Taking place after alien crafts land around the globe, an expert linguist is recruited by the military to determine whether they come in peace or are a threat.",
      poster_path: "/x2FJsf1ElAgr63Y3PNPtJrcmpoe.jpg",
      backdrop_path: "/yIZ1xendyqKvY3FGeeUYUd5X9Mm.jpg",
      release_date: "2016-11-10",
      vote_average: 7.6,
      genre_ids: [18, 878, 9648],
    },
  ],
  top_rated: [
    {
      id: 155,
      title: "The Dark Knight",
      original_title: "The Dark Knight",
      overview:
        "Batman raises the stakes in his war on crime with the help of Lt. Jim Gordon and District Attorney Harvey Dent.",
      poster_path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
      backdrop_path: "/dqK9Hag1054tghRQSqLSfrkvQnA.jpg",
      release_date: "2008-07-16",
      vote_average: 8.5,
      genre_ids: [28, 80, 18],
    },
  ],
  upcoming: [
    {
      id: 438631,
      title: "Dune",
      original_title: "Dune",
      overview:
        "Paul Atreides, a brilliant and gifted young man born into a great destiny beyond his understanding, must travel to the most dangerous planet.",
      poster_path: "/d5NXSklXo0qyIYkgV94XAgMIckC.jpg",
      backdrop_path: "/jYEW5xZkZk2WTrdbMGAPFuBqbDc.jpg",
      release_date: "2021-09-15",
      vote_average: 7.8,
      genre_ids: [878, 12],
    },
  ],
};

function makeFakeJwt(uid, email) {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString(
    "base64url"
  );
  const payload = Buffer.from(
    JSON.stringify({
      user_id: uid,
      sub: uid,
      email,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

async function setupBrowserMocks(page) {
  const accounts = {
    "alice@netflixgpt.test": {
      uid: "e2e-user-alice",
      email: "alice@netflixgpt.test",
      displayName: "Alice E2E",
    },
    "bob@netflixgpt.test": {
      uid: "e2e-user-bob",
      email: "bob@netflixgpt.test",
      displayName: "Bob E2E",
    },
  };

  let activeAccount = accounts["alice@netflixgpt.test"];

  // Clean up any IndexedDB Firebase state before each test
  await page.addInitScript(() => {
    window.__E2E_MODE__ = true;
  });

  // 1. Mock Firebase Auth REST endpoints (identitytoolkit + securetoken)
  await page.route("**/identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();
    const postData = route.request().postDataJSON?.() || {};

    if (url.includes("accounts:signUp")) {
      const email = postData.email || "newuser@netflixgpt.test";
      const uid = `e2e-reg-${Date.now()}`;
      activeAccount = { uid, email, displayName: "New Explorer" };
      accounts[email] = activeAccount;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#SignupNewUserResponse",
          idToken: makeFakeJwt(uid, email),
          email,
          refreshToken: `refresh-${uid}`,
          expiresIn: "3600",
          localId: uid,
        }),
      });
    }

    if (url.includes("accounts:signInWithPassword")) {
      const email = postData.email || "alice@netflixgpt.test";
      activeAccount = accounts[email] || {
        uid: "e2e-user-fallback",
        email,
        displayName: "Explorer",
      };
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#VerifyPasswordResponse",
          localId: activeAccount.uid,
          email: activeAccount.email,
          displayName: activeAccount.displayName,
          idToken: makeFakeJwt(activeAccount.uid, activeAccount.email),
          registered: true,
          refreshToken: `refresh-${activeAccount.uid}`,
          expiresIn: "3600",
        }),
      });
    }

    if (url.includes("accounts:update")) {
      if (postData.displayName) {
        activeAccount.displayName = postData.displayName;
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          localId: activeAccount.uid,
          email: activeAccount.email,
          displayName: activeAccount.displayName,
          photoUrl: postData.photoUrl || "",
          providerUserInfo: [],
        }),
      });
    }

    if (url.includes("accounts:lookup")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "identitytoolkit#GetAccountInfoResponse",
          users: [
            {
              localId: activeAccount.uid,
              email: activeAccount.email,
              displayName: activeAccount.displayName,
              createdAt: String(Date.now() - 86_400_000),
              lastLoginAt: String(Date.now()),
            },
          ],
        }),
      });
    }

    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.route("**/securetoken.googleapis.com/**", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: makeFakeJwt(activeAccount.uid, activeAccount.email),
        expires_in: "3600",
        token_type: "Bearer",
        refresh_token: `refresh-${activeAccount.uid}`,
        id_token: makeFakeJwt(activeAccount.uid, activeAccount.email),
        user_id: activeAccount.uid,
        project_id: "netflix-gpt-53bb2",
      }),
    });
  });

  // 2. Mock external TMDB API requests
  await page.route("**/api.themoviedb.org/3/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/movie/now_playing")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ results: MOCK_MOVIES.now_playing }),
      });
    }
    if (url.includes("/movie/popular")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ results: MOCK_MOVIES.popular }),
      });
    }
    if (url.includes("/movie/top_rated")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ results: MOCK_MOVIES.top_rated }),
      });
    }
    if (url.includes("/movie/upcoming")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ results: MOCK_MOVIES.upcoming }),
      });
    }
    if (url.includes("/videos")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          results: [{ key: "zSWdZVtXT7E", type: "Trailer", site: "YouTube" }],
        }),
      });
    }
    if (url.includes("/credits")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          cast: [{ name: "Matthew McConaughey" }, { name: "Anne Hathaway" }],
          crew: [{ name: "Christopher Nolan", job: "Director" }],
        }),
      });
    }
    if (url.includes("/similar")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ results: MOCK_MOVIES.popular }),
      });
    }
    if (url.includes("/movie/157336") || url.includes("/movie/27205")) {
      const target = url.includes("/27205")
        ? MOCK_MOVIES.now_playing[1]
        : MOCK_MOVIES.now_playing[0];
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ...target,
          runtime: 169,
          tagline: "Mankind was born on Earth. It was never meant to die here.",
          genres: [
            { id: 878, name: "Science Fiction" },
            { id: 18, name: "Drama" },
          ],
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ results: [] }),
    });
  });

  // 3. Mock TMDB images and Netflix CDN background images with tiny 1x1 PNG so tests work offline
  const tinyPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64"
  );
  await page.route("**/image.tmdb.org/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: tinyPng })
  );
  await page.route("**/*.nflxext.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: tinyPng })
  );
  await page.route("**/*.nflxso.net/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: tinyPng })
  );

  // 4. Mock /api/ai/search backend endpoint
  await page.route("**/api/ai/search", async (route) => {
    const body = route.request().postDataJSON?.() || {};
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        query: body.query || "Curated",
        refinement: body.refinement || "",
        personalized: Boolean(body.userContext),
        movienames: ["Inception"],
        recommendations: [
          {
            ...MOCK_MOVIES.now_playing[1],
            aiReason:
              "A layered heist through dream architecture with unforgettable twists.",
            matchExplanation:
              "Matches your Mind-Bending Sci-Fi discovery request.",
            moodTags: ["Mind-Bending", "Sci-Fi", "Heist"],
            genre: "Sci-Fi",
            isVerified: true,
          },
        ],
        movieResults: [[MOCK_MOVIES.now_playing[1]]],
      }),
    });
  });

  // 5. Block external Firestore network calls so offline persistentLocalCache resolves locally
  await page.route("**/firestore.googleapis.com/**", (route) =>
    route.abort("internetdisconnected")
  );
}

test.describe("NetflixGPT Browser E2E Flows", () => {
  test.beforeEach(async ({ page }) => {
    await setupBrowserMocks(page);
  });

  test("Registration validation, Sign Up, Browse, Movie Details Modal, and AI Recommendations", async ({
    page,
  }) => {
    await page.goto("/");

    // Switch to Sign Up form
    await page.getByText(/New to Netflix\? Sign up now\./i).click();
    await expect(
      page.getByRole("heading", { name: /^Sign Up$/i })
    ).toBeVisible();

    // Validation catches weak password
    await page.getByPlaceholder("Full Name").fill("Alice E2E");
    await page.getByPlaceholder("Email address").fill("alice@netflixgpt.test");
    await page.getByPlaceholder("Password").fill("weak");
    await page.getByRole("button", { name: /^Sign Up$/i }).click();
    await expect(
      page.getByText(/Password must be 8-20 characters/i)
    ).toBeVisible();

    // Submit valid registration
    await page.getByPlaceholder("Password").fill("StrongPass@123");
    await page.getByRole("button", { name: /^Sign Up$/i }).click();

    // Redirects to /browse and renders movie rails
    await expect(page).toHaveURL(/\/browse/);
    await expect(page.getByText("Now Playing")).toBeVisible();
    await expect(page.getByText("Popular on Netflix")).toBeVisible();

    // Open Movie Details Modal from MovieCard
    await page.getByRole("button", { name: /View details for Inception/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Inception" })).toBeVisible();
    await expect(dialog.getByText(/Christopher Nolan/i)).toBeVisible();

    // Add to My List & Favorite inside modal (works with offline local persistence)
    await dialog.getByRole("button", { name: /Add to My List/i }).click();
    await expect(dialog.getByRole("button", { name: /In My List/i })).toBeVisible();
    await dialog.getByRole("button", { name: /Add to Favorites/i }).click();

    // Close modal via Escape key
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();

    // Navigate to AI Search and run discovery + refinement
    await page.getByRole("button", { name: /AI Search/i }).click();
    await expect(
      page.getByRole("heading", { name: /What vibe are you in the mood for\?/i })
    ).toBeVisible();

    await page
      .getByLabel("Movie discovery prompt")
      .fill("Mind-bending sci-fi thrillers");
    await page.getByRole("button", { name: /^Discover$/i }).click();

    await expect(page.getByRole("heading", { name: "Inception" })).toBeVisible();
    await expect(
      page.getByText(/Matches your Mind-Bending Sci-Fi discovery request/i)
    ).toBeVisible();

    // Refinement control triggers updated search
    await page.getByRole("button", { name: /More Plot Twists/i }).click();
    await expect(page.getByText(/Refined for:/i)).toBeVisible();
  });

  test("My List, Profile Preferences, Viewing History, Logout & Account-Switch Isolation (Alice -> Bob)", async ({
    page,
  }) => {
    await page.goto("/");

    // 1. Sign in as Alice
    await page.getByPlaceholder("Email address").fill("alice@netflixgpt.test");
    await page.getByPlaceholder("Password").fill("StrongPass@123");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page).toHaveURL(/\/browse/);

    // Open Interstellar modal -> records viewing history & adds to My List
    await page
      .getByRole("button", { name: /View details for Interstellar/i })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /Add to My List/i }).click();
    await expect(dialog.getByRole("button", { name: /In My List/i })).toBeVisible();
    await page.keyboard.press("Escape");

    // Visit My List -> verify Interstellar is present & filterable
    await page.getByRole("link", { name: /My List/i }).click();
    await expect(page).toHaveURL(/\/my-list/);
    await expect(
      page.getByRole("button", { name: /Open details for Interstellar/i })
    ).toBeVisible();

    // Visit Profile -> verify viewing history and preferences UI
    await page.getByRole("link", { name: /User Profile/i }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText("alice@netflixgpt.test")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Open Interstellar/i })
    ).toBeVisible();

    // Toggle a preference genre in Profile
    const sciFiPrefBtn = page.getByRole("button", { name: /^Sci-Fi$/i });
    await sciFiPrefBtn.click();
    await expect(sciFiPrefBtn).toHaveAttribute("aria-pressed", "true");

    // 2. Sign out Alice -> verify redirect to Login
    await page.getByRole("button", { name: /Sign Out/i }).first().click();
    await expect(page).toHaveURL(/\/$/);

    // 3. Sign in as Bob without browser reload -> verify complete isolation
    await page.getByPlaceholder("Email address").fill("bob@netflixgpt.test");
    await page.getByPlaceholder("Password").fill("StrongPass@123");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page).toHaveURL(/\/browse/);

    // Bob's My List must NOT contain Alice's Interstellar
    await page.getByRole("link", { name: /My List/i }).click();
    await expect(page).toHaveURL(/\/my-list/);
    await expect(page.getByText(/Your List is Empty/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Open details for Interstellar/i })
    ).not.toBeVisible();

    // Bob's Profile must show Bob's email and empty viewing history
    await page.getByRole("link", { name: /User Profile/i }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText("bob@netflixgpt.test")).toBeVisible();
    await expect(page.getByText(/No recent watch history yet/i)).toBeVisible();
  });
});
