import { assertEquals, assertThrows } from "@std/assert";
import { MultiplyByRatePostingRule } from "./postingRules.ts";
import { ServiceAgreement } from "./serviceAgreement.ts";

Deno.test("ServiceAgreement stores rate", () => {
  const serviceAgreement = new ServiceAgreement(42);
  assertEquals(serviceAgreement.rate, 42);
});

Deno.test("getPostingRule throws when event type has no rules", () => {
  const serviceAgreement = new ServiceAgreement(10);

  assertThrows(() => {
    serviceAgreement.getPostingRule("Usage", Temporal.Instant.from("2023-01-01T00:00:00Z"));
  });
});

Deno.test("getPostingRule returns undefined when date is before first rule", () => {
  const serviceAgreement = new ServiceAgreement(10);
  const ruleDate = Temporal.Instant.from("2023-06-01T00:00:00Z");

  serviceAgreement.addPostingRule(
    "Usage",
    new MultiplyByRatePostingRule("BaseUsage"),
    ruleDate,
  );

  const result = serviceAgreement.getPostingRule(
    "Usage",
    Temporal.Instant.from("2023-01-01T00:00:00Z"),
  );

  assertEquals(result, undefined);
});

Deno.test("getPostingRule returns the rule at its effective date", () => {
  const serviceAgreement = new ServiceAgreement(10);
  const ruleDate = Temporal.Instant.from("2023-04-01T00:00:00Z");
  const rule = new MultiplyByRatePostingRule("BaseUsage");

  serviceAgreement.addPostingRule("Usage", rule, ruleDate);

  const result = serviceAgreement.getPostingRule("Usage", ruleDate);
  assertEquals(result, rule);
});

Deno.test("getPostingRule returns the rule for a date after its effective date", () => {
  const serviceAgreement = new ServiceAgreement(10);
  const rule = new MultiplyByRatePostingRule("BaseUsage");

  serviceAgreement.addPostingRule(
    "Usage",
    rule,
    Temporal.Instant.from("2023-04-01T00:00:00Z"),
  );

  const result = serviceAgreement.getPostingRule(
    "Usage",
    Temporal.Instant.from("2024-01-01T00:00:00Z"),
  );
  assertEquals(result, rule);
});

Deno.test("addPostingRule replacing a rule uses the newer one", () => {
  const serviceAgreement = new ServiceAgreement(10);
  const oldRule = new MultiplyByRatePostingRule("BaseUsage");
  const newRule = new MultiplyByRatePostingRule("ServiceFee");
  const ruleDate = Temporal.Instant.from("2023-04-01T00:00:00Z");

  serviceAgreement.addPostingRule("Usage", oldRule, ruleDate);
  serviceAgreement.addPostingRule("Usage", newRule, ruleDate);

  const result = serviceAgreement.getPostingRule("Usage", ruleDate);
  assertEquals(result, newRule);
});

Deno.test("addPostingRule supports multiple event types independently", () => {
  const serviceAgreement = new ServiceAgreement(10);
  const usageRule = new MultiplyByRatePostingRule("BaseUsage");
  const taxRule = new MultiplyByRatePostingRule("Tax");
  const ruleDate = Temporal.Instant.from("2023-04-01T00:00:00Z");

  serviceAgreement.addPostingRule("Usage", usageRule, ruleDate);
  serviceAgreement.addPostingRule("Tax", taxRule, ruleDate);

  assertEquals(serviceAgreement.getPostingRule("Usage", ruleDate), usageRule);
  assertEquals(serviceAgreement.getPostingRule("Tax", ruleDate), taxRule);

  // Requesting a type that was never added still throws
  assertThrows(() => {
    serviceAgreement.getPostingRule("ServiceCall", ruleDate);
  });
});
