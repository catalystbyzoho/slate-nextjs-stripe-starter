/**
 * Validate and normalize customer shipping & contact details on both client and server.
 */
export function validateCustomerPayload(rawCustomer) {
  if (!rawCustomer || typeof rawCustomer !== "object") {
    return { ok: false, error: "Customer shipping details are required." };
  }

  const fullName = String(rawCustomer.fullName || "").trim().slice(0, 100);
  const email = String(rawCustomer.email || "").trim().slice(0, 120);
  const phone = String(rawCustomer.phone || "").trim().slice(0, 20);
  const addressLine1 = String(rawCustomer.addressLine1 || "")
    .trim()
    .slice(0, 200);
  const addressLine2 = String(rawCustomer.addressLine2 || "")
    .trim()
    .slice(0, 200);
  const city = String(rawCustomer.city || "").trim().slice(0, 80);
  const state = String(rawCustomer.state || "").trim().slice(0, 80);
  const postalCode = String(rawCustomer.postalCode || "").trim();
  const notes = String(rawCustomer.notes || "").trim().slice(0, 500);

  if (fullName.length < 2) {
    return { ok: false, error: "Please enter your full name." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  const phoneDigits = phone.replace(/\D/g, "");
  if (
    !/^[+\d\s().-]+$/.test(phone) ||
    phoneDigits.length < 10 ||
    phoneDigits.length > 15
  ) {
    return {
      ok: false,
      error: "Please enter a valid phone number (10 to 15 digits).",
    };
  }
  if (addressLine1.length < 5) {
    return { ok: false, error: "Please enter your street address." };
  }
  if (city.length < 2) {
    return { ok: false, error: "Please enter your city." };
  }
  if (state.length < 2) {
    return { ok: false, error: "Please enter your state." };
  }
  if (!/^[A-Za-z0-9\s-]{4,10}$/.test(postalCode)) {
    return { ok: false, error: "Please enter a valid postal / PIN code." };
  }

  return {
    ok: true,
    customer: {
      fullName,
      email,
      phone,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      notes,
    },
  };
}
