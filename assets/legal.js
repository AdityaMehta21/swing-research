(function () {
  const S = window.SITE, to = (S.isRegistered && S.registration.grievanceEmail) || S.email;
  document.getElementById("contact-line").textContent = to ? "Contact: " + to : "Contact address not yet set.";
})();
