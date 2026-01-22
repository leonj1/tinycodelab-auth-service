import { convexTest } from "convex-test";
import { expect, test, describe } from "vitest";
import schema from "../schema";
import { modules } from "./test.setup";
import { api } from "../_generated/api";

describe("Convex Integration Tests", () => {
  describe("Users CRUD", () => {
    test("create and retrieve user", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "12345",
        accessToken: "ghp_token",
        username: "testuser",
        siteAdmin: false,
      });

      expect(userId).toBeDefined();

      const user = await t.query(api.users.getById, { id: userId });
      expect(user).not.toBeNull();
      expect(user?.username).toBe("testuser");
      expect(user?.provider).toBe("github");
    });

    test("upsert creates new user when not exists", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.upsert, {
        provider: "github",
        externalId: "new_user_123",
        accessToken: "ghp_new",
        username: "newuser",
        siteAdmin: false,
      });

      const user = await t.query(api.users.getByExternalId, {
        provider: "github",
        externalId: "new_user_123",
      });

      expect(user).not.toBeNull();
      expect(user?._id).toBe(userId);
    });

    test("upsert updates existing user", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "existing_123",
        accessToken: "old_token",
        username: "oldname",
        siteAdmin: false,
      });

      const updatedId = await t.mutation(api.users.upsert, {
        provider: "github",
        externalId: "existing_123",
        accessToken: "new_token",
        username: "newname",
        siteAdmin: false,
      });

      expect(updatedId).toBe(userId);

      const user = await t.query(api.users.getById, { id: userId });
      expect(user?.username).toBe("newname");
      expect(user?.accessToken).toBe("new_token");
    });

    test("delete user cascades to related records", async () => {
      const t = convexTest(schema, modules);

      // Create user
      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "cascade_test",
        accessToken: "token",
        username: "cascadeuser",
        siteAdmin: false,
      });

      // Create related records
      await t.mutation(api.accounts.create, {
        userId,
        provider: "github",
        externalUserId: "gh_123",
        accessToken: "acc_token",
        username: "accuser",
      });

      await t.mutation(api.keys.create, {
        userId,
        provider: "anthropic",
        value: "sk-ant-xxx",
      });

      await t.mutation(api.claudeSubscriptions.create, {
        userId,
        accessToken: "claude_token",
        authType: "subscription",
        tokenType: "oauth",
      });

      // Delete user
      await t.mutation(api.users.remove, { id: userId });

      // Verify cascade
      const user = await t.query(api.users.getById, { id: userId });
      expect(user).toBeNull();

      const userAccounts = await t.query(api.accounts.listByUser, { userId });
      expect(userAccounts).toHaveLength(0);

      const userKeys = await t.query(api.keys.listByUser, { userId });
      expect(userKeys).toHaveLength(0);

      const subscription = await t.query(api.claudeSubscriptions.getByUser, { userId });
      expect(subscription).toBeNull();
    });
  });

  describe("Accounts CRUD", () => {
    test("create and retrieve account", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "acc_test_user",
        accessToken: "token",
        username: "accowner",
        siteAdmin: false,
      });

      const accountId = await t.mutation(api.accounts.create, {
        userId,
        provider: "github",
        externalUserId: "gh_acc_456",
        accessToken: "acc_token",
        username: "linkedacc",
      });

      const account = await t.query(api.accounts.getById, { id: accountId });
      expect(account).not.toBeNull();
      expect(account?.username).toBe("linkedacc");
      expect(account?.userId).toBe(userId);
    });

    test("find account by provider and external ID", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "find_acc_user",
        accessToken: "token",
        username: "findaccowner",
        siteAdmin: false,
      });

      await t.mutation(api.accounts.create, {
        userId,
        provider: "github",
        externalUserId: "find_gh_789",
        accessToken: "find_token",
        username: "findacc",
      });

      const account = await t.query(api.accounts.getByProviderAndExternalId, {
        provider: "github",
        externalUserId: "find_gh_789",
      });

      expect(account).not.toBeNull();
      expect(account?.userId).toBe(userId);
    });
  });

  describe("Keys CRUD", () => {
    test("store and retrieve API key", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "key_test_user",
        accessToken: "token",
        username: "keyowner",
        siteAdmin: false,
      });

      const keyId = await t.mutation(api.keys.create, {
        userId,
        provider: "anthropic",
        value: "sk-ant-test-key",
      });

      const key = await t.query(api.keys.getById, { id: keyId });
      expect(key).not.toBeNull();
      expect(key?.provider).toBe("anthropic");
      expect(key?.value).toBe("sk-ant-test-key");
    });

    test("upsert key updates existing", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "upsert_key_user",
        accessToken: "token",
        username: "upsertkey",
        siteAdmin: false,
      });

      await t.mutation(api.keys.create, {
        userId,
        provider: "openai",
        value: "old-key",
      });

      await t.mutation(api.keys.upsert, {
        userId,
        provider: "openai",
        value: "new-key",
      });

      const key = await t.query(api.keys.getByUserAndProvider, {
        userId,
        provider: "openai",
      });

      expect(key?.value).toBe("new-key");
    });

    test("user can have multiple provider keys", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "multi_key_user",
        accessToken: "token",
        username: "multikey",
        siteAdmin: false,
      });

      await t.mutation(api.keys.create, { userId, provider: "anthropic", value: "ant-key" });
      await t.mutation(api.keys.create, { userId, provider: "openai", value: "oai-key" });
      await t.mutation(api.keys.create, { userId, provider: "cursor", value: "cur-key" });

      const count = await t.query(api.keys.countByUser, { userId });
      expect(count).toBe(3);
    });
  });

  describe("Claude Subscriptions CRUD", () => {
    test("create and retrieve subscription", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "sub_test_user",
        accessToken: "token",
        username: "subscriber",
        siteAdmin: false,
      });

      const subId = await t.mutation(api.claudeSubscriptions.create, {
        userId,
        accessToken: "claude_access",
        authType: "subscription",
        tokenType: "oauth",
        planType: "pro",
      });

      const sub = await t.query(api.claudeSubscriptions.getById, { id: subId });
      expect(sub).not.toBeNull();
      expect(sub?.planType).toBe("pro");
      expect(sub?.authType).toBe("subscription");
    });

    test("check expired subscription", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "expired_sub_user",
        accessToken: "token",
        username: "expireduser",
        siteAdmin: false,
      });

      const subId = await t.mutation(api.claudeSubscriptions.create, {
        userId,
        accessToken: "expired_token",
        authType: "subscription",
        tokenType: "oauth",
        expiresAt: Date.now() - 1000, // Already expired
      });

      const isExpired = await t.query(api.claudeSubscriptions.isExpired, { id: subId });
      expect(isExpired).toBe(true);
    });
  });

  describe("Administrators CRUD", () => {
    test("create and check admin", async () => {
      const t = convexTest(schema, modules);

      await t.mutation(api.administrators.create, { username: "superadmin" });

      const isAdmin = await t.query(api.administrators.isAdmin, { username: "superadmin" });
      expect(isAdmin).toBe(true);

      const notAdmin = await t.query(api.administrators.isAdmin, { username: "nobody" });
      expect(notAdmin).toBe(false);
    });

    test("list administrators", async () => {
      const t = convexTest(schema, modules);

      await t.mutation(api.administrators.create, { username: "admin1" });
      await t.mutation(api.administrators.create, { username: "admin2" });

      const admins = await t.query(api.administrators.list, {});
      expect(admins.length).toBeGreaterThanOrEqual(2);
    });

    test("remove administrator", async () => {
      const t = convexTest(schema, modules);

      await t.mutation(api.administrators.create, { username: "removeadmin" });
      await t.mutation(api.administrators.remove, { username: "removeadmin" });

      const isAdmin = await t.query(api.administrators.isAdmin, { username: "removeadmin" });
      expect(isAdmin).toBe(false);
    });
  });

  describe("Data Integrity", () => {
    test("user timestamps are set on creation", async () => {
      const t = convexTest(schema, modules);
      const before = Date.now();

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "timestamp_user",
        accessToken: "token",
        username: "tsuser",
        siteAdmin: false,
      });

      const after = Date.now();
      const user = await t.query(api.users.getById, { id: userId });

      expect(user?.createdAt).toBeGreaterThanOrEqual(before);
      expect(user?.createdAt).toBeLessThanOrEqual(after);
      expect(user?.updatedAt).toBeGreaterThanOrEqual(before);
      expect(user?.lastLoginAt).toBeGreaterThanOrEqual(before);
    });

    test("updatedAt changes on update", async () => {
      const t = convexTest(schema, modules);

      const userId = await t.mutation(api.users.create, {
        provider: "github",
        externalId: "update_ts_user",
        accessToken: "token",
        username: "updatetsuser",
        siteAdmin: false,
      });

      const userBefore = await t.query(api.users.getById, { id: userId });
      const createdAt = userBefore?.createdAt;

      // Small delay to ensure timestamp difference
      await new Promise(resolve => setTimeout(resolve, 10));

      await t.mutation(api.users.update, {
        id: userId,
        name: "Updated Name",
      });

      const userAfter = await t.query(api.users.getById, { id: userId });
      expect(userAfter?.createdAt).toBe(createdAt); // createdAt unchanged
      expect(userAfter?.updatedAt).toBeGreaterThan(createdAt!); // updatedAt changed
    });
  });
});
