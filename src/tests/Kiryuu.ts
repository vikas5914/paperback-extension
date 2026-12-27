import { type TestLogger } from "@paperback/types";

import { Kiryuu } from "../Kiryuu/main.js";
import sourceInfo from "../Kiryuu/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("Kiryuu tests", logger);
  registerDefaultTests(suite, Kiryuu, sourceInfo);

  await suite.run();
}
