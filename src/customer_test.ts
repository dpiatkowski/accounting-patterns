import { assertEquals } from "@std/assert";
import { Customer } from "./customer.ts";
import { Money } from "./money.ts";
import { ServiceAgreement } from "./serviceAgreement.ts";

const currency = "PLN";

Deno.test("Customer stores name and service agreement", () => {
  const serviceAgreement = new ServiceAgreement(10);
  const customer = new Customer("Alice", serviceAgreement);

  assertEquals(customer.name, "Alice");
  assertEquals(customer.serviceAgreement, serviceAgreement);
});

Deno.test("New customer has no entries", () => {
  const customer = new Customer("Alice", new ServiceAgreement(10));

  assertEquals(customer.getEntries().length, 0);
});

Deno.test("addEntry stores entries retrievable via getEntries", () => {
  const customer = new Customer("Alice", new ServiceAgreement(10));
  const date = Temporal.Instant.from("2023-01-01T00:00:00Z");

  customer.addEntry({ amount: new Money(100, currency), date, type: "BaseUsage" });

  const entries = customer.getEntries();
  assertEquals(entries.length, 1);
  assertEquals(entries[0].amount.value, 100);
  assertEquals(entries[0].type, "BaseUsage");
});

Deno.test("Multiple entries are preserved in order", () => {
  const customer = new Customer("Alice", new ServiceAgreement(10));
  const date = Temporal.Instant.from("2023-01-01T00:00:00Z");

  customer.addEntry({ amount: new Money(100, currency), date, type: "BaseUsage" });
  customer.addEntry({ amount: new Money(50, currency), date, type: "Tax" });

  const entries = customer.getEntries();
  assertEquals(entries.length, 2);
  assertEquals(entries[0].type, "BaseUsage");
  assertEquals(entries[1].type, "Tax");
});

Deno.test("getEntries reflects live entry state", () => {
  const customer = new Customer("Alice", new ServiceAgreement(10));
  const date = Temporal.Instant.from("2023-01-01T00:00:00Z");

  const entries = customer.getEntries();
  assertEquals(entries.length, 0);

  customer.addEntry({ amount: new Money(100, currency), date, type: "BaseUsage" });

  // getEntries returns a live reference — it reflects mutations immediately
  assertEquals(entries.length, 1);
});
