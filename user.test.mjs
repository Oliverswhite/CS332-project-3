// "use strict";

// import fs from "fs";
// import { ObjectId } from "mongodb";
// import supertest from "supertest";

// import app, { server } from "./app.mjs";
// import { closeDb, getDb } from "./models/db.mjs";
// import { findByUserId, formatUser } from "./models/users.mjs";

// const seededUsers = ["kevinaangstadt", "ed", "choongsool", "ltorrey"];
// const testUsername = `testuser_${Date.now()}`;

// beforeAll(async () => {
//     // Wait for app.mjs initDb() and server startup
//     await new Promise((resolve) => setTimeout(resolve, 5000));
// });

// afterAll(async () => {
//     await getDb().collection("users").deleteMany({ username: testUsername });
//     if (server) {
//         await new Promise((resolve) => server.close(resolve));
//     }
//     await closeDb();
// });

// describe("User model helpers", () => {
//     test("formatUser returns null for falsy input", () => {
//         expect(formatUser(null)).toBeNull();
//     });

//     test("findByUserId safely returns null for invalid IDs and accepts ObjectId instances", async () => {
//         expect(await findByUserId("not-an-object-id")).toBeNull();

//         const kevin = await findByUserId(new ObjectId("6113f86397c33ea86297ce48"));
//         expect(kevin).not.toBeNull();
//         expect(kevin.username).toBe("kevinaangstadt");
//     });
// });

// describe("User API", () => {
//     const agent = supertest.agent(app);
//     let createdUserId;

//     afterAll(async () => {
//         await agent.get("/api/logout");
//     });

//     describe("unauthenticated guards", () => {
//         test("protected user endpoints return 400 when logged out", async () => {
//             const getRes = await agent.get("/api/user/get.json");
//             expect(getRes.statusCode).toBe(400);

//             const nameRes = await agent.put("/api/user/display-name.json").send({ display_name: "Test" });
//             expect(nameRes.statusCode).toBe(400);

//             const descRes = await agent.put("/api/user/description.json").send({ description: "Bio" });
//             expect(descRes.statusCode).toBe(400);
//         });
//     });

//     describe("POST /api/user/create.json", () => {
//         test("rejects invalid or missing username/password", async () => {
//             const missingPass = await agent.post("/api/user/create.json").send({ username: "validname" });
//             expect(missingPass.statusCode).toBe(400);

//             const blankUser = await agent.post("/api/user/create.json").send({ username: "   ", password: "pw" });
//             expect(blankUser.statusCode).toBe(400);

//             const spacedUser = await agent.post("/api/user/create.json").send({ username: "bad name", password: "pw" });
//             expect(spacedUser.statusCode).toBe(400);
//         });

//         test("creates a new user without logging in and hashes password with argon2", async () => {
//             const res = await agent.post("/api/user/create.json").send({
//                 username: testUsername,
//                 password: "test-password"
//             });

//             expect(res.statusCode).toBe(200);
//             expect(res.body).toMatchObject({
//                 name: testUsername,
//                 screen_name: `@${testUsername}`,
//                 description: null,
//                 followers_count: 0,
//                 friends_count: 0,
//                 favorites_count: 0,
//                 statuses_count: 0,
//                 profile_image_url: "",
//                 friends: []
//             });
//             expect(typeof res.body.id_str).toBe("string");
//             expect(typeof res.body.created).toBe("string");
//             expect(res.body.password).toBeUndefined();
//             expect(res.body._id).toBeUndefined();
//             expect(res.body.username).toBeUndefined();

//             createdUserId = res.body.id_str;

//             // Verify password is stored hashed (not plaintext)
//             const stored = await findByUserId(createdUserId);
//             expect(stored.password).not.toBe("test-password");
//             expect(stored.password.startsWith("$argon2")).toBe(true);

//             // Verify create.json did not create an authenticated session
//             const stillLoggedOut = await agent.get("/api/user/get.json");
//             expect(stillLoggedOut.statusCode).toBe(400);
//         });

//         test("rejects duplicate usernames", async () => {
//             const dup = await agent.post("/api/user/create.json").send({
//                 username: testUsername,
//                 password: "another-password"
//             });
//             expect(dup.statusCode).toBe(409);
//         });
//     });

//     describe("authenticated user endpoints", () => {
//         beforeAll(async () => {
//             const res = await agent.post("/api/login").send({
//                 username: testUsername,
//                 password: "test-password"
//             });
//             expect(res.statusCode).toBe(200);
//         });

//         test("GET /api/user/get.json matches oracle for all seeded users", async () => {
//             for (const username of seededUsers) {
//                 const oracle = JSON.parse(fs.readFileSync(`./test_data/api/user/get/${username}.json`, "utf8"));

//                 const res = await agent.get("/api/user/get.json").query({ screen_name: username });
//                 expect(res.statusCode).toBe(200);
//                 expect(res.body).toStrictEqual(oracle);

//                 // Also accept leading @ in screen_name and lookup by user_id
//                 const withAt = await agent.get("/api/user/get.json").query({ screen_name: `@${username}` });
//                 expect(withAt.statusCode).toBe(200);
//                 expect(withAt.body).toStrictEqual(oracle);

//                 const byId = await agent.get("/api/user/get.json").query({ user_id: oracle.id_str });
//                 expect(byId.statusCode).toBe(200);
//                 expect(byId.body).toStrictEqual(oracle);
//             }
//         });

//         test("GET /api/user/get.json validates params and returns 404 when missing", async () => {
//             const selfRes = await agent.get("/api/user/get.json");
//             expect(selfRes.statusCode).toBe(200);
//             expect(selfRes.body.id_str).toBe(createdUserId);

//             const badId = await agent.get("/api/user/get.json").query({ user_id: "bad-id" });
//             expect(badId.statusCode).toBe(400);

//             const emptyScreen = await agent.get("/api/user/get.json").query({ screen_name: "" });
//             expect(emptyScreen.statusCode).toBe(400);

//             const missingUser = await agent.get("/api/user/get.json").query({ screen_name: "nonexistent_user_xyz" });
//             expect(missingUser.statusCode).toBe(404);
//         });

//         test("PUT /api/user/display-name.json updates display name and validates input", async () => {
//             const badRes = await agent.put("/api/user/display-name.json").send({ display_name: "   " });
//             expect(badRes.statusCode).toBe(400);

//             const res = await agent.put("/api/user/display-name.json").send({ display_name: "Test Display Name" });
//             expect(res.statusCode).toBe(200);
//             expect(res.body.name).toBe("Test Display Name");
//             expect(res.body.id_str).toBe(createdUserId);

//             const check = await agent.get("/api/user/get.json");
//             expect(check.body.name).toBe("Test Display Name");
//         });

//         test("PUT /api/user/description.json updates and clears description", async () => {
//             const missing = await agent.put("/api/user/description.json").send({});
//             expect(missing.statusCode).toBe(400);

//             const badType = await agent.put("/api/user/description.json").send({ description: { $gt: "" } });
//             expect(badType.statusCode).toBe(400);

//             const res = await agent.put("/api/user/description.json").send({ description: "Hello SlugFest!" });
//             expect(res.statusCode).toBe(200);
//             expect(res.body.description).toBe("Hello SlugFest!");

//             const clearEmpty = await agent.put("/api/user/description.json").send({ description: "" });
//             expect(clearEmpty.statusCode).toBe(200);
//             expect(clearEmpty.body.description).toBe("");

//             const clearNull = await agent.put("/api/user/description.json").send({ description: null });
//             expect(clearNull.statusCode).toBe(200);
//             expect(clearNull.body.description).toBeNull();
//         });
//     });
// });
