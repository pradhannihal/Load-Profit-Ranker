import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { forgetRoutes } from "../lib/routeMemory.js";

// jsdom doesn't implement scrolling.
Element.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  forgetRoutes();
});
