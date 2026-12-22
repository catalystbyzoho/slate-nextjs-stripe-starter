import test from "node:test";
import assert from "node:assert/strict";
import { validateCustomerPayload } from "../../src/lib/validation.js";

function validCustomer(overrides = {}) {
  return {
    fullName: "Aarav Sharma",
    email: "aarav@example.com",
    phone: "9876543210",
    addressLine1: "42 Indiranagar 100 Feet Road",
    addressLine2: "Floor 3",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560038",
    notes: "Call on arrival",
    ...overrides,
  };
}

test("validateCustomerPayload rejects null, undefined, and primitive payloads", () => {
  for (const bad of [null, undefined, "str", 123, true]) {
    const res = validateCustomerPayload(bad);
    assert.equal(res.ok, false);
    assert.match(res.error, /required/i);
  }
});

test("validateCustomerPayload accepts valid payloads and trims fields", () => {
  const res = validateCustomerPayload(
    validCustomer({
      fullName: "  Aarav Sharma  ",
      email: "  aarav@example.com ",
      phone: " +91 (987) 654-3210 ",
      addressLine1: "  42 Indiranagar 100 Feet Road ",
      addressLine2: "",
      city: "  Bengaluru ",
      state: " Karnataka ",
      postalCode: " 560038 ",
      notes: "",
    })
  );
  assert.equal(res.ok, true);
  assert.deepEqual(res.customer, {
    fullName: "Aarav Sharma",
    email: "aarav@example.com",
    phone: "+91 (987) 654-3210",
    addressLine1: "42 Indiranagar 100 Feet Road",
    addressLine2: "",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560038",
    notes: "",
  });
});

test("validateCustomerPayload validates fullName length", () => {
  assert.equal(validateCustomerPayload(validCustomer({ fullName: "" })).ok, false);
  assert.equal(validateCustomerPayload(validCustomer({ fullName: "A" })).ok, false);
  assert.equal(validateCustomerPayload(validCustomer({ fullName: "  A  " })).ok, false);
  assert.equal(validateCustomerPayload(validCustomer({ fullName: "Ab" })).ok, true);
});

test("validateCustomerPayload validates email format", () => {
  for (const badEmail of ["", "plain", "a@b", "a@.com", "a b@c.com", "@example.com"]) {
    const res = validateCustomerPayload(validCustomer({ email: badEmail }));
    assert.equal(res.ok, false, `Expected email "${badEmail}" to fail`);
    assert.match(res.error, /email/i);
  }
});

test("validateCustomerPayload strictly validates phone characters and 10-15 digit count", () => {
  const invalidPhones = [
    "",
    "123456789", // 9 digits
    "1234567890123456", // 16 digits
    "abc9876543210xyz", // letters mixed with 10 digits
    "9876543210;DROP", // invalid punctuation
    "+91/9876543210",
  ];
  for (const phone of invalidPhones) {
    const res = validateCustomerPayload(validCustomer({ phone }));
    assert.equal(res.ok, false, `Expected phone "${phone}" to fail`);
    assert.match(res.error, /phone/i);
  }

  const validPhones = [
    "9876543210",
    "+91 98765 43210",
    "+1 (555) 234-5678",
    "123456789012345",
  ];
  for (const phone of validPhones) {
    const res = validateCustomerPayload(validCustomer({ phone }));
    assert.equal(res.ok, true, `Expected phone "${phone}" to pass`);
  }
});

test("validateCustomerPayload validates addressLine1, city, state, and postalCode", () => {
  assert.equal(validateCustomerPayload(validCustomer({ addressLine1: "1234" })).ok, false);
  assert.equal(validateCustomerPayload(validCustomer({ city: "A" })).ok, false);
  assert.equal(validateCustomerPayload(validCustomer({ state: "K" })).ok, false);

  for (const badPostal of ["", "123", "12345678901", "560038!", "560_38"]) {
    const res = validateCustomerPayload(validCustomer({ postalCode: badPostal }));
    assert.equal(res.ok, false, `Expected postal "${badPostal}" to fail`);
  }

  for (const goodPostal of ["560038", "SW1A 1AA", "12345-6789", "1001"]) {
    const res = validateCustomerPayload(validCustomer({ postalCode: goodPostal }));
    assert.equal(res.ok, true, `Expected postal "${goodPostal}" to pass`);
  }
});

test("validateCustomerPayload enforces max slice lengths on normalized fields", () => {
  const res = validateCustomerPayload(
    validCustomer({
      fullName: "A".repeat(150),
      email: `${"a".repeat(110)}@example.com`, // 122 chars -> truncated to 120
      addressLine1: "B".repeat(250),
      addressLine2: "C".repeat(250),
      city: "D".repeat(100),
      state: "E".repeat(100),
      notes: "N".repeat(600),
    })
  );
  assert.equal(res.ok, true);
  assert.equal(res.customer.fullName.length, 100);
  assert.equal(res.customer.email.length, 120);
  assert.equal(res.customer.addressLine1.length, 200);
  assert.equal(res.customer.addressLine2.length, 200);
  assert.equal(res.customer.city.length, 80);
  assert.equal(res.customer.state.length, 80);
  assert.equal(res.customer.notes.length, 500);
});
