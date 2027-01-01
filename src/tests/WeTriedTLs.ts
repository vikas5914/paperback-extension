import { type TestLogger } from "@paperback/types";

import { WeTriedTLs } from "../WeTriedTLs/main.js";
import sourceInfo from "../WeTriedTLs/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("WeTriedTLs tests", logger);
  registerDefaultTests(suite, WeTriedTLs, sourceInfo);

  await suite.run();
}
