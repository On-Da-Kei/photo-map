import { config } from "dotenv";
config({ path: ".env.local" });
// テストは必ずテスト用DBに向ける
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret";
