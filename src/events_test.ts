import { assertArrayIncludes, assertEquals, assertThrows } from "@std/assert";
import { Customer } from "./customer.ts";
import { AccountingEvent, TaxEvent, UsageAccountingEvent } from "./events.ts";
import { Money } from "./money.ts";
import {
  AmmountFormulaPostingRule,
  MultiplyByRatePostingRule,
  PostingRule,
} from "./postingRules.ts";
import { ServiceAgreement } from "./serviceAgreement.ts";

const currency = "PLN";

// Minimal posting rule that creates a single fixed-amount entry with type "Tax"
// (type "Tax" means #isTaxable() returns false → no recursive TaxEvent created)
class FixedEntryPostingRule extends PostingRule<AccountingEvent> {
  constructor(private fixedAmount: Money) {
    super("Tax");
  }
  protected calculateAmount(_event: AccountingEvent): Money {
    return this.fixedAmount;
  }
}

Deno.test("Cannot taxate tax event", () => {
  const currency = "PLN";
  const currentTime = Temporal.Now.instant();

  const baseEvent = new UsageAccountingEvent(
    new Money(500, currency),
    currentTime,
    currentTime,
    new Customer("John", new ServiceAgreement(420)),
  );

  const taxEvent = new TaxEvent(baseEvent, new Money(10, currency));

  assertThrows(() => {
    new TaxEvent(taxEvent, new Money(10, currency));
  });
});

Deno.test("Cannot process event without rule in service agreement", () => {
  const currency = "PLN";
  const currentTime = Temporal.Now.instant();
  const serviceAgreement = new ServiceAgreement(420);

  const event = new UsageAccountingEvent(
    new Money(500, currency),
    currentTime,
    currentTime,
    new Customer("John", serviceAgreement),
  );

  assertThrows(() => {
    event.process();
  });
});

Deno.test("getAllResultingEntries includes entries from secondary events", () => {
  const serviceAgreement = new ServiceAgreement(10);
  serviceAgreement.addPostingRule(
    "Usage",
    new MultiplyByRatePostingRule("BaseUsage"),
    Temporal.Instant.from("2023-04-01T01:00:00Z"),
  );
  serviceAgreement.addPostingRule(
    "Tax",
    new AmmountFormulaPostingRule(0.1, Money.zero(currency), "Tax"),
    Temporal.Instant.from("2023-04-01T01:00:00Z"),
  );

  const customer = new Customer("Alice", serviceAgreement);
  const event = new UsageAccountingEvent(
    new Money(100, currency),
    Temporal.Instant.from("2023-04-01T01:00:00Z"),
    Temporal.Instant.from("2023-04-01T01:00:00Z"),
    customer,
  );

  event.process();

  const directEntries = event.getResultingEntries();
  const allEntries = event.getAllResultingEntries();

  // getResultingEntries only includes the directly created usage entry
  assertEquals(directEntries.length, 1);
  assertEquals(directEntries[0].type, "BaseUsage");

  // getAllResultingEntries also includes entries from the secondary TaxEvent
  assertEquals(allEntries.length, 2);
  assertArrayIncludes(
    allEntries.map((e) => e.type),
    ["BaseUsage", "Tax"],
  );
});

Deno.test("Processing adjustment event reverses original entries", () => {
  const entryAmount = new Money(200, currency);
  const serviceAgreement = new ServiceAgreement(10);
  serviceAgreement.addPostingRule(
    "Adjustment",
    new FixedEntryPostingRule(entryAmount),
    Temporal.Instant.from("2023-01-01T01:00:00Z"),
  );

  const customer = new Customer("Alice", serviceAgreement);
  const eventDate = Temporal.Instant.from("2023-06-01T01:00:00Z");

  const original = new AccountingEvent(
    "Adjustment",
    eventDate,
    eventDate,
    customer,
  );
  original.process();

  // After processing original: 1 entry on customer
  assertEquals(customer.getEntries().length, 1);
  assertEquals(customer.getEntries()[0].amount.value, 200);
  assertEquals(original.getResultingEntries().length, 1);

  // Replacement references original as adjustedEvent
  const replacement = new AccountingEvent(
    "Adjustment",
    eventDate,
    eventDate,
    customer,
    original,
  );
  replacement.process();

  // Original entries are reversed then replacement creates its own entry:
  // original(200) + reversal(-200) + replacement(200) = 3 entries on customer
  const entries = customer.getEntries();
  assertEquals(entries.length, 3);
  assertEquals(entries[0].amount.value, 200); // original entry
  assertEquals(entries[1].amount.value, -200); // reversal of original
  assertEquals(entries[2].amount.value, 200); // new entry from replacement

  // Original event's resultingEntries now includes both original and reversed entries
  assertEquals(original.getResultingEntries().length, 2);
  assertEquals(original.getResultingEntries()[1].amount.value, -200);
});

Deno.test("Cannot process event twice", () => {
  const currency = "PLN";
  const currentTime = Temporal.Now.instant();

  const serviceAgreement = new ServiceAgreement(420);
  serviceAgreement.addPostingRule(
    "Usage",
    new MultiplyByRatePostingRule("BaseUsage"),
    Temporal.Instant.from("2023-04-01T01:00:00Z"),
  );
  serviceAgreement.addPostingRule(
    "Tax",
    new AmmountFormulaPostingRule(0.055, Money.zero(currency), "Tax"),
    Temporal.Instant.from("2023-04-01T01:00:00Z"),
  );

  const event = new UsageAccountingEvent(
    new Money(500, currency),
    currentTime,
    currentTime,
    new Customer("John", serviceAgreement),
  );

  event.process();

  assertThrows(() => {
    event.process();
  });
});
