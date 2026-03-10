import { assertEquals } from "@std/assert";
import { SingleTemporalCollection } from "./temporalCollection.ts";

Deno.test("Empty SingleTemporalCollection", () => {
  const collection = new SingleTemporalCollection<string>();

  assertEquals(
    collection.get(Temporal.Instant.from("2023-04-02T01:00:00Z")),
    undefined,
  );
});

Deno.test("Single entry in SingleTemporalCollection", () => {
  const collection = new SingleTemporalCollection<string>();

  collection.put(Temporal.Instant.from("2023-04-03T01:00:00Z"), "CPC");

  assertEquals(
    collection.get(Temporal.Instant.from("2023-04-02T01:00:00Z")),
    undefined,
  );
  assertEquals(
    collection.get(Temporal.Instant.from("2023-04-03T01:00:00Z")),
    "CPC",
  );
  assertEquals(
    collection.get(Temporal.Instant.from("2023-04-04T01:00:00Z")),
    "CPC",
  );
});

Deno.test("Multiple entries in SingleTemporalCollection", () => {
  const collection = new SingleTemporalCollection<string>();

  collection.put(Temporal.Instant.from("2023-01-01T01:00:00Z"), "CPS");
  collection.put(Temporal.Instant.from("2023-04-01T01:00:00Z"), "CPC");

  assertEquals(
    collection.get(Temporal.Instant.from("2023-01-02T01:00:00Z")),
    "CPS",
  );
  assertEquals(
    collection.get(Temporal.Instant.from("2023-04-04T01:00:00Z")),
    "CPC",
  );
});

Deno.test("Cache is invalidated after put", () => {
  const collection = new SingleTemporalCollection<string>();
  const laterDate = Temporal.Instant.from("2023-06-01T01:00:00Z");

  collection.put(Temporal.Instant.from("2023-01-01T01:00:00Z"), "Initial");

  // Trigger milestone cache build
  assertEquals(collection.get(laterDate), "Initial");

  // Add a newer entry — this must clear the milestone cache
  collection.put(Temporal.Instant.from("2023-05-01T01:00:00Z"), "Updated");

  // Cache should be recalculated: Updated is now the effective value for laterDate
  assertEquals(collection.get(laterDate), "Updated");
});
