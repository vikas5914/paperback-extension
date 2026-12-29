import { type TestLogger } from "@paperback/types";

import { IMHentai } from "../IMHentai/main.js";
import sourceInfo from "../IMHentai/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("IMHentai tests", logger);
  registerDefaultTests(suite, IMHentai, sourceInfo);

  await suite.run();
}
