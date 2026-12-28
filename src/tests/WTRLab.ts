import { type TestLogger } from "@paperback/types";

import { WTRLab } from "../WTRLab/main.js";
import sourceInfo from "../WTRLab/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("WTRLab tests", logger);
  registerDefaultTests(suite, WTRLab, sourceInfo);

  await suite.run();
}
