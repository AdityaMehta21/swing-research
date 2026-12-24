/* The only file you normally edit. Everything here is public, so never put a secret in it. */
window.SITE = {
  name: "Aditya Mehta",
  city: "Ahmedabad",
  email: "",                       // the address visitors write to
  linkedin: "",                    // full URL, or "" to hide
  github: "https://github.com/AdityaMehta21",

  // Fill in ONLY after SEBI grants you a certificate. The database checks this separately.
  registration: {
    type: "",                      // "RA" (Research Analyst) or "IA" (Investment Adviser)
    number: "",                    // e.g. INH000000000 (RA) or INA000000000 (IA)
    registeredName: "",
    validity: "",                  // as printed on the certificate
    grievanceEmail: ""
  },

  // Stage 2 only. Both values are safe to publish. NEVER paste the service_role / secret key.
  supabase: { url: "", anonKey: "" },
  upi: { vpa: "", payee: "" }      // e.g. vpa "name@bank"
};
